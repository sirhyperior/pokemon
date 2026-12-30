import { mkdir, readFile, writeFile } from "node:fs/promises";
import { extname, resolve, sep } from "node:path";
import { build } from "vite";
import { leagueTemplate } from "./league-template.mjs";

const student = process.argv.includes("--student");
const target = student ? "top-student.html" : "index.html";
const assetRoot = resolve("public/assets");
const manifest = JSON.parse(await readFile(resolve(assetRoot, "manifest.json"), "utf8"));
const pack = JSON.parse(await readFile(resolve(assetRoot, "league/manifest.json"), "utf8"));
const template = await leagueTemplate(student);
if (template.includes("data-top-student")) {
  const extra = JSON.parse(await readFile(resolve(assetRoot, "custom/topStudent.json"), "utf8"));
  const native = JSON.parse(await readFile(resolve(assetRoot, "platinum/student-moves.json"), "utf8"));
  for (const type of ["graphics", "audio"]) Object.assign(pack[type], extra[type], native[type]);
  pack.layers = native.layers;
}
const mime = {
  ".png": "image/png", ".webp": "image/webp", ".jpg": "image/jpeg", ".jpeg": "image/jpeg",
  ".wav": "audio/wav", ".ogg": "audio/ogg", ".mp3": "audio/mpeg", ".m4a": "audio/mp4",
};
const included = {
  graphics: {}, audio: {},
  league: { maps: pack.maps, loops: pack.loops, species: pack.species, layers: pack.layers },
};

for (const type of ["graphics", "audio"]) {
  for (const [slot, name] of Object.entries({ ...manifest[type], ...pack[type] })) {
    if (typeof name !== "string") continue;
    const path = resolve(assetRoot, name);
    const contentType = mime[extname(path).toLowerCase()];
    const family = type === "graphics" ? "image/" : "audio/";
    if (!path.startsWith(assetRoot + sep) || !contentType?.startsWith(family)) continue;
    included[type][slot] = `data:${contentType};base64,${(await readFile(path)).toString("base64")}`;
  }
}

const [, entry] = template.match(/<script type="module" src="([^"]+)"><\/script>/) ?? [];
if (!entry) throw new Error("The development template needs a module entry point.");

const { output } = await build({
  publicDir: false,
  build: {
    write: false,
    modulePreload: false,
    cssCodeSplit: false,
    assetsInlineLimit: Infinity,
    rollupOptions: { input: resolve("." + entry), output: { inlineDynamicImports: true } },
  },
});

const chunks = output.filter((item) => item.type === "chunk");
if (chunks.length !== 1 || chunks[0].imports.length || chunks[0].dynamicImports.length) {
  throw new Error("The standalone build needs a single JavaScript bundle with no external imports.");
}
const css = output.filter(({ fileName }) => fileName.endsWith(".css")).map(({ source }) => source).join("\n");
const code = chunks[0].code.replaceAll(/<\/script/gi, "<\\/script");
const embedded = JSON.stringify(included).replaceAll("<", "\\u003c");
const html = template
  .replace("<!-- bundled game styles and assets -->", () => `<style>${css}</style>\n    <script type="application/json" id="mosslight-assets">${embedded}</script>`)
  .replace(`<script type="module" src="${entry}"></script>`, () => `<script type="module">${code}</script>`);

await mkdir("dist", { recursive: true });
await writeFile("dist/" + target, html);
await writeFile(target, html);
console.log(`Built standalone ${target} (${Math.round(Buffer.byteLength(html) / 1024)} KiB).`);

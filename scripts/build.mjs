import { mkdir, readFile, writeFile } from "node:fs/promises";
import { extname, resolve, sep } from "node:path";
import { build } from "vite";

const assetRoot = resolve("public/assets");
const manifest = JSON.parse(await readFile(resolve(assetRoot, "manifest.json"), "utf8").catch((error) => {
  if (error.code === "ENOENT") return "{}";
  throw error;
}));
const mime = {
  ".png": "image/png", ".webp": "image/webp", ".jpg": "image/jpeg", ".jpeg": "image/jpeg",
  ".wav": "audio/wav", ".ogg": "audio/ogg", ".mp3": "audio/mpeg", ".m4a": "audio/mp4",
};
const included = { graphics: {}, audio: {} };

for (const type of Object.keys(included)) {
  for (const [slot, name] of Object.entries(manifest[type] ?? {})) {
    if (typeof name !== "string") continue;
    const path = resolve(assetRoot, name);
    const contentType = mime[extname(path).toLowerCase()];
    const family = type === "graphics" ? "image/" : "audio/";
    if (!path.startsWith(assetRoot + sep) || !contentType?.startsWith(family)) continue;
    try {
      included[type][slot] = `data:${contentType};base64,${(await readFile(path)).toString("base64")}`;
    } catch (error) {
      if (error.code !== "ENOENT") throw error;
      console.warn(`Asset "${slot}" is missing. The game will use its default for this slot.`);
    }
  }
}

const template = await readFile("game.html", "utf8");
const [, entry] = template.match(/<script type="module" src="([^"]+)"><\/script>/) ?? [];
if (!entry) throw new Error("The development template needs a module entry point.");

const { output } = await build({
  publicDir: false,
  build: {
    write: false,
    modulePreload: false,
    cssCodeSplit: false,
    assetsInlineLimit: Infinity,
    rollupOptions: { input: resolve("game.html"), output: { inlineDynamicImports: true } },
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
await writeFile("dist/index.html", html);
await writeFile("index.html", html);
console.log(`Built standalone index.html (${Math.round(Buffer.byteLength(html) / 1024)} KiB).`);

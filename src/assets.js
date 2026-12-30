import { HEIGHT, ROUTE_HEIGHT, ROUTE_WIDTH, WIDTH } from "./data.js";

const base = new URL(`${import.meta.env.BASE_URL}assets/`, document.baseURI);

function fitsSlot(id, { naturalWidth: width, naturalHeight: height }) {
  if (id === "koFont" || id === "koLarge") return width === 512 && height === 1728;
  if (id.startsWith("actor.")) return width === 128 && height === 96;
  if (id === "route" || id === "canopy") return width === ROUTE_WIDTH && height === ROUTE_HEIGHT;
  if (id === "arena") return width === WIDTH && height === HEIGHT;
  return true;
}

function assetUrl(path) {
  if (typeof path !== "string") return null;
  try {
    const url = new URL(path, base);
    return url.href.startsWith(base.href) ? url.href : null;
  } catch {
    return null;
  }
}

async function read(url) {
  const response = await fetch(url, { signal: AbortSignal.timeout(3500) });
  if (!response.ok) throw new Error(`Could not load ${url}`);
  return response;
}

export async function loadAssets(league = false) {
  const inline = document.querySelector("#mosslight-assets");
  const manifest = inline
    ? JSON.parse(inline.textContent)
    : await read(new URL("manifest.json", base)).then((response) => response.json()).catch(() => ({}));
  if (league && !inline) {
    const pack = await read(new URL("league/manifest.json", base)).then(response => response.json());
    for (const type of ["graphics", "audio"]) Object.assign(manifest[type], pack[type]);
    manifest.league = pack;
    if (document.body.hasAttribute("data-top-student")) {
      const extra = await read(new URL("custom/topStudent.json", base)).then(response => response.json());
      const native = await read(new URL("platinum/student-moves.json", base)).then(response => response.json());
      for (const type of ["graphics", "audio"]) Object.assign(manifest[type], extra[type], native[type]);
      pack.layers = native.layers;
    }
  }
  const resolve = inline ? (value) => value : assetUrl;
  const graphics = Object.create(null);
  graphics.moveLayers = manifest.league?.layers;
  const audio = Object.create(null);

  await Promise.all(Object.entries(manifest?.graphics ?? {}).map(async ([id, path]) => {
    const url = resolve(path);
    if (!url) return;
    try {
      const image = new Image();
      image.src = url;
      await image.decode();
      if (fitsSlot(id, image)) graphics[id] = image;
    } catch {
      // Use this slot's original artwork if the replacement is unavailable.
    }
  }));

  for (const [id, path] of Object.entries(manifest?.audio ?? {})) {
    const url = resolve(path);
    if (url) audio[id] = url;
  }

  return { graphics, audio, league: manifest.league };
}

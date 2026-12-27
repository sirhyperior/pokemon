import atlasData from "./ko-font.json" with { type: "json" };

const COLUMNS = 32;
const CELL = 16;

function advance(character, size) {
  const id = atlasData.ids[character];
  if (id && id <= 509) return atlasData[size][id - 1];
  return size === "koLarge" ? 14 : 12;
}

export function textWidth(text, size = "koFont") {
  return [...text].reduce((w, c) => w + advance(c, size), 0);
}

// Keep long custom names legible without stretching bitmap glyphs into the next field.
export function fitText(text, limit, size = "koFont") {
  if (textWidth(text, size) <= limit) return text;
  const ellipsis = "…";
  let width = advance(ellipsis, size);
  let label = "";
  for (const c of text) {
    width += advance(c, size);
    if (width > limit) break;
    label += c;
  }
  return label + ellipsis;
}

export function makeFont(atlas, size = "koFont", hangulWidth) {
  return function print(ctx, text, x, y, limit = Infinity) {
    for (const c of fitText(text, limit, size)) {
      const id = atlasData.ids[c];
      const width = hangulWidth && id > 509 ? hangulWidth : advance(c, size);
      if (atlas && id) {
        ctx.drawImage(atlas, id % COLUMNS * CELL, Math.floor(id / COLUMNS) * CELL, CELL, CELL, x, y, CELL, CELL);
      } else if (c !== " ") {
        // Modern custom names may contain syllables absent from the DS font.
        ctx.font = '11px "Malgun Gothic", sans-serif';
        ctx.fillStyle = "#414141";
        ctx.fillText(c, x, y + 13, width);
      }
      x += width;
    }
  };
}

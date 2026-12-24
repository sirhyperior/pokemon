export function rect(ctx, color, x, y, width, height) {
  ctx.fillStyle = color;
  ctx.fillRect(x, y, width, height);
}

export function oval(ctx, color, x, y, width, height) {
  ctx.fillStyle = color;
  for (let row = 0; row < height; row++) {
    const offset = (row + 0.5) / height * 2 - 1;
    const span = Math.round(width * Math.sqrt(1 - offset * offset));
    ctx.fillRect(x + Math.floor((width - span) / 2), y + row, span, 1);
  }
}

// Fill whole pixel rows so diagonals stay crisp at the native resolution.
export function polygon(ctx, color, points) {
  ctx.fillStyle = color;
  const top = Math.min(...points.map(([, y]) => y));
  const bottom = Math.max(...points.map(([, y]) => y));
  for (let y = top; y < bottom; y++) {
    const sample = y + 0.5;
    const ends = [];
    for (let index = 0; index < points.length; index++) {
      const [x1, y1] = points[index];
      const [x2, y2] = points[(index + 1) % points.length];
      if ((sample < y1) !== (sample < y2)) ends.push(x1 + (sample - y1) * (x2 - x1) / (y2 - y1));
    }
    ends.sort((a, b) => a - b);
    for (let i = 0; i < ends.length; i += 2) {
      const left = Math.ceil(ends[i] - 0.5);
      ctx.fillRect(left, y, Math.ceil(ends[i + 1] - 0.5) - left, 1);
    }
  }
}

export function picture(width, height, paint) {
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext("2d");
  ctx.imageSmoothingEnabled = false;
  paint(ctx);
  return canvas;
}

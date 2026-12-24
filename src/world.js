import { HEIGHT, ROUTE_HEIGHT, ROUTE_WIDTH, ROW, TILE, WIDTH } from "./data.js";

export function actorFoot(actor, now) {
  let { x, y } = actor;
  let frame = 0, lift = 0;
  if (actor.step) {
    const step = actor.step;
    const fraction = Math.min(1, Math.max(0, (now - step.started) / step.duration));
    x = step.fromX + fraction * (x - step.fromX);
    y = step.fromY + fraction * (y - step.fromY);
    if (step.jump) lift = Math.round(Math.sin(fraction * Math.PI) * 12);
    frame = fraction < 0.55 ? step.frame : 0;
  }
  return { x: Math.round(x * TILE + 8), y: Math.round(y * ROW + 11), frame, lift };
}

export function cameraAt(x, y) {
  return {
    x: Math.max(0, Math.min(ROUTE_WIDTH - WIDTH, Math.round(x - WIDTH / 2))),
    y: Math.max(0, Math.min(ROUTE_HEIGHT - HEIGHT, Math.round(y - HEIGHT / 2 - 8))),
  };
}

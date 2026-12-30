import { trainer } from "./data.js";
import { FRAME_MS } from "./dialogue.js";
import { atlasFrame, fadeBand } from "./effects.js";
import { rect, oval } from "./pixel.js";

export const LEAGUE_STEP = 16 * FRAME_MS;
export const LIFTS = [
  { frames: 414, stop: 252 },
  { frames: 334, stop: 172 },
  { frames: 462, stop: 172 },
];

export function cameraPose(actor, now) {
  if (!actor.step) return { x: actor.x, y: actor.y, frame: 0 };
  const { fromX, fromY, started, duration, frame } = actor.step;
  const step = Math.min(8, Math.max(0, Math.floor((now - started) * 8 / duration + 1e-6)));
  return {
    x: fromX + (actor.x - fromX) * step / 8,
    y: fromY + (actor.y - fromY) * step / 8,
    frame: step >= 4 && step < 8 ? frame : 0,
  };
}

function drawView(ctx, graphics, room, x, y) {
  const view = graphics["view." + room.land];
  const track = graphics["track." + room.land];
  const center = room.spawn[0];
  const row = Math.floor(y);
  const phase = Math.round((y - row) * 8);
  if (!view) {
    // Hand-painted rooms may have only a flat field layer.
    ctx.drawImage(graphics["room." + room.land], 120 - Math.round(x*16), 40 - Math.round(y*14));
  } else if (phase && track && x === center) {
    ctx.drawImage(track, (phase-1)*256, (row-3)*192, 256,192, 0,0,256,192);
  } else {
    // Between neighboring samples fill the newly exposed edge from the next
    // tile. Never scale the whole scene or use a crossfade while walking.
    const sx = Math.round(x), sy = Math.round(y);
    const dx = Math.round((sx - x)*16), dy = Math.round((sy - y)*14);
    if (dx || dy) {
      ctx.drawImage(view, (sx-Math.sign(dx)-1)*256, (sy-Math.sign(dy)-3)*192,
        256,192, dx-Math.sign(dx)*16,dy-Math.sign(dy)*14,256,192);
    }
    ctx.drawImage(view, (sx-1)*256, (sy-3)*192, 256,192, dx,dy,256,192);
    return { sx, sy, dx, dy };
  }
}

// The hall camera captures include the NPCs and furniture. Cut their shapes
// out of a copy of the walker using the floor's exact camera translation.
// Each profile gives the half-width of successive pixel rows.
const GREEN_CAP = [3, 5, 6, 7, 7, 8, 8, 9, 9, 9, 9, 8, 8, 9, 9, 8, 8, 9, 9, 8, 6];
const GOLD_CAP = [2, 5, 6, 7, 7, 8, 8, 8, 9, 9, 8, 7, 7, 6, 6, 7, 8, 9];
const STATUE = [7, 7, 6, 6, 7, 8];
const DISTANT_STATUE = [7, 7, 6, 7, 8];
let walkerLayer;

function lobbyWalker(image, { sx, sy, dx, dy }) {
  if (sy < 6 || sy > 10) return image;
  if (!walkerLayer) {
    const canvas = document.createElement("canvas");
    canvas.width = canvas.height = 32;
    walkerLayer = canvas.getContext("2d");
  }
  const ctx = walkerLayer;
  const center = column => 128 + (column - sx) * 16;
  ctx.clearRect(0, 0, 32, 32);
  ctx.drawImage(image, 0, 0);
  ctx.save();
  ctx.translate(dx - 112, dy - 69);
  // The DS shades the one-pixel model outline over the sprite underneath.
  // Copying the baked outline would include the color of the empty floor.
  function span(left, top, width, height = 1, outline = false) {
    if (left + dx >= 144 || left + width + dx <= 112 || top + dy >= 101) return;
    ctx.globalCompositeOperation = outline ? "source-atop" : "destination-out";
    ctx.fillStyle = outline ? "#18182080" : "#000";
    ctx.fillRect(left, top, width, height);
  }
  function modelRow(cx, top, w, height = 1) {
    span(cx - w, top, 1, height, true);
    span(cx - w + 1, top, 2*w - 2, height);
    span(cx + w - 1, top, 1, height, true);
  }

  for (const [column, row, profile] of [[6, 9, GREEN_CAP], [17, 8, GOLD_CAP]]) {
    const distance = row - sy;
    if (distance !== 1 && distance !== 2) continue;
    const top = distance === 1 ? 87 : 99;
    profile.forEach((w, i) => span(center(column) - w, top + i, 2*w - 1));
  }
  if (sy <= 8) {
    const top = [102, 90, 77][sy - 6];
    const profile = sy === 7 ? DISTANT_STATUE : STATUE;
    for (const column of [9, 13]) {
      const cx = center(column);
      // The two gaps between the ears reveal the hat behind the statue.
      span(cx - 5, top, 2, 1, true);
      span(cx - 2, top, 4, 1, true);
      span(cx + 3, top, 2, 1, true);
      modelRow(cx - 4, top + 1, 2);
      span(cx - 2, top + 1, 4);
      modelRow(cx + 4, top + 1, 2);
      profile.forEach((w, i) => modelRow(cx, top + 2 + i, w));
      const base = top + 2 + profile.length;
      modelRow(cx, base, 9, 13);
      // The pedestal lip projects one pixel farther to the right.
      span(cx - 8, base + 13, 1, 1, true);
      span(cx - 7, base + 13, 15);
      span(cx + 8, base + 13, 1, 1, true);
      modelRow(cx, base + 14, 7);
      modelRow(cx, base + 15, 9, 9);
    }
  }
  if (sy === 7 || sy === 8) {
    const top = sy === 8 ? 92 : 105;
    span(center(16) - 3, top, 54, 1, true);
    [4, 4, 5, 6, 7, 8].forEach((w, i) => modelRow(center(16) + 24, top + i + 1, 24 + w, i === 5 ? 12 : 1));
  }
  if (sx <= 3 && (sy === 9 || sy === 10)) {
    const top = sy === 10 ? 85 : 98;
    for (let i = 0; i < 23; i++) {
      const edge = i >= 16 ? 16 : Math.round(1.55*i) - 7;
      span(center(1) - 8, top + i, edge + 8);
    }
  }
  ctx.restore();
  return ctx.canvas;
}

export function drawLeagueRoom(ctx, graphics, sprites, room, state, now) {
  const { x, y, frame } = cameraPose(state.actor, now);
  rect(ctx, "#000", 0,0,256,192);
  const sample = drawView(ctx, graphics, room, x, y);
  const ambient = graphics["ambient." + room.land];
  if (ambient && x === room.spawn[0] && Number.isInteger(y)) {
    const cycle = room.land === 262 || room.land === 208 ? 14 : 12;
    const slot = Math.floor(now / (FRAME_MS*4)) % cycle;
    ctx.drawImage(ambient, slot*256,(y-3)*192,256,192,0,0,256,192);
  }
  const player = () => {
    // The raised entrance rail passes in front of the player's feet.
    const height = room.stage < 4 ? Math.max(0, Math.min(32, Math.round(23+(10-y)*14))) : 32;
    const left = room.position ? 113 : 112;
    const image = sprites.walker("leaguePlayer", state.actor.facing, frame);
    const walker = room.land === 208 && sample ? lobbyWalker(image, sample) : image;
    ctx.drawImage(walker,0,0,32,height,left,69,32,height);
  };
  if (!room.position) return player();

  // The DS camera looks down at an angle. Distant rows converge toward X=128.
  const dz = trainer.y - y;
  const perspective = 1 / (1 - .011 * dz);
  const tx = Math.round(128 + (trainer.x-x) * 16 * perspective);
  const ty = Math.round(99 + dz * 13.7 * perspective);
  const size = Math.round(32 * perspective);
  if (dz > 0) player();
  oval(ctx, "#10203866", tx-9, ty-4, 18, 7);
  ctx.drawImage(sprites.walker(room.actor,state.trainerFacing,0), tx-Math.floor(size/2),ty-size+2,size,size);
  if (dz <= 0) player();
}

export function drawLift(ctx, graphics, transit, age) {
  const { frames } = LIFTS[transit.id];
  if (age < 12) {
    ctx.putImageData(transit.last, 0, 0);
    fadeBand(ctx, 0, 192, Math.floor(age / 2) * 3, false);
    return;
  }
  const f = Math.floor((age-12)/2);
  if (f*2 >= frames) return rect(ctx,"#000",0,0,256,192);
  ctx.drawImage(graphics["lift."+transit.id], f%15*256, Math.floor(f/15)*192, 256,192,0,0,256,192);
  if (f < 6) fadeBand(ctx,0,192,16 - f*3,false);
}

// Timings relative to the start of the CPUK VS cue, measured at 59.826 Hz.
// Elite Four uses a 32-task hold. The Champion's hold lasts only nine tasks.
export function vsLength(stage) {
  return stage === 4 ? 308 : 348;
}

export function drawVersus(ctx, graphics, stage, f, name, print, portrait = stage) {
  const end = vsLength(stage);
  if (f >= end-72) {
    atlasFrame(ctx, graphics["vs.wipe"], Math.floor((f-end+72)/2), 0,0,256,192);
    return;
  }
  // The second flash reveals the faces. The banners remain lit while the
  // underlying field darkens in two separate DS blending operations.
  f -= f%2;
  const panEnd = stage === 4 ? 150 : 196;
  if (f >= panEnd+34) return rect(ctx,"#fff",0,0,256,192);
  if (f < 14) return;
  if (f < 18) return fadeBand(ctx,0,192,f === 14 ? 5 : 10,true);
  if (f < 24 || (f >= 116 && f < 122)) return rect(ctx,"#fff",0,0,256,192);
  fadeBand(ctx,0,192,12,false,false);
  if (f < 28) return fadeBand(ctx,0,192,f === 24 ? 11 : 6,true);
  if (f < 40) return;
  if (f >= 122) {
    const darkness = f >= 166 ? 9 : f >= 156 ? 7 : f >= 150 ? 6 : f >= 142 ? 5 : f >= 134 ? 4 : 1;
    fadeBand(ctx,0,192,darkness,false,false);
  }
  const elapsed = f-panEnd;
  const pan = Math.max(0, (elapsed-20)/14);
  const slide = Math.round(192*pan**1.45);
  const shake = (elapsed+8*8+2)%8 < 4;
  const drift = elapsed > 0 ? (shake ? 2 : -1) : elapsed > -40 && shake ? 1 : 0;
  const off = [124,74,37,13,0][Math.min(4,(f-40)/2)] + slide;
  const dy = drift+slide;
  if (elapsed >= 4) fadeBand(ctx,0,192,Math.min(15,4+Math.max(0, (elapsed-12)/2)),true);
  const ribbon = graphics["vs.ribbon."+stage];
  const step = Math.max(0, (f-116)/2);
  ctx.drawImage(ribbon,(step%12)*192,0,192,80,-off-drift-24,56-dy,192,80);
  ctx.drawImage(ribbon,(step%11+12)*192,0,192,80,off+drift+88,56+dy,192,80);
  ctx.save();
  if (f<116) ctx.filter = "brightness(12%)";
  ctx.drawImage(graphics["vs.player"], -8-off-drift,52-dy);
  ctx.drawImage(graphics["vs.leader."+portrait],152+off+drift,60+dy);
  ctx.restore();
  if (f >= 42 && f < panEnd+32) {
    const size = Math.round(128 + 96*Math.max(0,1-(f-42)/22));
    const outline = f < 54 ? 128 : 0;
    ctx.drawImage(graphics["vs.mark"],outline,0,128,80,128-size/2,96-size*5/16,size,size*5/8);
    if (elapsed <= 0) print(ctx,name,168,104,84);
  }
  if (f >= 42 && f < 114) atlasFrame(ctx,graphics["vs.sparks"],(f-42)/2,0,0,256,192);
  const white = [5,10,16,16,16,14,11,8,6,3][(f-112)/2];
  if (white) fadeBand(ctx,0,192,white,true);
  if (pan > .75) fadeBand(ctx,0,192,Math.round(64*(pan-.75)),true);
}

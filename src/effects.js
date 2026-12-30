import { clamp, poseAt } from "./battleTiming.js";
import data from "./battle-assets.json" with { type: "json" };
import { picture, rect } from "./pixel.js";
import { studentEffects, drawStudentMove } from "./studentEffects.js";

const PI = Math.PI;
const TAU = PI * 2;

// The DS blends in five-bit color, then the capture expands green to six bits.
export function fadeChannel(value, amount, lighten, green, field = false) {
  const level = Math.round(value * 31 / 255);
  const result = Math.floor((level * (16 - amount) + (lighten ? 31 * amount : field ? 15 : 0)) / 16);
  return green ? Math.floor((result * 2 + Number(result >= 16)) * 255 / 63) : Math.floor(result * 255 / 31);
}

export function fadeBand(ctx, y, height, amount, lighten, field = height === 192) {
  const image = ctx.getImageData(0, y, 256, height);
  const pixels = image.data;
  for (let i = 0; i < pixels.length; i += 4) {
    pixels[i] = fadeChannel(pixels[i], amount, lighten, false, field);
    pixels[i+1] = fadeChannel(pixels[i+1], amount, lighten, true, field);
    pixels[i+2] = fadeChannel(pixels[i+2], amount, lighten, false, field);
  }
  ctx.putImageData(image, 0, y);
}

export function atlasFrame(ctx, sheet, index, x, y, w, h) {
  if (index < 0 || !sheet) return;
  ctx.drawImage(sheet, index%6*w, Math.floor(index/6)*h, w,h, x,y,w,h);
}

export function encounter(ctx, graphics, frame) {
  if (frame < 30) return;
  if (frame >= 110) {
    rect(ctx, "#000", 0, 0, 256, 192);
    if (frame >= 163) atlasFrame(ctx,graphics.burst,Math.floor((frame-163)/2),0,0,256,192);
    return;
  }
  if (frame < 70) {
    const amount = [5,10,16,16,16,11,6,0,0,0][Math.floor((frame-30)%20/2)];
    if (amount === 16) rect(ctx, "#000", 0, 0, 256, 192);
    else if (amount) fadeBand(ctx, 0, 192, amount, false);
    return;
  }
  const t = clamp(Math.floor((frame - 72) / 2) / 10);
  if (graphics.spin) {
    atlasFrame(ctx, graphics.spin, Math.min(11,Math.floor((frame-70)/2)), 63,31,130,130);
  } else if (graphics.encounter) {
    ctx.save();
    ctx.translate(128, 96);
    ctx.rotate(t * TAU);
    ctx.scale(.01 + .99 * t*t, .01 + .99 * t*t);
    ctx.drawImage(graphics.encounter, -64, -64);
    ctx.restore();
  }
  const step = Math.floor((frame-96)/2);
  if (step <= 0) return;
  const dx = [0,16,42,79,127,186,255][step];
  const snapshot = picture(256, 192, pen => pen.drawImage(ctx.canvas, 0, 0));
  rect(ctx, "#000", 0, 0, 256, 192);
  for (const sign of [-1, 1]) {
    const y = sign < 0 ? 0 : 96;
    ctx.drawImage(snapshot, 0, y, 256, 96, dx*sign, y, 256, 96);
  }
}

export function motion(move, attacker, f) {
  const pose = { x: 0, y: 0, flash: 0, tint: "#fff" };
  if (!move || f < 0) return pose;
  const custom = studentEffects[move];
  if (custom) {
    if (attacker && f < 10) {
      pose.y = -Math.round(4 * Math.sin(f * PI/10));
      pose.flash = .35 * Math.sin(f * PI/10);
    } else if (!attacker && !custom.self && f >= custom.impact && f < custom.impact + 8) {
      pose.x = f % 4 < 2 ? 3 : -3;
    }
    return pose;
  }
  if (attacker) {
    if (move === "tackle") {
      const t = clamp(Math.min((f+1)/2, (5-f)/2));
      pose.x = Math.round(14*t);
      pose.y = Math.round(-8*t);
    }
    if (move === "struggle" && f < 15) pose.x = Math.round(5 * Math.sin(f*1.6));
    if (move === "spark" && f < 26) {
      pose.flash = .55 * Math.sin(f * PI/16);
      pose.tint = "#ffff63";
    }
    return pose;
  }
  const start = { razor: 25, ember: 9, wing: 0, tackle: 6, scratch: 0, spark: 26, struggle: 15 }[move];
  const time = f - start;
  if (time >= 0 && time < (move === "spark" ? 16 : 10)) {
    pose.x = (move === "wing" ? 4 : 2) * (time % 4 < 2 ? 1 : -1);
    if (move === "ember" || move === "spark") {
      pose.tint = move === "spark" ? "#ffff63" : "#ff5200";
      pose.flash = .66 * Math.sin(time * PI / 10);
    }
  }
  return pose;
}

export function makeEffects(ctx, graphics) {
  const colors = new Map();
  function tinted(image, color) {
    if (!color) return image;
    if (!colors.has(image)) colors.set(image, new Map());
    const variants = colors.get(image);
    if (!variants.has(color)) variants.set(color, picture(image.width, image.height, pen => {
      pen.drawImage(image, 0, 0);
      pen.globalCompositeOperation = "source-in";
      rect(pen, color, 0, 0, image.width, image.height);
    }));
    return variants.get(color);
  }

  function particle(key, x, y, w, h, angle = 0, color, opacity = 1) {
    const source = graphics["fx." + key];
    if (!source || opacity <= 0 || w <= 0 || h <= 0) return;
    ctx.save();
    ctx.translate(Math.round(x), Math.round(y));
    ctx.rotate(angle);
    ctx.globalAlpha = clamp(opacity);
    ctx.drawImage(tinted(source, color), -Math.round(w/2), -Math.round(h/2), Math.round(w), Math.round(h));
    ctx.restore();
  }

  function burst(key, x, y, f, color, size = 46) {
    if (f < 0 || f > 12) return;
    const span = size * (.4 + .6 * clamp(f / 3)) * clamp((13 - f) / 6);
    // The hardware mirrors a single quadrant of the contact texture.
    for (let i = 0; i < 4; i++) {
      const a = i * PI / 2;
      const r = span / 4;
      particle(key, x+r*(Math.sin(a)-Math.cos(a)), y-r*(Math.cos(a)+Math.sin(a)), span/2, span/2, a, color);
    }
  }

  function release(x, y, f) {
    if (f < 0 || f > 23) return;
    const t = f / 23;
    for (let i = 0; i < 12; i++) {
      const a = i * TAU / 12;
      const r = (36 + i%3*9) * Math.sqrt(t);
      const dx = r * Math.sin(a), dy = -r * Math.cos(a);
      particle("release2", x+dx*.72, y+dy*.72, 5, r, a, "#ffef9c", 1-t);
      particle("release1", x+dx, y+dy, 14-t*10, 14-t*10, 0, i%2 ? "#ffbd52" : "#fff", 1-t*t);
    }
    particle("release1", x, y, 98-88*t, 98-88*t, 0, "#fff", 1-t*2);
  }

  function ball(side, plan, f) {
    if (f < plan.launch || f > plan.open + 6 || !graphics.ball) return;
    const self = side === "player";
    const t = clamp((f-plan.launch) / (plan.open-plan.launch));
    const x = self ? -10 + t*74 : 254 - t*62;
    const y = self ? 100 - Math.sin(t*PI)*60 : 49 + 11*t - Math.sin(t*PI)*35;
    const tile = f >= plan.open ? (f > plan.open + 3 ? 9 : 8) : poseAt(data.ball, f-plan.launch)[0];
    ctx.drawImage(graphics.ball, tile*16, 0, 16, 16, Math.round(x)-8, Math.round(y)-8, 16, 16);
  }

  function move(name, side, f) {
    if (f < 0 || !name) return;
    const self = side === "player";
    const [ax,ay,x,y] = self ? [64,108,192,64] : [192,64,64,108];
    const dir = self ? 1 : -1;
    if (studentEffects[name]) return drawStudentMove(ctx, name, f, ax, ay, x, y, particle, burst);
    if (name === "scratch") {
      particle("scratch1", x, y, 58, 64, dir*.36, f < 6 ? "#fff78c" : "#fff", clamp((14-f)/5));
    } else if (name === "wing") {
      burst("wing1", x, y, f, "#ffffbd", 58);
      for (let i = 0; i < 9; i++) {
        const t = (f-i%3)/37;
        if (t < 0) continue;
        const a = TAU*i/9;
        particle("wing0", x+Math.cos(a)*48*Math.sqrt(t)+Math.sin(12*t+i)*6,
          y+Math.sin(a)*36*Math.sqrt(t)+26*t*t, 22, 22, a+t*4, null, clamp(4-4*t));
      }
    } else if (name === "tackle" || name === "struggle") {
      const t = f - (name === "tackle" ? 6 : 15);
      burst(name === "tackle" ? "tackle2" : "struggle0", x, y, t, "#ffb529", 62);
      burst(name === "tackle" ? "tackle1" : "struggle0", x, y, t-1, "#fff", 38);
      if (name === "tackle" && t > 0) {
        for (let i = 0; i < 8; i++) {
          const a = TAU*i/8;
          particle("tackle0", x+Math.cos(a)*t*2.5, y+Math.sin(a)*t*2.5, 13, 10, a, "#ffbd21", 1-t/19);
        }
      }
    } else if (name === "ember") {
      for (let i = 0; i < 8; i++) {
        const age = f-i;
        if (age < 0 || age > 21) continue;
        const t = clamp(age/10);
        const px = ax+(x-ax)*t+Math.sin(i*5)*age*.9;
        const py = ay+(y-ay)*t-9*Math.sin(t*PI)+Math.cos(i*5)*age*.9-2*Math.max(age-10,0);
        const a = dir*1.15*(1-t);
        for (const sign of [-1,1]) {
          ctx.save();
          ctx.translate(Math.round(px),Math.round(py));
          ctx.rotate(a);
          ctx.scale(sign,1);
          particle("ember0",-6,0,12,28,0,"#ff3900",clamp((21-age)/6));
          particle("ember0",-4,2,8,18,0,"#ffdf32",clamp((21-age)/6));
          ctx.restore();
        }
      }
    } else if (name === "razor") {
      particle("razor2",ax,ay,56,52,f*.35,"#dfff94",Math.sin(PI*clamp(f/18)));
      for (let i = 0; i < 10; i++) {
        const age = f - i*1.6;
        if (age < 0 || age >= 35) continue;
        const t = clamp((age-15)/10);
        const a = i*TAU/10 + age*.16;
        const r = (1-t)*32 + Math.max(0,age-25)*3;
        particle("razor"+(i%2), ax+(x-ax)*t+Math.cos(a)*r,
          ay+(y-ay)*t+Math.sin(a)*r*.66-12*Math.sin(t*PI),
          25,25,a+dir*age*.4,null,clamp((35-age)/8));
      }
      if (f >= 25) particle("razor2", x, y, 54, 56, f*.58, "#efffce", clamp((45-f)/10));
    } else if (name === "spark") {
      const impact = f >= 26;
      const cx = impact ? x : ax, cy = impact ? y : ay;
      for (let i = 0; i < 7; i++) {
        const a = TAU*(i/7+Math.floor(f/3)*.17);
        particle("spark"+(3+i%2), cx+Math.sin(a)*26, cy+Math.cos(a)*26, 32,44, -a,
          (i+f)%3 ? "#ffe710" : "#fff", clamp((45-f)/8));
      }
      burst("spark1", x, y, f-26, "#ffde21", 70);
      burst("spark2", x, y, f-27, "#fff", 46);
    }
  }
  return { move, release, ball, tinted };
}

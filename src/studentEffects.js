import { oval, rect } from "./pixel.js";

// Cue times and motion are measured in half-rate animation ticks.
export const studentEffects = {
  allNighter: { duration: 26, cues: [[2, "spark0"]], self: true },
  nap: { duration: 30, cues: [[3, "heal"]], self: true },
  typhoon: { duration: 36, impact: 15, cues: [[1, "wing0"]] },
  airRaid: { duration: 32, impact: 16, cues: [[3, "throw"], [14, "ember0"]] },
  superiority: { duration: 27, impact: 13, cues: [[2, "stock"], [13, "scratch0"]] },
  quiz: { duration: 32, impact: 14, cues: [[3, "cursor"], [11, "spark1"]] },
  standingWave: { duration: 34, impact: 16, cues: [[2, "spark0"], [16, "spark1"]] },
  diluteAcid: { duration: 31, impact: 15, cues: [[4, "ember0"]] },
  distilledWater: { duration: 30, impact: 13, cues: [[5, "heal"]] },
  rejection: { duration: 29, impact: 13, cues: [[4, "throw"], [13, "tackle0"]] },
  stress: { duration: 32, impact: 10, cues: [[1, "struggle0"], [12, "spark1"]] },
  tears: { duration: 30, impact: 12, cues: [[3, "wing0"]] },
};

export function drawStudentMove(ctx, name, f, ax, ay, x, y, particle, burst) {
  const { duration, impact } = studentEffects[name];
  if (f >= duration) return;
  const t = f / duration;
  const hit = f - impact;
  const fade = Math.min(1, (duration-f)/6);
  const { sin, cos, round, PI } = Math;
  const white = "#fffde9", yellow = "#ffe044", purple = "#bd73ff", red = "#f43446", water = "#56daff";
  function point(color, px, py, w = 2, h = w) {
    rect(ctx, color, round(px), round(py), w, h);
  }
  function drop(px, py, c, r) {
    oval(ctx, c, round(px-r), round(py-r), r*2, r*2);
    point(white, px-r/2, py-r/2, 1);
  }
  ctx.save();
  ctx.globalAlpha = fade;
  if (name === "nap" || name === "allNighter") {
    const sleep = name === "nap";
    for (let i = 0; i < (sleep ? 3 : 12); i++) {
      const h = (f-i*(sleep ? 6 : 2));
      if (h < 0) continue;
      const px = ax + (sleep ? 16+sin(h*.3)*4 : sin(i*4)*24);
      const py = ay + (sleep ? -6-h*1.6 : 23-h*2);
      if (sleep) {
        for (const c of [0,1]) {
          const color = c ? white : "#333a82";
          for (let j=0;j<7;j++) point(color, px+6-j, py+j-c, 2);
          for (const r of [0,6]) point(color, px, py+r-c, 8, 2);
        }
      } else {
        point(i%2 ? red : yellow, px, py, 3, 12);
        point(white, px, py, 2, 5);
      }
    }
  } else if (name === "typhoon") {
    const progress = Math.min(1,f/15);
    for (let i=0;i<20;i++) {
      const a = i*2.4+f*.55;
      const r = 13+i;
      particle("wing0", ax+(x-ax)*progress+cos(a)*r, ay+(y-ay)*progress+sin(a)*8+24-i*3,
        22, 12, a, i%3 ? white : water, fade);
    }
    burst("wing1", x, y, hit, white);
  } else if (name === "airRaid") {
    for (let i=-1;i<=1;i++) {
      const age = hit - (i+1)*3, px = x+i*17;
      if (age < 0) {
        const py = y+age*5;
        drop(px,py,"#292841",6);
        point(yellow,px,py-11,3,5);
      } else burst("tackle1", px, y, age, i ? "#ff6321" : yellow, 54);
    }
  } else if (name === "standingWave") {
    const color = purple;
    for (let i=0;i<12;i++) {
      const r = (f*3+i*7)%30;
      if (hit<0) point(color, ax+sin(i*4)*r, ay+cos(i*4)*r, 4);
    }
    for (let i=0;i<=64;i++) {
      const p = i/64;
      if (p > (f-impact+9)/9 || hit > 8+p*7) continue;
      const px = ax+(x-ax)*p, py = ay+(y-ay)*p;
      const h = sin(p*PI*6)*sin(f*.5)*15;
      point(purple,px,py+h,4);
      point(white,px,py-h,3);
    }
    burst("spark2", x, y, hit, color, 68);
  } else if (["distilledWater", "tears", "diluteAcid"].includes(name)) {
    for (let i=0;i<18;i++) {
      const u = Math.min(1, Math.max(0,(f-i%10)/15));
      const dx = sin(i*2.3)*20;
      if (name === "diluteAcid") {
        drop(ax+(x-ax)*u+dx*u, ay+(y-ay)*u-36*sin(u*PI)+cos(i)*8, i%2 ? purple : "#a3ef5b", 4);
      } else {
        const both = name === "distilledWater" && i%2;
        const h = (f*4+i*23)%72;
        drop((both ? ax : x)+dx, (both ? ay : y)-48+h, water, 3);
      }
    }
    burst("wing1",x,y,hit,white);
  } else if (name === "rejection") {
    const r = 19+Math.max(0,-hit)*2;
    for (let i=-r;i<=r;i++) for (const sign of [-1,1]) {
      point("#9e1134",x+i-3,y+sign*i-3,8);
      point(red,x+i-2,y+sign*i-2,6);
    }
    burst("tackle2",x,y,hit,yellow);
  } else if (name === "superiority") {
    for (let i=0;i<8;i++) {
      const h = Math.min(1,f/13);
      const a = i*PI/4+f*.3;
      particle("release1",ax+(x-ax)*h+cos(a)*24,ay+(y-ay)*h+sin(a)*18,16,16,a,yellow,fade);
    }
    burst("spark1",x,y,hit,yellow);
  } else {
    const quiz = name === "quiz";
    for (let i=0;i<4;i++) {
      const a = i*PI/2+t*9;
      const px = x+cos(a)*26, py = y-30+sin(a)*9;
      if (quiz) {
        point(yellow,px,py,9,3);
        point(yellow,px+6,py,3,7);
        point(yellow,px+3,py+5,3,5);
        point(white,px+3,py+12,3);
      } else particle("spark3", px, py+22, 24, 34, a, i%2 ? red : purple, fade);
    }
  }
  ctx.restore();
}

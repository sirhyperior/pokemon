// Native-grid sprite source. All dimensions and poses below use 80px battle cells.
import { mkdir, writeFile } from "node:fs/promises";
import { crc32, deflateSync } from "node:zlib";
import { oval, polygon } from "../src/pixel.js";

const root = "public/assets/custom";
const ink = "211c36", white = "fffdf1", ice = "c3dcef", blue = "788cb1";
const gold = "ffc037", lemon = "fff497", bronze = "b95822", red = "de374c", ruby = "8a2442";
const navy = "333154", slate = "585684", lilac = "928abb";
let grid, flip;

function paint(color, x, y) {
  if (x >= 0 && y >= 0 && x < 80 && y < 80) grid[y][flip ? 79-x : x] = color;
}
const pen = {
  fillRect(x, y, width, height) {
    for (let j = y; j < y+height; j++) for (let i = x; i < x+width; i++) paint(this.fillStyle, i, j);
  },
};
function path(c, ...points) {
  const pairs = [];
  for (let i = 0; i < points.length; i += 2) pairs.push(points.slice(i, i+2));
  polygon(pen, c, pairs);
}
function dot(c, x, y, w = 1, h = w) {
  pen.fillStyle = c;
  pen.fillRect(x, y, w, h);
}
function ball(c, x, y, rx, ry = rx) {
  oval(pen, c, x-rx, y-ry, rx*2, ry*2);
}
function gem(x, y, c, light, r) {
  ball(ink, x, y, r+1);
  ball(c, x, y, r);
  ball(light, x-1, y-1, r-2);
  dot(white, x-2, y-2, 2);
}
function star(x, y, color) {
  path(color, x,y-5, x+1,y-1, x+5,y, x+1,y+1, x,y+5, x-1,y+1, x-5,y, x-1,y-1);
}

function buksuri(back, pose) {
  const snow = "ffffff", pale = "e4f4ff", shade = "abc5e1", edge = "61779d";
  const honey = "ffdf31", feather = "ea8549", down = "ffb56b";
  const lift = pose ? 15 : 0;
  // Wings flare from the shoulders. Keep both cuffs above the orange primaries.
  for (const s of [1,-1]) {
    const wing = (color,...args) => path(color, ...args.map((v,i) => i%2 ? v : 40+s*v));
    wing(bronze, 21,55-lift, 29,52-lift, 35,50-lift, 33,55-lift, 38,56-lift, 37,59-lift,
      34,60-lift, 34,63-lift, 31,64-lift, 28,62-lift, 28,66-lift, 25,66-lift, 20,61-lift);
    wing(feather, 21,56-lift, 34,51-lift, 31,55-lift, 37,57-lift, 35,59-lift, 29,57-lift,
      33,62-lift, 31,63-lift, 25,59-lift, 27,65-lift, 23,62-lift);
    wing(down, 23,55-lift, 33,52-lift, 29,55-lift, 34,57-lift, 30,58-lift, 23,57-lift);
    wing(edge, 9,39, 17,42, 30,52-lift, 23,61-lift, 12,58, 9,55);
    wing(shade, 9,40, 17,43, 29,52-lift, 23,60-lift, 12,57);
    wing(pale, 12,41, 17,43, 28,52-lift, 23,57-lift, 15,54);
    wing(snow, 11,41, 15,42, 26,51-lift, 22,54-lift, 13,51);
  }
  for (const x of [32,46]) {
    dot(navy,x-4,63,8,11);
    ball(bronze,x,74,5,4);
    ball(honey,x,74,4,3);
    for (const ox of [-2,1]) dot(ink,x+ox,74,2,3);
  }
  path(edge, 29,38, 51,38, 59,68, 55,71, 43,71, 39,64, 35,71, 21,70, 20,66);
  path(shade, 30,39, 50,39, 58,67, 55,70, 43,70, 39,63, 34,70, 21,69);
  path(pale, 30,39, 48,40, 54,66, 43,68, 39,61, 34,68, 22,67);
  path(snow, 28,43, 39,42, 33,66, 22,66);
  if (!back) {
    path(navy, 33,42, 43,42, 42,68, 34,69);
    path("6bb9d3", 30,43, 45,43, 42,61, 32,61);
    path(ice, 30,42, 45,43, 40,57, 31,54);
    path(white, 29,41, 38,44, 31,51, 34,53, 30,62, 28,49);
    path(snow, 38,44, 45,42, 48,50, 44,50, 46,53, 41,63);
    path(ink, 33,45, 41,45, 38,51, 40,60, 36,64, 32,61, 35,50);
    path(ruby, 34,46, 40,46, 37,51, 39,60, 36,63, 33,60, 36,50);
    for (const [x,y] of [[34,48],[35,54],[33,60]]) path(gold,x,y, x+5,y-3, x+5,y, x,y+3);
    path(bronze, 46,51, 53,50, 53,56, 50,59, 46,57);
    path(ruby, 47,52, 52,51, 52,56, 50,58, 47,56);
    dot(gold,48,53,3,1); dot(gold,49,55,2,1);
  } else {
    path(snow, 28,43, 47,42, 52,65, 24,66);
    path(shade, 39,46, 41,46, 40,67);
    path(edge, 26,56, 52,57, 52,60, 26,59);
    dot(ice,27,56,24,2);
    path(white, 34,66, 48,65, 45,72, 41,70, 37,73);
  }
  // Rounded crown with a white topknot and layered cheek feathers.
  ball(edge,39,27,22,17);
  ball(shade,39,27,21,16);
  ball(pale,37,26,20,16);
  ball(snow,35,25,18,15);
  path(edge, 17,27, 13,36, 20,36, 16,42, 28,41, 28,44, 47,45, 59,43, 56,37, 64,37, 59,28);
  path(shade, 18,27, 15,35, 22,35, 18,41, 30,39, 29,43, 49,44, 57,42, 54,36, 62,36, 58,26);
  path(pale, 18,23, 15,35, 24,34, 20,40, 32,39, 30,42, 48,43, 54,40, 51,34, 59,35, 54,23);
  path(snow, 20,20, 16,34, 24,33, 21,39, 32,37, 32,41, 47,40, 50,32, 56,33, 50,22);
  ball(ice,40,9,6,5); ball(snow,39,8,5,5);
  path(snow,35,9, 40,2, 39,6, 43,4, 43,10);
  if (back) {
    path(ice, 50,18, 52,27, 48,34, 52,33, 47,39, 36,40, 46,37, 43,36);
    return;
  }
  for (const [x,r] of [[25,4],[43,5]]) {
    ball(ice,x,22,r-1,2);
    ball(ink,x,29,r,5);
    ball(navy,x,31,r-1,2);
    dot(snow,x-2,26,2); dot(ice,x+1,31);
  }
  path(bronze, 26,35, 31,30, 35,30, 40,35, 33,40);
  path(gold, 26,35, 32,31, 35,31, 39,35, 33,39);
  path(honey, 26,35, 32,31, 35,31, 38,34, 32,37);
  dot(lemon,31,32,3,1);
  if (pose) path(bronze, 29,36, 37,36, 33,39);
}

function runnerUp(back, pose) {
  // Human challenger in a double-breasted uniform with a silver number-two pin.
  const skin = "ffd49e", shadow = "d88468", dark = "382132", hair = "342639";
  const fringe = "694359", shine = "a66768", collar = "fbefda";
  for (const s of [-1,1]) {
    const x = 40 + 12*s;
    path(ink, 29,45, 52,45, x+5,68, x+3,73, x-5,73, x-6,63, 40,55);
    path(navy, 30,47, 50,46, x+4,68, x+3,72, x-4,72, x-5,63, 40,53);
    path(slate, 40,49, 40+s*8,48, x+2,61, x-3,58, x,63, 40,53);
    path(ink, x-5,69, x+4,69, x+6,75, x+4,77, x-10,77, x-9,73);
    path("674252", x-4,70, x+3,70, x+5,74, x-8,75, x-5,73);
    dot(ice,x-7,74,4,1);
  }
  path(ink, 27,27, 40,23, 54,28, 58,38, 54,42, 52,38, 55,53, 42,52, 38,49, 32,53, 24,51, 29,36);
  path(navy, 28,28, 40,24, 53,29, 57,38, 53,40, 50,35, 53,51, 41,50, 38,46, 32,51, 26,50, 30,35);
  path(slate, 30,28, 49,27, 54,32, 46,30, 41,42, 48,44, 39,44, 33,49, 28,48);
  path(ink, 31,25, 45,25, 37,46);
  path(collar, 32,26, 44,26, 37,41);
  path(ruby, 34,28, 40,28, 38,32, 39,38, 37,42, 35,36, 36,32);
  dot(red,36,30,2,4);
  for (const y of [40,45]) for (const x of [33,42]) dot(gold,x,y,2);
  // Folded exam papers under his far arm.
  path(ink, 48,32, 63,30, 66,49, 51,54);
  path(ruby, 49,33, 62,31, 65,48, 52,52);
  path(white, 50,34, 62,32, 64,45, 53,49);
  for (let i = 0; i < 3; i++) dot(blue,54,36+3*i,7,1);
  path(ink, 57,40, 62,39, 62,46, 55,50, 48,47, 48,43);
  path(slate, 58,41, 61,41, 60,45, 54,49, 51,44);
  ball(shadow,49,45,5,3); dot(skin,45,43,6,3);
  if (back) {
    path(ink, 26,29, 49,26, 51,49, 26,52);
    path(navy, 28,30, 48,27, 49,48, 27,50);
    path(slate, 29,30, 49,27, 46,33, 38,34, 34,45);
    path(ruby, 27,47, 48,28, 51,32, 30,51);
    dot(gold,36,40,5,2);
  } else {
    gem(46,35,blue,white,5);
    dot(ink,44,32,4,1); dot(ink,47,33,1,2);
    dot(ink,44,35,4,1); dot(ink,44,36,1,2); dot(ink,44,38,4,1);
  }
  // Hair, ears and glasses in a three-quarter view.
  ball(ink,36,15,14,13); ball(hair,36,15,13,12);
  if (!back) {
    path(dark, 24,12, 45,10, 44,21, 37,28, 31,28, 24,23);
    path(shadow, 25,13, 44,11, 42,21, 36,27, 31,27, 25,22);
    path(skin, 25,15, 41,12, 40,21, 34,26, 31,26, 25,22);
    ball(shadow,44,19,3,4); dot(skin,43,17,3,3);
    dot(dark,31,23,5,1);
    for (const [x,w] of [[23,8],[33,10]]) {
      dot(ink,x,15,w,6); dot(ice,x+1,16,w-2,4);
      dot(navy,x+3,16,2,4); dot(white,x+1,16,2,2);
    }
    dot(ink,30,16,4,1);
  }
  path(ink, 24,20, 20,14, 23,11, 18,12, 24,7, 22,4, 31,5, 37,1, 44,4, 50,3, 48,9, 54,12, 50,14, 52,22, 48,20, 47,26, 42,22, 43,13, 35,16, 37,11, 27,16, 29,11);
  path(hair, 24,17, 22,14, 26,9, 22,10, 28,7, 25,5, 32,6, 37,2, 44,5, 49,4, 46,10, 52,12, 48,14, 50,20, 47,18, 46,24, 44,21, 45,11, 37,14, 40,9, 29,14, 32,10);
  path(fringe, 22,12, 33,5, 30,9, 38,4, 45,6, 40,8, 29,10, 32,8);
  dot(shine,31,7,5,1); dot(shine,38,6,3,1);
  if (back) path(fringe, 24,13, 32,10, 29,14, 43,10, 38,15, 32,16, 29,19);
  if (pose) {
    path(ink, 28,28, 23,40, 16,38, 17,23, 24,22, 23,30);
    path(slate, 27,29, 22,39, 17,37, 18,26, 22,26, 22,32);
    dot(white,18,24,5,3);
    path(shadow, 17,24, 17,19, 25,15, 21,20, 25,21, 21,25);
    dot(skin,18,20,4,4); dot(skin,21,18,3,2);
    if (!back) star(26,16,white);
  } else {
    path(ink, 29,27, 23,28, 16,41, 17,50, 23,51, 25,41, 30,36);
    path(slate, 28,28, 24,29, 17,41, 18,49, 22,50, 24,40, 29,35);
    dot(ice,17,46,6,3); ball(ink,19,52,4,5); ball(shadow,19,52,3,4); dot(skin,17,49,4,5);
  }
}

function scienceMonster(back, pose) {
  // A living flask of luminous reagent. Orbital bubbles lift on release.
  const purple = "7d44be", plum = "482375", pink = "ce8ef6";
  const mint = "b6ff8c", green = "44db94", teal = "168485";
  const t = pose ? -5 : 0;
  for (const [x,y,r] of [[13,24+t,5],[23,12-t,3],[62,16+t,6],[73,29+t,3]]) gem(x,y,teal,mint,r);
  for (const [x,y,r] of [[16,62,11],[63,63,11],[27,66,10],[51,66,11],[39,65,10],[10,46+t,8],[68,43+t,8]]) {
    ball(ink,x,y,r,r-1); ball(plum,x,y,r-1,r-2);
    ball(purple,x-1,y-2,r-2,r-4);
    ball(pink,x-3,y-3,3,2);
    if (y<50) gem(x,y,teal,mint,4);
  }
  path(ink, 29,14, 49,14, 49,27, 65,47, 66,59, 57,68, 23,68, 13,61, 13,48, 29,27);
  path(blue, 31,15, 47,15, 47,28, 64,48, 64,58, 56,66, 24,66, 15,60, 15,49, 31,28);
  path(ice, 31,15, 45,15, 45,30, 61,48, 58,58, 18,58, 16,49, 31,28);
  path(white, 32,19, 36,19, 36,29, 20,49, 18,48, 32,29);
  path(teal, 27,36, 40,39+t, 51,34, 62,49, 62,57, 56,64, 23,64, 17,58, 17,49);
  path(green, 27,36, 40,39+t, 51,34, 58,48, 51,59, 31,62, 18,54, 18,48);
  path(mint, 27,35, 40,38+t, 51,33, 54,38, 36,43, 24,40);
  ball(mint,26,51,6,5);
  ball(plum,39,17,15,6); ball(purple,39,14,15,5);
  ball(pink,38,13,13,3); ball(plum,39,13,10,2);
  ball(green,37,12,8,2);
  for (const [x,y,r] of [[32,7,4],[43,5,3],[40,27,3],[34,33,2],[47,60,2]]) gem(x,y,teal,mint,r);
  if (back) {
    for (let i = 0; i < 5; i++) dot(white,39,40+i*4,i%2 ? 6 : 10,2);
    return;
  }
  dot(ink,17,46,43,5);
  for (const [x,r] of [[25,9],[46,11]]) {
    ball(ink,x,47,r,r-1); ball(purple,x,47,r-1,r-2); ball(navy,x,47,r-3,r-3);
    ball(lemon,x-1,47,3,5); dot(ink,x-2,46,2,4); dot(white,x-4,42,3,2);
  }
  path(ink, 27,57, 36,59, 42,57, 38,63, 33,63);
  path(white, 31,58, 34,59, 33,61);
  if (pose) star(51,42,white);
}

function examDemon(back, pose) {
  // A skeletal examiner in torn ceremonial robes, with a split ivory mask.
  const black = "130f23", blood = "65132b", ash = "48385a", bone = "e1cfb1", sand = "a77968";
  const fire = "ff5733", glow = "ffca58";
  const flare = pose ? 6 : 0;
  for (const s of [-1,1]) {
    function fan(c,...points) {
      path(c,...points.map((v,i) => i%2 ? v : 40+s*v));
    }
    fan(black, 3,31, 20,21, 34,12-flare, 39,33, 35,28, 37,43, 28,35, 29,46, 13,38, 9,58);
    fan(blood, 9,30, 32,15-flare, 37,29, 32,25, 35,40, 26,32, 28,41, 14,35);
    fan(red, 13,29, 32,15-flare, 25,24, 32,30, 23,27, 26,36);
    fan(ink, 4,27, 22,21, 32,13-flare, 25,24, 19,26, 24,35, 15,29);
    fan(ash, 10,27, 23,21, 34,12-flare, 25,22, 17,27);
    // Ragged hems and charred ribs.
    fan(black, -1,29, 15,27, 11,45, 19,59, 30,71, 16,67, 20,76, 9,70, 4,77, 1,64);
    fan(navy, 3,38, 12,34, 9,45, 13,56, 25,68, 11,63, 16,72, 7,66);
    fan(ash, 6,43, 10,51, 14,59, 11,57, 17,65, 9,58);
    fan(blood, 1,43, 6,47, 4,53, 9,64, 6,61, 5,71, 1,65);
    fan(black, 8,33, 20,26, 29,35, 26,39, 34,48-flare, 26,56-flare, 17,49-flare, 21,40, 13,37);
    fan(ash, 10,32, 19,28, 28,35, 21,34, 23,39, 16,34);
    fan(sand, 11,32, 22,23, 20,29, 26,27, 21,33);
    fan(bone, 13,31, 21,25, 18,30, 23,29, 20,31);
    fan(blood, 21,39, 24,39, 31,47-flare, 25,52-flare, 20,48-flare);
    for (let i=0;i<3;i++) {
      const x = 22+i*5, y = 47-flare+2*i;
      fan(black, x-2,y, x+3,y, x+5,y+6, x-4,y+13-i*2, x+1,y+5);
      fan(bone, x,y, x+2,y, x+4,y+6, x-2,y+10-i*2, x+2,y+5);
    }
    // Bent horns, with bone tips.
    fan(black, 4,18, 15,10, 17,3, 21,13, 15,23, 8,27);
    fan(blood, 6,19, 16,12, 17,6, 19,13, 13,22, 8,25);
    fan(sand, 9,18, 16,12, 17,6, 18,13, 13,17);
    fan(white, 14,14, 17,6, 17,12);
    fan(red, 9,20, 16,16, 12,21);
  }
  path(black, 24,19, 38,8, 53,18, 49,34, 39,45, 29,35);
  path(ash, 25,20, 38,9, 50,18, 47,26, 38,39, 29,32);
  if (back) {
    path(navy, 25,21, 38,10, 52,19, 46,30, 53,40, 40,37, 27,44, 31,29);
    path(ash, 29,20, 38,12, 35,23, 40,36, 33,29);
    path(blood, 25,31, 40,38, 55,31, 47,47, 40,53, 32,46);
    path(red, 27,33, 40,38, 54,33, 47,41, 40,40, 35,45);
    dot(gold,39,41,2,7);
    return;
  }
  path(black, 28,19, 36,14, 48,18, 49,30, 38,42, 28,31);
  path(sand, 26,19, 36,14, 49,17, 45,25, 47,30, 41,34, 40,28, 33,28, 32,34, 27,28);
  path(bone, 27,19, 35,15, 38,17, 46,18, 39,22, 37,29, 32,24);
  path(black, 27,21, 35,25, 33,29, 28,26);
  path(black, 38,25, 48,20, 45,27, 39,29);
  path(red, 27,23, 34,26, 32,28, 28,26);
  path(red, 38,26, 48,22, 44,27, 40,28);
  dot(glow,31,25,1,2); dot(glow,41,25,2,2);
  path(black, 35,16, 37,19, 35,20, 37,25, 33,20, 36,19);
  path(blood, 30,30, 38,34, 46,29, 42,37+flare, 37,40+flare, 33,36+flare);
  for (const x of [31,34,37,40,43]) {
    const y = 32 - Math.abs(x-37)/3;
    path(bone,x-1,y, x+2,y, x,y+3+x%2);
  }
  path(fire, 35,36+flare, 39,35+flare, 42,34+flare, 38,39+flare);
  // A torn rejection notice hangs from its chain.
  path(sand, 32,44, 46,46, 44,62, 39,57, 36,61, 34,58, 30,60);
  path(bone, 33,45, 45,47, 43,58, 39,55, 36,59, 34,56, 31,58);
  for (let i=0;i<7;i++) {
    dot(ruby,34+i,48+i,2);
    dot(ruby,40-i,48+i,2);
  }
  if (pose) {
    path(fire, 42,26, 56,19, 52,24, 60,22, 54,26);
    dot(lemon,42,25,5,1);
  }
}

// Encode the indexed drawings directly as lossless RGBA scanlines.
function png(width, rows) {
  const word = n => { const b = Buffer.alloc(4); b.writeUInt32BE(n); return b; };
  const chunk = (key, bytes) => {
    const data = Buffer.concat([Buffer.from(key), bytes]);
    return Buffer.concat([word(bytes.length), data, word(crc32(data))]);
  };
  const scanlines = rows.map(row => Buffer.from("00" + row.map(c => c ? c+"ff" : "00000000").join(""), "hex"));
  return Buffer.concat([Buffer.from("89504e470d0a1a0a","hex"),
    chunk("IHDR", Buffer.concat([word(width), word(rows.length), Buffer.from([8,6,0,0,0])])),
    chunk("IDAT", deflateSync(Buffer.concat(scanlines))), chunk("IEND", Buffer.alloc(0))]);
}

function sprite(draw, back, pose) {
  grid = Array.from({length:80}, () => Array(80).fill(null));
  flip = back;
  draw(back, pose);
  const outlined = grid.map((row, y) => row.map((c, x) =>
    c || (row[x-1] || row[x+1] || grid[y-1]?.[x] || grid[y+1]?.[x] ? ink : null)));
  return outlined;
}

function cry(index) {
  const rate = 44100;
  const length = Math.round(rate * [34,26,39,43][index] / 59.826);
  const wav = Buffer.alloc(44 + length*2);
  wav.write("RIFF"); wav.writeUInt32LE(wav.length-8,4); wav.write("WAVEfmt ",8);
  wav.writeUInt32LE(16,16); wav.writeUInt16LE(1,20); wav.writeUInt16LE(1,22);
  wav.writeUInt32LE(rate,24); wav.writeUInt32LE(rate*2,28);
  wav.writeUInt16LE(2,32); wav.writeUInt16LE(16,34); wav.write("data",36);
  wav.writeUInt32LE(length*2,40);
  let phase = 0;
  for (let i=0;i<length;i++) {
    const t = i/length;
    const trill = Math.sin(t*43);
    const hz = [910+630*Math.sin(t*4)+54*trill, 580-360*t+130*Math.sign(trill),
      320+210*trill+220*t, 232-137*t+18*trill][index];
    phase += Math.PI*2*hz/rate;
    const tone = Math.sin(phase+.8*Math.sin(phase*[2,3,.5,1.47][index]))+.38*Math.sin(phase*2.02);
    const volume = Math.min(1,t*50,(1-t)*5)*(.78+.22*Math.sin(t*[16,12,43,65][index]));
    wav.writeInt16LE(Math.round(16500*tone*volume),44+i*2);
  }
  return wav;
}

const graphics = {
  "actor.topStudent": "platinum/actor.topStudent.png",
  "portrait.topStudent": "platinum/portrait.topStudent.png",
  "vs.leader.topStudent": "platinum/vs.leader.topStudent.png",
};
const audio = {};
const preview = Array.from({length:320}, () => []);
for (const [index, draw] of [buksuri, runnerUp, scienceMonster, examDemon].entries()) {
  const id = draw.name;
  const folder = root+"/"+id;
  await mkdir(folder, { recursive: true });
  for (const side of ["front","back"]) {
    const a = sprite(draw, side === "back", false);
    const b = sprite(draw, side === "back", true);
    const sheet = a.map((row,y) => row.concat(b[y]));
    sheet.forEach((row,y) => preview[index*80+y].push(...row));
    await writeFile(folder+"/"+side+".png", png(160,sheet));
    graphics["creature."+id+"."+side] = "custom/"+id+"/"+side+".png";
    if (side === "front") {
      const icons = [a,b].flatMap((frame,i) => Array.from({length:32}, (_,y) =>
        Array.from({length:32}, (_,x) => frame[Math.floor((y+i)*2.5)]?.[Math.floor(x*2.5)])));
      await writeFile(folder+"/icon.png", png(32,icons));
      graphics["icon."+id] = "custom/"+id+"/icon.png";
    }
  }
  await writeFile(folder+"/cry.wav", cry(index));
  audio[id] = "custom/"+id+"/cry.wav";
}
await writeFile(root+"/topStudent.json", JSON.stringify({graphics,audio},null,2)+"\n");
await mkdir("local", { recursive: true });
await writeFile("local/student-sprites.png", png(960,preview.flatMap(row =>
  Array(3).fill(row.flatMap(pixel => Array(3).fill(pixel || "8dbba7"))))));

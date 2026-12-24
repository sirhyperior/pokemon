import { HEIGHT, ROUTE_HEIGHT, ROUTE_WIDTH, route, TILE, WIDTH } from "./data.js";
import { oval, picture, polygon, rect } from "./pixel.js";

const land = { grass: "#90a86d", light: "#9eb47b", stroke: "#798e5d", damp: "#799773", shore: "#9a9d72" };

function seed(x, y) {
  return ((x * 37 + y * 101 + 63) ^ (x * 13 + y * y * 7)) & 255;
}

function reeds(ctx, x, y, color = land.stroke) {
  rect(ctx, color, x, y + 3, 7, 1);
  rect(ctx, color, x + 1, y + 1, 1, 2);
  rect(ctx, color, x + 2, y + 2, 2, 1);
  rect(ctx, color, x + 4, y, 1, 3);
  rect(ctx, color, x + 6, y + 1, 1, 2);
}

function flowers(ctx, x, y, color) {
  for (const [dx, dy] of [[0,3], [4,0], [7,4]]) {
    rect(ctx, "#66825a", x + dx + 1, y + dy + 2, 1, 3);
    rect(ctx, "#a8b47a", x + dx, y + dy + 4, 1, 1);
    rect(ctx, color, x + dx, y + dy + 1, 3, 1);
    rect(ctx, "#eadba2", x + dx + 1, y + dy, 1, 2);
  }
}

function gravel(ctx, x, y, tx, ty) {
  const connected = (dx, dy) => "+=".includes(route[ty + dy]?.[tx + dx] ?? " ");
  const left = connected(-1, 0);
  const right = connected(1, 0);
  const up = connected(0, -1);
  const down = connected(0, 1);
  for (const [inset, color] of ["#8b8859", "#b4a777", "#cbb887"].entries()) {
    const edge = inset + 1;
    const x1 = x + (left ? 0 : edge);
    const y1 = y + (up ? 0 : edge);
    const x2 = x + TILE - (right ? 0 : edge);
    const y2 = y + TILE - (down ? 0 : edge);
    rect(ctx, color, x1, y1, x2 - x1, y2 - y1);
  }
  const detail = seed(tx, ty);
  if (detail % 3 !== 0) {
    rect(ctx, "#af9e71", x + 4 + detail % 6, y + 9, 3, 1);
    rect(ctx, "#ded0a0", x + 5 + detail % 6, y + 8, 2, 1);
  }
  if (detail % 4 === 0) rect(ctx, "#a89a6f", x + 11, y + 12, 2, 1);
}

function water(ctx, x, y, tx, ty) {
  rect(ctx, "#406e72", x, y, TILE, TILE);
  rect(ctx, "#50888a", x, y + 1, TILE, 4);
  rect(ctx, "#477b7d", x, y + 6, TILE, 6);
  const d = seed(tx, ty);
  rect(ctx, "#629994", x + d % 5, y + 2, 6, 1);
  rect(ctx, "#55928f", x + 8, y + 11, 5, 1);
  rect(ctx, "#39656c", x + d % 4, y + 14, 9, 1);
  for (const [side, edge] of [[-1, x], [1, x + 16]]) {
    if (route[ty][tx + side] === "~") continue;
    const xx = side < 0 ? edge : edge - 1;
    rect(ctx, "#335c62", xx, y, 1, 16);
    rect(ctx, "#72a49a", xx - side, y + 1, 1, 12);
    rect(ctx, "#91baa4", xx - side, y + (d % 8), 1, 3);
  }
}

function bridge(ctx, x, y, tx, ty) {
  rect(ctx, "#4d5552", x, y, 16, 16);
  rect(ctx, "#997653", x, y + 1, 16, 14);
  for (let i = 0; i < 16; i += 4) {
    rect(ctx, "#674f40", x + i, y + 1, 1, 14);
    rect(ctx, "#bd9668", x + i + 1, y + 1, 2, 14);
    rect(ctx, "#d9b681", x + i + 1, y + 5 + i % 3, 1, 7);
  }
  for (const [dy, edge] of [[-1, 0], [1, 13]]) {
    if (route[ty + dy]?.[tx] === "=") continue;
    rect(ctx, "#453f37", x, y + edge, 16, 3);
    rect(ctx, "#d2ad74", x, y + edge, 16, 1);
    rect(ctx, "#51453d", x + 1, y + edge - 1, 2, 5);
    rect(ctx, "#e0bb80", x + 1, y + edge - 1, 2, 1);
  }
}

function cliff(ctx, x, y, tx, ty) {
  rect(ctx, "#726957", x, y + 5, 16, 11);
  rect(ctx, "#ab9a77", x, y + 5, 16, 8);
  rect(ctx, "#c4b381", x, y + 5, 16, 2);
  rect(ctx, "#5e644d", x, y + 3, 16, 3);
  rect(ctx, "#8d9c67", x, y + 1, 16, 3);
  const dx = seed(tx, ty) % 7;
  rect(ctx, "#8e7c61", x + dx, y + 9, 1, 5);
  rect(ctx, "#887b60", x + 8, y + 11, 7, 1);
  rect(ctx, "#c4b181", x + 9, y + 12, 5, 1);
  if (route[ty][tx - 1] !== "#") rect(ctx, "#666451", x, y + 5, 1, 10);
  if (route[ty][tx + 1] !== "#") rect(ctx, "#70654f", x + 15, y + 6, 1, 9);
}

function alder(ctx, variant) {
  rect(ctx, "#463c34", 12, 22, 5, 10);
  rect(ctx, "#87674b", 13, 23, 2, 8);
  polygon(ctx, "#354e45", [[0,16],[3,10],[6,9],[7,5],[11,4],[14,1],[20,2],[22,5],[26,6],[29,12],[30,19],[27,24],[23,26],[8,27],[3,24],[0,21]]);
  polygon(ctx, variant ? "#547353" : "#4e725e", [[1,16],[4,11],[7,10],[8,6],[13,5],[15,3],[20,4],[22,7],[26,8],[28,14],[29,18],[26,23],[22,24],[8,25],[4,22],[2,22]]);
  polygon(ctx, variant ? "#7b905d" : "#6d9066", [[3,16],[6,12],[10,11],[9,8],[15,6],[16,4],[20,5],[22,8],[25,10],[26,15],[21,19],[16,19],[13,21],[7,20]]);
  polygon(ctx, variant ? "#a8ab6d" : "#96ad73", [[8,11],[11,9],[14,9],[14,7],[17,6],[21,7],[23,10],[20,12],[16,12],[15,15],[11,15],[9,14]]);
  rect(ctx, "#37564b", 4, 20, 4, 2);
  rect(ctx, "#3e604e", 8, 23, 8, 2);
  rect(ctx, "#405e4d", 21, 19, 6, 3);
  rect(ctx, "#92a368", 16, 15, 5, 1);
  rect(ctx, "#91a36f", 5, 16, 4, 1);
  rect(ctx, "#5c7b56", 14, 19, 4, 1);
  rect(ctx, "#bac07c", 15, 7, 3, 1);
  rect(ctx, "#d9b277", 23, 14, 2, 2);
  rect(ctx, "#b98364", 7, 17, 1, 1);
}

function pine(ctx) {
  rect(ctx, "#473f35", 13, 25, 4, 7);
  rect(ctx, "#826549", 14, 25, 1, 6);
  polygon(ctx, "#314c46", [[14,0],[17,1],[20,7],[19,8],[24,13],[22,15],[28,21],[25,27],[5,27],[1,23],[7,17],[6,14],[11,9],[10,8]]);
  polygon(ctx, "#4b6f5b", [[14,2],[16,3],[18,7],[17,9],[21,12],[20,15],[26,21],[24,25],[6,25],[3,23],[9,17],[8,14],[13,8],[12,7]]);
  polygon(ctx, "#729366", [[14,3],[16,5],[16,8],[14,11],[12,11],[12,13],[9,14],[13,14],[17,12],[20,13],[17,16],[14,17],[10,20],[6,21],[9,22],[15,20],[18,18],[23,20],[21,22],[10,24],[7,23],[6,24],[5,22],[8,18],[8,16],[12,13],[11,12],[14,8]]);
  rect(ctx, "#9bab70", 13, 8, 2, 2);
  rect(ctx, "#a3ad74", 9, 15, 3, 1);
  rect(ctx, "#587e61", 21, 22, 3, 1);
}

function rock(ctx) {
  polygon(ctx, "#4b5e55", [[1,9],[2,5],[5,2],[11,1],[15,4],[16,9],[13,12],[4,12]]);
  polygon(ctx, "#7f8d74", [[2,9],[4,5],[6,3],[11,2],[14,5],[15,8],[12,10],[5,10]]);
  polygon(ctx, "#a6ac8d", [[4,6],[6,3],[10,3],[12,5],[10,7],[6,7]]);
  rect(ctx, "#647b63", 9, 8, 5, 1);
  rect(ctx, "#a4ad70", 5, 8, 3, 1);
}

function fence(ctx) {
  rect(ctx, "#51493b", 0, 6, 16, 5);
  rect(ctx, "#877454", 0, 7, 16, 3);
  rect(ctx, "#b59b66", 0, 7, 16, 1);
  for (const x of [1, 12]) {
    rect(ctx, "#53493c", x, 3, 3, 12);
    rect(ctx, "#a78a60", x, 3, 2, 11);
    rect(ctx, "#e2c594", x, 3, 2, 1);
  }
}

function sign(ctx) {
  rect(ctx, "#504334", 7, 7, 3, 9);
  rect(ctx, "#aa8155", 7, 8, 1, 7);
  rect(ctx, "#594c38", 2, 1, 13, 9);
  rect(ctx, "#bc9a69", 3, 2, 11, 7);
  rect(ctx, "#d5b57b", 3, 2, 11, 1);
  rect(ctx, "#806748", 5, 4, 7, 1);
  rect(ctx, "#806748", 5, 6, 5, 1);
}

export function routeArt(background) {
  const props = [];
  const ripples = [];
  const sprites = {
    T: [picture(30, 32, (ctx) => alder(ctx, false)), picture(30, 32, (ctx) => alder(ctx, true))],
    p: [picture(30, 32, pine)], o: [picture(16, 13, rock)], f: [picture(16, 16, fence)], s: [picture(16, 17, sign)],
  };
  const ground = picture(ROUTE_WIDTH, ROUTE_HEIGHT, (ctx) => {
    rect(ctx, land.grass, 0, 0, ROUTE_WIDTH, ROUTE_HEIGHT);
    route.forEach((row, ty) => [...row].forEach((tile, tx) => {
      const x = tx * TILE;
      const y = ty * TILE;
      const d = seed(tx, ty);
      if (tile === "~") {
        water(ctx, x, y, tx, ty);
        ripples.push({ x, y, phase: d % 17 });
      } else if (tile === "=") {
        bridge(ctx, x, y, tx, ty);
      } else if (tile === "+") {
        gravel(ctx, x, y, tx, ty);
      } else if (tile === "#") {
        cliff(ctx, x, y, tx, ty);
      } else {
        if (tile === ",") {
          rect(ctx, land.damp, x, y, 16, 16);
          const side = row[tx + 1] === "~" ? 1 : -1;
          const bank = side === 1 ? x + 12 : x;
          rect(ctx, land.shore, bank, y, 4, 16);
          rect(ctx, "#6a8a76", side === 1 ? x + 15 : x, y, 1, 16);
          reeds(ctx, x + 4, y + 8, "#587e64");
        }
        if (d % 3 === 0) {
          rect(ctx, land.light, x + d % 10, y + 4, 4, 1);
          rect(ctx, "#85995f", x + 9, y + 11, 2, 1);
        }
        if (tile === ":") {
          for (const [dx, dy] of [[0,2],[7,6],[3,11]]) reeds(ctx, x + dx, y + dy, (d + dx) % 2 ? "#698755" : "#a6b77d");
          rect(ctx, "#b3bb82", x + 7, y + 1, 2, 1);
        }
        if (tile === "*") flowers(ctx, x + 3, y + 3, d % 2 ? "#dba285" : "#e6cc82");
        if (sprites[tile]) {
          const variants = sprites[tile];
          const image = variants[d % variants.length];
          const foot = y + 14;
          oval(ctx, "#4e694947", x + 8 - Math.floor(image.width / 2), foot - 4, image.width, 7);
          props.push({ image, x: x + 8 - Math.floor(image.width / 2), y: foot - image.height, foot });
        }
      }
    }));
  });
  return { ground: background ?? ground, props: background ? [] : props, ripples: background ? [] : ripples };
}

export function waterGlints(ctx, ripples, camera, now) {
  const phase = Math.floor(now / 205);
  for (const { x, y, phase: offset } of ripples) {
    if (x + TILE < camera.x || x >= camera.x + WIDTH || y + TILE < camera.y || y >= camera.y + HEIGHT) continue;
    if ((phase + offset) % 5 < 3) rect(ctx, "#81aaa1", x + 3 + (phase + offset) % 7, y + 8, 4, 1);
  }
}

export function arenaPicture() {
  return picture(WIDTH, HEIGHT, (ctx) => {
    rect(ctx, "#a9c1ae", 0, 0, WIDTH, HEIGHT);
    rect(ctx, "#c2cfab", 0, 19, WIDTH, 56);
    rect(ctx, "#d6d5a2", 0, 46, WIDTH, 27);
    oval(ctx, "#eadca7", 159, 14, 26, 25);
    for (const [x, y, w] of [[40,32,35], [111,23,25], [191,43,47]]) {
      rect(ctx, "#d9dab0", x, y, w, 2);
      rect(ctx, "#e1dfb6", x + 6, y - 2, w - 12, 2);
    }
    polygon(ctx, "#7b9b81", [[0,66],[24,48],[39,57],[53,66],[77,56],[103,58],[127,72],[148,65],[171,71],[197,51],[216,47],[236,58],[256,62],[256,105],[0,105]]);
    polygon(ctx, "#587e70", [[0,80],[25,68],[56,70],[72,79],[99,68],[125,82],[152,75],[171,83],[199,68],[223,72],[245,62],[256,60],[256,114],[0,116]]);
    polygon(ctx, "#82a48b", [[0,92],[40,86],[77,91],[108,88],[140,83],[168,85],[202,91],[256,86],[256,192],[0,192]]);
    polygon(ctx, "#5d9090", [[0,95],[52,87],[90,89],[126,97],[161,98],[190,88],[226,89],[256,94],[256,105],[206,100],[171,112],[129,109],[83,103],[49,99],[0,106]]);
    polygon(ctx, "#9cab73", [[0,104],[47,99],[87,105],[137,113],[175,114],[205,103],[256,107],[256,192],[0,192]]);
    polygon(ctx, "#aab17a", [[0,144],[39,138],[99,140],[153,137],[201,129],[256,131],[256,192],[0,192]]);
    for (let i = 0; i < 36; i++) {
      const x = (i * 53 + 18) % WIDTH;
      const y = 109 + (i * 17 + 42) % 78;
      if (i % 4 === 0) reeds(ctx, x, y, "#879862");
      else rect(ctx, i % 3 ? "#909f68" : "#c3c18b", x, y, 2 + i % 4, 1);
    }
    for (const [x, y, w, h] of [[153,68,74,20], [24,117,98,24]]) {
      oval(ctx, "#738a68", x, y + 3, w, h);
      oval(ctx, "#a4aa75", x, y, w, h);
      oval(ctx, "#c8bd88", x + 4, y + 1, w - 8, h - 5);
      oval(ctx, "#d0c493", x + 9, y + 2, w - 18, h - 8);
      rect(ctx, "#dbcc96", x + 14, y + 6, 9, 1);
      rect(ctx, "#b2a578", x + w - 24, y + h - 7, 9, 1);
    }
  });
}

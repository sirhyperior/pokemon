import { ko, trainerName } from "./korean.js";
import grid from "./route.json" with { type: "json" };

export const TILE = 16;
export const ROW = 14;
export const WIDTH = 256;
export const HEIGHT = 192;
export const route = grid;
export const ROUTE_WIDTH = route[0].length * TILE;
export const ROUTE_HEIGHT = route.length * ROW;
export const WALK_MS = 1000 * 8 / 60;

export const spawn = { x: 36, y: 22, facing: "up" };
export const trainer = {
  name: trainerName, x: 36, y: 18, facing: "down",
  dialogue: ko.challenge,
  rematch: ko.rematch,
  defeat: ko.defeat,
};
export const directions = {
  up: [0, -1], down: [0, 1], left: [-1, 0], right: [1, 0],
};

export function canWalk(x, y) {
  const tile = route[y]?.[x];
  return (tile === "." || tile === ":") && (x !== trainer.x || y !== trainer.y);
}

export function facesTrainer({ x, y, facing }) {
  const [dx, dy] = directions[facing];
  return x + dx === trainer.x && y + dy === trainer.y;
}

export const moves = {
  tackle: { name: ko.moves.tackle, type: "Normal", power: 35, accuracy: 95, pp: 35 },
  razor: { name: ko.moves.razor, type: "Grass", power: 55, accuracy: 95, pp: 25 },
  scratch: { name: ko.moves.scratch, type: "Normal", power: 40, accuracy: 100, pp: 35 },
  ember: { name: ko.moves.ember, type: "Fire", power: 40, accuracy: 100, pp: 25 },
  wing: { name: ko.moves.wing, type: "Flying", power: 60, accuracy: 100, pp: 35 },
  spark: { name: ko.moves.spark, type: "Electric", power: 65, accuracy: 100, pp: 20 },
  struggle: { name: ko.moves.struggle, type: "Normal", power: 50, accuracy: 100, pp: Infinity },
};

export const species = {
  turtwig: { name: ko.species.turtwig, type: "Grass", level: 12, hp: 37, attack: 23, defense: 22, speed: 14, sprite: "turtwig", moves: ["razor", "tackle"] },
  chimchar: { name: ko.species.chimchar, type: "Fire", level: 12, hp: 34, attack: 21, defense: 17, speed: 22, sprite: "chimchar", moves: ["ember", "scratch"] },
  starly: { name: ko.species.starly, type: "Normal", secondary: "Flying", level: 10, hp: 29, attack: 17, defense: 12, speed: 19, sprite: "starly", moves: ["wing", "tackle"] },
  shinx: { name: ko.species.shinx, type: "Electric", level: 10, hp: 30, attack: 19, defense: 13, speed: 16, sprite: "shinx", moves: ["spark", "tackle"] },
};

export const teams = {
  player: ["turtwig", "chimchar"],
  rival: ["starly", "shinx"],
};

export const typeMatchups = {
  Normal: { Rock: .5, Ghost: 0, Steel: .5 },
  Grass: { Fire: .5, Water: 2, Grass: .5, Poison: .5, Ground: 2, Flying: .5, Bug: .5, Rock: 2, Dragon: .5, Steel: .5 },
  Fire: { Fire: .5, Water: .5, Grass: 2, Ice: 2, Bug: 2, Rock: .5, Dragon: .5, Steel: 2 },
  Water: { Fire: 2, Water: .5, Grass: .5, Ground: 2, Rock: 2, Dragon: .5 },
  Flying: { Grass: 2, Electric: .5, Fighting: 2, Bug: 2, Rock: .5, Steel: .5 },
  Electric: { Water: 2, Flying: 2, Grass: .5, Electric: .5, Ground: 0, Dragon: .5 },
  Ice: { Fire: .5, Water: .5, Grass: 2, Ice: .5, Ground: 2, Flying: 2, Dragon: 2, Steel: .5 },
  Fighting: { Normal: 2, Ice: 2, Poison: .5, Flying: .5, Psychic: .5, Bug: .5, Rock: 2, Ghost: 0, Dark: 2, Steel: 2 },
  Poison: { Grass: 2, Poison: .5, Ground: .5, Rock: .5, Ghost: .5, Steel: 0 },
  Ground: { Fire: 2, Electric: 2, Grass: .5, Poison: 2, Flying: 0, Bug: .5, Rock: 2, Steel: 2 },
  Psychic: { Fighting: 2, Poison: 2, Psychic: .5, Dark: 0, Steel: .5 },
  Bug: { Fire: .5, Grass: 2, Fighting: .5, Poison: .5, Flying: .5, Psychic: 2, Ghost: .5, Dark: 2, Steel: .5 },
  Rock: { Fire: 2, Ice: 2, Fighting: .5, Ground: .5, Flying: 2, Bug: 2, Steel: .5 },
  Ghost: { Normal: 0, Psychic: 2, Ghost: 2, Dark: .5, Steel: .5 },
  Dragon: { Dragon: 2, Steel: .5 },
  Dark: { Fighting: .5, Psychic: 2, Ghost: 2, Dark: .5, Steel: .5 },
  Steel: { Fire: .5, Water: .5, Electric: .5, Ice: 2, Rock: 2, Steel: .5 },
};

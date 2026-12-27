import { moves, species, teams } from "./data.js";
import { createBattle } from "./battle.js";
import { medicines } from "./medicine.js";

export const START_COINS = 2000;
export const lobby = { land: 208, spawn: [11, 5], gate: [11, 2], bottom: 11 };
export const leaders = [
  {
    name: "여울", land: 260, stage: 0, actor: "leader0", team: ["budew", "roselia"],
    dialogue: "저 잎사귀가 떨어지기 전에\n승부를 내 볼까?",
    defeat: "아직 나뭇가지에 붙어 있네.\n네가 한 수 위야!",
  },
  {
    name: "태산", land: 261, stage: 1, actor: "leader1", team: ["geodude", "onix"],
    dialogue: "산에 오를 때도 승부를 할 때도\n첫걸음이 가장 중요하지!",
    defeat: "하하! 내 뒤에 있는 문이\n이제야 보이는군!",
  },
  {
    name: "건우", land: 262, stage: 2, actor: "leader2", team: ["ponyta", "flareon"],
    dialogue: "발밑까지 뜨겁지?\n우리의 기합이 이 정도야!",
    defeat: "후우... 땀 좀 닦고 갈래?\n다음 방은 꽤 서늘하거든.",
  },
  {
    name: "소월", land: 263, stage: 3, actor: "leader3", team: ["abra", "espeon"],
    dialogue: "눈을 감으면 네 다음 수가 보여.\n어디... 내 짐작이 맞을까?",
    defeat: "이런 결말은 보이지 않았는데...\n챔피언이 널 기다리고 있어.",
  },
  {
    name: "하린", land: 264, stage: 4, actor: "leader4", team: ["lucario", "garchomp"],
    spawn: [8, 15], position: [8, 11], bottom: 18,
    dialogue: ["문이 닫힐 때마다 발소리가\n조금씩 더 힘차게 들렸어.", "마지막 한 걸음이야.\n내 모든 힘을 다해 널 맞을게!"],
    defeat: "축하해! 너와 네 포켓몬이\n새 챔피언이야!",
  },
];

export function installRoster() {
  // The sample uses the same single attack and defense stats as Route 201.
  const attacks = [
    ["rock", "돌떨구기", "Rock", 50, 90, "tackle"],
    ["mind", "염동력", "Psychic", 50, 100, "spark"],
    ["palm", "발경", "Fighting", 60, 100, "scratch"],
    ["claw", "드래곤크루", "Dragon", 80, 100, "scratch"],
    ["dig", "진흙폭탄", "Ground", 60, 100, "tackle"],
  ];
  for (const [id, name, type, power, accuracy, animation] of attacks) {
    moves[id] = { name, type, power, accuracy, pp: 20, animation };
  }
  const roster = [
    // ID, Korean name, type, secondary, level, HP, attack, defense, speed, moves
    ["budew", "꼬몽울", "Grass", "Poison", 12, 31, 17, 13, 16, ["razor", "tackle"]],
    ["roselia", "로젤리아", "Grass", "Poison", 13, 39, 21, 17, 21, ["razor", "tackle"]],
    ["geodude", "꼬마돌", "Rock", "Ground", 13, 36, 21, 25, 12, ["rock", "tackle"]],
    ["onix", "롱스톤", "Rock", "Ground", 14, 42, 22, 32, 24, ["rock", "tackle"]],
    ["ponyta", "포니타", "Fire", null, 14, 37, 21, 18, 29, ["ember", "tackle"]],
    ["flareon", "부스터", "Fire", null, 15, 44, 24, 20, 23, ["ember", "tackle"]],
    ["abra", "캐이시", "Psychic", null, 15, 35, 24, 15, 31, ["mind", "tackle"]],
    ["espeon", "에브이", "Psychic", null, 16, 44, 25, 20, 33, ["mind", "tackle"]],
    ["lucario", "루카리오", "Fighting", "Steel", 16, 46, 26, 22, 29, ["palm", "tackle"]],
    ["garchomp", "한카리아스", "Dragon", "Ground", 17, 52, 30, 25, 32, ["claw", "tackle"]],
    ["turtwig", "모부기", "Grass", null, 18, 60, 34, 34, 21, ["razor", "tackle", "dig", "rock"]],
    ["chimchar", "불꽃숭이", "Fire", null, 18, 54, 34, 26, 36, ["ember", "scratch", "dig", "rock"]],
  ];
  for (const [sprite, name, type, secondary, level, hp, attack, defense, speed, slots] of roster) {
    species[sprite] = { sprite, name, type, secondary, level, hp, attack, defense, speed, moves: slots };
  }
  teams.player = ["chimchar", "turtwig"];
}

export function newRun() {
  return {
    coins: START_COINS, bag: Object.fromEntries(Object.keys(medicines).map(id => [id, 0])),
    party: createBattle().snapshot().player, round: -1, cleared: false,
  };
}

export function buy(run, id) {
  if (run.round !== -1 || !Object.hasOwn(medicines, id) || run.coins < medicines[id].price) return false;
  run.coins -= medicines[id].price;
  run.bag[id]++;
  return true;
}

export function advanceRoom(run) {
  if (run.round >= leaders.length - 1 || (run.round >= 0 && !run.cleared)) return false;
  run.round++;
  run.cleared = false;
  return true;
}

export function roomFor(round) {
  if (round === -1) return lobby;
  return { spawn: [8, 10], position: [8, 5], bottom: 10, gate: [8, 2], ...leaders[round] };
}

export function canStep(room, maps, x, y) {
  if (y < 3 || y > room.bottom || x < 1 || x > (room === lobby ? 20 : 15)) return false;
  if (room === lobby && ((x === 6 && y === 9) || (x === 17 && y === 8))) return false;
  if (room.position && x === room.position[0] && y === room.position[1]) return false;
  return maps[room.land][y][x] === ".";
}

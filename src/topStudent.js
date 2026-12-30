import { moves, species } from "./data.js";
import { leaders } from "./leagueData.js";
import battleAssets from "./battle-assets.json" with { type: "json" };

export const topStudent = {
  name: "전교 1등", land: 260, stage: 0, actor: "topStudent", portrait: "topStudent",
  dialogue: ["나한테 도전하겠다고?", "좋아, 넌 나를 이기지 못할거야."],
  defeat: ["내가 너한테 지다니...", "하, 어쩌피 넌 대학도 못갈거잖아...!"],
  team: ["buksuri", "runnerUp", "scienceMonster", "examDemon"],
};

function move(name, type, power, accuracy, pp, description, effect) {
  return { name, type, power, accuracy, pp, description, effect };
}

export const studentMoves = {
  allNighter: move("밤새기", "Normal", 0, 100, 15, "잠을 자지 않아 예민해져 공격이 크게 오르지만, 방어가 떨어진다.", "allNighter"),
  nap: move("낮잠", "Normal", 0, 100, 15, "'잠듦' 상태가 되어, 깨어날 때까지 매 턴마다 HP를 20씩 회복한다.", "nap"),
  typhoon: move("태풍", "Flying", 85, 90, 5, "날개로 큰 태풍을 일으켜 적을 공격한다."),
  airRaid: move("공습", "Fire", 70, 95, 20, "하늘에서 폭탄을 떨어트려 적을 공격한다."),
  superiority: move("우월감", "Dark", 70, 100, 20, "자신의 성적으로 우월감을 느끼고 상대에게 열등감을 준다."),
  brawl: { ...move("맞짱", "Fighting", 55, 90, 30, "상대를 때려 공격한다."), animation: "tackle" },
  quiz: move("문제 내기", "Psychic", 20, 90, 15, "상대에게 매우 어려운 문제를 내 혼란 상태에 빠트린다.", "confuse"),
  standingWave: move("정상파", "Psychic", 1, 100, 15, "무작위 수의 배를 가지는 정상파를 상대에게 쏘아 공격한다.", "magnitude"),
  diluteAcid: move("묽은염산", "Poison", 70, 95, 20, "상대에게 묽은 염산 용액을 뿌려 공격한다.", "poison"),
  earthquake: move("지진", "Ground", 100, 100, 10, "땅을 뒤흔드는 지진을 일으켜 공격한다."),
  distilledWater: move("증류수", "Water", 20, null, 15, "필드에 나와있는 모든 포켓몬의 모든 상태이상을 제거한다.", "cleanse"),
  hyperBeam: move("파괴광선", "Normal", 150, 90, 5, "강력한 빔으로 상대를 공격한다. 다음 턴에는 움직일 수 없다.", "recharge"),
  rejection: move("불합격", "Dark", 80, 100, 15, "상대에게 큰 정신적 충격을 주어 공격한다."),
  stress: move("스트레스", "Dark", 0, 100, 10, "상대에게 극심한 스트레스를 가해 혼란 상태에 빠트린다.", "confuse"),
  tears: move("눈물", "Water", 70, 95, 20, "입시에 실패한 상대는 눈물을 흘리게 된다."),
};

const roster = [
  ["buksuri", "북수리", "Flying", null, 84, 98, 70, 80, ["allNighter", "nap", "typhoon", "airRaid"]],
  ["runnerUp", "전교 2등", "Dark", null, 73, 86, 88, 60, ["allNighter", "superiority", "brawl", "quiz"]],
  ["scienceMonster", "과학괴물", "Poison", "Psychic", 103, 93, 67, 74, ["standingWave", "diluteAcid", "earthquake", "distilledWater"]],
  ["examDemon", "입시의 악마", "Normal", null, 71, 82, 64, 112, ["hyperBeam", "rejection", "stress", "tears"]],
];

function entry(cryLength, height, poses) {
  const face = { poses, cry: 2, delay: 0, curves: [] };
  return { cryLength, player: { ...face, height: 0 }, rival: { ...face, height } };
}

// Call once after installRoster(). The demo's player and rematch rules are separate.
export function installTopStudent() {
  leaders[0] = topStudent;
  Object.assign(moves, studentMoves);
  for (const [sprite, name, type, secondary, hp, attack, defense, speed, slots] of roster) {
    species[sprite] = { sprite, name, type, secondary, level: 32, hp, attack, defense, speed, moves: slots };
  }
  Object.assign(battleAssets.species, {
    buksuri: entry(34, 1, [[0, 3, 0, 0], [1, 5, 0, -6], [0, 4, 0, -3], [1, 4, 0, -5]]),
    runnerUp: entry(26, 3, [[0, 3, 0, 0], [1, 5, -3, -2], [1, 4, 0, 0]]),
    scienceMonster: entry(39, 1, [[0, 3, 0, 0], [1, 5, 0, -2], [0, 3, 0, 0], [1, 4, 0, -1]]),
    examDemon: entry(43, 0, [[1, 6, 0, -3], [0, 3, 0, 0], [1, 5, -3, -3]]),
  });
}

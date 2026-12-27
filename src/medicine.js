import { moves } from "./data.js";

export const medicines = {
  potion: { name: "상처약", price: 200, description: "HP를 20 회복한다." },
  revive: { name: "기력의조각", price: 500, description: "기절한 포켓몬의 HP를\n절반까지 회복한다." },
  elixir: { name: "PP에이더", price: 300, description: "모든 기술의 PP를 10씩\n회복한다." },
};

export function applyMedicine(member, id) {
  if (!member || !Object.hasOwn(medicines, id)) return false;
  if (id === "revive") {
    if (member.hp) return false;
    member.hp = Math.max(1, Math.floor(member.maxHp / 2));
  } else if (!member.hp) return false;
  else if (id === "potion") {
    if (member.hp === member.maxHp) return false;
    member.hp = Math.min(member.maxHp, member.hp + 20);
  } else {
    if (member.moves.every(slot => slot.pp === moves[slot.id].pp)) return false;
    for (const slot of member.moves) slot.pp = Math.min(moves[slot.id].pp, slot.pp + 10);
  }
  return true;
}

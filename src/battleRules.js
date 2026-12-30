import { moves, typeMatchups } from "./data.js";
import { formatMessage } from "./korean.js";

// CPUK battle messages, bank 367. The rival variants add 상대 before the name.
const messages = {
  sleep: "<101:0,1>\n잠을 자기 시작했다!",
  asleep: "<101:0,1>\n쿨쿨 잠들어 있다",
  awake: "<101:0,1>\n눈을 떴다!",
  poison: "<101:0,0>의 몸에 독이 퍼졌다!",
  poisoned: "<101:0,1>\n독에 의한 데미지를 입고 있다!",
  confuse: "<101:0,1>\n혼란에 빠졌다!",
  confused: "<101:0,1>\n혼란에 빠져 있다!",
  already: "<101:0,1>\n이미 혼란에 빠져 있다",
  clear: "<101:0,0>의\n혼란이 풀렸다!",
  cured: "<101:0,0>의 상태이상이\n나았다!",
  recharge: "공격의 반동으로\n<101:0,1> 움직일 수 없다!",
  up: "<101:0,0>의\n공격이 크게 올라갔다!",
  down: "<101:0,0>의\n방어가 떨어졌다!",
  max: "<101:0,0>의 능력은\n더 올라가지 않는다!",
  min: "<101:0,0>의 능력은\n더 떨어지지 않는다!",
  heal: "<101:0,1>\nHP를 회복했다!",
};

export function statusMessage(key, side, member) {
  return formatMessage(messages[key], (side === "rival" ? "상대 " : "") + member.name);
}

export function effectiveness(type, target) {
  const chart = typeMatchups[type];
  return (chart[target.type] ?? 1) * (target.secondary === target.type ? 1 : chart[target.secondary] ?? 1);
}

export function magnitude(roll) {
  const thresholds = [5, 15, 35, 65, 85, 95, 100];
  const index = thresholds.findIndex(end => roll * 100 < end);
  return { rank: index + 4, power: [10, 30, 50, 70, 90, 110, 150][index] };
}

function stat(value, stage = 0) {
  return Math.max(1, Math.floor(value * (2 + Math.max(stage, 0)) / (2 - Math.min(stage, 0))));
}

export function damage(attacker, defender, power, type, roll = 1) {
  const attack = stat(attacker.attack, attacker.attackStage);
  const defense = stat(defender.defense, defender.defenseStage);
  const base = 2 + Math.floor((Math.floor(2 * attacker.level / 5) + 2) * power * attack / (50 * defense));
  const affinity = type && [attacker.type, attacker.secondary].includes(type) ? 1.5 : 1;
  const multiplier = type ? effectiveness(type, defender) : 1;
  return multiplier ? Math.max(1, Math.floor(base * affinity * multiplier * (.85 + roll * .15))) : 0;
}

// Platinum BattleAI_PostKOSwitchIn scores both offensive types (twice for
// single types), then estimates reserve moves using the outgoing battler.
export function rivalReplacement(party, target) {
  let best = -1, bestType = 0, fallback = -1, bestDamage = -1;
  const outgoing = party.members[party.active];
  for (const [i, mon] of party.members.entries()) {
    if (!mon.hp || i === party.active) continue;
    const score = (40 * (effectiveness(mon.type, target) + effectiveness(mon.secondary ?? mon.type, target))) & 255;
    const attacks = mon.moves.map(slot => moves[slot.id]).filter(move => move.power);
    if (score > bestType && attacks.some(move => effectiveness(move.type, target) > 1)) {
      best = i;
      bestType = score;
    }
    const estimate = Math.max(0, ...attacks.filter(move => move.power !== 1)
      .map(move => damage(outgoing, target, move.power, move.type) & 255));
    if (estimate > bestDamage) {
      fallback = i;
      bestDamage = estimate;
    }
  }
  return best === -1 ? fallback : best;
}

export function clearVolatile(mon) {
  delete mon.attackStage;
  delete mon.defenseStage;
  delete mon.confusion;
  delete mon.recharge;
}

export function cure(mon) {
  delete mon.sleep;
  delete mon.poison;
  delete mon.confusion;
}

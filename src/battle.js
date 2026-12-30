import { attackMessage, formatMessage, ko, sendOut, sideMessage, trainerMessage } from "./korean.js";
import { moves, species, teams, trainer } from "./data.js";
import { clearVolatile, cure, damage, effectiveness, magnitude, rivalReplacement, statusMessage } from "./battleRules.js";

import { applyMedicine, medicines } from "./medicine.js";

const other = { player: "rival", rival: "player" };

function makeParty(ids) {
  return ids.map((id) => {
    const template = species[id];
    return {
      ...template,
      maxHp: template.hp,
      moves: template.moves.map((id) => ({ id, pp: moves[id].pp })),
    };
  });
}

function reserve(party) {
  return party.members.findIndex((member, index) => member.hp > 0 && index !== party.active);
}

function usableMoves(member) {
  return member.moves.filter(({ pp }) => pp > 0);
}

export function createBattle(random = Math.random, savedParty) {
  const parties = {
    player: savedParty ? structuredClone(savedParty) : { active: 0, members: makeParty(teams.player) },
    rival: { active: 0, members: makeParty(teams.rival) },
  };
  // A double knockout can end a battle while a healthy reserve remains.
  if (!parties.player.members[parties.player.active].hp) parties.player.active = reserve(parties.player);
  let phase = "command";
  let result = null;
  let events = [];

  function snapshot() {
    return { ...structuredClone(parties), phase, result };
  }

  function active(side) {
    const party = parties[side];
    return party.members[party.active];
  }

  function report(text, animation, side, cue) {
    const event = { text, animation, side, cue, view: snapshot() };
    events.push(event);
    return event;
  }

  function send(side, index) {
    parties[side].active = index;
    const member = active(side);
    const text = sendOut(side, member.name);
    report(text, "enter", side, member.cry ?? member.sprite);
  }

  function status(key, side) {
    return statusMessage(key, side, active(side));
  }

  function hurt(side, amount, text, cue = "hit") {
    const member = active(side);
    member.hp = Math.max(0, member.hp - amount);
    report(text, "hit", side, cue);
    if (!member.hp) {
      cure(member);
      report(sideMessage(ko.battle.faint, side, member.name), "faint", side, "faint");
    }
  }

  function canAct(side) {
    const mon = active(side);
    if (mon.recharge) {
      delete mon.recharge;
      report(status("recharge", side));
      return false;
    }
    if (mon.sleep) {
      report(status("asleep", side));
      return false;
    }
    if (mon.confusion) {
      report(status("confused", side));
      const selfHit = random() < .5;
      if (selfHit) hurt(side, damage(mon, mon, 40, null, random()), "영문도 모른 채\n자신을 공격했다!");
      if (mon.hp) {
        mon.confusion--;
        if (!mon.confusion) report(status("clear", side));
      }
      return !selfHit;
    }
    return true;
  }

  function endTurn(side) {
    const mon = active(side);
    if (!mon.hp) return;
    if (mon.poison) hurt(side, Math.max(1, Math.floor(mon.maxHp / 8)), status("poisoned", side), "weak");
    if (mon.sleep) {
      if (mon.hp < mon.maxHp) {
        mon.hp = Math.min(mon.maxHp, mon.hp + 20);
        report(status("heal", side), "heal", side, "heal");
      }
      mon.sleep--;
      if (!mon.sleep) report(status("awake", side));
    }
  }

  function attack(side, id) {
    if (!canAct(side)) return;
    const attacker = active(side);
    const target = other[side];
    const defender = active(target);
    const move = moves[id];
    const slot = attacker.moves.find((entry) => entry.id === id);
    if (slot) slot.pp -= 1;
    const action = report(attackMessage(side, attacker.name, id, move), "attack", side);
    if (move.accuracy != null && random() * 100 >= move.accuracy) {
      report(sideMessage(ko.battle.miss, side, attacker.name));
      return;
    }

    const type = id === "struggle" ? null : move.type;
    const multiplier = type && move.power ? effectiveness(type, defender) : 1;
    if (!multiplier) {
      report(sideMessage(ko.battle.immune, target, defender.name));
      return;
    }
    action.sourceMove = id;
    action.moveId = move.animation ?? id;
    action.type = move.type;
    if (move.effect === "allNighter") {
      const atk = attacker.attackStage ?? 0;
      const def = attacker.defenseStage ?? 0;
      attacker.attackStage = Math.min(6, atk + 2);
      attacker.defenseStage = Math.max(-6, def - 1);
      report(status(atk === 6 ? "max" : "up", side));
      report(status(def === -6 ? "min" : "down", side));
    } else if (move.effect === "nap") {
      delete attacker.poison;
      attacker.sleep = 3; // Heal on use and at the end of two sleeping turns.
      report(status("sleep", side));
    }
    if (move.power) {
      let power = move.power;
      if (move.effect === "magnitude") {
        const wave = magnitude(random());
        power = wave.power;
        action.text += "  배의 수 " + wave.rank + "!";
      }
      const text = multiplier > 1 ? ko.battle.strong : multiplier < 1 ? ko.battle.weak : "";
      hurt(target, damage(attacker, defender, power, type, random()), text,
        multiplier > 1 ? "strong" : multiplier < 1 ? "weak" : "hit");
    }
    if (move.effect === "confuse" && defender.hp) {
      if (!defender.confusion) {
        defender.confusion = 1 + Math.floor(random() * 4);
        report(status("confuse", target));
      } else if (!move.power) report(status("already", target));
    }
    if (move.effect === "poison" && defender.hp && !defender.sleep && !defender.poison &&
        ![defender.type, defender.secondary].some(t => t === "Poison" || t === "Steel") && random() < .5) {
      defender.poison = true;
      report(status("poison", target));
    }
    if (move.effect === "cleanse") {
      for (const fieldSide of [side, target]) {
        const mon = active(fieldSide);
        if (mon.sleep || mon.poison || mon.confusion) {
          cure(mon);
          report(status("cured", fieldSide));
        }
      }
    }
    if (move.effect === "recharge") attacker.recharge = true;
    if (id === "struggle") {
      hurt(side, Math.max(1, Math.floor(attacker.maxHp / 4)), sideMessage(ko.battle.recoil, side, attacker.name));
    }
  }

  function settle() {
    const needsPlayer = active("player").hp === 0;
    const needsRival = active("rival").hp === 0;
    const playerReserve = reserve(parties.player);
    const rivalReserve = needsRival ? rivalReplacement(parties.rival, active("player")) : -1;
    if (needsPlayer) clearVolatile(active("player"));
    if (needsRival) clearVolatile(active("rival"));

    if (needsPlayer && playerReserve === -1) result = "loss";
    else if (needsRival && rivalReserve === -1) result = "win";

    if (result) {
      for (const member of parties.player.members) clearVolatile(member);
      phase = "result";
      report(result === "win"
        ? [trainerMessage(ko.battle.win), trainer.defeat].flat()
        : [formatMessage(ko.battle.loss, ko.player), formatMessage(ko.battle.blackout, ko.player)]);
      return;
    }

    if (needsRival) send("rival", rivalReserve);
    phase = needsPlayer ? "replace" : "command";
  }

  function rivalMove() {
    const mon = active("rival");
    const usable = usableMoves(mon);
    const useful = usable.filter(({ id }) => {
      if (moves[id].effect === "nap") return mon.hp < mon.maxHp;
      if (moves[id].effect === "allNighter") return mon.attackStage !== 6;
      return true;
    });
    const options = useful.length ? useful : usable;
    return options.length ? options[Math.floor(random() * options.length)].id : "struggle";
  }

  function act(action) {
    events = [];
    if (phase === "result") return events;

    if (action.kind === "item" && phase === "command") {
      const member = parties.player.members[action.index];
      if (!applyMedicine(member, action.id)) return events;
      report(member.name + "에게 " + medicines[action.id].name + " 사용!");
      attack("rival", rivalMove());
    } else if (action.kind === "switch") {
      const member = parties.player.members[action.index];
      if (!member || member.hp === 0 || action.index === parties.player.active) return events;
      if (phase === "command") {
        report(formatMessage(ko.battle.recall, active("player").name), "recall", "player");
        clearVolatile(active("player"));
      }
      send("player", action.index);
      if (phase === "command") attack("rival", rivalMove());
    } else if (action.kind === "move" && phase === "command") {
      const options = usableMoves(active("player"));
      const valid = options.length ? options.some(({ id }) => id === action.id) : action.id === "struggle";
      if (!valid) return events;

      const playerSpeed = active("player").speed;
      const rivalSpeed = active("rival").speed;
      const playerFirst = playerSpeed > rivalSpeed || (playerSpeed === rivalSpeed && random() < 0.5);
      const first = playerFirst ? "player" : "rival";
      const attacks = { player: action.id, rival: rivalMove() };
      attack(first, attacks[first]);
      if (active("player").hp > 0 && active("rival").hp > 0) attack(other[first], attacks[other[first]]);
    } else {
      return events;
    }

    if (phase === "command") {
      endTurn("player");
      endTurn("rival");
    }
    settle();
    return events;
  }

  return { snapshot, act };
}

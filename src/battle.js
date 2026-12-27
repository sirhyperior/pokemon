import { attackMessage, formatMessage, ko, sendOut, sideMessage, trainerMessage } from "./korean.js";
import { moves, species, teams, trainer, typeMatchups } from "./data.js";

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

  function attack(side, id) {
    const attacker = active(side);
    const defender = active(other[side]);
    const move = moves[id];
    const slot = attacker.moves.find((entry) => entry.id === id);
    if (slot) slot.pp -= 1;
    const action = report(attackMessage(side, attacker.name, id, move), "attack", side);
    if (random() * 100 >= move.accuracy) {
      report(sideMessage(ko.battle.miss, side, attacker.name));
      return;
    }

    const matchups = typeMatchups[move.type] ?? {};
    const effectiveness = id === "struggle" ? 1 : (matchups[defender.type] ?? 1) * (matchups[defender.secondary] ?? 1);
    if (effectiveness === 0) {
      report(sideMessage(ko.battle.immune, other[side], defender.name));
      return;
    }
    action.moveId = move.animation ?? id;
    action.type = move.type;
    const affinity = id !== "struggle" && [attacker.type, attacker.secondary].includes(move.type) ? 1.5 : 1;
    const base = 2 + Math.floor((Math.floor(2 * attacker.level / 5) + 2) * move.power * attacker.attack / (50 * defender.defense));
    const damage = Math.max(1, Math.floor(base * affinity * effectiveness * (0.85 + random() * 0.15)));
    defender.hp = Math.max(0, defender.hp - damage);
    const effectText = effectiveness > 1 ? ko.battle.strong : effectiveness < 1 ? ko.battle.weak : "";
    report(effectText, "hit", other[side], effectiveness > 1 ? "strong" : effectiveness < 1 ? "weak" : "hit");
    if (defender.hp === 0) report(sideMessage(ko.battle.faint, other[side], defender.name), "faint", other[side], "faint");

    if (id === "struggle") {
      attacker.hp = Math.max(0, attacker.hp - Math.max(1, Math.floor(attacker.maxHp / 4)));
      report(sideMessage(ko.battle.recoil, side, attacker.name), "hit", side, "hit");
      if (attacker.hp === 0) report(sideMessage(ko.battle.faint, side, attacker.name), "faint", side, "faint");
    }
  }

  function settle() {
    const needsPlayer = active("player").hp === 0;
    const needsRival = active("rival").hp === 0;
    const playerReserve = reserve(parties.player);
    const rivalReserve = reserve(parties.rival);

    if (needsPlayer && playerReserve === -1) result = "loss";
    else if (needsRival && rivalReserve === -1) result = "win";

    if (result) {
      phase = "result";
      report(result === "win"
        ? [trainerMessage(ko.battle.win), trainer.defeat]
        : [formatMessage(ko.battle.loss, ko.player), formatMessage(ko.battle.blackout, ko.player)]);
      return;
    }

    if (needsRival) send("rival", rivalReserve);
    phase = needsPlayer ? "replace" : "command";
  }

  function rivalMove() {
    const options = usableMoves(active("rival"));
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

    settle();
    return events;
  }

  return { snapshot, act };
}

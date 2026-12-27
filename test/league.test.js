import test from "node:test";
import assert from "node:assert/strict";
import { createBattle } from "../src/battle.js";
import { teams, moves, species } from "../src/data.js";
import { applyMedicine } from "../src/medicine.js";
import { advanceRoom, buy, canStep, installRoster, leaders, newRun, roomFor, START_COINS } from "../src/leagueData.js";

installRoster();

test("only the lobby sells supplies and a new run restores the budget and party", () => {
  const run = newRun();
  assert.equal(buy(run, "unknown"), false);
  for (let i = 0; i < 4; i++) assert.ok(buy(run, "revive"));
  assert.equal(run.coins, 0);
  assert.equal(buy(run, "potion"), false);
  assert.equal(run.bag.revive, 4);
  const retry = newRun();
  assert.equal(retry.coins, START_COINS);
  assert.equal(retry.bag.revive, 0);
  assert.ok(advanceRoom(retry));
  assert.equal(buy(retry, "potion"), false);
  assert.equal(retry.coins, START_COINS);
});

test("each gate requires its own victory and the Champion ends progression", () => {
  const run = newRun();
  assert.equal(leaders.length, 5);
  for (const [round, leader] of leaders.entries()) {
    assert.ok(advanceRoom(run));
    assert.equal(run.round, round);
    assert.equal(run.cleared, false);
    assert.equal(advanceRoom(run), false);
    assert.equal(leader.team.length, 2);
    for (const id of leader.team) {
      assert.ok(species[id].moves.every(move => moves[move]));
    }
    run.cleared = true;
  }
  assert.equal(advanceRoom(run), false);
});

test("even on open floor a trainer, gate and south boundary are impassable", () => {
  for (const round of leaders.keys()) {
    const room = roomFor(round);
    const maps = { [room.land]: Array(32).fill(".".repeat(32)) };
    assert.ok(canStep(room, maps, ...room.spawn));
    assert.equal(canStep(room, maps, ...room.position), false);
    assert.equal(canStep(room, maps, ...room.gate), false);
    assert.equal(canStep(room, maps, 8, room.bottom + 1), false);
  }
});

test("medicines reject invalid targets, restore half HP, and cap HP and PP", () => {
  const member = newRun().party.members[0];
  assert.equal(applyMedicine(member, "potion"), false);
  assert.equal(applyMedicine(member, "elixir"), false);
  assert.equal(applyMedicine(member, "revive"), false);
  member.hp = 0;
  assert.equal(applyMedicine(member, "potion"), false);
  assert.ok(applyMedicine(member, "revive"));
  assert.equal(member.hp, Math.floor(member.maxHp / 2));
  assert.ok(applyMedicine(member, "potion"));
  assert.ok(applyMedicine(member, "potion"));
  assert.equal(member.hp, member.maxHp);
  const first = member.moves[0];
  first.pp -= 1;
  assert.ok(applyMedicine(member, "elixir"));
  assert.equal(first.pp, moves[first.id].pp);
});

test("a battle restores the previous lead and stats, and only valid item use costs a turn", () => {
  const { party } = newRun();
  party.active = 1;
  party.members[1].hp -= 18;
  party.members[1].moves[0].pp = 2;
  teams.rival = leaders[0].team;
  const battle = createBattle(() => 0.25, party);
  assert.deepEqual(battle.snapshot().player, party);
  const item = { kind: "item", id: "potion", index: 0 };
  assert.deepEqual(battle.act(item), []);
  const events = battle.act({ ...item, index: 1 });
  assert.equal(events[0].view.player.members[1].hp, party.members[1].maxHp);
  assert.equal(events.filter(e => e.animation === "attack").length, 1);
  assert.equal(events[1].side, "rival");
  assert.equal(battle.snapshot().player.members[1].moves[0].pp, 2);
  assert.equal(party.members[1].hp, party.members[1].maxHp - 18);
});

import assert from "node:assert/strict";
import test from "node:test";
import { createBattle } from "../src/battle.js";
import { canWalk, facesTrainer, route, trainer } from "../src/data.js";

test("the route blocks trees, ledges, and the trainer", () => {
  assert.equal(route.length, 32);
  assert(route.every((row) => row.length === 64));
  assert.equal(canWalk(7, 21), true);
  assert.equal(canWalk(0, 0), false);
  assert.equal(canWalk(16, 5), false);
  assert.equal(canWalk(12, 19), false);
  assert.equal(canWalk(36, 22), true);
  assert.equal(canWalk(trainer.x, trainer.y), false);
  assert.equal(facesTrainer({ x: trainer.x - 1, y: trainer.y, facing: "right" }), true);
  assert.equal(facesTrainer({ x: trainer.x - 1, y: trainer.y, facing: "up" }), false);
  assert.equal(facesTrainer({ x: trainer.x - 2, y: trainer.y, facing: "right" }), false);
});

test("voluntary switches give the rival a turn and spend its PP once", () => {
  const battle = createBattle(() => 0.25);
  const events = battle.act({ kind: "switch", index: 1 });
  const state = battle.snapshot();
  assert.equal(events[0].animation, "recall");
  assert.equal(events[1].animation, "enter");
  assert.equal(state.player.active, 1);
  assert.equal(state.player.members[0].hp, 37);
  assert(state.player.members[1].hp < 34);
  assert.equal(state.rival.members[0].moves[0].pp, 34);
});

test("a faster knockout cancels the defender's action and requires a free replacement", () => {
  const battle = createBattle(() => 0);
  battle.act({ kind: "move", id: "razor" });
  battle.act({ kind: "move", id: "razor" });
  const events = battle.act({ kind: "move", id: "razor" });
  assert(events.some(({ animation, side }) => animation === "faint" && side === "player"));
  const before = battle.snapshot();
  assert.equal(before.phase, "replace");
  assert.equal(before.player.members[0].moves[0].pp, 23);
  assert.deepEqual(battle.act({ kind: "move", id: "razor" }), []);
  assert.deepEqual(battle.act({ kind: "switch", index: 0 }), []);
  battle.act({ kind: "switch", index: 1 });
  const after = battle.snapshot();
  assert.equal(after.phase, "command");
  assert.equal(after.player.members[1].hp, 34);
  assert.equal(after.rival.members[0].moves[0].pp, before.rival.members[0].moves[0].pp);
});

test("rival sends its reserve after a knockout and a win ends the match", () => {
  const battle = createBattle(() => 0.75);
  battle.act({ kind: "switch", index: 1 });
  for (let turn = 0; turn < 4 && battle.snapshot().rival.active === 0; turn++) {
    battle.act({ kind: "move", id: "ember" });
  }
  assert.equal(battle.snapshot().rival.active, 1);
  battle.act({ kind: "switch", index: 0 });
  for (let turn = 0; turn < 4 && battle.snapshot().phase === "command"; turn++) {
    battle.act({ kind: "move", id: "razor" });
  }
  assert.equal(battle.snapshot().result, "win");
  assert.deepEqual(battle.act({ kind: "move", id: "razor" }), []);

  const rematch = createBattle().snapshot();
  for (const side of ["player", "rival"]) {
    assert.equal(rematch[side].active, 0);
    assert(rematch[side].members.every(({ hp, maxHp }) => hp === maxHp));
  }
});

test("a missed attack consumes PP without damaging the target", () => {
  const battle = createBattle(() => 0.99);
  const events = battle.act({ kind:"move", id:"razor" });
  assert.equal(events.filter(e => e.text.includes("빗나갔다")).length, 2);
  const state = battle.snapshot();
  assert.equal(state.player.members[0].moves[0].pp, 24);
  assert.equal(state.rival.members[0].hp, 29);
});

test("Flying resists Grass, and a loss ends the battle until rematch", () => {
  const battle = createBattle(() => 0);
  const first = battle.act({ kind:"move", id:"razor" });
  assert(first.some(e => e.side === "rival" && e.cue === "weak"));
  assert(first.some(e => e.side === "player" && e.cue === "strong"));
  for (let i=0; i<12; i++) {
    const state = battle.snapshot();
    if (state.result) break;
    battle.act(state.phase === "replace" ? { kind:"switch", index:1 } :
      { kind:"move", id:state.player.active ? "ember" : "razor" });
  }
  assert.equal(battle.snapshot().result, "loss");
  assert.deepEqual(battle.act({ kind:"move", id:"ember" }), []);
  assert.equal(createBattle().snapshot().result, null);
});

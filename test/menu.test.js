import assert from "node:assert/strict";
import test from "node:test";
import { createBattle } from "../src/battle.js";
import { species } from "../src/data.js";
import { cardBounds, nextChoice, touchBounds, MAX_MOVES } from "../src/menu.js";

test("every move is reachable without selecting an empty slot in either layout", () => {
  for (const dual of [false, true]) {
    for (let count = 1; count <= MAX_MOVES; count++) {
      const state = { dual, mode: "moves", choices: Array(count) };
      const reached = new Set([0]);
      for (const selected of reached) {
        for (const key of ["up", "down", "left", "right"]) {
          const next = nextChoice({ ...state, selected }, key);
          assert.ok(next >= 0 && next < count);
          reached.add(next);
        }
      }
      assert.equal(reached.size, count);
    }
    const grid = { dual, mode: "moves", choices: Array(4), selected: 1 };
    assert.equal(nextChoice(grid, "down"), 3);
    assert.equal(nextChoice({ ...grid, selected: 3 }, "left"), 2);
  }
});

test("four hit targets fit in the message strip and the two native touch rows", () => {
  const cards = [];
  for (let i = 0; i < 4; i++) {
    const box = cardBounds(i, 4);
    assert.ok(box.y >= 144 && box.y + box.height <= 192 && box.x + box.width <= 176);
    assert.ok(cards.every(other => Math.abs(other.x - box.x) >= box.width ||
      Math.abs(other.y - box.y) >= box.height));
    cards.push(box);
    assert.deepEqual(touchBounds({ kind: "move" }, i), [i % 2 * 128, i < 2 ? 24 : 88, 128, 56]);
  }
});

test("the lower Run target matches its visible bounds and stays between Bag and Party", () => {
  assert.deepEqual(touchBounds("run", 3), [88, 152, 80, 40]);
  const state = { mode: "command", dual: true, selected: 3, choices: Array(4) };
  assert.equal(nextChoice(state, "up"), 0);
  assert.equal(nextChoice(state, "left"), 2);
  assert.equal(nextChoice(state, "right"), 1);
});

test("both sides can use the fourth move and spend only its PP", t => {
  for (const key of ["turtwig", "starly"]) {
    const initial = species[key].moves;
    t.after(() => { species[key].moves = initial; });
    species[key].moves = [...initial, "scratch", "ember"];
  }
  const battle = createBattle(() => .8);
  const before = battle.snapshot();
  battle.act({ kind: "move", id: "ember" });
  const after = battle.snapshot();
  for (const side of ["player", "rival"]) {
    const pp = before[side].members[0].moves.map(move => move.pp);
    pp[3]--;
    assert.deepEqual(after[side].members[0].moves.map(move => move.pp), pp);
  }
});

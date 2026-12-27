import test from "node:test";
import assert from "node:assert/strict";
import { mixLevel } from "../src/audio.js";

test("the measured mix gain preserves silence and limits both polarities", () => {
  assert.equal(mixLevel(0), 0);
  assert.equal(mixLevel(.25), .54);
  let previous = 0;
  for (let i = 1; i <= 4096; i++) {
    const level = mixLevel(i / 4096);
    assert.equal(level, -mixLevel(-i / 4096));
    assert.ok(level >= previous && level < 1);
    previous = level;
  }
});

import test from "node:test";
import assert from "node:assert/strict";
import manifest from "../public/assets/manifest.json" with { type: "json" };
import { ko } from "../src/korean.js";
import { FRAME_MS } from "../src/dialogue.js";
import { cameraPose, LEAGUE_STEP, vsLength, LIFTS } from "../src/leaguePresentation.js";
import { roomFor } from "../src/leagueData.js";

test("every supported Korean type has an independent cartridge badge slot", () => {
  const types = Object.keys(ko.types);
  assert.equal(types.length, 17);
  for (const type of types) {
    assert.equal(manifest.graphics["type." + type], "platinum/type." + type + ".png");
  }
});

test("League walking samples the camera every other DS refresh and stops after sixteen", () => {
  const actor = { x: 8, y: 9, step: { fromX: 8, fromY: 10, started: 0, duration: LEAGUE_STEP, frame: 2 } };
  for (let frame = 0; frame < 17; frame++) {
    const pose = cameraPose(actor, frame * FRAME_MS);
    assert.equal(pose.y, 10 - Math.floor(frame / 2) / 8);
    assert.equal(pose.frame, frame >= 8 && frame < 16 ? 2 : 0);
  }
  assert.deepEqual(cameraPose(actor, 500), { x: 8, y: 9, frame: 0 });
});

test("the League uses the arena approach tiles and shorter Champion introduction", () => {
  for (let i = 0; i < 4; i++) {
    assert.deepEqual(roomFor(i).position, [8, 5]);
    assert.deepEqual(roomFor(i).spawn, [8, 10]);
    assert.equal(vsLength(i), 348);
  }
  assert.deepEqual(roomFor(4).position, [8, 11]);
  assert.deepEqual(roomFor(4).spawn, [8, 15]);
  assert.equal(vsLength(4), 308);
  assert.deepEqual(LIFTS.map(lift => lift.frames), [414, 334, 462]);
});

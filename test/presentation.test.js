import assert from "node:assert/strict";
import test from "node:test";
import { HEIGHT, ROUTE_HEIGHT, ROUTE_WIDTH, WALK_MS, WIDTH } from "../src/data.js";
import { advanceDialogue, dialogueFrame, makeDialogue } from "../src/dialogue.js";
import { textWidth } from "../src/font.js";
import { actorFoot, cameraAt } from "../src/world.js";

test("walking interpolates in world pixels and the camera clamps on both axes", () => {
  const actor = { x: 13, y: 10, step: { fromX: 12, fromY: 10, started: 100, duration: WALK_MS, frame: 2 } };
  assert.deepEqual(actorFoot(actor, 100), { x: 200, y: 151, lift: 0, frame: 2 });
  assert.deepEqual(actorFoot(actor, 100 + WALK_MS / 2), { x: 208, y: 151, lift: 0, frame: 2 });
  assert.deepEqual(actorFoot(actor, 100 + WALK_MS), { x: 216, y: 151, lift: 0, frame: 0 });
  assert.deepEqual(cameraAt(208, 173), { x: 80, y: 69 });
  assert.deepEqual(cameraAt(0, 0), { x: 0, y: 0 });
  assert.deepEqual(cameraAt(ROUTE_WIDTH, ROUTE_HEIGHT), { x: ROUTE_WIDTH - WIDTH, y: ROUTE_HEIGHT - HEIGHT });
});

test("finishing a text reveal and advancing a page are separate actions", () => {
  const first = "반바지 꼬마 용태는\n찌르꼬를 내보냈다!";
  const second = "가랏! 모부기!";
  const dialogue = makeDialogue([first, second], 100);
  assert.equal(dialogue.pages.length, 2);
  assert.equal(dialogue.pages[0].join("\n"), first);
  assert(dialogue.pages.every((page) => page.every((line) => textWidth(line) <= 221)));
  assert.deepEqual(dialogueFrame(dialogue, 200), { lines: ["반바지", ""], complete: false });
  assert.equal(advanceDialogue(dialogue, 200), false);
  assert.equal(dialogue.page, 0);
  assert.equal(dialogueFrame(dialogue, 200).lines.join("\n"), first);
  assert.equal(advanceDialogue(dialogue, 250), false);
  assert.equal(dialogue.page, 1);
  assert.equal(dialogueFrame(dialogue, 250).complete, false);
  assert.equal(advanceDialogue(dialogue, 250), false);
  assert.equal(advanceDialogue(dialogue, 300), true);
});

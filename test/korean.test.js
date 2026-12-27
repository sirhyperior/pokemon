import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import { trainer, moves, species } from "../src/data.js";
import { makeDialogue } from "../src/dialogue.js";
import { fitText, textWidth } from "../src/font.js";
import font from "../src/ko-font.json" with { type: "json" };
import { attackMessage, formatMessage, ko, sendOut, trainerMessage } from "../src/korean.js";

const banks = JSON.parse(readFileSync(new URL("../local/ko/messages.json", import.meta.url), "utf8"));
const original = (bank, row) => banks[bank][row].replace(/\|$/, "");

test("the Youngster's opening, defeat and rematch preserve the Korean lines", () => {
  assert.equal(trainer.name, [banks[613][2], banks[612][1]].join(" "));
  for (const [dialogue, entry] of [[trainer.dialogue, 12], [trainer.defeat, 13], [trainer.rematch, 15]]) {
    assert.equal(dialogue, original(611, entry));
    assert.deepEqual(makeDialogue(dialogue, 0).pages, [original(611, entry).split("\n")]);
  }
});

test("the Korean battle messages use cartridge strings including the correct particles", () => {
  const source = { intro: 969, send: 972, go: 979, win: 839, loss: 36, blackout: 37,
    bag: 593, run: 793, strong: 780, weak: 779, recall: 984 };
  for (const [key, entry] of Object.entries(source)) assert.equal(ko.battle[key], original(367, entry));
  assert.equal(trainerMessage(ko.battle.intro), "반바지 꼬마 용태가\n승부를 걸어왔다!");
  assert.equal(trainerMessage(ko.battle.win), "반바지 꼬마 용태와의\n승부에서 이겼다!");
  assert.equal(sendOut("rival", "찌르꼬"), "반바지 꼬마 용태는\n찌르꼬를 내보냈다!");
  assert.equal(sendOut("rival", "달빛콩"), "반바지 꼬마 용태는\n달빛콩을 내보냈다!");
  assert.equal(formatMessage(ko.battle.prompt, "달빛콩"), "달빛콩은 무엇을 할까?");
  assert.equal(formatMessage(ko.battle.prompt, "모부기"), "모부기는 무엇을 할까?");
  assert.deepEqual(ko.commands, [924, 926, 925, 927].map(i => original(367, i)));
});

test("default moves use their own Korean attack lines on both sides", () => {
  const ids = { scratch: 10, wing: 17, tackle: 33, ember: 52, razor: 75, struggle: 165, spark: 209 };
  for (const [key, id] of Object.entries(ids)) {
    assert.equal(moves[key].name, banks[637][id]);
    for (const side of ["player", "rival"]) {
      const source = original(0, id * 3 + (side === "player" ? 0 : 2));
      const actual = attackMessage(side, "모부기", key, moves[key]);
      assert.equal(actual, formatMessage(source, "모부기"));
      assert(!actual.includes("<"));
    }
  }
  assert.equal(attackMessage("player", "모부기", "custom0", moves.scratch), "모부기의\n할퀴기 공격!");
  assert.equal(attackMessage("player", "달빛콩", "custom0", { name: "용암펀치" }), "달빛콩의\n용암펀치!");
  assert.deepEqual(Object.values(species).map(m => m.name), [387, 390, 396, 403].map(i => banks[408][i]));
});

test("native glyphs cover the encounter and long editor names stay inside the HUD", () => {
  for (const c of JSON.stringify(ko).match(/[가-힣]/gu)) assert(font.ids[c], c);
  assert.equal(textWidth("가"), 12);
  assert.equal(textWidth("PP"), 12);
  assert.equal(textWidth("도망간다"), 48);
  assert(textWidth(fitText("아주긴포켓몬이름", 70)) <= 70);
  for (const entry of [trainer.dialogue, trainer.rematch, ko.battle.run, trainerMessage(ko.battle.intro)]) {
    assert(entry.split("\n").every(line => textWidth(line) <= 221));
  }
});

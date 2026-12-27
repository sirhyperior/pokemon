import assert from "node:assert/strict";
import test from "node:test";
import { createBattle } from "../src/battle.js";
import { dialogueFrame, FRAME_MS, makeDialogue } from "../src/dialogue.js";
import { displayedHp, entryPose, FLASH_FRAMES, playDue, timeline, victoryOffset, VICTORY_REPLY_FRAME } from "../src/battleTiming.js";
import { fadeChannel, motion } from "../src/effects.js";

function planFor(event, previous) {
  return timeline(event, previous, makeDialogue(event.text || " ", 0));
}

test("normal text starts on the first refresh and prints once every four frames", () => {
  const dialogue = makeDialogue("가랏! 모부기!", 100);
  for (const [frame, visible] of [[-1,""],[1,"가"],[4,"가"],[5,"가랏"],[9,"가랏!"]]) {
    assert.equal(dialogueFrame(dialogue, 100 + frame * FRAME_MS).lines[0], visible);
  }
});

test("misses do not trigger attack particles or contact sounds", () => {
  const battle = createBattle(() => .99);
  const turn = battle.act({ kind: "move", id: "tackle" });
  const attacks = turn.filter(e => e.animation === "attack");
  assert.equal(attacks.length, 2);
  for (const attack of attacks) {
    const plan = planFor(attack);
    assert.equal(plan.move, undefined);
    assert.deepEqual(plan.sounds, []);
  }
});

test("a 37 HP gauge uses fractional steps over six frames of flicker per flash", () => {
  const battle = createBattle(() => .25);
  const [attack, hit] = battle.act({ kind: "move", id: "razor" });
  const state = { event: hit, view: hit.view, previousView: attack.view };
  const plan = planFor(hit, attack.view);
  assert.equal(displayedHp(state,"player",FLASH_FRAMES-2),37);
  assert.equal(displayedHp(state,"player",FLASH_FRAMES),36);
  assert.equal(displayedHp(state,"player",plan.printAt),hit.view.player.members[0].hp);
  assert.equal(plan.sounds[0].id,"strong");
});

test("move sequences play once per cue when the browser skips refreshes", () => {
  const attack = createBattle(() => .25).act({ kind: "move", id: "razor" })
    .find(e => e.animation === "attack" && e.side === "player");
  const { sounds, duration } = planFor(attack);
  const played = [];
  const output = { cue: (id, options) => played.push([id, options.frame]) };
  for (const frame of [-1, 2, 19, 19, duration, duration+1]) playDue(sounds, frame, output);
  assert.deepEqual(played, [
    ["razor0",0], ["razor1",30], ["razor2",64], ["razor2",70],
    ["razor2",76], ["razor2",82], ["razor2",88],
  ]);
});

test("throw, ball release, species delay and sprite changes stay ordered", () => {
  const view = createBattle().snapshot();
  const member = view.player.members[0];
  const plan = planFor({ view, animation:"enter", side:"player", throwPose:true, cue:member.sprite });
  assert.deepEqual(plan.sounds.map(s => s.id),["throw","release","turtwig"]);
  assert.equal(plan.sounds[1].frame + 621, 727);
  assert.equal(plan.sounds[2].frame + 621, 762);
  assert.equal(entryPose(member,"player",10).tile,0);
  assert.equal(entryPose(member,"player",20).tile,1);
  assert.equal(entryPose(member,"player",40).tile,0);
  assert.ok(plan.duration > plan.sounds[2].frame);
});

test("all seven built-in effects end and custom moves use a type fallback", () => {
  const view = createBattle().snapshot();
  for (const moveId of ["scratch","tackle","razor","spark","wing","ember","struggle","custom"]) {
    const plan = planFor({ view, animation:"attack", side:"player", moveId, type:"Fire" });
    assert.equal(plan.move,moveId === "custom" ? "ember" : moveId);
    assert.ok(plan.sounds.length && plan.sounds.every(cue => cue.frame < plan.duration));
    for (const attacker of [false,true]) {
      for (let f = -1; f <= plan.duration; f++) {
        const pose = motion(plan.move,attacker,f);
        assert.ok([pose.x,pose.y,pose.flash].every(Number.isFinite));
      }
    }
  }
});

test("Korean battle text leaves seven refreshes between lines", () => {
  const dialogue = makeDialogue("가랏!\n모부기!", 0);
  dialogue.battle = true;
  for (const [frame, line] of [[9,""], [15,""], [16,"모"], [20,"모부"]]) {
    assert.equal(dialogueFrame(dialogue, frame * FRAME_MS).lines[1], line);
  }
});

test("the opening fade matches the native five-bit sky and text panel", () => {
  assert.deepEqual([24,89,148].map((v,i) => fadeChannel(v,14,true,i === 1)), [222,230,238]);
  assert.deepEqual([0,1,2].map(i => fadeChannel(255,8,false,i === 1)), [123,121,123]);
});

test("the defeated trainer finishes sliding in before the victory reply", () => {
  assert.deepEqual([120,130,140,150,VICTORY_REPLY_FRAME].map(victoryOffset),[104,79,54,32,32]);
  const view = createBattle(() => .25).snapshot();
  const plan = planFor({ view, animation: "faint", side: "rival", cue: "faint" });
  assert.equal(plan.printAt - plan.sink, 22);
});

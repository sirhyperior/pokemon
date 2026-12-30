import assert from "node:assert/strict";
import test from "node:test";
import { readFile } from "node:fs/promises";
import { createBattle } from "../src/battle.js";
import { damage, magnitude, rivalReplacement } from "../src/battleRules.js";
import { active, battlePageDue, exitDarkness, introSounds, leaderDrop, stockPosition, timeline } from "../src/battleTiming.js";
import { moves, species, teams, trainer } from "../src/data.js";
import { FRAME_MS, makeDialogue, textFrames } from "../src/dialogue.js";
import { installRoster, leaders, newRun } from "../src/leagueData.js";
import { prepareDemo } from "../src/studentDemo.js";
import { installTopStudent, studentMoves, topStudent } from "../src/topStudent.js";

installRoster();
installTopStudent();
Object.assign(trainer, topStudent);
const move = id => ({ kind: "move", id });
const player = battle => active(battle.snapshot().player);
const rival = battle => active(battle.snapshot().rival);

test("field pages wait for input while battle narration follows its animation and result timers", () => {
  const dialogue = makeDialogue(["승리!", ...topStudent.defeat], 0);
  const state = { mode: "challenge", dialogue, startedAt: 0, view: { result: "win" } };
  const due = frame => battlePageDue(state, frame * FRAME_MS);
  for (state.mode of ["challenge","talk","command","notice"]) assert.equal(due(6000), false);
  state.mode = "intro";
  assert.equal(due(261), false);
  assert.equal(due(262), true);
  state.mode = "result";
  assert.equal(due(153), false);
  assert.equal(due(154), true);
  dialogue.page = 1;
  assert.equal(due(textFrames(dialogue) + 66), true);
  dialogue.page = 2;
  assert.equal(due(textFrames(dialogue) + 171), false);
  assert.equal(due(textFrames(dialogue) + 172), true);
  state.mode = "events";
  state.dialogue = makeDialogue("지진!", 0);
  state.plan = { start: 20 * FRAME_MS, duration: 375 };
  assert.equal(due(394), false);
  assert.equal(due(395), true);
});

test("the first room uses all six recorded starter moves only when the layers are available", async () => {
  const { layers } = JSON.parse(await readFile("public/assets/platinum/student-moves.json", "utf8"));
  for (const sourceMove of ["rock", "dig", "scratch", "razor", "ember", "tackle"]) {
    const view = createBattle(() => .25).snapshot();
    const moveId = moves[sourceMove].animation ?? sourceMove;
    const event = { view, sourceMove, moveId, animation: "attack", side: "player" };
    const message = makeDialogue(moves[sourceMove].name, 0);
    const plan = timeline(event, view, message, layers);
    assert.equal(plan.move, sourceMove);
    assert.equal(plan.duration, layers[sourceMove + ".player"].length);
    assert.ok(plan.sounds.every(cue => cue.frame < plan.duration));
    assert.equal(timeline(event, view, message).move, moveId);
  }
});

test("the first leader drops after the slide and both party rails settle by frame 96", () => {
  assert.deepEqual([64, 66, 68, 70, 72, 74].map(leaderDrop), [null, -32, -32, -24, -10, 0]);
  assert.deepEqual([54, 56, 60, 66].map(f => stockPosition(f, 0)), [-10, 8, 44, 92]);
  assert.deepEqual(Array.from({ length: 6 }, (_, i) => stockPosition(96, i)), [86,70,54,38,22,6]);
});

test("the CPUK exit holds black until the five field reveal steps", () => {
  assert.deepEqual([0, 5, 6, 9, 10, 30, 33, 34, 111].map(exitDarkness),
    [0, 0, 2, 2, 4, 14, 14, 16, 16]);
  assert.deepEqual(Array.from({ length: 11 }, (_, i) => exitDarkness(112 + i)),
    [13, 13, 10, 10, 8, 8, 5, 5, 2, 2, 0]);
});

test("both attack directions retain the full cartridge move duration", () => {
  const view = createBattle(() => .25).snapshot();
  for (const side of ["rival", "player"]) {
    for (const [moveId, frames] of [["earthquake", 375], ["hyperBeam", 252]]) {
      const plan = timeline({ animation: "attack", side, moveId, view }, view, makeDialogue(["공격"], 0));
      assert.equal(plan.move, moveId);
      assert.equal(plan.duration, frames);
    }
  }
});

// A very slow target makes the new moves easy to test in isolation.
function match(ids, roll = .25, target = {}) {
  species.practice = { ...species.turtwig, hp: 600, speed: 1, attack: 1, type: "Normal", moves: ["scratch"], ...target };
  teams.rival = ["practice"];
  const party = prepareDemo(newRun()).party;
  const member = active(party);
  Object.assign(member, { type: "Normal", speed: 120, moves: ids.map(id => ({ id, pp: moves[id].pp })) });
  return createBattle(() => roll, party);
}

test("only the first leader changes and both dialogue pairs have one page per line", () => {
  assert.equal(leaders[0], topStudent);
  assert.equal(leaders[1].name, "태산");
  assert.equal(topStudent.name, "전교 1등");
  for (const lines of [topStudent.dialogue, topStudent.defeat]) {
    assert.equal(makeDialogue(lines, 0).pages.length, 2);
  }
  assert.equal(Object.keys(studentMoves).length, 15);
  assert.deepEqual(topStudent.team.map(id => {
    const m = species[id];
    return [m.name, m.type, m.secondary, m.hp, m.attack, m.defense, m.speed, ...m.moves.map(k => moves[k].name)];
  }), [
    ["북수리", "Flying", null, 84, 98, 70, 80, "밤새기", "낮잠", "태풍", "공습"],
    ["전교 2등", "Dark", null, 73, 86, 88, 60, "밤새기", "우월감", "맞짱", "문제 내기"],
    ["과학괴물", "Poison", "Psychic", 103, 93, 67, 74, "정상파", "묽은염산", "지진", "증류수"],
    ["입시의 악마", "Normal", null, 71, 82, 64, 112, "파괴광선", "불합격", "스트레스", "눈물"],
  ]);
  assert.equal(introSounds(4).filter(s => s.id === "occupied").length, 4);
});

test("the first reserve depends on coverage, both types, party order and damage fallback", () => {
  teams.rival = topStudent.team;
  const { rival: party } = createBattle().snapshot();
  assert.equal(active(party).sprite, "buksuri");
  const next = (type, secondary) => rivalReplacement(party, { type, secondary, defense: 100 });
  assert.equal(next("Grass"), 2);
  assert.equal(next("Fire"), 2);
  assert.equal(next("Normal"), 1);
  assert.equal(next("Psychic"), 1);
  assert.equal(next("Ground", "Flying"), 3);
  assert.equal(next("Water"), 3);
  party.members[2].hp = 0;
  assert.equal(next("Fire"), 3);
});

test("all-nighter raises attack two stages and lowers defense one, with no target damage or permanent buffs", () => {
  const battle = match(["allNighter"]);
  const before = player(battle);
  battle.act(move("allNighter"));
  const after = player(battle);
  assert.equal(rival(battle).hp, 600);
  assert.equal(after.attackStage, 2);
  assert.equal(after.defenseStage, -1);
  assert.ok(damage(after, before, 55, "Normal") > damage(before, before, 55, "Normal"));
  assert.ok(damage(before, after, 55, "Normal") > damage(before, before, 55, "Normal"));
  for (let i=0; i<7; i++) battle.act(move("allNighter"));
  assert.equal(player(battle).attackStage, 6);
  assert.equal(player(battle).defenseStage, -6);
  battle.act({ kind: "switch", index: 1 });
  assert.equal(battle.snapshot().player.members[0].attackStage, undefined);
});

test("a nap heals 20 per turn up to max HP, blocks two attacks without spending PP and ends", () => {
  const battle = match(["nap", "brawl"]);
  const saved = battle.snapshot().player;
  active(saved).hp = 50;
  const b = createBattle(() => .25, saved);
  for (const [id, remaining] of [["nap",2], ["brawl",1], ["brawl",0]]) {
    const events = b.act(move(id));
    const heal = events.findIndex(e => e.animation === "heal");
    assert.ok(heal > 0);
    const old = active(events[heal-1].view.player);
    assert.equal(player(b).hp, Math.min(old.hp + 20, old.maxHp));
    assert.equal(player(b).sleep, remaining);
    assert.equal(player(b).moves[1].pp, 30);
  }
  b.act(move("brawl"));
  assert.equal(player(b).moves[1].pp, 29);
});

test("quiz confuses after damage, stress does no damage, and a self-hit spends no move PP", () => {
  for (const id of ["quiz", "stress"]) {
    const b = match([id]);
    const events = b.act(move(id));
    assert.ok(events.some(e => e.text.includes("자신을 공격")));
    assert.equal(rival(b).moves[0].pp, moves.scratch.pp);
    const confused = events.find(e => e.text.includes("혼란에 빠졌다"));
    assert.equal(active(confused.view.rival).hp === 600, id === "stress");
    assert.equal(rival(b).confusion, 1);
  }
  const b = match(["quiz"], .99);
  b.act(move("quiz"));
  assert.equal(rival(b).hp, 600);
  assert.equal(player(b).moves[0].pp, 14);
  assert.equal(rival(b).confusion, undefined);
});

test("poison uses the 50 percent threshold, respects immunity and deals one eighth at turn end", () => {
  for (const [roll,type,expected] of [[.49,"Normal",true],[.5,"Normal",false],[.1,"Poison",false],[.1,"Steel",false]]) {
    const b = match(["diluteAcid"], roll, { type });
    const events = b.act(move("diluteAcid"));
    assert.equal(Boolean(rival(b).poison), expected);
    if (expected) {
      const hit = events.find(e => e.animation === "hit");
      assert.equal(active(hit.view.rival).hp - rival(b).hp, 75);
    }
    if (type === "Steel") assert.equal(rival(b).hp, 600);
  }
});

test("distilled water always hits for damage and clears active conditions without resetting stages", () => {
  const b = match(["distilledWater"], .99, { sleep: 2, confusion: 3 });
  const saved = b.snapshot().player;
  Object.assign(active(saved), { poison: true, confusion: 3, attackStage: 2 });
  saved.members[1].poison = true;
  const clean = createBattle(() => .99, saved);
  clean.act(move("distilledWater"));
  assert.ok(rival(clean).hp < 600);
  for (const m of [player(clean), rival(clean)]) assert.ok(!m.poison && !m.sleep && !m.confusion);
  assert.equal(player(clean).attackStage, 2);
  assert.ok(clean.snapshot().player.members[1].poison);
});

test("standing wave uses seven weighted power bands without changing the move record", () => {
  assert.deepEqual([0,.05,.15,.35,.65,.85,.95].map(n => magnitude(n).power), [10,30,50,70,90,110,150]);
  const low = match(["standingWave"], .01);
  const high = match(["standingWave"], .98);
  low.act(move("standingWave"));
  high.act(move("standingWave"));
  assert.ok(rival(high).hp < rival(low).hp);
  assert.equal(moves.standingWave.power, 1);
});

test("hyper beam recharges for exactly one turn on hit, even across a knockout, but not on a miss or immunity", () => {
  for (const [roll,type,success] of [[.25,"Normal",true],[.95,"Normal",false],[.25,"Ghost",false]]) {
    const b = match(["hyperBeam"], roll, { type });
    b.act(move("hyperBeam"));
    b.act(move("hyperBeam"));
    assert.equal(player(b).moves[0].pp, success ? 4 : 3);
    b.act(move("hyperBeam"));
    assert.equal(player(b).moves[0].pp, success ? 3 : 2);
  }
  const party = match(["hyperBeam"]).snapshot().player;
  teams.rival = ["buksuri","runnerUp"];
  const b = createBattle(() => .25, party);
  b.act(move("hyperBeam"));
  assert.equal(rival(b).sprite, "runnerUp");
  assert.ok(b.act(move("hyperBeam")).some(e => e.text.includes("움직일 수 없다")));
});

test("every move spends one PP and plays timed cues, both sprite views, icons and cries are packaged", async () => {
  for (const id of Object.keys(studentMoves)) {
    const b = match([id]);
    const before = b.snapshot();
    const [event] = b.act(move(id));
    const plan = timeline(event, before, makeDialogue(event.text, 0));
    assert.equal(player(b).moves[0].pp, moves[id].pp-1, id);
    assert.equal(plan.move, moves[id].animation ?? id);
    assert.ok(plan.sounds.length && plan.sounds.every(s => s.frame < plan.duration));
  }
  const assets = JSON.parse(await readFile("public/assets/custom/topStudent.json", "utf8"));
  for (const id of topStudent.team) {
    for (const [key,width,height] of [["creature."+id+".front",160,80],["creature."+id+".back",160,80],["icon."+id,32,64]]) {
      const bytes = await readFile("public/assets/" + assets.graphics[key]);
      assert.equal(bytes.readUInt32BE(16), width);
      assert.equal(bytes.readUInt32BE(20), height);
      assert.equal(bytes[25], 6);
    }
    const wav = await readFile("public/assets/" + assets.audio[id]);
    assert.equal(wav.toString("ascii",0,4), "RIFF");
  }
});

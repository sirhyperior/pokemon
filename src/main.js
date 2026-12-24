import "./style.css";
import { ko, sendOut, trainerMessage } from "./korean.js";
import { setupEditor } from "./editor.js";
import { loadAssets } from "./assets.js";
import { createAudio } from "./audio.js";
import { createBattle } from "./battle.js";
import { canWalk, directions, facesTrainer, HEIGHT, moves, route, spawn, trainer, WALK_MS, WIDTH } from "./data.js";
import { advanceDialogue, makeDialogue } from "./dialogue.js";
import { makeRenderer } from "./render.js";

const canvas = document.querySelector("#game");
const overlay = document.querySelector("#choices");
const announcement = document.querySelector("#announcement");
const soundButton = document.querySelector("#sound");
const soundLabel = document.querySelector("#sound-label");

const assets = await loadAssets();
const audio = createAudio(assets.audio);
let render = makeRenderer(canvas, assets.graphics);

const keys = {
  KeyW: "up", ArrowUp: "up", KeyS: "down", ArrowDown: "down",
  KeyA: "left", ArrowLeft: "left", KeyD: "right", ArrowRight: "right",
};
const opposites = { up: "down", down: "up", left: "right", right: "left" };
const heldDirections = new Map();
let confirmHeld = false;
let battle;
let events = [];
let muted = false;
let queuedFacing = null;
let walkFrame = 1;

const state = {
  actor: { ...spawn }, trainerFacing: trainer.facing, mode: "field", nearTrainer: false,
  dialogue: null, speaker: "", view: null, previousView: null, event: null, choices: [], selected: 0, startedAt: 0,
};

const editor = setupEditor(assets.graphics, () => {
  heldDirections.clear();
  queuedFacing = null;
  render = makeRenderer(canvas, assets.graphics);
});

await editor.ready;

function announce(text) {
  announcement.textContent = text;
}

function menuOption(title, index, action) {
  return { title, action, x: 123 + index % 2 * 64, y: 148 + Math.floor(index / 2) * 20, width: 63, height: 19 };
}

function card(title, subtitle, index, action, disabled = false, type) {
  return { title, subtitle, action, disabled, type, x: 8 + index * 120, y: 148, width: 119, height: 36 };
}

function menuChoices() {
  if (state.mode === "command") {
    return ko.commands.map((title, index) => menuOption(title, index, ["fight", "party", "bag", "run"][index]));
  }
  const party = state.view?.player;
  if (state.mode === "moves") {
    const member = party.members[party.active];
    const slots = member.moves.some(({ pp }) => pp > 0) ? member.moves : [{ id: "struggle", pp: Infinity }];
    return slots.map(({ id, pp }, index) => {
      const move = moves[id];
      const type = ko.types[move.type];
      const subtitle = pp === Infinity ? type : `${type} PP ${pp}/${move.pp}`;
      return card(move.name, subtitle, index, { kind: "move", id }, pp <= 0, move.type);
    });
  }
  if (state.mode === "party" || state.mode === "replace") {
    return party.members.map((member, index) => {
      const active = index === party.active;
      const status = member.hp === 0 ? "기절" : active ? "배틀 중" : `HP ${member.hp}/${member.maxHp}`;
      return card(member.name, status, index, { kind: "switch", index }, active || member.hp === 0);
    });
  }
  return [];
}

function syncButtons() {
  overlay.replaceChildren();
  const targets = [...state.choices];
  if (state.mode === "field" && state.nearTrainer) {
    targets.push({ title: `${trainer.name}에게 도전`, x: 0, y: 0, width: WIDTH, height: HEIGHT });
  }
  if (["challenge", "intro", "notice", "events", "result"].includes(state.mode)) {
    targets.push({ title: state.mode === "result" ? "201번도로로 돌아가기" : "계속", x: 8, y: 142, width: 240, height: 42 });
  }
  for (const [index, choice] of targets.entries()) {
    const button = document.createElement("button");
    button.className = "choice";
    button.type = "button";
    button.setAttribute("aria-label", [choice.title, choice.subtitle].filter(Boolean).join(", "));
    button.disabled = Boolean(choice.disabled);
    button.style.left = `${choice.x / WIDTH * 100}%`;
    button.style.top = `${choice.y / HEIGHT * 100}%`;
    button.style.width = `${choice.width / WIDTH * 100}%`;
    button.style.height = `${choice.height / HEIGHT * 100}%`;
    const select = () => {
      if (state.choices.length) state.selected = index;
    };
    button.addEventListener("pointerenter", select);
    button.addEventListener("focus", select);
    button.addEventListener("click", () => {
      select();
      audio.unlock();
      confirm();
    });
    overlay.append(button);
  }
}

function announcePage() {
  const text = state.dialogue.pages[state.dialogue.page].join(" ");
  announce(state.speaker ? `${state.speaker}. ${text}` : text);
}

function show(mode, message, speaker = "") {
  state.mode = mode;
  editor.button.disabled = mode !== "field";
  state.startedAt = performance.now();
  state.dialogue = message ? makeDialogue(message, state.startedAt) : null;
  state.speaker = speaker;
  state.choices = menuChoices();
  state.selected = Math.max(0, state.choices.findIndex(({ disabled }) => !disabled));
  syncButtons();
  const prompts = {
    command: "행동을 선택하세요.", moves: "기술을 선택하세요.", party: "교체할 포켓몬을 선택하세요.",
    replace: "포켓몬이 쓰러졌습니다. 다음 포켓몬을 선택하세요.",
  };
  if (state.dialogue) announcePage();
  else if (prompts[mode]) announce(prompts[mode]);
}

function updateFacing() {
  const nearTrainer = state.mode === "field" && !state.actor.step && facesTrainer(state.actor);
  if (nearTrainer === state.nearTrainer) return;
  state.nearTrainer = nearTrainer;
  syncButtons();
  if (nearTrainer) announce(`E 키를 눌러 ${trainer.name}에게 도전하세요.`);
}

function walk(now) {
  const actor = state.actor;
  const ends = actor.step ? actor.step.started + actor.step.duration : now;
  if (now < ends) return;
  actor.step = null;
  const facing = queuedFacing ?? [...heldDirections.values()].at(-1);
  queuedFacing = null;
  if (!facing) {
    updateFacing();
    return;
  }
  const [dx, dy] = directions[facing];
  actor.facing = facing;
  const jump = facing === "down" && route[actor.y + 1]?.[actor.x] === "L";
  const distance = jump ? 2 : 1;
  if (canWalk(actor.x + dx, actor.y + dy * distance)) {
    actor.step = {
      fromX: actor.x, fromY: actor.y, started: Math.max(ends, now - 50), duration: WALK_MS * distance, jump, frame: walkFrame,
    };
    walkFrame = walkFrame === 1 ? 2 : 1;
    actor.x += dx;
    actor.y += dy * distance;
  }
  updateFacing();
}

function beginBattle() {
  battle = createBattle();
  state.view = battle.snapshot();
  audio.scene("battle");
  show("intro", trainerMessage(ko.battle.intro));
}

function playEvents(next) {
  if (!next.length) return;
  events = next;
  showNextEvent();
}

function showNextEvent() {
  const event = events.shift();
  state.event = event ?? null;
  if (!event) {
    state.view = battle.snapshot();
    show(state.view.phase === "replace" ? "replace" : "command");
    return;
  }
  if (!event.text) event.text = state.dialogue?.pages.at(-1).join("\n") ?? " ";
  state.previousView = state.view;
  state.view = event.view;
  if (event.view.phase === "result") {
    show("result", event.text);
    audio.scene(event.view.result === "win" ? "victory" : null);
    return;
  }
  if (event.cue) audio.cue(event.cue);
  show("events", event.text);
  if (event.animation === "hit" && event.cue === "hit") state.dialogue.revealed = true;
}

function returnToTrail() {
  state.trainerFacing = trainer.facing;
  state.nearTrainer = facesTrainer(state.actor);
  state.event = null;
  state.view = null;
  battle = null;
  audio.scene("route");
  show("field");
  announce(`${ko.route}로 돌아왔습니다. E 키를 누르면 다시 승부할 수 있습니다.`);
}

function confirm() {
  if (state.mode === "events" && performance.now() - state.startedAt < 280) return;
  if (state.dialogue) {
    const page = state.dialogue.page;
    if (!advanceDialogue(state.dialogue, performance.now())) {
      if (page !== state.dialogue.page) {
        audio.cue("confirm");
        announcePage();
      }
      return;
    }
  }
  if (state.mode === "field") {
    if (state.actor.step || !facesTrainer(state.actor)) return;
    heldDirections.clear();
    queuedFacing = null;
    state.trainerFacing = opposites[state.actor.facing];
    audio.cue("confirm");
    show("challenge", trainer.dialogue);
  } else if (state.mode === "challenge") {
    audio.cue("confirm");
    show("transition");
  } else if (state.mode === "intro") {
    const rival = state.view.rival.members[0];
    const player = state.view.player.members[0];
    playEvents([
      { text: sendOut("rival", rival.name), animation: "enter", opening: true, side: "rival", cue: rival.cry ?? rival.sprite, view: state.view },
      { text: sendOut("player", player.name), animation: "enter", side: "player", cue: player.cry ?? player.sprite, view: state.view },
    ]);
  } else if (state.mode === "events") {
    showNextEvent();
  } else if (state.mode === "result") {
    returnToTrail();
  } else if (state.mode === "notice") {
    show("command");
  } else {
    const choice = state.choices[state.selected];
    if (!choice || choice.disabled) return;
    audio.cue("confirm");
    if (choice.action === "fight") show("moves");
    else if (choice.action === "party") show("party");
    else if (choice.action === "bag") show("notice", "가방이 비어 있다!");
    else if (choice.action === "run") show("notice", ko.battle.run);
    else playEvents(battle.act(choice.action));
  }
}

function back() {
  if (state.mode === "challenge") returnToTrail();
  else if (["moves", "party", "notice"].includes(state.mode)) show("command");
}

function select(facing) {
  const count = state.choices.length;
  if (count < 2) return;
  const vertical = facing === "up" || facing === "down";
  if (count === 4) state.selected ^= vertical ? 2 : 1;
  else if (!vertical) state.selected ^= 1;
  else return;
  const choice = state.choices[state.selected];
  announce([choice.title, choice.subtitle].filter(Boolean).join(", "));
  audio.cue("cursor");
}

window.addEventListener("keydown", (event) => {
  if (editor.dialog.open) return;
  if (event.altKey || event.ctrlKey || event.metaKey) return;
  const facing = keys[event.code];
  if (!facing && event.code !== "KeyE" && event.code !== "Escape") return;
  event.preventDefault();
  audio.unlock();

  if (facing && state.mode === "field") {
    if (!heldDirections.has(event.code) && !event.repeat) {
      heldDirections.set(event.code, facing);
      queuedFacing = facing;
    }
  } else if (event.code === "KeyE" && !event.repeat && !confirmHeld) {
    confirmHeld = true;
    confirm();
  } else if (!event.repeat && event.code === "Escape") {
    back();
  } else if (!event.repeat && facing) {
    select(facing);
  }
});

window.addEventListener("keyup", ({ code }) => {
  heldDirections.delete(code);
  if (code === "KeyE") confirmHeld = false;
});

window.addEventListener("blur", () => {
  heldDirections.clear();
  queuedFacing = null;
  confirmHeld = false;
});

soundButton.addEventListener("click", () => {
  muted = !muted;
  audio.mute(muted);
  audio.unlock();
  soundButton.setAttribute("aria-pressed", String(muted));
  soundButton.setAttribute("aria-label", muted ? "소리 켜기" : "소리 끄기");
  soundLabel.textContent = muted ? "소리 꺼짐" : "소리 켜짐";
});

function tick(now) {
  if (state.mode === "field" && !editor.dialog.open) walk(now);
  if (state.mode === "transition" && now - state.startedAt >= 380) beginBattle();
  if (state.mode === "events" && state.dialogue.pages.length === 1) {
    const readTime = state.event.cue === "hit" ? 500 : Math.max(1100, state.event.text.length * 34 + 520);
    if (now - state.startedAt >= readTime) showNextEvent();
  }
  render(state, now);
  requestAnimationFrame(tick);
}

announce(`${ko.route}입니다. 반바지 꼬마 앞으로 가서 E 키를 누르세요.`);
requestAnimationFrame(tick);

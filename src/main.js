import "./style.css";
import { LEAGUE_STEP } from "./leaguePresentation.js";
import { createLeague } from "./league.js";
import { ko, sendOut, trainerMessage } from "./korean.js";
import { setupEditor } from "./editor.js";
import { loadAssets } from "./assets.js";
import { createAudio } from "./audio.js";
import { createBattle } from "./battle.js";
import { canWalk, directions, facesTrainer, HEIGHT, moves, route, spawn, trainer, WALK_MS, WIDTH } from "./data.js";
import { active, battlePageDue, displayedHp, EXIT_DURATION, FIELD_REVEAL, frameAt, INTRO_FRAMES, introSounds, playDue, timeline, TRANSITION_FRAMES } from "./battleTiming.js";
import { advanceDialogue, dialogueFrame, FRAME_MS, makeDialogue } from "./dialogue.js";
import { makeRenderer } from "./render.js";
import { cardBounds, nextChoice, touchBounds } from "./menu.js";

const canvas = document.querySelector("#game");
const overlay = document.querySelector("#choices");
const touch = document.querySelector("#touch");
const touchOverlay = document.querySelector("#touchChoices");
const layoutButton = document.querySelector("#layout");
const touchScreen = document.querySelector("#touchScreen");
const announcement = document.querySelector("#announcement");
const soundButton = document.querySelector("#sound");
const soundLabel = document.querySelector("#sound-label");

const assets = await loadAssets(document.body.hasAttribute("data-league"));
const audio = createAudio(assets.audio, assets.league?.loops);
if (assets.league) {
  // The captured Route 201 contact and release frames contain parts of its terrain.
  for (const key of Object.keys(assets.graphics)) {
    if (/^(contact|release)\./.test(key)) delete assets.graphics[key];
  }
}
let render = makeRenderer(canvas, assets.graphics, touch);

const keys = {
  KeyW: "up", ArrowUp: "up", KeyS: "down", ArrowDown: "down",
  KeyA: "left", ArrowLeft: "left", KeyD: "right", ArrowRight: "right",
};
const opposites = { up: "down", down: "up", left: "right", right: "left" };
const heldDirections = new Map();
let confirmHeld = false;
let battle;
let defeatedTrainer = false;
let events = [];
let muted = false;
let queuedFacing = null;

const state = {
  dual: false, actor: { ...spawn }, trainerFacing: trainer.facing, mode: "field", nearTrainer: false,
  dialogue: null, speaker: "", view: null, previousView: null, event: null, choices: [], selected: 0, startedAt: 0,
};

function stopWalking() {
  heldDirections.clear();
  queuedFacing = null;
}

const league = assets.league ? createLeague(assets, audio, state, {
  show, syncButtons, announce, stopWalking,
  useItem(id, index) {
    const next = battle.act({ kind: "item", id, index });
    playEvents(next);
    return next.length > 0;
  },
}) : null;
state.league = league;
const editor = league ? null : setupEditor(assets.graphics, () => {
  heldDirections.clear();
  queuedFacing = null;
  render = makeRenderer(canvas, assets.graphics, touch);
});

await editor?.ready;

function announce(text) {
  announcement.textContent = text;
}

function menuOption(title, index, action) {
  return { title, action, x: 123 + index % 2 * 66, y: 145 + Math.floor(index / 2) * 23, width: 66, height: 23 };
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
      return {
        title: move.name, subtitle, type: move.type, action: { kind: "move", id },
        disabled: pp <= 0, ...cardBounds(index, slots.length),
      };
    });
  }
  if (state.mode === "party" || state.mode === "replace") {
    return party.members.map((member, index) => {
      const active = index === party.active;
      const status = member.hp === 0 ? "기절" : active ? "배틀 중" : `HP ${member.hp}/${member.maxHp}`;
      return {
        title: member.name, subtitle: status, action: { kind: "switch", index },
        disabled: active || member.hp === 0, ...cardBounds(index, party.members.length),
      };
    });
  }
  return [];
}

function syncButtons() {
  overlay.replaceChildren();
  touchOverlay.replaceChildren();
  league?.refresh();
  const two = state.dual && !["field","challenge","talk"].includes(state.mode);
  touchScreen.hidden = !two;
  document.querySelector(".game-shell").classList.toggle("dual", two);
  if (league?.busy) {
    league.panel?.rows.forEach((row, i) => {
      const button = document.createElement("button");
      button.className = "choice";
      button.setAttribute("aria-label", [row.label, row.right].filter(Boolean).join(" "));
      const y = league.panel.winners ? 152 : 42 + i*29;
      Object.assign(button.style, { left: "9%", width: "82%", top: y/HEIGHT*100+"%", height: 29/HEIGHT*100+"%" });
      const point = () => league.point(i);
      button.addEventListener("pointerenter", point);
      button.addEventListener("focus", point);
      button.addEventListener("click", () => {
        audio.unlock();
        point();
        league.handle("KeyE");
      });
      overlay.append(button);
    });
    return;
  }
  const targets = state.choices.map((option,index) => {
    if (!two) return option;
    const [x,y,width,height] = touchBounds(option.action, index);
    return { ...option,x,y,width,height };
  });
  if (two && ["moves", "party"].includes(state.mode)) {
    targets.push({ title: ko.labels.back, cancel: true, x: 8,y: 152,width: 240,height:40 });
  }
  if (state.mode === "field" && state.nearTrainer) {
    targets.push({ title: `${trainer.name}에게 도전`, x: 0, y: 0, width: WIDTH, height: HEIGHT });
  }
  if (["challenge", "talk", "intro", "notice", "events", "result"].includes(state.mode)) {
    targets.push({ title: state.mode === "result" && !league ? "201번도로로 돌아가기" : "계속", x: 8, y: 142, width: 240, height: 42 });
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
      if (state.choices.length && !choice.cancel) state.selected = index;
    };
    button.addEventListener("pointerenter", select);
    button.addEventListener("focus", select);
    button.addEventListener("click", () => {
      select();
      state.touchInput = two && state.choices.length > 0;
      audio.unlock();
      if (choice.cancel) back();
      else confirm();
    });
    const layer = two && state.choices.length ? touchOverlay : overlay;
    layer.append(button);
  }
}

function announcePage() {
  const text = state.dialogue.pages[state.dialogue.page].join(" ");
  announce(state.speaker ? `${state.speaker}. ${text}` : text);
}

function show(mode, message, speaker = "") {
  state.pressed = null;
  if (state.dual && ((mode === "moves" && state.mode === "command") ||
      (mode === "events" && state.mode === "moves"))) {
    // Keep the previous panel visible while the button moves down and up.
    const image = touch.cloneNode(false);
    image.getContext("2d").drawImage(touch,0,0);
    const [x, y] = touchBounds(state.choices[state.selected].action, state.selected);
    state.pressed = mode === "moves"
      ? { image, frames: 15, area: [20,36,216,90] }
      : { image, frames: 14, area: [x+2,y,124,54] };
  }
  state.openMenu = mode === "command" && state.mode === "events";
  state.mode = mode;
  if (editor) editor.button.disabled = mode !== "field";
  state.startedAt = performance.now();
  state.dialogue = message ? makeDialogue(message, state.startedAt) : null;
  if (state.dialogue) state.dialogue.battle = Boolean(state.view);
  if (mode === "result" && state.view.result === "win") state.dialogue.started -= FRAME_MS;
  state.plan = null;
  if (mode === "intro") {
    state.dialogue.started += INTRO_FRAMES * FRAME_MS;
    state.plan = { start: state.startedAt, duration: 96, sounds: introSounds(state.view.rival.members.length) };
  }
  state.speaker = speaker;
  state.choices = menuChoices();
  state.selected = Math.max(0, state.choices.findIndex(({ disabled }) => !disabled));
  syncButtons();
  const prompts = {
    command: "행동을 선택하세요.", moves: "기술을 선택하세요.", party: ko.labels.party,
    replace: ko.labels.party,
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
  if (league?.interact(actor.x + dx, actor.y + dy, true)) return;
  const jump = !league && facing === "down" && route[actor.y + 1]?.[actor.x] === "L";
  const distance = jump ? 2 : 1;
  if ((league?.canWalk ?? canWalk)(actor.x + dx, actor.y + dy * distance)) {
    actor.step = {
      fromX: actor.x, fromY: actor.y, started: Math.max(ends, now - 50),
      duration: (league ? LEAGUE_STEP : WALK_MS) * distance, jump, frame: actor.nextFrame ?? 1,
    };
    actor.nextFrame = actor.step.frame === 1 ? 2 : 1;
    actor.x += dx;
    actor.y += dy * distance;
  }
  updateFacing();
}

function beginBattle() {
  battle = createBattle(Math.random, league?.party);
  state.view = battle.snapshot();
  show("intro", trainerMessage(ko.battle.intro));
}

function playEvents(next) {
  if (!next.length) return;
  next[0].first = true;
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
  const prior = state.dialogue?.pages.at(-1) ?? [];
  event.retain = !event.text;
  if (event.retain) event.text = prior.join("\n") || " ";
  state.previousView = state.view;
  state.view = event.view;
  if (event.view.phase === "result") {
    if (event.view.result === "win") defeatedTrainer = true;
    show("result", event.text);
    audio.scene(event.view.result === "win" ? league?.victoryTrack ?? "victory" : null);
    return;
  }
  show("events", event.text);
  const firstRoom = assets.graphics.sky === assets.graphics["stage.0"];
  const plan = timeline(event, state.previousView, state.dialogue, firstRoom ? assets.graphics.moveLayers : null);
  // The impact is audible two refreshes before the first damage blink.
  const hit = events[0];
  if (plan.move === "tackle" && hit?.animation === "hit") {
    hit.cued = true;
    plan.sounds.push({ frame: plan.duration - 2, id: hit.cue, pan: hit.side === "player" ? -117 : 117 });
  }
  state.plan = plan;
  plan.start = state.startedAt + plan.before * FRAME_MS;
  plan.prior = event.animation === "attack" ? [] : prior;
  state.dialogue.started += plan.printAt * FRAME_MS;
  if (event.retain) state.dialogue.revealed = true;
}

function returnToTrail() {
  const completed = state.view;
  state.trainerFacing = trainer.facing;
  state.nearTrainer = facesTrainer(state.actor);
  state.event = null;
  state.view = null;
  battle = null;
  if (league) {
    if (completed) league.finish(completed);
    else {
      league.cancel();
      show("field");
    }
    return;
  }
  audio.scene("route");
  show("field");
  announce(`${ko.route}로 돌아왔습니다. E 키를 누르면 다시 승부할 수 있습니다.`);
}

function confirm() {
  if (state.returnFrame != null || state.mode === "exit") return;
  const now = performance.now();
  if (state.mode === "intro" && frameAt(now, state.plan.start) < state.plan.duration) {
    if (now >= state.dialogue.started) state.dialogue.revealed = true;
    return;
  }
  if (state.mode === "events") {
    const { plan, dialogue } = state;
    if (now < dialogue.started) return;
    if (!dialogueFrame(dialogue, now).complete) {
      dialogue.revealed = true;
      if (plan.before) plan.start = Math.min(plan.start, now);
      return;
    }
    if (frameAt(now, plan.start) < plan.duration) return;
    playDue(plan.sounds, frameAt(now, plan.start), audio);
  }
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
    if (state.actor.step) return;
    const [dx, dy] = directions[state.actor.facing];
    if (league?.interact(state.actor.x + dx, state.actor.y + dy)) return;
    if (!facesTrainer(state.actor)) return;
    heldDirections.clear();
    queuedFacing = null;
    state.trainerFacing = opposites[state.actor.facing];
    audio.cue("confirm");
    league?.challenge();
    show("challenge", !league && defeatedTrainer ? trainer.rematch : trainer.dialogue);
  } else if (state.mode === "talk") {
    show("field");
  } else if (state.mode === "challenge") {
    audio.cue("confirm");
    state.challenge = state.dialogue;
    show("transition");
  } else if (state.mode === "intro") {
    const rival = state.view.rival.members[0];
    const player = active(state.view.player);
    playEvents([
      { text: sendOut("rival", rival.name), animation: "enter", opening: true, side: "rival", cue: rival.cry ?? rival.sprite, view: state.view },
      { text: sendOut("player", player.name), animation: "enter", throwPose: true, side: "player", cue: player.cry ?? player.sprite, view: state.view },
    ]);
  } else if (state.mode === "events") {
    showNextEvent();
  } else if (state.mode === "result") {
    state.exitView = canvas.getContext("2d").getImageData(0, 0, WIDTH, HEIGHT);
    show("exit");
    state.exitStart = state.startedAt;
  } else if (state.mode === "notice") {
    show("command");
  } else {
    const choice = state.choices[state.selected];
    if (!choice || choice.disabled) return;
    audio.cue("confirm");
    if (choice.action === "fight") {
      show("moves");
    }
    else if (choice.action === "party") show("party");
    else if (choice.action === "bag") {
      if (league) league.bag();
      else show("notice", ko.battle.bag);
    }
    else if (choice.action === "run") show("notice", ko.battle.run);
    else playEvents(battle.act(choice.action));
  }
}

function back() {
  if (state.mode === "talk") show("field");
  else if (state.mode === "challenge") returnToTrail();
  else if (["moves", "party", "notice"].includes(state.mode)) show("command");
}

function select(facing) {
  if (state.choices.length < 2) return;
  const next = nextChoice(state, facing);
  if (next === state.selected) return;
  state.selected = next;
  const choice = state.choices[state.selected];
  announce([choice.title, choice.subtitle].filter(Boolean).join(", "));
  audio.cue("cursor");
}

window.addEventListener("keydown", (event) => {
  if (state.returnFrame != null || state.mode === "exit") return;
  if (editor?.dialog.open || document.querySelector("#student-team[open]")) return;
  if (event.altKey || event.ctrlKey || event.metaKey) return;
  const facing = keys[event.code];
  if (league && (league.busy || ["KeyQ", "KeyB"].includes(event.code))) {
    if (facing || ["KeyE", "KeyQ", "KeyB", "Escape"].includes(event.code)) {
      event.preventDefault();
      if (!event.repeat) {
        audio.unlock();
        league.handle(event.code, facing);
      }
    }
    return;
  }
  if (!facing && event.code !== "KeyE" && event.code !== "Escape") return;
  event.preventDefault();
  state.touchInput = false;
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

layoutButton.addEventListener("click", () => {
  state.dual = !state.dual;
  layoutButton.setAttribute("aria-pressed", String(state.dual));
  layoutButton.textContent = state.dual ? "한 화면" : "두 화면";
  syncButtons();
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
  league?.tick(now);
  if (state.mode === "field" && !league?.busy && !editor?.dialog.open) walk(now);
  const age = frameAt(now, state.startedAt);
  if (state.mode === "transition" && age >= (league ? 0 : 20)) audio.scene(league?.battleTrack ?? "battle");
  if (state.mode === "transition" && age >= (league?.transitionFrames ?? TRANSITION_FRAMES)) beginBattle();
  if (state.mode === "exit" && age >= FIELD_REVEAL) {
    state.exitView = null;
    returnToTrail();
    state.fadeIn = false;
    if (state.dialogue) state.dialogue.started = state.exitStart + EXIT_DURATION * FRAME_MS;
  }
  if (state.exitStart != null && state.mode !== "exit") {
    state.returnFrame = frameAt(now, state.exitStart);
    if (state.returnFrame > EXIT_DURATION) {
      state.returnFrame = null;
      state.exitStart = null;
    }
  }
  if (state.fadeIn && (state.mode !== "field" || frameAt(now, state.startedAt) >= 12)) state.fadeIn = false;
  if (state.plan) {
    const frame = frameAt(now, state.plan.start);
    playDue(state.plan.sounds, frame, audio);
  }
  if (battlePageDue(state, now)) {
    if (state.dialogue.page + 1 < state.dialogue.pages.length) {
      advanceDialogue(state.dialogue, now);
      announcePage();
    } else {
      confirm();
    }
  }
  if (state.view && !state.view.result) {
    const hp = displayedHp(state, "player", state.plan ? frameAt(now, state.plan.start) : 0);
    audio.lowHp(hp > 0 && hp * 5 <= active(state.view.player).maxHp &&
      !["enter","recall"].includes(state.event?.animation));
  }
  render(state, now);
  requestAnimationFrame(tick);
}

if (league) league.enter();
else announce(`${ko.route}입니다. 반바지 꼬마 앞으로 가서 E 키를 누르세요.`);
requestAnimationFrame(tick);

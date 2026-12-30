import data from "./battle-assets.json" with { type: "json" };
import { dialogueFrame, FRAME_MS, textFrames } from "./dialogue.js";
import { studentEffects } from "./studentEffects.js";

export const TRANSITION_FRAMES = 225;
export const INTRO_FRAMES = 42;
export const INTRO_DURATION = 262;
export const FLASH_FRAMES = 36;
export const VICTORY_REPLY_FRAME = 154;

// CPUK, from the final A press. The field returns after a black loading interval.
export const FIELD_REVEAL = 112;
export const EXIT_DURATION = 122;
export function exitDarkness(frame) {
  if (frame < 6) return 0;
  if (frame < FIELD_REVEAL) return Math.min(16, 2 + 2 * Math.floor((frame - 6) / 4));
  return [13, 10, 8, 5, 2][Math.floor((frame - FIELD_REVEAL) / 2)] ?? 0;
}

// Recorded from the first hidden HP panel to the first restored panel.
export const cartridgeMoves = {
  earthquake: { duration: 375, cue: 19 },
  hyperBeam: { duration: 252, cue: 54 },
};

// Starter attacks in the optional first-room capture pack. The regular
// League still uses its existing effects when the pack is absent.
const starterCues = {
  rock: [[39, "rock0"], [61, "rock1"]],
  dig: [[20, "dig0", -117], [70, "dig1"]],
  scratch: [[17, "scratch0"]],
  tackle: [[21, "tackle0"]],
  ember: [[13, "ember0", 117, 4]],
  razor: [[11, "razor0", -117], [84, "razor1", -117], [175, "razor2", 117, 5]],
};

// CPUK first room. The trainer drops in after the platforms meet.
export function leaderDrop(frame) {
  if (frame < 66) return null;
  return [-32, -32, -24, -10][Math.floor((frame - 66) / 2)] ?? 0;
}

// Left edge of a rival marker. The second rail is mirrored.
export function stockPosition(frame, slot) {
  const tick = Math.floor(frame / 2);
  const travel = -10 + 18 * (tick - 27 - 3 * slot);
  const settle = Math.max(0, 86 - 16 * slot);
  const stop = 92 - 15 * slot;
  const correction = Math.max(0, tick - (slot === 5 ? 45 : 46)) * 6;
  return Math.min(travel, Math.max(settle, stop - correction));
}

// The defeated trainer enters during the final pause of the win message.
export function victoryOffset(frame) {
  return Math.max(32, 104 - Math.max(0, Math.floor((frame - 120) / 2)) * 5);
}
export const frameAt = (now, start) => Math.floor((now - start) / FRAME_MS + 1e-7);

// CPUK prints the battle log on a timer. Field conversations and menus wait.
// The last result line has a longer pause that A can shorten.
export function battlePageDue(state, now) {
  const { mode, plan, dialogue } = state;
  if (!["intro", "events", "result"].includes(mode)) return false;
  if (!dialogueFrame(dialogue, now).complete) return false;
  const elapsed = frameAt(now, dialogue.started);
  if (mode === "intro") return frameAt(now, state.startedAt) >= INTRO_DURATION;
  if (mode === "result") {
    if (!dialogue.page && state.view.result === "win") {
      return frameAt(now, state.startedAt) >= VICTORY_REPLY_FRAME;
    }
    const final = dialogue.page === dialogue.pages.length - 1;
    return elapsed >= textFrames(dialogue) + (final ? 172 : 66);
  }
  if (frameAt(now, plan.start) < plan.duration) return false;
  return dialogue.pages.length === 1 || elapsed >= textFrames(dialogue) + 66;
}
export const active = party => party.members[party.active];
export const clamp = x => Math.min(1, Math.max(0, x));

export function poseAt(sequence, frame) {
  for (const pose of sequence) {
    if (frame < pose[1]) return pose;
    frame -= pose[1];
  }
  return [0, 0, 0, 0];
}

export function entryPose(member, side, frame) {
  const face = data.species[member.cry ?? member.sprite]?.[side];
  const pose = { tile: 0, x: 0, y: 0, width: 80, height: 80, flash: 0 };
  if (!face || frame < 0) return pose;
  const [tile,,x,y] = poseAt(face.poses, frame);
  Object.assign(pose, { tile, x, y });
  const time = frame - face.delay;
  for (const [delay, curve, axis, amplitude, range, start, duration] of face.curves) {
    const t = time - delay;
    if (t < 0 || t >= duration) continue;
    const angle = (start + range * (t + 1) / duration) * 2 * Math.PI / 65536;
    const value = Math.round(amplitude * Math.sin(angle)) * (curve === 32 ? -1 : 1);
    if (axis === 36) pose.y += value;
    if (axis === 37) pose.width += Math.round(value * 80 / 256);
    if (axis === 38) pose.height += Math.round(value * 80 / 256);
  }
  // Additional scripted jumps and palette flashes for these two back sprites.
  if (time >= 0 && face.anim === 11 && time < 24) {
    pose.x += [-1, 1, 1, -1][Math.floor(time / 6)] * 8 * (time % 6 + 1) / 6
      + [0, -8, 0, 8][Math.floor(time / 6)];
    pose.y = -Math.round(8 * Math.sin(Math.PI * (time % 6 + 1) / 6));
  }
  if (time >= 0 && face.anim === 19 && time < 26) {
    pose.flash = (time === 3 || (time >= 10 && time % 3 === 1)) ? .95 : 0;
  }
  return pose;
}

const moves = {
  scratch: [14, 0], wing: [40, 0], tackle: [23, 0], ember: [31, 9],
  razor: [49, 0, 15, 32], spark: [45, 0, 26], struggle: [33, 0, 15],
};
const typeMoves = { Grass: "razor", Fire: "ember", Flying: "wing", Electric: "spark" };

// The cartridge uses 8 fractional bits for gauges shorter than 48 HP.
function gaugeStep(max) {
  return max < 48 ? Math.floor(max * 256 / 48) : 256;
}

export function gaugeHp(state, side, frame) {
  const member = active(state.view[side]);
  if (state.event?.animation === "heal" && state.event.side === side) {
    return Math.min(member.hp, active(state.previousView[side]).hp + Math.max(0, Math.floor(frame / 2)));
  }
  if (state.event?.animation !== "hit" || state.event.side !== side) return member.hp;
  const old = active(state.previousView[side]).hp;
  const steps = Math.max(0, Math.floor((frame - FLASH_FRAMES) / 2) + 2);
  return Math.max(member.hp, old - steps * gaugeStep(member.maxHp) / 256);
}

export function displayedHp(state, side, frame) {
  return Math.ceil(gaugeHp(state, side, frame));
}

// An event may print before motion (attack), after it (faint), or leave the
// previous message on screen throughout (neutral hit).
export function timeline(event, previous, dialogue, layers) {
  const { side, animation } = event;
  const member = side && active(event.view[side]);
  const species = member && data.species[member.cry ?? member.sprite];
  const face = species?.[side];
  const pan = side === "player" ? -117 : 117;
  const text = event.retain ? 0 : textFrames(dialogue);
  const plan = { before: text, duration: 20, printAt: 0, sounds: [] };
  function sound(frame, id, position = pan, rate = 1, gain = 1) {
    plan.sounds.push({ frame, id, pan: position, rate, gain });
  }

  if (animation === "enter") {
    // Offsets measured from the first Korean send-out glyph, at 59.826 Hz.
    // The game runs its animation tasks on alternate display refreshes.
    plan.before = 0;
    plan.printAt = -1;
    plan.launch = event.throwPose ? 36 : 6;
    plan.open = event.throwPose ? 102 : 52;
    plan.hud = event.throwPose ? 104 : 120;
    const cry = plan.open + (event.throwPose ? 13 : 16) + 2 * (face?.cry ?? 0);
    plan.duration = Math.max(event.throwPose ? 214 : 134, cry + (species?.cryLength ?? 25));
    if (event.opening && member.sprite === "starly") plan.duration = 134;
    if (event.throwPose && member.sprite === "turtwig") plan.duration = 214;
    if (!event.opening) sound(plan.launch, "throw", pan, 1, .45);
    sound(plan.open + (event.opening ? 6 : 4), "release");
    sound(cry, event.cue);
  } else if (animation === "attack") {
    plan.printAt = event.first ? 25 : 7;
    plan.before = plan.printAt + text + 24;
    if (!event.moveId) return plan;
    const sequence = layers?.[event.sourceMove + "." + side];
    if (sequence && starterCues[event.sourceMove]) {
      plan.cartridge = true;
      plan.move = event.sourceMove;
      plan.duration = sequence.length;
      plan.keepHud = ["scratch", "ember", "tackle"].includes(plan.move);
      for (const [start, key, position = 117, count = 1] of starterCues[plan.move]) {
        for (let i = 0; i < count; i++) sound(start + 6*i, key, position, 1, 1 / Math.sqrt(count));
      }
      return plan;
    }
    const native = cartridgeMoves[event.moveId];
    if (native) {
      plan.cartridge = true;
      plan.move = event.moveId;
      plan.duration = native.duration;
      sound(native.cue, plan.move, plan.move === "earthquake" ? 0 : pan);
      return plan;
    }
    const custom = studentEffects[event.moveId];
    if (custom) {
      plan.move = event.moveId;
      plan.duration = custom.duration * 2;
      for (const [tick, key] of custom.cues) sound(tick * 2, key, tick < 10 ? pan : -pan);
      return plan;
    }
    plan.move = Object.hasOwn(moves, event.moveId) ? event.moveId : typeMoves[event.type] ?? "tackle";
    const [duration, ...starts] = moves[plan.move];
    plan.duration = plan.move === "tackle" ? 66 : duration * 2;
    data.moves[plan.move].sounds.forEach(({ key, pan: p, interval, count }, index) => {
      for (let i = 0; i < count; i++) {
        sound(2 * (starts[index] + i * interval), key, side === "player" ? p : -p, 1, 1 / Math.sqrt(count));
      }
    });
  } else if (animation === "heal") {
    plan.before = 0;
    plan.duration = Math.max(text, (member.hp - active(previous[side]).hp) * 2) + 20;
    sound(0, event.cue);
  } else if (animation === "hit") {
    const lost = active(previous[side]).hp - member.hp;
    plan.before = 0;
    plan.printAt = FLASH_FRAMES + 2 * Math.ceil(lost * 256 / gaugeStep(member.maxHp));
    plan.duration = plan.printAt + (text ? text + 66 : 18);
    if (!event.cued) sound(0, event.cue);
  } else if (animation === "faint") {
    plan.before = 0;
    plan.sink = Math.round((species?.cryLength ?? 20) / .8);
    plan.printAt = plan.sink + 22;
    plan.duration = plan.printAt + text + 66;
    sound(0, member.cry ?? member.sprite, pan, .8);
    sound(plan.sink, event.cue);
  } else if (animation === "recall") {
    plan.duration = 48;
    sound(0, "recall");
  } else if (!event.retain) {
    plan.duration = 66;
  }
  return plan;
}

export function introSounds(count = 2) {
  const sounds = [{ frame: 42, id: "stock" }];
  for (let i = 0; i < 6; i++) {
    sounds.push({ frame: 56 + i * 6, id: i < count ? "occupied" : "vacant", gain: .45 });
  }
  return sounds;
}

export function playDue(sounds, frame, audio) {
  while (sounds.length && sounds[0].frame <= frame) {
    const cue = sounds.shift();
    audio.cue(cue.id, cue);
  }
}

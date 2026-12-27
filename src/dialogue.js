import { textWidth } from "./font.js";

const LINE_WIDTH = 221;
export const FRAME_MS = 1000 / 59.826;
export const TEXT_DELAY = 4;

export function textFrames(dialogue) {
  return dialogue.pages[dialogue.page].join("").length * TEXT_DELAY;
}

function wrap(text) {
  const lines = [];
  let line = "";
  for (const word of text.split(/\s+/)) {
    const candidate = line ? `${line} ${word}` : word;
    if (line && textWidth(candidate) > LINE_WIDTH) {
      lines.push(line);
      line = "";
    }
    if (textWidth(word) <= LINE_WIDTH) {
      line = line ? `${line} ${word}` : word;
    } else {
      for (const character of word) {
        if (textWidth(line + character) > LINE_WIDTH) {
          lines.push(line);
          line = "";
        }
        line += character;
      }
    }
  }
  if (line) lines.push(line);
  return lines;
}

export function makeDialogue(messages, started) {
  const pages = [];
  for (const message of Array.isArray(messages) ? messages : [messages]) {
    const lines = message.split("\n").flatMap(wrap);
    for (let i = 0; i < lines.length; i += 2) pages.push(lines.slice(i, i + 2));
  }
  if (!pages.length) pages.push([""]);
  return { pages, page: 0, started, revealed: false };
}

export function dialogueFrame(dialogue, now) {
  const lines = dialogue.pages[dialogue.page];
  const length = lines.reduce((sum, line) => sum + line.length, 0);
  const elapsed = Math.floor((now - dialogue.started) / FRAME_MS + 1e-7);
  // Korean battle messages pause for three extra refreshes at a hard return.
  const firstLine = lines[0].length;
  let count = Math.max(0, Math.ceil(elapsed / TEXT_DELAY));
  if (dialogue.battle && lines.length > 1 && count > firstLine) {
    count = Math.max(firstLine, Math.ceil((elapsed - 3) / TEXT_DELAY));
  }
  if (dialogue.revealed) count = length;
  let remaining = count;
  const visible = lines.map((line) => {
    const part = line.slice(0, Math.max(0, remaining));
    remaining -= line.length;
    return part;
  });
  return { lines: visible, complete: count >= length };
}

// True means the last page has already been read and the caller may proceed.
export function advanceDialogue(dialogue, now) {
  if (now < dialogue.started) return false;
  if (!dialogueFrame(dialogue, now).complete) {
    dialogue.revealed = true;
    return false;
  }
  if (dialogue.page === dialogue.pages.length - 1) return true;
  dialogue.page++;
  dialogue.started = now;
  dialogue.revealed = false;
  return false;
}

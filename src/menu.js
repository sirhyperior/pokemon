export const MAX_MOVES = 4;

// Drawing, pointer hit tests and the press animation share native DS coordinates.
const commands = {
  fight: [0, 24, 256, 120],
  party: [176, 144, 80, 48],
  bag: [0, 144, 80, 48],
  run: [88, 152, 80, 40],
};

export function touchBounds(action, index) {
  return commands[action] ?? [index % 2 * 128, 24 + Math.floor(index / 2) * 64, 128, 56];
}

export function cardBounds(index, count) {
  if (count <= 2) return { x: 1 + index * 128, y: 145, width: 126, height: 46 };
  return { x: 1 + index % 2 * 87, y: 145 + Math.floor(index / 2) * 23, width: 86, height: 23 };
}

export function nextChoice(state, facing) {
  const { selected, mode, dual, choices } = state;
  const vertical = facing === "up" || facing === "down";
  if (mode === "command" && dual) {
    if (vertical) return selected === 0 ? 3 : 0;
    const row = [2, 3, 1];
    const column = selected === 0 ? 1 : row.indexOf(selected);
    return row[Math.max(0, Math.min(2, column + (facing === "left" ? -1 : 1)))];
  }
  const next = selected ^ (vertical ? 2 : 1);
  if (next < choices.length) return next;
  // From the upper right of a three-move set, Down reaches the last move.
  return vertical && choices.length === 3 ? 2 : selected;
}

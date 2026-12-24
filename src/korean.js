import korean from "./ko.json" with { type: "json" };

export const ko = korean;
export const trainerName = [ko.trainerClass, ko.trainerName].join(" ");

// Platinum's name placeholders carry a particle selector as their second argument.
const particles = [["", ""], ["는", "은"], ["를", "을"], ["가", "이"], ["와", "과"]];

export function hasFinalConsonant(name) {
  const last = name.replace(/[\s.!'-]+$/u, "").at(-1) ?? "";
  const code = last.charCodeAt(0) - 0xac00;
  if (code >= 0 && code < 11172) return code % 28 !== 0;
  return /[ㄱ-ㅎ013678FLMNRSXZ]/i.test(last);
}

export function formatMessage(template, ...values) {
  return template.replace(/<(?:101|103|10e):(\d+),([0-4])>/g, (_, index, form) => {
    const word = values[index];
    return word + particles[form][Number(hasFinalConsonant(word))];
  });
}

export function trainerMessage(template, ...values) {
  return formatMessage(template, ko.trainerClass, ko.trainerName, ...values);
}

export function sendOut(side, name) {
  return side === "player" ? formatMessage(ko.battle.go, name) : trainerMessage(ko.battle.send, name);
}

export function sideMessage(templates, side, name) {
  return formatMessage(templates[side === "player" ? 0 : 1], name);
}

export function attackMessage(side, user, id, move) {
  const original = ko.attacks[id];
  if (original && ko.moves[id] === move.name) return sideMessage(original, side, user);
  return `${side === "rival" ? "상대 " : ""}${user}의\n${move.name}!`;
}

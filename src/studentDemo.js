import { moves, species } from "./data.js";
import { ko } from "./korean.js";
import { topStudent } from "./topStudent.js";
import { makeRenderer } from "./render.js";
import { frameAt, playDue, timeline } from "./battleTiming.js";
import { makeDialogue } from "./dialogue.js";

export function prepareDemo(run) {
  run.round = 0;
  run.bag = { potion: 3, revive: 1, elixir: 1 };
  const [lead, reserve] = run.party.members;
  Object.assign(lead, { level: 42, hp: 102, maxHp: 102, attack: 112, defense: 80, speed: 98 });
  Object.assign(reserve, { level: 42, hp: 116, maxHp: 116, attack: 110, defense: 94, speed: 72 });
  return run;
}

export function setupStudentDemo(graphics, audio, stopWalking) {
  const dialog = document.createElement("dialog");
  dialog.id = "student-team";
  dialog.setAttribute("aria-label", "전교 1등의 포켓몬");
  dialog.innerHTML = `
    <header><h2>전교 1등의 포켓몬</h2><button class="sound">닫기</button></header>
    <nav aria-label="포켓몬 선택"></nav>
    <section><canvas width="80" height="80"></canvas><canvas hidden width="256" height="144"></canvas><div>
      <h3></h3><p></p><button class="sound">뒷모습</button><button class="sound">울음소리</button>
    </div></section>
    <ol></ol>`;
  document.body.append(dialog);
  const nav = dialog.querySelector("nav");
  const [canvas, stage] = dialog.querySelectorAll("canvas");
  const ctx = canvas.getContext("2d");
  const render = makeRenderer(stage, graphics);
  const [close, flip, cry] = dialog.querySelectorAll("button");
  let current, back, preview;
  function draw() {
    preview = null;
    stage.hidden = true;
    canvas.hidden = false;
    const image = graphics["creature." + current + (back ? ".back" : ".front")];
    ctx.clearRect(0, 0, 80, 80);
    ctx.drawImage(image, 0, 0, 80, 80, 0, 0, 80, 80);
    flip.textContent = back ? "앞모습" : "뒷모습";
  }
  // A separate view uses the same motion and cues without touching the live battle.
  function playMove(key) {
    audio.unlock();
    const mon = species[current];
    const move = moves[key];
    const party = m => ({ active: 0, members: [{ ...m, maxHp: m.hp }] });
    const view = { player: party(species.chimchar), rival: party(mon) };
    const event = { view, side: "rival", animation: "attack", moveId: move.animation ?? key, type: move.type };
    const plan = timeline(event, view, makeDialogue(move.name, 0));
    plan.start = performance.now();
    preview = { view, event, plan, mode: "events", choices: [] };
    canvas.hidden = true;
    stage.hidden = false;
    render(preview, plan.start);
  }
  function select(id) {
    current = id;
    back = false;
    draw();
    const mon = species[id];
    for (const button of nav.children) button.setAttribute("aria-pressed", String(button.value === id));
    const types = [mon.type, mon.secondary].filter(Boolean).map(t => ko.types[t]).join(" / ");
    dialog.querySelector("h3").textContent = mon.name + "   Lv." + mon.level + " · " + types;
    dialog.querySelector("p").textContent = `HP ${mon.hp}　공격 ${mon.attack}　방어 ${mon.defense}　스피드 ${mon.speed}`;
    dialog.querySelector("ol").replaceChildren(...mon.moves.map(key => {
      const move = moves[key];
      const row = document.createElement("li");
      const name = document.createElement("button");
      name.setAttribute("aria-label", move.name + " 기술 보기");
      name.textContent = "▶ " + move.name;
      name.onclick = () => playMove(key);
      const power = move.effect === "magnitude" ? "10–150" : move.power || "—";
      const stats = document.createElement("span");
      stats.textContent = `${ko.types[move.type]}　위력 ${power}　명중률 ${move.accuracy ?? "—"}　PP ${move.pp}`;
      const effect = move.effect === "poison" ? " 50% 확률로 독에 걸린다." : "";
      const description = document.createElement("div");
      description.textContent = move.description + effect;
      row.append(name, stats, description);
      return row;
    }));
  }
  for (const id of topStudent.team) {
    const button = document.createElement("button");
    button.className = "sound";
    button.value = id;
    const icon = graphics["icon." + id].cloneNode();
    icon.alt = "";
    button.append(icon, species[id].name);
    button.onclick = () => select(id);
    nav.append(button);
  }
  close.onclick = () => dialog.close();
  flip.onclick = () => { back = !back; draw(); };
  cry.onclick = () => { audio.unlock(); audio.cue(current); };
  document.querySelector("#roster").onclick = () => {
    stopWalking();
    select(current ?? topStudent.team[0]);
    dialog.showModal();
  };
  return now => {
    if (!preview) return;
    const { plan } = preview;
    const frame = frameAt(now, plan.start);
    if (!dialog.open || frame > plan.duration + 16) return draw();
    playDue(plan.sounds, frame, audio);
    render(preview, now);
  };
}

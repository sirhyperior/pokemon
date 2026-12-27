import { ko } from "./korean.js";
import { species, moves, teams, typeMatchups } from "./data.js";
import { MAX_MOVES } from "./menu.js";

const storageKey = "route201.teams.ko.v1";
const fieldsKo = ko.labels;

function loadTeams() {
  const saved = localStorage.getItem(storageKey);
  if (saved) return JSON.parse(saved);
  // Import existing teams once, keeping nicknames, stats and custom graphics.
  const previous = JSON.parse(localStorage.getItem("route201.teams.v1") ?? "{}");
  const names = { Turtwig: "turtwig", Chimchar: "chimchar", Starly: "starly", Shinx: "shinx" };
  const moveNames = { "Razor Leaf": "razor", Tackle: "tackle", Ember: "ember", Scratch: "scratch", "Wing Attack": "wing", Spark: "spark" };
  for (const { spec } of Object.values(previous)) {
    spec.name = ko.species[names[spec.name]] ?? spec.name;
    for (const move of spec.moves) move.name = ko.moves[moveNames[move.name]] ?? move.name;
  }
  return previous;
}
const types = Object.keys(typeMatchups);
const stats = {level:100, hp:999, attack:999, defense:999, speed:999};
const moveStats = {power:250, accuracy:100, pp:99};

async function spriteFile(file) {
  if (file.type !== "image/png" || file.size > 256 * 1024) throw Error("256KB 이하의 PNG 파일을 선택하세요.");
  const reader = new FileReader();
  return new Promise((resolve,reject) => {
    reader.onload = () => resolve(reader.result);
    reader.onerror = () => reject(Error("이미지를 읽을 수 없습니다."));
    reader.readAsDataURL(file);
  });
}

async function imageFrom(url) {
  if (!url.startsWith("data:image/png;base64,")) throw Error("기기에 저장된 PNG 파일을 선택하세요.");
  const img = new Image();
  img.src = url;
  await img.decode().catch(() => { throw Error("PNG 이미지를 열 수 없습니다."); });
  if (![80,160].includes(img.width) || img.height !== 80) throw Error("이미지 크기는 80 × 80 또는 160 × 80이어야 합니다.");
  return img;
}

export function setupEditor(graphics, refresh) {
  const get = id => document.getElementById(id);
  const dialog = get("editor"), button = get("edit"), form = get("team-form");
  const slot = get("slot"), fields = get("member-fields"), info = get("save-info");
  const slots = Object.entries(teams).flatMap(([side, ids]) => ids.map((id,i) => {
    const original = species[id];
    slot.add(new Option((side === "player" ? ko.player : ko.trainerName) + " · " + (i+1), side+i));
    return {side, i, id, original, key:side+i, view:side === "player" ? "back" : "front"};
  }));
  let saved = {};
  try { saved = loadTeams(); } catch { /* Private browsing. */ }

  function apply(s, spec, img) {
    const id = "custom" + s.key;
    const sprite = img ? id : s.original.sprite;
    if (img) graphics["creature." + id + "." + s.view] = img;
    const ids = spec.moves.map((move,i) => {
      const key = id + i;
      const original = Object.keys(ko.moves).find(id => moves[id]?.name === move.name)
        ?? s.original.moves[i];
      moves[key] = { ...move, animation: move.type === moves[original]?.type ? original : null };
      return key;
    });
    species[id] = { ...spec, sprite, cry:s.original.sprite, moves:ids };
    teams[s.side][s.i] = id;
  }
  const ready = Promise.all(slots.map(async s => {
    const record = saved[s.key];
    if (!record) return;
    try {
      const {spec,url} = record;
      if (!Array.isArray(spec.moves) || !spec.moves.length || spec.moves.length > MAX_MOVES) throw Error();
      apply(s,spec,url ? await imageFrom(url) : null);
    } catch { delete saved[s.key]; }
  }));

  function field(parent,label,name,value,options) {
    const wrap = document.createElement("label");
    wrap.textContent = label;
    const el = document.createElement(Array.isArray(options) ? "select" : "input");
    el.name = name;
    if (Array.isArray(options)) {
      for (const opt of options) el.add(new Option(ko.types[opt] ?? fieldsKo.none, opt));
    } else if (typeof value === "number") {
      Object.assign(el,{type:"number",min:1,max:options,required:true});
    } else {
      Object.assign(el,{maxLength:options,required:true,pattern:"[가-힣ㄱ-ㅎㅏ-ㅣA-Za-z0-9éÉ '.!\\-]+"});
      el.title = "한글, 영문, 숫자, 공백과 문장 부호(. ' ! -)를 사용할 수 있습니다.";
    }
    el.value = value;
    wrap.append(el);
    parent.append(wrap);
  }

  function populate() {
    const s = slots[slot.selectedIndex];
    const member = species[teams[s.side][s.i]];
    fields.replaceChildren();
    const group = label => {
      const title = document.createElement("h3");
      title.textContent = label;
      const row = document.createElement("div");
      row.className = "fields";
      fields.append(title,row);
      return row;
    };
    const row = group(ko.commands[1]);
    row.classList.add("member-row");
    field(row,fieldsKo.name,"name",member.name,10);
    field(row,fieldsKo.type,"type",member.type,types);
    field(row,"두 번째 타입","secondary",member.secondary ?? "",["",...types]);
    for (const [key,max] of Object.entries(stats)) field(row,fieldsKo[key],key,member[key],max);
    const heading = document.createElement("h3");
    const header = document.createElement("div");
    header.className = "edit-line move-header";
    const list = document.createElement("div");
    const add = document.createElement("button");
    list.id = "move-list";
    add.type = "button";
    add.className = "sound";
    add.id = "add-move";
    add.textContent = "＋ 기술 추가";
    header.append(heading, add);
    fields.append(header, list);

    function numberMoves() {
      const count = list.childElementCount;
      heading.textContent = `기술  ${count} / ${MAX_MOVES}`;
      add.disabled = count === MAX_MOVES;
      [...list.children].forEach((row, i) => {
        row.querySelectorAll("input, select").forEach(input => {
          input.name = i + input.name.replace(/^\d+/, "");
        });
        const label = fieldsKo.move + " " + (i + 1);
        row.setAttribute("aria-label", label);
        row.querySelector("button").setAttribute("aria-label", label + " 삭제");
        row.querySelector("button").disabled = count === 1;
      });
    }

    function addMove(m) {
      const row = document.createElement("div");
      row.className = "fields move-row";
      row.setAttribute("role", "group");
      field(row, fieldsKo.name, "name", m.name, 14);
      field(row, fieldsKo.type, "type", m.type, types);
      for (const [key, max] of Object.entries(moveStats)) field(row, fieldsKo[key], key, m[key], max);
      const remove = document.createElement("button");
      remove.type = "button";
      remove.className = "sound";
      remove.textContent = "삭제";
      remove.onclick = () => {
        row.remove();
        numberMoves();
        add.focus();
      };
      row.append(remove);
      list.append(row);
      numberMoves();
    }
    member.moves.forEach(key => addMove(moves[key]));
    add.onclick = () => {
      if (list.childElementCount >= MAX_MOVES) return;
      addMove({ name: "", type: "Normal", power: 40, accuracy: 100, pp: 20 });
      list.lastElementChild.querySelector("input").focus();
    };
    const art = group("배틀 이미지 · " + (s.view === "back" ? "뒷모습" : "앞모습"));
    const preview = document.createElement("img");
    preview.src = graphics["creature."+member.sprite+"."+s.view]?.src ?? "";
    preview.alt = member.name;
    const file = document.createElement("input");
    file.type = "file";
    file.accept = "image/png";
    file.name = "sprite";
    file.hidden = true;
    const choose = document.createElement("button");
    choose.type = "button";
    choose.className = "sound";
    choose.textContent = "이미지 선택";
    choose.onclick = () => file.click();
    const filename = document.createElement("span");
    filename.textContent = "선택한 파일 없음";
    file.onchange = () => { filename.textContent = file.files[0]?.name ?? "선택한 파일 없음"; };
    art.append(preview, file, choose, filename);
    info.textContent = "이미지는 선택 사항입니다. 80 × 80 또는 160 × 80(두 장)의 PNG를 사용하세요. 다른 포켓몬을 선택하기 전에 저장하세요.";
  }

  function persist(message) {
    try {
      localStorage.setItem(storageKey,JSON.stringify(saved));
      info.textContent = message + " 이 브라우저에 저장했습니다.";
    } catch { info.textContent = "저장 공간을 사용할 수 없어 이번 실행에만 적용됩니다."; }
    refresh();
  }

  button.onclick = () => { populate(); dialog.showModal(); };
  slot.onchange = populate;
  get("close-editor").onclick = () => dialog.close();
  get("restore").onclick = () => {
    const s = slots[slot.selectedIndex];
    teams[s.side][s.i] = s.id;
    delete saved[s.key];
    populate();
    persist("기본값으로 복원했습니다.");
  };
  form.onsubmit = async event => {
    event.preventDefault();
    const s = slots[slot.selectedIndex];
    const invalid = form.querySelector(":invalid");
    if (invalid) {
      invalid.focus();
      info.textContent = invalid.type === "number"
        ? `${invalid.labels[0].firstChild.textContent} 항목에 1부터 ${invalid.max}까지의 정수를 입력하세요.`
        : "이름을 입력하세요. " + invalid.title;
      return;
    }
    const inputs = new FormData(form);
    const read = (prefix,limits) => {
      const name = inputs.get(prefix+"name").trim().normalize("NFC");
      if (!name) throw Error("포켓몬과 모든 기술의 이름을 입력하세요.");
      const result = {name,type:inputs.get(prefix+"type")};
      for (const key in limits) result[key] = Number(inputs.get(prefix+key));
      return result;
    };
    try {
      const spec = read("",stats);
      spec.secondary = inputs.get("secondary") || undefined;
      if (spec.type === spec.secondary) throw Error("두 번째 타입은 다른 타입이나 없음을 선택하세요.");
      spec.moves = Array.from(get("move-list").children, (_, i) => read(i, moveStats));
      const file = inputs.get("sprite");
      const url = file.size ? await spriteFile(file) : saved[s.key]?.url;
      const img = url ? await imageFrom(url) : null;
      if (slot.value !== s.key) return;
      apply(s,spec,img);
      saved[s.key] = {spec,url};
      populate();
      persist(`${spec.name} 설정을 적용했습니다.`);
    } catch (err) { info.textContent = err.message; }
  };
  return {dialog, button, ready};
}

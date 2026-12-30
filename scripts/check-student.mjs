import assert from "node:assert/strict";
import { mkdir, writeFile } from "node:fs/promises";

export async function checkStudent(js, go, cdp) {
  const folder = ".tools/desmume/student/web";
  await mkdir(folder, { recursive: true });
  async function capture(key, count, selector = "#game") {
    const frames = [];
    for (let i = 0; i < count; i += 32) {
      const chunk = await js(`(() => {
        const target = document.querySelector("${selector}");
        return Array.from({length:${Math.min(count-i,32)}}, (_,i) => {
          advance(i + ${i} ? 1000 / 59.826 : 0);
          return target.toDataURL().split(",")[1];
        });
      })()`);
      frames.push(...chunk);
    }
    await writeFile(folder + "/" + key + ".json", JSON.stringify(frames));
  }
  async function finishTurn() {
    const lines = [];
    for (let i = 0; i < 20; i++) {
      const [,line,actions] = await go("");
      lines.push(line);
      if (actions !== "계속" || /승부에서 이겼다|싸울 수 있는/.test(line)) return lines;
      await go(".");
    }
    assert.fail(lines.join(" · "));
  }
  async function shot(name) {
    const { data } = await cdp("Page.captureScreenshot", { format: "png" });
    await writeFile(".tools/student-" + name + ".png", Buffer.from(data, "base64"));
  }
  assert.match((await go("."))[2], /전교 1등/);
  await js("document.querySelector('#roster').click()");
  await shot("team");
  const names = await js(`Array.from(document.querySelectorAll("#student-team nav button"), button => {
    button.click();
    document.querySelector("#student-team section button").click();
    for (const move of document.querySelectorAll("#student-team li button")) {
      move.click();
      for (let frame = 0; frame < 24; frame++) advance(85);
    }
    return [button.textContent, document.querySelectorAll("#student-team li").length];
  })`);
  assert.deepEqual(names, [["북수리",4],["전교 2등",4],["과학괴물",4],["입시의 악마",4]]);
  for (const [name,id,slot,duration] of [["earthquake",2,2,375],["hyperBeam",3,0,252]]) {
    await js(`document.querySelectorAll("#student-team nav button")[${id}].click();
      document.querySelectorAll("#student-team li button")[${slot}].click()`);
    await capture(name,duration,"#student-team section canvas[width='256']");
    await js("advance(1000)");
  }
  await js("document.querySelector('#student-team header button').click()");
  assert.equal((await go("E...", "student-talk"))[1], "나한테 도전하겠다고?");
  assert.equal((await go("E..."))[1], "좋아, 넌 나를 이기지 못할거야.");
  await js("tap('KeyE',0)");
  await capture("vs", 348);
  await js("advance(1000/59.826)");
  await capture("intro", 160);
  assert.match((await go("", "student-intro"))[1], /승부를 걸어왔다/);
  assert.match((await go("."))[1], /북수리/);
  assert.match((await go("."))[1], /불꽃숭이/);
  assert.match((await go("..", "student-eagle"))[2], /싸운다/);
  await shot("battle");
  await js("document.querySelector('#layout').click();advance(600)");
  await shot("dual");
  // Follow a deterministic match, including a forced switch after the sixth turn.
  for (const [i, keys] of ["ESDE","ESDE","ESE","ESE","EE","EE","E","EE","EE","EE","EE"].entries()) {
    const state = await go(keys);
    assert.ok(state[2].includes("계속"), JSON.stringify(state));
    if (i === 0 || i === 2) await capture(i === 0 ? "rock" : "dig", 260);
    const lines = await finishTurn();
    console.log(i+1, lines.join(" · "));
    if (i === 1) assert.ok(lines.some(line => line.includes("과학괴물")));
    if (i === 2) await go("", "student-poison");
    if (i === 3) assert.ok(lines.some(line => line.includes("입시의 악마")));
    if (i === 5) assert.match((await go(""))[2], /모부기/);
    if (i === 7) assert.ok(lines.some(line => line.includes("전교 2등")));
  }
  assert.match((await go(""))[1], /승부에서 이겼다/);
  await capture("victory", 154);
  assert.equal((await go("."))[1], "내가 너한테 지다니...");
  assert.match((await go(".", "student-defeat"))[1], /어쩌피 넌 대학도 못갈거잖아/);
  await js("advance(2200)");
  await js("tap('KeyE',0)");
  await capture("exit", 123);
  assert.match((await go("."))[1], /재도전/);
  assert.match((await go("EE."))[1], /나한테 도전/);
  // Let the faster Flying attack hit while deliberately choosing an immune move.
  await js("Math.random = () => .55");
  assert.match((await go("E.E....."))[2], /싸운다/);
  for (let i = 0; i < 10; i++) {
    const [,line,choices] = await go("");
    if (line.includes("싸울 수 있는")) break;
    if (choices.includes("모부기")) {
      await go("E..");
    } else {
      await js(`document.querySelector("#touchChoices button").click();
        document.querySelectorAll("#touchChoices button")[2].click(); advance(0)`);
    }
    await finishTurn();
  }
  assert.match((await go(""))[1], /싸울 수 있는/);
  assert.match((await go("...."))[1], /회복되었다/);
  assert.match((await go("E."))[2], /전교 1등/);
}

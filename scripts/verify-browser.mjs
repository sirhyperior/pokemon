import assert from "node:assert/strict";
import { once } from "node:events";
import { spawn } from "node:child_process";
import { copyFile, mkdir, mkdtemp, readFile, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { pathToFileURL } from "node:url";

const temp = await mkdtemp(path.join(tmpdir(), "route201-check-"));
const release = path.join(temp, "Standalone game");
const standalone = pathToFileURL(path.join(release, "index.html")).href;
const local = "http://127.0.0.1:5187/";
const pause = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
const errors = [];
const requests = [];
const pending = new Map();
let socket, browser, server;
let messageId = 0;
let devLog = "";

async function until(check, label, timeout = 8000) {
  const expiry = Date.now() + timeout;
  let problem;
  do {
    try {
      const result = await check();
      if (result) return result;
    } catch (error) {
      problem = error;
    }
    await pause(35);
  } while (Date.now() < expiry);
  throw new Error("Timed out waiting for " + label, { cause: problem });
}

function cdp(method, params = {}) {
  return new Promise((resolve, reject) => {
    const id = ++messageId;
    pending.set(id, { resolve, reject, method });
    socket.send(JSON.stringify({ id, method, params }));
  });
}

async function js(expression) {
  const { result, exceptionDetails } = await cdp("Runtime.evaluate", { expression, returnByValue: true, awaitPromise: true });
  if (exceptionDetails) throw new Error(result.description || exceptionDetails.text);
  return result.value;
}

const status = () => js("document.querySelector('#announcement')?.textContent ?? ''");
const named = (text) => until(async () => (await status()).includes(text), text);
const labels = () => js("[...document.querySelectorAll('#choices button')].map(button => button.getAttribute('aria-label'))");

async function click(label) {
  const clicked = await js("(() => {const b=[...document.querySelectorAll('#choices button')].find(b=>b.getAttribute('aria-label').startsWith(" + JSON.stringify(label) + ")); if(!b||b.disabled) return false; b.click(); return true;})()");
  assert(clicked, "Missing usable button " + label + ", actual " + await labels());
}

function key(character, type, autoRepeat = false) {
  const code = character.length === 1 ? "Key" + character.toUpperCase() : character;
  return cdp("Input.dispatchKeyEvent", { type, key: character, code, autoRepeat });
}

async function press(character) {
  await key(character, "keyDown");
  await key(character, "keyUp");
  await pause(32);
}

async function walk(character, tiles) {
  await key(character, "keyDown");
  await pause(58 + (tiles - 1) * 133.33);
  await key(character, "keyUp");
  await pause(185);
}

async function shot(name) {
  const { data } = await cdp("Page.captureScreenshot", { format: "png" });
  const file = path.join(temp, name + ".png");
  await writeFile(file, Buffer.from(data, "base64"));
  console.log(name + " screenshot: " + file);
}

async function drain(label = "계속") {
  for (let i = 0; i < 140; i++) {
    if (!(await labels()).includes(label)) return;
    await js("document.querySelector('#choices button[aria-label=\"" + label + "\"]')?.click()");
    await pause(100);
  }
  throw new Error("Dialogue did not finish");
}

try {
  await mkdir(release);
  await copyFile("index.html", path.join(release, "index.html"));
  browser = spawn(process.env.CHROME_PATH || "C:/Program Files/Google/Chrome/Application/chrome.exe", [
    "--headless=new", "--disable-gpu", "--no-first-run", "--remote-debugging-port=0",
    "--autoplay-policy=no-user-gesture-required", "--user-data-dir=" + path.join(temp, "profile"), "about:blank",
  ], { stdio: "ignore", windowsHide: true });
  const [port] = (await until(() => readFile(path.join(temp, "profile", "DevToolsActivePort"), "utf8"), "Chrome", 15000)).split("\n");
  const [page] = await (await fetch("http://127.0.0.1:" + port + "/json/list")).json();
  socket = new WebSocket(page.webSocketDebuggerUrl);
  await once(socket, "open");
  socket.onmessage = ({ data }) => {
    const event = JSON.parse(data);
    if (event.id) {
      const task = pending.get(event.id);
      if (event.error) task?.reject(new Error(task?.method + ": " + event.error.message));
      else task?.resolve(event.result);
      pending.delete(event.id);
    } else if (event.method === "Network.requestWillBeSent") requests.push(event.params.request.url);
    else if (event.method === "Runtime.exceptionThrown") errors.push(event.params.exceptionDetails.exception?.description);
  };
  await cdp("Page.enable");
  await cdp("Runtime.enable");
  await cdp("Network.enable");
  await cdp("Network.emulateNetworkConditions", { offline: true, latency: 0, downloadThroughput: 0, uploadThroughput: 0 });
  await cdp("Emulation.setDeviceMetricsOverride", { width: 1440, height: 900, deviceScaleFactor: 1, mobile: false });
  await cdp("Page.addScriptToEvaluateOnNewDocument", { source: [
    "Math.random = () => 0.75;",
    "window.played = []; const start = AudioBufferSourceNode.prototype.start;",
    "AudioBufferSourceNode.prototype.start = function(...args){played.push([this.loop,this.buffer.duration,this.loopStart]); return start.apply(this,args);};",
  ].join("\n") });
  await cdp("Page.navigate", { url: standalone });
  await named("꼬마 앞으로");
  await pause(250);
  const snap = async name => {
    const data = await js("document.querySelector('canvas').toDataURL()");
    await writeFile(path.join(temp,name+".png"),Buffer.from(data.split(",")[1],"base64"));
  };
  assert.equal(await js("document.documentElement.lang"), "ko");
  await snap("field");
  // Observe actual embedded frames, even if Chrome skips a display refresh.
  await js(`(() => {
    const { graphics } = JSON.parse(document.querySelector("#mosslight-assets").textContent);
    // Several moves share byte-identical textures. Track only the samples
    // used by this encounter so another slot cannot overwrite their names.
    const samples = ["throwPose","fx.wing0","fx.razor0","fx.ember0","fx.tackle0","spin"];
    const sources = new Map(samples.map(key => [graphics[key],key]));
    const ids = new WeakMap();
    const draw = CanvasRenderingContext2D.prototype.drawImage;
    window.captures = {};
    const counts = {};
    CanvasRenderingContext2D.prototype.drawImage = function(img, ...args) {
      draw.call(this, img, ...args);
      if (!ids.has(img) && img.src) ids.set(img, sources.get(img.src));
      if (this.canvas.id !== "game") {
        if (ids.has(img)) ids.set(this.canvas, ids.get(img));
        return;
      }
      const key = ids.get(img);
      if (!key) return;
      if (key === "throwPose" && args[0] === 0) return;
      counts[key] = (counts[key] || 0) + 1;
      if (counts[key] === (key === "throwPose" ? 2 : key === "spin" ? 9 : 36)) {
        queueMicrotask(() => { captures[key] = this.canvas.toDataURL(); });
      }
    };
  })()`);
  assert.deepEqual(await js("(() => {const c=document.querySelector('canvas');return [c.width,c.height,c.getBoundingClientRect().width,getComputedStyle(c).imageRendering];})()"), [256,192,768,"pixelated"]);
  await js("document.querySelector('#sound').click()");
  assert.equal(await js("document.querySelector('#sound').getAttribute('aria-pressed')"),'true');
  await js("document.querySelector('#sound').click()");
  await walk("a",1);
  await walk("ArrowRight",1);
  await press('e');
  assert(!(await labels()).includes("계속"));
  await walk('ArrowUp',2);
  await walk('w',3);
  await named("에게 도전하세요");
  await key('e','keyDown');
  await key('e','keyDown',true);
  assert.equal(await status(), "너도나도 포켓몬 트레이너! 눈이 마주치면 그땐 승부!");
  await key('e','keyUp');
  await press('e');
  await snap('dialogue');
  await shot("conversation");
  await press("e");
  await pause(1510);
  await snap("slice");
  await named("승부를 걸어왔다");
  assert.equal(await status(), "반바지 꼬마 용태가 승부를 걸어왔다!");
  await pause(2180);
  await snap('intro');
  await press("e");
  await press("e");
  await pause(955);
  await snap("release");
  await drain();
  await pause(200);
  await snap("battle");
  assert.deepEqual(await labels(), ["싸운다", "포켓몬", "가방", "도망간다"]);
  await js("document.querySelector('#layout').click()");
  assert.equal(await js("document.querySelector('#touchScreen').hidden"), false);
  await js("document.querySelector('#touchChoices button').click()");
  assert(await js("document.querySelector('#touchChoices button').ariaLabel.startsWith('잎날가르기')"));
  await js("document.querySelector('#touchChoices button:last-child').click()");
  await js("document.querySelector('#layout').click()");
  assert.deepEqual(await labels(), ["싸운다", "포켓몬", "가방", "도망간다"]);
  console.log("Intro and both command layouts passed");
  await press('e');
  assert((await labels())[0].startsWith("잎날가르기, 풀 PP"));
  await snap("moves");
  await press("Escape");
  await press("ArrowDown");
  await press("e");
  await named("도구를 사용할 수 없습니다");
  await press("Escape");
  await press("s");
  await press("d");
  await press("e");
  await named("상대에게 등을");
  await drain();
  await press("ArrowRight");
  await press("e");
  await named("포켓몬을 선택해 주십시오");
  await snap("party");
  await press("e");
  await drain();
  await named("행동을 선택");
  await click("싸운다");
  await key("e","keyDown");
  await pause(450);
  await key("e","keyDown",true);
  await key("e","keyUp");
  await drain();
  async function match() {
    for (let i=0;i<15;i++) {
      if ((await labels()).includes("201번도로로 돌아가기")) return;
      if ((await labels()).includes("싸운다")) await click("싸운다");
      await press("e");
      await drain();
    }
    throw Error("match ran too long");
  }
  await match();
  await named("승부에서 이겼다");
  await pause(1600);
  await snap("result");
  // The trainer returns and speaks without an extra confirmation.
  await named("강하잖아 강하잖아!");
  await snap("victory-reply");
  assert(await js("played.some(([loop,duration])=>loop && duration>14 && duration<15)"));
  const returnToField=async()=>{
    for(let i=0;i<8 && (await labels()).includes("201번도로로 돌아가기");i++)await press("e");
    await named("돌아왔습니다");
  };
  await returnToField();
  console.log("Win + rematch",await js("played.filter(([l])=>l)"));
  await js("Math.random=()=>0");
  await press("e");
  assert.equal(await status(), "넌 그때보다 더 강해졌니? 나는... 뭐 직접 확인해봐!");
  await drain();
  await named("승부를 걸어왔다");
  await drain();
  for(let i=0;i<3;i++) {
    await click("싸운다");
    await press("e");
    await drain();
  }
  await named("포켓몬을 선택해 주십시오");
  assert((await labels())[0].includes("기절"));
  await match();
  await named("싸울 수 있는 포켓몬이 없다");
  await returnToField();
  console.log("Forced switch + loss");
  const captures = await js("window.captures");
  for (const [name,url] of Object.entries(captures)) {
    await writeFile(path.join(temp,name+".png"),Buffer.from(url.split(",")[1],"base64"));
  }
  console.log("Animated frames", Object.keys(captures));
  for (const key of ["throwPose","fx.razor0","fx.wing0","fx.tackle0","fx.ember0"]) assert(captures[key], key);
  assert(await js("played.some(([loop,duration])=>loop && duration<1)"), "Red HP warning");
  assert(await js("played.some(([loop,duration])=>!loop && Math.abs(duration-1.057)<.01)"), "Starly cry");
  await js("document.querySelector('#edit').click()");
  assert.equal(await js("document.querySelector('select[name=type] option:checked').textContent"), "풀");
  await js("document.querySelector('input[name=hp]').value=0;document.querySelector('#save').click()");
  assert(await js("document.querySelector('#save-info').textContent.includes('정수')"));
  await js("document.querySelector('input[name=hp]').value=37");
  const node = await cdp("DOM.getDocument");
  const {nodeId} = await cdp("DOM.querySelector",{nodeId:node.root.nodeId,selector:"input[type=file]"});
  await cdp("DOM.setFileInputFiles",{nodeId, files:[path.resolve("public/assets/platinum/creature.chimchar.back.png")]});
  await js(`(() => {
    const add = document.getElementById("add-move");
    add.click();
    add.click();
    document.querySelector('input[name="2name"]').value = "잎새치기";
    document.querySelector('input[name="3name"]').value = "불꽃펀치";
    document.querySelector('select[name="3type"]').value = "Fire";
  })()`);
  assert(await js("document.querySelector('#add-move').disabled"));
  await js("document.querySelector('input[name=name]').value='달빛콩';document.querySelector('input[name=\"0name\"]').value='용암펀치'; document.querySelector('#save').click()");
  await until(()=>js("document.querySelector('#save-info').textContent.includes('달빛콩')"),"saved sprite");
  await shot("editor");
  assert(await js("document.querySelector('#save-info').textContent.includes('달빛콩')"));
  await cdp("Page.reload");
  await named("꼬마 앞으로");
  await js("document.querySelector('#edit').click()");
  assert.equal(await js("document.querySelector('input[name=name]').value"),"달빛콩");
  assert.equal(await js("document.querySelector('#move-list').childElementCount"), 4);
  assert.equal(await js('document.querySelector(\'input[name="3name"]\').value'), "불꽃펀치");
  await js("document.querySelector('#close-editor').click()");
  await walk("w",5);
  await named("에게 도전하세요");
  await press("e");
  await drain();
  await named("승부를 걸어왔다");
  await drain();
  await click("싸운다");
  assert((await labels())[0].includes("용암펀치"));
  assert((await labels())[3].startsWith("불꽃펀치, 불꽃 PP 20/20"));
  await pause(90);
  await snap("custom");
  await cdp("Page.reload");
  await named("꼬마 앞으로");
  await js("document.querySelector('#edit').click();document.querySelector('#restore').click()");
  assert.equal(await js("document.querySelector('input[name=name]').value"),"모부기");
  assert.deepEqual(errors,[]);
  assert.deepEqual(requests.filter(url=>/^https?:/.test(url)),[]);
  console.log("Offline editor, restoration and network checks passed");
  const fallback = path.join(release,"fallback.html");
  const html = await readFile("index.html","utf8");
  let count = 0;
  const reduced = html.replace(/"(?:creature\.starly\.front|battle)":"data:[^"]+",/g,()=>{count++;return ""});
  assert.equal(count,2);
  await writeFile(fallback,reduced);
  await cdp("Page.navigate",{url:pathToFileURL(fallback).href});
  await named("꼬마 앞으로");
  await walk("ArrowUp",6);
  await named("에게 도전하세요");
  await press('e');
  await drain();
  await named('승부를 걸어왔다');
  await drain();
  await match();
  await named('승부에서 이겼다');
  await returnToField();
  assert.deepEqual(errors,[]);
  console.log("Missing sprite and music fallback match passed");
  await cdp("Network.emulateNetworkConditions", { offline: false, latency: 0, downloadThroughput: -1, uploadThroughput: -1 });
  server = spawn(process.execPath, ["node_modules/vite/bin/vite.js", "--host", "127.0.0.1", "--port", "5187", "--strictPort"], { windowsHide: true });
  for (const stream of [server.stdout, server.stderr]) stream.on("data", (data) => { devLog += data; });
  await until(async () => (await fetch(local, { signal: AbortSignal.timeout(1000) })).ok, "Vite");
  await cdp("Page.navigate", { url: local });
  await named("꼬마 앞으로");
  assert.deepEqual(errors, []);
  console.log("Vite development entry passed.");
} catch (error) {
  console.error(error);
  if (devLog) console.error(devLog);
  if (socket?.readyState === WebSocket.OPEN) {
    console.error("Status", await status(), "Buttons", await labels());
    await shot("failure");
  }
  process.exitCode = 1;
} finally {
  if (socket?.readyState === WebSocket.OPEN) socket.close();
  browser?.kill();
  server?.kill();
}

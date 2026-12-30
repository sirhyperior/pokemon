// Compare the standalone League with local DeSmuME samples at 59.826 Hz.
// Use a fresh, temporary Chrome profile so saved custom teams stay untouched.
import assert from "node:assert/strict";
import { once } from "node:events";
import { spawn } from "node:child_process";
import { copyFile, mkdir, mkdtemp, readFile, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { pathToFileURL } from "node:url";
import { checkStudent } from "./check-student.mjs";

const student = process.argv.includes("--student");

const temp = await mkdtemp(path.join(tmpdir(), "league-capture-"));
const release = path.join(temp, "Standalone game");
const standalone = pathToFileURL(path.join(release, "index.html")).href;

const pause = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
const errors = [];
const requests = [];
const pending = new Map();
let socket, browser;
let messageId = 0;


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





try {
  await mkdir(release);
  await copyFile(student ? "top-student.html" : "index.html", path.join(release, "index.html"));
  await mkdir(".tools", { recursive: true });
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
  await cdp("Page.addScriptToEvaluateOnNewDocument",{source:`
    Math.random=()=>.25;
    const start=AudioBufferSourceNode.prototype.start;
    window.sounds=[];
    AudioBufferSourceNode.prototype.start=function(){ if(this.loop)sounds.push([this.buffer.duration,this.loopStart]); start.call(this) };
    window.now=0;
    performance.now=()=>now;
    window.requestAnimationFrame=fn=>{window.paint=fn;return 1};
    window.advance=(n=320)=>{now+=n; paint(now)};
    window.tap=(code,n=320)=>{for(let t of ["keydown","keyup"])dispatchEvent(new KeyboardEvent(t,{code}));advance(0);advance(n)};
    window.seq=(str)=>{for(let k of str)if(k===".")advance(9200);else tap(k==="!"?"Escape":"Key"+k)};
    window.info=()=>[document.querySelector('#goal').textContent,document.querySelector('#announcement').textContent,[...document.querySelectorAll(".choice")].map(b=>b.ariaLabel).join("|")];
  `});
  await cdp("Page.navigate",{url:standalone});
  await until(()=>js("!!window.paint"),"loaded");
  async function go(seq="",file="") {
    const result=await js("seq("+JSON.stringify(seq)+");info()");
    if(file) {
      console.log(file,result);
      const url=await js("document.querySelector('#game').toDataURL()");
      await writeFile(".tools/"+file+".png",Buffer.from(url.split(",")[1],"base64"));
    }
    return result;
  }
  async function saveSequence(id, expr){
   const frames=await js("(()=>{const shots=[];const frame=1000/59.826;const capture=()=>shots.push(document.querySelector('#game').toDataURL().split(',')[1]);"+expr+";return shots})()");
   await mkdir(".tools/desmume/webLeague/"+id,{recursive:true});
   for (let f=0;f<frames.length;f++) await writeFile(".tools/desmume/webLeague/"+id+"/"+String(2*f).padStart(5,"0")+".png",Buffer.from(frames[f],"base64"));
  }
  if (student) await checkStudent(js, go, cdp);
  else await checkLeague(go, saveSequence);
  assert.deepEqual(requests.filter(url => /^https?:/.test(url)), []);
  assert.deepEqual(errors, []);
} finally {
  socket?.close();
  browser?.kill();
}

async function checkLeague(go, saveSequence) {
  await go(".","clobby");
  // Walk a two-tile square. Verify the actual opaque sprite pixels, not
  // just the frame number, so repeated standing poses fail the check.
  const walk = await js(`(async () => {
    const sheet = new Image();
    sheet.src = JSON.parse(document.querySelector("#mosslight-assets").textContent).graphics["actor.leaguePlayer"];
    await sheet.decode();
    const ref = document.createElement("canvas").getContext("2d", { willReadFrequently: true });
    ref.drawImage(sheet, 0, 0);
    const ctx = document.querySelector("#game").getContext("2d");
    const frames = [];
    const frame = 1000 / 59.826;
    for (const [code, col] of [["KeyS",0], ["ArrowRight",2], ["KeyW",3], ["ArrowLeft",1]]) {
      const poses = [0,1,2].map(row => ref.getImageData(32*col,32*row,32,26).data);
      const check = () => {
        const actual = ctx.getImageData(112,69,32,26).data;
        const matches = poses.map(pose => {
          let hits = 0;
          for (let i = 0; i < actual.length; i+=4) {
            if (pose[i+3] === 255 && pose[i] === actual[i] && pose[i+1] === actual[i+1] && pose[i+2] === actual[i+2]) hits++;
          }
          return hits;
        });
        frames.push(matches.indexOf(Math.max(...matches)));
      };
      dispatchEvent(new KeyboardEvent("keydown",{code}));
      advance(0);
      check();
      advance(10*frame);
      check();
      advance(8*frame);
      check();
      advance(8*frame);
      check();
      dispatchEvent(new KeyboardEvent("keyup",{code}));
      advance(8*frame);
      check();
    }
    return frames;
  })()`);
  assert.deepEqual(walk, Array(4).fill([0,1,0,2,0]).flat());
  console.log("All four walk cycles and stops passed.");
  // Walk behind each obstacle and press down into its blocked tile. Compare
  // the actual overlap against the empty camera frame in the standalone file.
  await js(`(async () => {
    const hall = new Image();
    hall.src = JSON.parse(document.querySelector("#mosslight-assets").textContent).graphics["view.208"];
    await hall.decode();
    const ref = document.createElement("canvas").getContext("2d", { willReadFrequently: true });
    const ctx = document.querySelector("#game").getContext("2d");
    window.matchesHall = (x,y,left,top,w,h,dx=0) => {
      ref.drawImage(hall,(x-1)*256,(y-3)*192,256,192,dx,0,256,192);
      const expected = ref.getImageData(left,top,w,h).data;
      return ctx.getImageData(left,top,w,h).data.every((value,i) => value === expected[i]);
    };
  })()`);
  for (const [keys,name,x,y,top] of [
    ["AASSSS","statue",9,8,78], ["AAS","greenCap",6,8,88],
    ["WWWDDDDDDDSSSS","eastStatue",13,8,78], ["WDDDDS","goldCap",17,7,88],
    ["ASS","counter",16,8,93],
  ]) {
    await go(keys,name);
    assert.ok(await js(`matchesHall(${x},${y},126,${top},4,${99-top})`), name + " should cover the player");
    assert.ok(!await js(`matchesHall(${x},${y},126,76,4,1)`), name + " should leave the hat visible");
    if (name === "statue") {
      await js("tap('KeyA', 4*1000/59.826 + .01)");
      assert.ok(await js("matchesHall(9,8,130,83,4,12,4)"), "statue should follow the camera mid-step");
      await js("advance(320)");
    }
    if (name === "greenCap") {
      await go("ASSDW");
      assert.ok(!await js("matchesHall(6,10,126,80,4,5)"), "player should appear in front from the south");
      await go("AWWD");
    }
  }
  await go("WWWAAAAA");
  console.log("Lobby foreground and collisions passed.");
  await go("WWW");
  await saveSequence("lift","tap('KeyE',12*frame+.01);for(let i=0;i<207;i++){capture();advance(2*frame)}");
  await go("..","cfirst");
  await saveSequence("walk","capture();capture();dispatchEvent(new KeyboardEvent('keydown',{code:'KeyW'}));advance(0);for(let i=0;i<33;i++){if(i===29)dispatchEvent(new KeyboardEvent('keyup',{code:'KeyW'}));capture();advance(2*frame+.0001)}");
  await go("E.","ctalk");
  await saveSequence("intro","tap('KeyE',0);for(let i=0;i<176;i++){capture();advance(2*frame+.0001)}");
  await go("....","cbattle");
  assert.match((await go("ES","cground"))[1], /땅 PP/);
  assert.match((await go("D","crock"))[1], /바위 PP/);
  await js("document.querySelector('#layout').click(); advance(1000)");
  const url=await js("document.querySelector('#touch').toDataURL()");
  await writeFile(".tools/ctouch.png",Buffer.from(url.split(",")[1],"base64"));
}

// Offline, fixed-clock capture of both 256 x 192 canvases and the game mix.
// Use a fresh, temporary Chrome profile so saved custom teams stay untouched.
import assert from "node:assert/strict";
import { once } from "node:events";
import { spawn } from "node:child_process";
import { copyFile, mkdir, mkdtemp, readFile, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { pathToFileURL } from "node:url";

const victory = process.argv.includes("--victory");
const frameCount = victory ? 250 : 1550;
const temp = await mkdtemp(path.join(tmpdir(), "route201-check-"));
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

const status = () => js("document.querySelector('#announcement')?.textContent ?? ''");
const named = (text) => until(async () => (await status()).includes(text), text);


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
  const dest = path.resolve(".tools/desmume", victory ? "victory-web" : "paired");
  await mkdir(dest, {recursive:true});
  await cdp("Page.addScriptToEvaluateOnNewDocument", {source:`
    Math.random = () => .75;
    const clock = () => (now / 1000 - 179 / 59.826) + 4;
    const start = AudioBufferSourceNode.prototype.start;
    const stop = AudioBufferSourceNode.prototype.stop;
    window.sounds = [];
    AudioBufferSourceNode.prototype.start = function(){
      sounds.push([Math.round((clock()-4)*59.826),this.buffer.duration,this.playbackRate.value,this.loop]);
      start.call(this,clock());
    };
    AudioBufferSourceNode.prototype.stop = function(){stop.call(this,clock())};
    window.AudioContext=class extends OfflineAudioContext {
      constructor(){super(2,44100*${victory ? 200 : 31},44100);window.mix=this;}
      resume(){return Promise.resolve()}
    };
    window.now = 0;
    performance.now = () => now;
    window.requestAnimationFrame = fn => {window.paint = fn;return 1};
    window.advance = n => {for (let i=0;i<n;i++) {now += 1000/59.826;paint(now)}};
    window.key = (code,t="down") => dispatchEvent(new KeyboardEvent("key"+t,{code}));
    window.tap = code => {key(code);key(code,"up")};
  `});
  await cdp("Page.navigate", { url: standalone });
  await named("꼬마 앞으로");
  await js('document.querySelector("#layout").click()');
  await js('key("KeyW")');
  await pause(400);
  await js('advance(27);key("KeyW","up");advance(2);tap("KeyE");');
  await pause(150);
  await js('advance(150);tap("KeyE");');
  // The reference presses Fight at the edit point and selects Tackle 76
  // frames later. Tackle occupies the second slot in the editable party.
  const log = [];
  await pause(450);
  let audioStart = 4;
  if (victory) {
    // Reach the win through public menu inputs. Keep all event durations.
    const won = await js(`(async () => {
      const status = document.querySelector("#announcement");
      const button = () => document.querySelector("#touchChoices button:not(:disabled)");
      for (let i=0; i<10500; i++) {
        if (status.textContent.includes("승부에서 이겼다")) return i;
        if (button()) button().click();
        advance(1);
        await Promise.resolve();
        await Promise.resolve();
      }
      return -1;
    })()`);
    assert(won > 0, "The default team did not win");
    audioStart += won / 59.826;
    await pause(400);
  }
  for(let t=0;t<frameCount;t+=25){
    const pics=await js(`(async()=>{
      const batch=[];
      for(let i=0;i<25;i++){
      if (${t}+i===950) document.querySelector("#touchChoices button").click();
      if (${t}+i===1026) document.querySelectorAll("#touchChoices button")[1].click();
      if (${t}+i > 0) advance(1); else paint(now);
      const c=document.createElement("canvas");c.width=256;c.height=384;
      const p=c.getContext("2d");p.drawImage(document.querySelector("#game"),0,0);
      p.drawImage(document.querySelector("#touch"),0,192);
      batch.push([c.toDataURL().split(',')[1],document.querySelector('#announcement').textContent]);
      await Promise.resolve();
      await Promise.resolve();
      }
      return batch;
    })()`);
    if (t===0) await pause(450);
    await Promise.all(pics.map(([png,txt],i)=>{
      if(txt!==log.at(-1)?.[1])log.push([t+i,txt]);
      return writeFile(path.join(dest,String(t+i).padStart(5,"0")+".png"),Buffer.from(png, "base64"));
    }));

  }
  await js("mix.startRendering().then(b=>{window.rendered=b;return true})");
  // Discard the four seconds of pre-roll used to unlock and decode Web Audio.
  const pcm=[];
  for(let i=0;i<Math.ceil(frameCount/59.826);i++){
    const data=await js(`(()=>{
      const samples = new Int16Array(44100*2);
      for (let c=0;c<2;c++){
        const src=window.rendered.getChannelData(c);
        for(let n=0;n<44100;n++)samples[2*n+c]=Math.min(32767,Math.max(-32768,Math.round(src[${Math.round(audioStart*44100)}+${i}*44100+n]*32767)));
      }
      const bytes=new Uint8Array(samples.buffer);
      let out="";
      for(let x=0;x<bytes.length;x+=16384) out+=String.fromCharCode(...bytes.subarray(x,x+16384));
      return btoa(out);
    })()`);
    pcm.push(Buffer.from(data,"base64"));
  }
  await writeFile(path.join(dest,"audio.pcm"), Buffer.concat(pcm));
  const sounds = await js("sounds");
  assert.deepEqual(requests.filter(url => /^https?:/.test(url)), []);
  await writeFile(path.join(dest, "cues.json"), JSON.stringify(sounds));
  console.log(sounds);
  assert.deepEqual(errors,[]);
  console.log(log);
  if (victory) assert.equal(log[1][0], 154);
  else assert.deepEqual(log.slice(1,5).map(([frame]) => frame), [225,487,621,835]);
  await writeFile(path.join(dest,"frames.json"),JSON.stringify(log));
} finally {
  socket?.close();
  browser?.kill();
}

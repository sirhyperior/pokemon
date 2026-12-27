"""Package matched native-resolution DeSmuME and offline browser frames."""
from pathlib import Path
from PIL import Image
import numpy as np
import base64
import io
import json

root = Path(".tools/desmume")
target = Path("local/league-comparison.html")
target.parent.mkdir(exist_ok=True)
samples = {}
for key, label, capture, start, count in [
    ("walk", "First room · approach", "aaron", 0, 35),
    ("lift", "First elevator", "travel0", 0, 207),
    ("intro", "Elite Four · VS", "aaron", 528, 174),
]:
    frames = []
    for i in range(count):
        ref = Image.open(root/capture/f"{start+2*i:05d}.png").crop((0,0,256,192)).convert("RGB")
        web = Image.open(root/"webLeague"/key/f"{2*i:05d}.png").convert("RGB")
        pixel_diff = (np.asarray(ref)!=np.asarray(web)).any(axis=2)
        sheet = Image.new("RGB",(512,192))
        sheet.paste(ref)
        sheet.paste(web,(256,0))
        file = io.BytesIO()
        sheet.save(file,"PNG",compress_level=3)
        frames.append([int(pixel_diff.sum()),base64.b64encode(file.getvalue()).decode()])
    samples[label] = frames
    print(label, len(frames), "mean differing pixels",round(sum(f[0] for f in frames)/len(frames)))
target.write_text("""<!doctype html><html lang="en"><meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>Pokémon League · Frame comparison</title>
<style>
*{box-sizing:border-box}body{background:#101217;color:#edf3fb;font:15px system-ui;margin:0 auto;padding:4vh 14px;max-width:1060px}h1{font-size:23px}
p,small{color:#b0c1d3;line-height:1.55}header,nav{display:flex;flex-wrap:wrap;gap:10px;align-items:center}header{justify-content:space-between}
section{display:grid;grid-template-columns:1fr 1fr;margin:18px 0 6px}b{text-align:center;font-weight:500}
img{display:block;width:100%;image-rendering:pixelated;outline:1px solid #364150}
button,select{font:inherit;color:inherit;background:#253145;border:1px solid #485776;border-radius:5px;padding:6px 12px;cursor:pointer}
nav{margin-top:18px}input{flex:1;min-width:110px;accent-color:#73cef7}output{font-variant-numeric:tabular-nums}
</style>
<header><h1>Pokémon League</h1><select aria-label="Capture" id="scene"></select></header>
<section><b>Korean cartridge · DeSmuME</b><b>Browser · custom League</b></section>
<img alt="Matched gameplay frames" id="pair" width="1024" style="height:auto">
<nav><button id="prev" aria-label="Previous sample">◀</button><button id="play">Play</button><button id="next" aria-label="Next sample">▶</button>
<input id="slider" type="range" min="0" value="0" aria-label="Frame"><output id="count"></output></nav>
<p id="metric"></p><small>Each side is 256 × 192 pixels. Samples are two display refreshes apart. Use the arrow keys to step. The comparison counts every changed pixel, including custom trainers, names and lights. The elevator uses the same cartridge capture as its source. These are silent visual samples.</small>
<script>
const samples=DATA;
const scene=document.querySelector("#scene"),slider=document.querySelector("#slider"),play=document.querySelector("#play");
for(const label in samples) scene.add(new Option(label,label));
let timer,frames;
function draw(index){
  slider.value=(index+frames.length)%frames.length;
  const [diff,src]=frames[slider.value];
  document.querySelector("#pair").src="data:image/png;base64,"+src;
  document.querySelector("#count").textContent="Frame "+slider.value*2+" / "+(frames.length-1)*2;
  document.querySelector("#metric").textContent=diff.toLocaleString()+" differing pixels out of 49,152 ("+(diff/491.52).toFixed(2)+"%)";
}
function stop(){clearInterval(timer);timer=null;play.textContent="Play"}
function step(n){stop();draw(Number(slider.value)+n)}
scene.onchange=()=>{stop();frames=samples[scene.value];slider.max=frames.length-1;draw(0)};
slider.oninput=()=>step(0);
document.querySelector("#prev").onclick=()=>step(-1);
document.querySelector("#next").onclick=()=>step(1);
play.onclick=()=>{if(timer)return stop();play.textContent="Pause";timer=setInterval(()=>draw(Number(slider.value)+1),2000/59.826)};
document.onkeydown=e=>{if(["ArrowLeft","ArrowRight"].includes(e.code)){e.preventDefault();step(e.code==="ArrowLeft"?-1:1)}};
scene.onchange();
</script></html>""".replace("DATA",json.dumps(samples)),encoding="utf8")

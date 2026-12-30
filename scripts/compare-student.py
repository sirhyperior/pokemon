"""Pair offline Chrome and DeSmuME upper screens at every display refresh."""
import base64
import csv
import hashlib
import io
import json
from pathlib import Path

import numpy as np
from PIL import Image

root = Path(".tools/desmume/student")
out = Path("local")
out.mkdir(exist_ok=True)
images, ids, scenes = [], {}, {}
# Start on VS trigger, white-to-battle cut, hidden gauges and last confirm.
ranges = [
    ("vs", "vs", 528, 348, "VS"),
    ("intro", "vs", 876, 160, "Battle intro"),
    ("earthquake", "earthquake.rival.native", 79, 375, "지진"),
    ("hyperBeam", "hyperBeam.rival.native", 79, 252, "파괴광선"),
    ("rock", "rock.player.native", 73, 135, "돌떨구기"),
    ("dig", "dig.player.native", 73, 132, "진흙폭탄"),
    ("victory", "finish", 102, 154, "Victory"),
    ("exit", "finish", 550, 123, "Battle exit"),
]

def image_id(rgb, png=None):
    key = hashlib.sha256(rgb.tobytes()).digest()
    if key not in ids:
        if png is None:
            buf = io.BytesIO()
            Image.fromarray(rgb).save(buf, format="PNG", compress_level=1)
            png = base64.b64encode(buf.getvalue()).decode()
        ids[key] = len(images)
        images.append(png)
    return ids[key]

with (out/"student-comparison.csv").open("w", newline="") as file:
    writer = csv.writer(file)
    writer.writerow(["scene", "frame", "emulator_frame", "differing_pixels", "compared_pixels",
                     "emulator_mean_rgb", "browser_mean_rgb", "emulator_changed_pixels", "browser_changed_pixels"])
    for name, source, start, count, title in ranges:
        native = np.load(root/(source+".npy"), mmap_mode="r")
        web = json.loads((root/"web"/(name+".json")).read_text())
        if "player" in source:
            # Live turns include variable-length Korean announcements.
            # Synchronize on the first refresh with the rival HP panel gone.
            for offset, encoded in enumerate(web):
                frame = np.asarray(Image.open(io.BytesIO(base64.b64decode(encoded))).convert("RGB"))
                if np.array_equal(frame[20:51,:110], native[start,20:51,:110]):
                    break
            web = web[offset:offset+count]
        assert len(web) == count, name
        move = ".native" in source
        mask = np.ones((144 if move else 192, 256), bool)
        if move:
            # Exclude both battlers, including horizontal shake and shadows.
            mask[:92,136:249] = mask[65:,10:118] = False
        compared = int(mask.sum())
        rows = []
        prev = None
        for i, encoded in enumerate(web):
            a = native[start+i,:len(mask)]
            b = np.asarray(Image.open(io.BytesIO(base64.b64decode(encoded))).convert("RGB"))
            if len(b) != len(a):
                b = b[:len(a)]
                encoded = None
            assert a.shape == b.shape
            delta = int(((a != b).any(axis=2) & mask).sum())
            changes = [int(((img != old).any(axis=2) & mask).sum())
                       for img, old in zip((a,b), prev or (a,b))]
            prev = a,b
            writer.writerow([name, i, start+i, delta, compared, round(a.mean(),3), round(b.mean(),3), *changes])
            rows.append([image_id(a), image_id(b,encoded), delta])
        scenes[title] = dict(rows=rows, pixels=compared, move=move, start=start)
        print(name, count, "frames.", sum(r[2] == 0 for r in rows), "identical.",
              round(100*sum(r[2] for r in rows)/(count*compared),3), "% differing pixels")
template = """<!doctype html><meta charset="utf-8"><title>전교 1등 · Frame comparison</title>
<style>
body{margin:4vw auto;max-width:1080px;padding:0 16px;font:16px system-ui;color:#f4f8ff;background:#101824}
main{display:flex;gap:2%}figure{width:49%;margin:16px 0}img{width:100%;image-rendering:pixelated;background:black}
button,select{font:inherit;color:inherit;background:#263751;padding:8px;border:1px solid #728399;border-radius:5px}
input{width:100%}output{display:block;margin:1em 0;font-variant-numeric:tabular-nums;color:#95dfef}
p{color:#bdc9de;line-height:1.5}
</style>
<h2>전교 1등 · Frame comparison</h2>
<select aria-label="Scene"></select> <button id="prev">←</button> <button id="next">→</button>
<button id="play">Play</button>
<main><figure><figcaption>DeSmuME · CPUK</figcaption><img id="ds"></figure>
<figure><figcaption>Chrome · 전교 1등</figcaption><img id="web"></figure></main>
<input type="range" aria-label="Frame" min="0" value="0"><output></output>
<p>Use ← and → to inspect every 59.826 Hz refresh. Move comparisons exclude both battler areas.
Other scenes compare the whole top screen, including different trainers and text.
The exit compares the Route battle with the demo room. Check the fade timing here.</p>
<script>
const scenes = __SCENES__, images = __IMAGES__;
const pick = document.querySelector("select"), slider = document.querySelector("input");
const [prev,next,play] = document.querySelectorAll("button");
for (const name of Object.keys(scenes)) pick.add(new Option(name,name));
let timer;
function draw(i) {
  const {rows,pixels,move,start} = scenes[pick.value];
  slider.max = rows.length-1;
  slider.value = i;
  i = +slider.value;
  const [a,b,d] = rows[i];
  for (const [id,index] of [["ds",a],["web",b]]) document.getElementById(id).src = "data:image/png;base64,"+images[index];
  document.querySelector("output").textContent = "Frame "+i+" / "+slider.max+"   ·   DS "+(start+i)+"   ·   "+
    (1000*i/59.826).toFixed(1)+" ms   ·   "+d+" / "+pixels+" pixels differ"+(move?" outside battlers":"");
}
function stop() {clearInterval(timer); timer=null; play.textContent="Play"}
pick.onchange = () => {stop();draw(0)};
slider.oninput = () => {stop();draw(slider.value)};
prev.onclick = () => {stop();draw(+slider.value-1)};
next.onclick = () => {stop();draw(+slider.value+1)};
play.onclick = () => {
  if(timer) return stop();
  play.textContent="Pause";
  if(slider.value===slider.max) draw(0);
  timer=setInterval(()=>slider.value===slider.max?stop():draw(+slider.value+1),1000/59.826);
};
document.onkeydown = e => {
  if (!["ArrowLeft","ArrowRight"].includes(e.key)) return;
  e.preventDefault();
  (e.key==="ArrowLeft"?prev:next).click();
};
draw(0);
</script>"""
(out/"student-comparison.html").write_text(
    template.replace("__SCENES__",json.dumps(scenes)).replace("__IMAGES__",json.dumps(images)), encoding="utf8")

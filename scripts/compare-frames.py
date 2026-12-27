"""Package the local DeSmuME and browser captures for offline review."""
import json
from pathlib import Path
import sys
import wave
import numpy as np
from PIL import Image

BASE = Path(".tools/desmume")
OUT = Path("local/comparison")
VICTORY = "--victory" in sys.argv
if VICTORY:
    OUT /= "victory"
WEB = "victory-web" if VICTORY else "paired"
FPS = 59.826
RATE = 44100
CUT = 950
COUNT = 250 if VICTORY else CUT + 600
OUT.mkdir(exist_ok=True, parents=True)


class Atlas:
    def __init__(self, name):
        self.name = name
        self.indices = {}
        self.sheet = None

    def add(self, image):
        # Use the packed bytes for exact deduplication, without resampling.
        key = image.tobytes()
        if key in self.indices:
            return self.indices[key]
        n = len(self.indices)
        self.indices[key] = n
        if n % 16 == 0:
            self.flush()
            self.sheet = Image.new(image.mode,(1024,1536))
            self.path = OUT / f"{self.name}-{n//16}.png"
        self.sheet.paste(image,(256*(n%4),384*(n%16//4)))
        return n

    def flush(self):
        if self.sheet is not None:
            self.sheet.save(self.path,compress_level=2)


def frame(folder, i):
    with Image.open(BASE/folder/f"{i:05}.png") as im:
        if im.size != (256,384):
            raise ValueError((folder,i,im.size))
        return im.convert("RGB")


def samples(folder, count, start=0):
    pcm = (BASE/folder/"audio.pcm").read_bytes()
    pcm = pcm[round(start*RATE/FPS)*4:]
    length = round(count*RATE/FPS)*4
    assert len(pcm) >= length
    return pcm[:length]


def audio(file, pcm):
    with wave.open(str(OUT/file),"wb") as wav:
        wav.setparams((2,2,RATE,0,"NONE",""))
        wav.writeframes(pcm)


def main():
    data = []
    cart,web,delta = (Atlas(name) for name in ("ds","web","delta"))
    for i in range(COUNT):
        if VICTORY:
            a = frame("done",130+i)
        else:
            a = frame("young",i) if i < CUT else frame("fight",i-CUT)
        b = frame(WEB,i)
        mask = (np.asarray(a)!=np.asarray(b)).any(axis=2)
        marks = Image.new("RGBA",a.size,(255,50,114,0))
        marks.putalpha(Image.fromarray(mask.astype(np.uint8)*188))
        data.append([cart.add(a), web.add(b), delta.add(marks),
                     int(mask[:192].sum()), int(mask[192:].sum())])
    for pack in (cart,web,delta):
        pack.flush()
    reference = samples("done",COUNT,130) if VICTORY else samples("young",CUT)+samples("fight",COUNT-CUT)
    audio("ds.wav",reference)
    audio("web.wav",samples(WEB,COUNT))
    template = Path("scripts/comparison.html").read_text(encoding="utf-8-sig")
    (OUT/"index.html").write_text(template.replace("/*FRAMES*/[]",json.dumps(data,separators=(",",":"))),encoding="utf-8")
    (OUT/"frames.json").write_text(json.dumps(data),encoding="utf-8")
    intervals = [(0,250)] if VICTORY else [(0,225),(225,487),(487,621),(621,835),(835,950),(950,1550),(225,1550),(0,1550)]
    for start,end in intervals:
        metrics = np.mean(np.array(data[start:end])[:,3:],axis=0)*100/(256*192)
        print(start,end,"top, bottom % different",metrics.round(3))


if __name__ == "__main__":
    main()

"""Pack isolated move frames captured by capture-student.py. All output stays local."""
from pathlib import Path
import json
import subprocess

import ndspy.soundArchive
import numpy as np
from PIL import Image
import soundfile as sf

from cartridge import read, archive

root = Path(".tools/desmume/student")
out = Path("public/assets/platinum")
manifest = dict(graphics={}, audio={}, layers={})

def intro_streaks():
    # Remove the first arena, platforms and fixed player pose from the moving
    # highlights. Leave both live party indicators and the rival independent.
    arena = Path("public/assets/league")
    sky, near, far = [Image.open(arena/(key+".png")).convert("RGBA")
                      for key in ["stage.0", "base.0.player", "base.0.rival"]]
    back = Image.open(out/"throwPose.png").convert("RGBA").crop((0,0,116,80))
    source = np.load(root/"vs.npy", mmap_mode="r")[876:]
    atlas = Image.new("RGBA", (6*256,9*144))
    for i in range(50):
        scroll, offset = max(0,124-4*i), max(0,264-8*i)
        base = Image.new("RGBA",(256,144))
        base.paste(sky,(scroll,0))
        base.paste(sky,(scroll-512,0))
        base.alpha_composite(far,(128-offset,56))
        base.alpha_composite(near,(-64+max(0,offset-8),120))
        base.alpha_composite(back,(6+max(0,offset-8),72))
        pixels = np.asarray(base)[:,:,:3].astype(int)//8
        fade = max(0,14-2*i)
        pixels = (pixels*(16-fade)+31*fade)//16
        frame = source[2*i,:144]
        delta = frame//8 - pixels
        mask = (delta.min(2) >= 0) & (delta.max(2) >= 1)
        if i >= 21:
            mask[40:64,:128] = mask[104:128,128:] = False
        if i >= 33:
            mask[:104,148:238] = False
        overlay = np.zeros((144,256,4),np.uint8)
        overlay[mask,:3] = frame[mask]
        overlay[mask,3] = 255
        atlas.paste(Image.fromarray(overlay),(i%6*256,i//6*144))
    atlas.save(out/"studentStreaks.png")
    manifest["graphics"]["studentStreaks"] = "platinum/studentStreaks.png"

def pack(name, side, duration):
    key = name + "." + side
    # Start at the first frame without HP panels. Include every display refresh.
    start = 79 if side == "rival" else 73
    def take(pass_name):
        return np.load(root/f"{key}.{pass_name}.npy", mmap_mode="r")[start:start+duration,:144]
    empty, black, white = map(take, ["empty", "black", "white"])
    if name in ("scratch", "ember", "tackle"):
        # The HUD stays visible on short moves. Erase only its pixels and let
        # the browser draw the actual names, conditions and gauges over them.
        clear = np.load(root/"earthquake.player.empty.npy", mmap_mode="r")[73,:144]
        panels = (empty[0] != clear).any(axis=2)
        empty = empty.copy()
        empty[:,panels] = clear[panels]
    frames, indices, tiles = [], {}, []
    for base, dark, light in zip(empty, black, white):
        # For output C = foreground + transmission * sprite, white - black
        # gives the per-pixel transmission. Keep the DS camera offsets too.
        transmission = light.astype(np.int16) - dark
        foreground = np.zeros((144,256,4), np.uint8)
        motion = []
        for x, top, bottom in [(0,72,144),(128,0,82)]:
            cols = np.nonzero((transmission[top:bottom,x:x+128,0] > 0).any(axis=0))[0]
            assert len(cols) and cols[-1]-cols[0] == 79
            left = x+int(cols[0])
            motion.append(left-x-24)
            rows = np.nonzero((transmission[top:bottom,x:x+128,0] > 0).any(axis=1))[0]
            motion.append(int(rows[0])+top-80 if x == 0 else int(rows[-1])+top-78)
            block = np.s_[top:bottom,left:left+80]
            alpha = np.clip(255-np.rint(transmission[block].mean(axis=2)),0,255)
            foreground[block][:,:,3] = alpha
            foreground[block][:,:,:3] = np.clip(np.rint(dark[block]*255.0/np.maximum(1,alpha[:,:,None])),0,255)
        identity = base.tobytes(), foreground.tobytes()
        if identity not in indices:
            indices[identity] = len(tiles)
            tiles.append((base,foreground))
        frames.append([indices[identity], *motion])
    for i, layer in enumerate(["base","over"]):
        sheet = Image.new("RGB" if i == 0 else "RGBA",(256*8,144*((len(tiles)+7)//8)))
        for j, pair in enumerate(tiles):
            sheet.paste(Image.fromarray(pair[i]), (j%8*256, j//8*144))
        filename = f"{key}.{layer}.png"
        sheet.save(out/filename, compress_level=6)
        manifest["graphics"][key+"."+layer] = "platinum/"+filename
    manifest["layers"][key] = frames
    print(key, len(frames), "refreshes,",len(tiles),"tiles", flush=True)

intro_streaks()
data = read("data/sound/pl_sound_data.sdat")
Path(".tools/pl.sdat").write_bytes(data)
sdat = ndspy.soundArchive.SDAT(data)
def sound(name, index, cue):
    words = np.frombuffer(archive("wazaeffect/we.arc")[index],"<i4")
    assert cue in words
    sequence = sdat.sequences[cue][0]
    assert sequence.startswith("SEQ_SE_")
    subprocess.run(["node","scripts/play-sdat.cjs",sequence],check=True)
    samples, rate = sf.read(".tools/"+sequence+".wav")
    last = np.flatnonzero(np.max(abs(samples),axis=1) > .0002)[-1]
    samples = samples[:last+500]
    samples *= .72/np.max(abs(samples))
    sf.write(out/(name+".wav"),samples,rate)
    manifest["audio"][name] = "platinum/"+name+".wav"

for name, index, duration, cue in [("earthquake",89,375,1973),("hyperBeam",63,252,1949)]:
    for side in ["player","rival"]:
        pack(name,side,duration)
    sound(name, index, cue)
for name, duration in [("rock",135), ("dig",132), ("razor",241), ("scratch",67), ("ember",65), ("tackle",67)]:
    pack(name,"player",duration)
for name, index, cues in [("rock",88,[1972,1954]), ("dig",426,[1999,2093])]:
    for i, cue in enumerate(cues):
        sound(name+str(i), index, cue)
(out/"student-moves.json").write_text(json.dumps(manifest,separators=(",",":"))+"\n")

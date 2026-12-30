"""Record CPUK battle animation layers at every refresh in local DeSmuME."""
import ctypes
import os
import struct
import sys
from pathlib import Path

import numpy as np

sys.path.insert(0, ".tools")
only_player = "--starters" in sys.argv
sys.argv = ["play.py", "loadbattlevs 941"]
import play as em

out = em.d / "student"
out.mkdir(exist_ok=True)

def snapshot():
    data = ctypes.create_string_buffer(em.core.retro_serialize_size())
    assert em.core.retro_serialize(data, len(data))
    return data.raw

def capture(state, count, keys):
    assert em.core.retro_unserialize(bytes(state), len(state))
    frames = np.empty((count, 192, 256, 3), np.uint8)
    for f in range(count):
        em.keys = keys(f)
        em.core.retro_run()
        frames[f] = np.asarray(em.image())[:192]
    return frames

def record_moves():
    menu = snapshot()
    # Addresses in the uncompressed local 0.9.12 ARM9 snapshot and texture copies.
    player, rival = 0x2d2d0c, 0x2d2dcc
    assert struct.unpack_from("<H", menu, player)[0] == 387
    assert struct.unpack_from("<H", menu, rival)[0] == 469
    shared = [("earthquake", 89), ("hyperBeam", 63)]
    starters = [("rock", 88), ("dig", 426), ("scratch", 10), ("ember", 52), ("razor", 75), ("tackle", 33)]
    for name, move in (starters if only_player else shared + starters):
        for side in (["player"] if (name, move) in starters else ["rival", "player"]):
            state = bytearray(menu)
            if side == "player":
                struct.pack_into("<H", state, player+6, 200)
                struct.pack_into("<H", state, player+12, move)
                state[rival+36:rival+38] = bytes([6, 6])  # Ground must connect.
            else:
                struct.pack_into("<4H", state, rival+12, *([move]*4))
            for key, value in [("native", None), ("empty", 0), ("black", 0), ("white", 32767)]:
                if value is not None:
                    # Render the same engine state with empty, solid black and white
                    # monster tiles to separate the particles from the two actors.
                    for index, base in enumerate([0x2fd244, 0x2ffa44]):
                        for start in [base, base+0x5324b8]:
                            for row in range(80):
                                p = start+128*row
                                state[p:p+40] = bytes([0 if key == "empty" else 0x11])*40
                        for start in [0x2fad58, 0x305264, 0x89f6fc]:
                            struct.pack_into("<H", state, start+index*32+2, value)
                length = 300 if (name, move) in starters and name != "razor" else 510
                frames = capture(state, length, lambda f: "a" if f < 85 and f%6 < 3 else "")
                print(name, side, key, flush=True)
                np.save(out/f"{name}.{side}.{key}.npy", frames)

def record_scenes():
    # Same savestate session as capture-league.py and the original Route comparisons.
    for key, state, length, keys in [
        ("vs", "in177", 1210, lambda f: "u" if f < 65 else "a" if 77 <= f < 83 or 233 <= f < 683 and (f-233)%6 < 3 else ""),
        ("finish", "90", 760, lambda f: "a" if f < 110 and f%6 < 3 or 550 <= f < 555 else ""),
    ]:
        frames = capture((em.d/(state+".state")).read_bytes(), length, keys)
        np.save(out/f"{key}.npy", frames)
        print(key, flush=True)

if __name__ == "__main__":
    record_moves()
    if not only_player:
        record_scenes()
    sys.stdout.flush()
    os._exit(0)

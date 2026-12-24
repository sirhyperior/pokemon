"""Import selected graphics from a US or Korean Platinum cartridge image."""
import json, os, struct, sys
from pathlib import Path
from functools import cache
import ndspy.fnt, ndspy.narc, ndspy.texture, ndspy.lz10
from PIL import Image
import numpy as np

def u32(data, p=0): return struct.unpack_from('<I',data,p)[0]
def u16(data, p=0): return struct.unpack_from('<H',data,p)[0]

rom = Path(os.getenv('PLATINUM_ROM') or sys.argv[1]).read_bytes()
if rom[12:16] not in (b'CPUE', b'CPUK'): raise ValueError("Expected Platinum (CPUE or CPUK)")
fnt, size, fat, fatSize = struct.unpack_from('<4I',rom,64)
names = ndspy.fnt.load(rom[fnt:fnt+size])
files = {names.filenameOf(i):(a,b) for i,(a,b) in enumerate(struct.iter_unpack('<II',rom[fat:fat+fatSize]))}
def read(path):
    a,b=files[path]
    return rom[a:b]
@cache
def archive(path):
    return ndspy.narc.NARC(read(path)).files



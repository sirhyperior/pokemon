"""Export battle presentation data from the supplied Korean Platinum image."""
from platinum import *
import ndspy.soundArchive
import soundfile as sf
import subprocess

if rom[12:16] != b'CPUK':
    raise ValueError('Expected Korean Platinum (CPUK)')
manifest_path = out.parent / 'manifest.json'
manifest.update(json.loads(manifest_path.read_text(encoding='utf-8-sig')))
species = {'turtwig': 387, 'chimchar': 390, 'starly': 396, 'shinx': 403}
moves = {'scratch': 10, 'wing': 17, 'tackle': 33, 'ember': 52, 'razor': 75, 'struggle': 165, 'spark': 209}
effects = {'throw': 1802, 'release': 1744, 'recall': 1797, 'alarm': 1796,
           'stock': 1809, 'occupied': 1810, 'vacant': 1811, 'slide': 1806}


def cells(graphic, cell_file, colors, width, height, *, cell_palettes=False):
    """Assemble NCER cells from their hardware object (OAM) attributes."""
    t = tiles(unpack(graphic))
    data = unpack(cell_file)
    count = u16(data, 24)
    size = 16 if u16(data, 26) & 1 else 8
    table = 24 + u32(data, 28)
    stride = 1 << u32(data, 32)
    shapes = [[(8,8),(16,16),(32,32),(64,64)], [(16,8),(32,8),(32,16),(64,32)],
              [(8,16),(8,32),(16,32),(32,64)]]
    sheet = Image.new('RGBA', (width * count, height))
    for i in range(count):
        entry = table + size * i
        base = table + size * count + u32(data, entry + 4)
        cell = Image.new('RGBA', (width, height))
        # VRAM transfer tables swap the tiles for each trainer pose.
        transfer = u32(data, 36)
        tile_base = u32(data, 24 + transfer + 8 + i*8) // 32 if transfer else 0
        for j in reversed(range(u16(data, entry))):
            a,b,c = struct.unpack_from('<HHH', data, base + j * 6)
            x, y = (b+256)%512 - 256, (a+128)%256 - 128
            w,h = shapes[a >> 14][b >> 14]
            start = tile_base + (c & 1023) * stride
            pixels = grid(t[start:start + w*h//64], w//8)
            if b & 4096: pixels = np.fliplr(pixels)
            if b & 8192: pixels = np.flipud(pixels)
            bank = (c >> 12) if cell_palettes else 0
            cell.alpha_composite(bitmap(pixels, colors[bank*16:]), (x + width//2, y + height//2))
        sheet.paste(cell, (width*i, 0))
    return sheet


def animation(data, sequence):
    data = unpack(data)
    entry = 24 + u32(data, 28) + sequence * 16
    offset = 24 + u32(data, 32) + u32(data, entry + 12)
    frames = []
    for j in range(u16(data, entry)):
        p = offset + 8*j
        frames.append([u16(data, 24 + u32(data, 36) + u32(data, p)), u16(data, p+4)])
    return frames


def particles(data):
    """Decode the indexed, per-pixel alpha textures in the move SPA bank."""
    offset = u32(data, 24)
    for i in range(u16(data, 10)):
        b = data[offset:]
        assert b[:4] == b' TPS'
        params, length, start, size = struct.unpack_from('<4I', b, 4)
        bits = {1: 5, 6: 3}[params & 15]
        w,h = 8 << (params >> 4 & 15), 8 << (params >> 8 & 15)
        pixels = np.frombuffer(b[32:32+length], np.uint8).reshape(h,w)
        colors = np.frombuffer(b[start:start+size], '<u2').astype(int)
        indices = pixels & ((1 << bits)-1)
        rgb = np.array([(colors >> shift & 31) * 255 // 31 for shift in (0,5,10)], np.uint8).T
        alpha = (pixels.astype(int) >> bits) * 255 // ((256 >> bits)-1)
        yield Image.fromarray(np.dstack([rgb[indices],alpha]).astype('uint8'))
        offset += u32(b, 28)


def audio():
    data = read('data/sound/pl_sound_data.sdat')
    sdat = ndspy.soundArchive.SDAT(data)
    Path('.tools/pl.sdat').write_bytes(data)
    names = {key: sdat.sequences[index][0] for key,index in effects.items()}
    subprocess.run(['node','scripts/play-sdat.cjs',*names.values()],check=True)
    for key, name in names.items():
        samples, rate = sf.read('.tools/'+name+'.wav')
        last = np.flatnonzero(np.max(abs(samples),axis=1) > .0002)[-1]
        samples = samples[:last+500]
        if key == 'razor0':  # Script stops the wind after 15 frames.
            samples = samples[:round(rate*15/59.826)]
            samples[-256:] *= np.linspace(1,0,256)[:,None]
        samples *= .84 / np.max(abs(samples))
        sf.write(out/(key+'.wav'),samples,rate)
        manifest['audio'][key] = 'platinum/'+key+'.wav'

def background(graphic, screen, colors, bank=None):
    t = tiles(unpack(bg[graphic]))
    entries = np.frombuffer(unpack(bg[screen])[36:],'<u2')[:768]
    pixels = t[entries & 1023].copy()
    for flag,axis in [(1024,2),(2048,1)]:
        use = entries & flag != 0
        pixels[use] = np.flip(pixels[use], axis)
    if graphic == 28:
        pixels += ((entries >> 12)*16).astype(np.uint8)[:,None,None] if bank is None else bank*16
    return bitmap(grid(pixels,32),palette(bg[colors]),graphic == 28)


def hud_parts():
    # The dynamic HP tiles are embedded in CPUK rev 0's battle overlay.
    import ndspy.codeCompression
    entry = u32(rom,80) + 16*32
    offset = u32(rom,72) + u32(rom,entry+24)*8
    overlay = rom[u32(rom,offset):u32(rom,offset+4)]
    if rom[entry+31] & 1:
        overlay = ndspy.codeCompression.decompress(overlay)
    # Locate the three empty bar tiles, nine fill levels apart.
    empty = bytes.fromhex('ffffffff33333333eeeeeeee5555555555555555eeeeeeee55555555ffffffff')
    start = overlay.index(empty+bytes.fromhex('ffffffff33333333eeeeeeee56555555')) - 64
    t = unpack_pixels(overlay[start:start+78*32]).reshape(-1,8,8)
    assert np.array_equal(t[2],t[11]) and np.array_equal(t[2],t[20])
    colors = palette(obj[71])
    save('gauges',bitmap(grid(t[2:29],9),colors))
    save('level',bitmap(grid(t[[62,63,74,75]],2),colors))
    digits = tiles(unpack(fonts[4]))[:10]
    save('digits',bitmap(grid(digits,10),colors[[15,14,2]],False))
    save('scroll',bitmap(grid(tiles(frames[22]),2),palette(frames[26])))


def type_badges():
    # Korean pl_batt_obj IDs are not in type order. All badges share one cell.
    groups = [
        {'Normal':234, 'Fighting':225, 'Ground':229, 'Rock':237, 'Steel':238,
         'Fire':226, 'Electric':222, 'Dark':224},
        {'Flying':227, 'Poison':235, 'Ghost':228, 'Water':241, 'Psychic':223, 'Ice':230},
        {'Bug':231, 'Grass':233, 'Dragon':221},
    ]
    for bank, ids in enumerate(groups):
        for name, index in ids.items():
            save('type.'+name, cells(obj[index],obj[242],palette(obj[74])[16*bank:],32,16))


def actors_and_stage():
    enc = archive('graphic/field_encounteffect.narc')
    save('encounter', cells(enc[5],enc[7],palette(enc[0]),128,128).crop((0,0,128,128)))
    save('throwPose', cells(back[0],back[2],palette(back[1]),116,80))
    save('ball', cells(obj[285],obj[284],palette(obj[91]),16,16))
    save('pointer', cells(obj[250],obj[251],palette(obj[80]),16,16))
    icons = archive('poketool/icongra/pl_poke_icon.narc')
    for key, bank in [('turtwig',1),('chimchar',1),('starly',0),('shinx',0)]:
        pixels = grid(tiles(icons[7+species[key]]),4)
        save('icon.'+key,bitmap(pixels,palette(icons[0])[bank*16:]))
    save('stock', cells(obj[340],obj[341],palette(obj[110]),16,16))
    save('sky', background(3,2,172))
    save('grass.player', cells(obj[127],obj[128],palette(obj[1]),256,32))
    save('grass.rival', cells(obj[130],obj[131],palette(obj[1]),128,64))
    for name,id in species.items():
        for face,index in [('front',3),('back',1)]:
            save('creature.'+name+'.'+face, portrait(mon[id*6+index],mon[id*6+4]))
    save('trainer.front',portrait(tr[14],tr[11]).crop((0,0,80,80)))
    for name,g,c in [('player',191,190),('rival',188,187)]:
        im = cells(obj[g],obj[c],palette(obj[71]),128,64)
        save('hud.'+name,im.crop(im.getbbox()))
    command_buttons()
    type_badges()
    font = np.array(Image.open(out/'koFont.png').convert('RGBA'))
    dark = font[:,:,0] < 128
    font[dark,:3] = palette(obj[71])[14,:3]
    font[~dark,:3] = palette(obj[71])[2,:3]
    save('hudFont',Image.fromarray(font))


def command_buttons():
    # The retail touch buttons are too large for the single-screen layout.
    # Retain their corners, highlights and shadows at native pixel size.
    for key,index,box,w,h in [
        ('fight',42,(20,32,236,128),66,23), ('bag',42,(0,144,80,192),66,23),
        ('party',42,(176,144,256,192),66,23), ('run',42,(0,144,80,192),66,23),
        ('move',43,(0,24,128,80),126,46)]:
        # Run extends off the original touch screen. For the inset menu,
        # use the complete command frame with Run's blue palette bank.
        source = background(28,index,242,4 if key == 'run' else None).crop(box)
        button = Image.new('RGBA',(w,h))
        for j in range(h):
            sy = j if j<h//2 else source.height-h+j
            for i in range(w):
                sx = i if i<w//2 else source.width-w+i
                button.putpixel((i,j),source.getpixel((sx,sy)))
        save('button.'+key,button)


def entry_data():
    records = archive('poketool/poke_edit/pl_poke_data.narc')[0]
    height = archive('poketool/pokegra/height.narc')
    pokes = {}
    for key,num in species.items():
        record = records[num*89:][:89]
        faces = {}
        for face,offset,index in [('rival',0,3),('player',43,1)]:
            cry,anim,delay = record[offset:offset+3]
            poses = []
            for frame,duration,x,y in struct.iter_unpack('<bBbb',record[offset+3:offset+43]):
                if frame == -1: break
                if frame == -2:
                    poses *= duration
                else:
                    poses.append([frame,duration,x,y])
            # CurveEven transforms used by the four species. 35..38 select
            # x/y translation and x/y scale respectively.
            script = np.frombuffer(archive('pokeanime/pl_poke_anm.narc')[anim],'<i4').tolist()
            curves = []
            for i,cmd in enumerate(script[:-8]):
                if cmd in (26,27) and script[i+1] == 24 and script[i+3] in (30,32):
                    curve = script[i+2:i+9]
                    if cmd == 26:
                        curve[4] *= curve[6]
                    curves.append(curve)
            faces[face] = dict(cry=cry,anim=anim,delay=delay,poses=poses,curves=curves,
                               height=height[4*num+index][0])
        faces['shadow'] = struct.unpack_from('<bbb',record,86)
        faces['cryLength'] = round(sf.info(out/(key+'.wav')).duration*59.826)
        pokes[key] = faces
    return pokes


def move_data():
    result = {}
    for name,index in moves.items():
        words = np.frombuffer(archive('wazaeffect/we.arc')[index],'<i4').tolist()
        bank = words[words.index(51)+2]
        data = archive('wazaeffect/effectdata/waza_particle.narc')[bank]
        for i,im in enumerate(particles(data)):
            save('fx.'+name+str(i), im)
        sounds = []
        for j,op in enumerate(words[:-2]):
            if op in (22,24,25) and 1800 <= words[j+1] < 2200:
                key = name + str(len(sounds))
                effects[key] = words[j+1]
                interval,count = words[j+3:j+5] if op == 25 else [0,1]
                sounds.append(dict(key=key,pan=words[j+2],interval=interval,count=count))
        result[name] = dict(bank=bank,sounds=sounds)
    for i,im in enumerate(particles(archive('wazaeffect/effectdata/ball_particle.narc')[4])):
        save('fx.release'+str(i),im)
    return result


if __name__ == '__main__':
    hud_parts()
    actors_and_stage()
    output = dict(poses=animation(back[3],1),ball=animation(obj[283],0),species=entry_data(),moves=move_data())
    audio()
    Path('src/battle-assets.json').write_text(json.dumps(output,indent=2)+'\n')
    manifest_path.write_text(json.dumps(manifest,ensure_ascii=False,indent=2)+'\n',encoding='utf8')

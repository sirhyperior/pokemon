"""Build the separate League asset pack from the supplied Korean cartridge."""
from terrain import *
from runpy import run_path
import ndspy.soundArchive
import sys
import soundfile as sf
import subprocess
import shutil

if rom[12:16] != b'CPUK':
    raise ValueError("Use the Korean cartridge")
root = Path('public/assets/league')
root.mkdir(exist_ok=True)
pack = dict(graphics={}, audio={}, loops={}, maps={})
buildings = archive('fielddata/build_model/build_model.narc')
prop_banks = archive('fielddata/areadata/area_build_model/areabm_texset.narc')


def export(name, image):
    image.save(root / (name+'.png'))
    pack['graphics'][name] = 'league/'+name+'.png'


def triangles(stream, scale):
    """GX display lists in the League use triangles, quads and both strips."""
    p = 0
    point = [0,0,0]
    uv = [0,0]
    while p < len(stream):
        commands = stream[p:p+4]
        p += 4
        for op in commands:
            if op in (0,0x41):
                continue
            value = u32(stream,p)
            pair = struct.unpack_from('<hh',stream,p)
            p += 4
            if op == 0x40:
                mode = value
                vertices = []
            elif op == 0x22:
                uv = np.array(pair)/16
            elif op in (0x20,0x21):
                continue
            elif 0x23 <= op <= 0x28:
                if op == 0x23:
                    point = [*pair,struct.unpack_from('<h',stream,p)[0]]
                    p += 4
                if op == 0x24:
                    point = [signed10(value>>i)*64 for i in (0,10,20)]
                if op == 0x25: point[0],point[1] = pair
                if op == 0x26: point[0],point[2] = pair
                if op == 0x27: point[1],point[2] = pair
                if op == 0x28:
                    point = [a+signed10(value>>(10*i)) for i,a in enumerate(point)]
                vertices.append([*np.array(point)*scale/4096,*uv])
                if mode in (0,2) and len(vertices)==3:
                    yield np.array(vertices)
                    vertices = vertices[1:] if mode==2 else []
                if mode in (1,3) and len(vertices)==4:
                    quad = np.array(vertices)
                    yield quad[[0,1,2]]
                    yield quad[[1 if mode==3 else 0,2,3]]
                    vertices = vertices[2:] if mode==3 else []
            else:
                raise ValueError(hex(op))


def parts(b, bank):
    model = b[u32(b,16)+48:]
    mat = model[u32(model,8):]
    shapes = model[u32(model,12):]
    tex, pal = bank
    names = assignments(mat,0)
    palettes = assignments(mat,2)
    records = entries(shapes,0)
    commands = model[u32(model,4):u32(model,8)]
    pos = commands.index(b'\x0b')+1
    while commands[pos]==4:
        idx, op, shape = commands[pos+1:pos+4]
        assert op == 5
        pos += 4
        if idx not in names:
            continue
        t = tex[names[idx]]
        image = np.asarray(t.renderAsImage(pal[palettes[idx]]))
        if t.mirrorS: image = np.hstack([image,image[:,::-1]])
        if t.mirrorT: image = np.vstack([image,image[::-1]])
        off = u32(records[shape][1])
        start = off + u32(shapes,off+8)
        size = u32(shapes,off+12)
        yield image, list(triangles(shapes[start:start+size],u32(model,28)/4096))


def scene(id):
    data = land[id]
    bank = texture_set(maps[5 if id==208 else 35])
    props = texture_set(prop_banks[17 if id==208 else 32])
    rgb = np.zeros((512,512,4),np.uint8)
    depth = np.full(rgb.shape[:2],-10000.)
    def draw(model, textures, offset):
        for tex, faces in reversed(list(parts(model,textures))):
            for tri in faces:
                x,h,z,u,v = tri.T
                x += offset[0]
                h += offset[1]
                z += offset[2]
                coords = np.stack([x+256,(z+256)*.875-h*.52+48,h+z*.594,u,v],axis=1)
                draw_triangle(coords,tex,rgb,depth)
    draw(data[16+u32(data)+u32(data,4):],bank,[0,0,0])
    for p in range(2064,2064+u32(data,4),48):
        obj_id,x,y,z = struct.unpack_from('<Iiii',data,p)
        draw(buildings[obj_id],props,np.array([x,y,z])/4096)
    grid = np.frombuffer(data[16:2064],'<u2').reshape(32,32)
    pack['maps'][id] = [''.join('#' if n>=32768 else '.' for n in row) for row in grid]
    export('room.'+str(id),Image.fromarray(rgb))


battle = run_path('scripts/import-battle.py')
dex = dict(budew=406, roselia=315, geodude=74, onix=95, ponyta=77, flareon=136,
           abra=63, espeon=196, lucario=448, garchomp=445)
tracks = dict(eyeElite='EYE_TENNO', eyeChampion='EYE_CHAMP', lobby='PC_01', league='D_LEAGUE', elite='BA_TENNO', champion='BA_CHANP',
              eliteWin='WINTENNO', champWin='WINCHAMP', hall='BLD_DENDO')


def recolor(image, shift):
    # Rotate the saturated costume accents, leaving neutral and skin tones intact.
    if not shift:
        return image
    hsv = np.array(image.convert('RGB').convert('HSV'))
    h,s,v = hsv.transpose(2,0,1)
    h[(s>90) & (v>58) & ((h<8) | (h>33) | (v<185))] += np.uint8(shift%256)
    result = Image.frombytes('HSV',image.size,hsv.tobytes()).convert('RGBA')
    result.putalpha(image.getchannel('A'))
    return result


def actor(key, number, shift=0):
    textures, palettes = texture_set(actors[number])
    frames = {int(n.split('.')[-1]):a for n,a in textures.items()}
    sheet = Image.new('RGBA',(128,96))
    for col,start in enumerate([5,9,13,1]):
        for row,step in enumerate([0,1,3]):
            frame = frames.get(start+step,frames[start])
            sheet.paste(frame.renderAsImage(next(iter(palettes.values()))),(32*col,32*row))
    export('actor.'+key,recolor(sheet,shift))


def stage(i):
    entries = np.frombuffer(unpack(bg[2])[36:],'<u2')
    pixels = tiles(unpack(bg[15+i]))[entries & 1023].copy()
    for flag,axis in [(1024,2),(2048,1)]:
        mask = entries & flag != 0
        pixels[mask] = np.flip(pixels[mask],axis)
    blocks = grid(pixels,32)
    sky = bitmap(np.hstack([blocks[:192],blocks[256:448]]),palette(bg[208+i*3]),False)
    export('stage.'+str(i),sky)
    for side,index,cell,w,h in [('player',153,128,256,32),('rival',154,131,128,64)]:
        base = battle['cells'](obj[index+i*2],obj[cell],palette(obj[34+i*3]),w,h)
        export('base.'+str(i)+'.'+side,base)


def creatures(sdat):
    for key,num in dex.items():
        for side,index in [('front',3),('back',1)]:
            export('creature.'+key+'.'+side,portrait(mon[num*6+index],mon[num*6+4]))
        wave = sdat.waveArchives[num][1].waves[0]
        assert wave.waveType==0
        sf.write(root/(key+'.wav'),np.frombuffer(wave.data,'int8').astype('int16')*256,wave.sampleRate)
        pack['audio'][key]='league/'+key+'.wav'
    entries = battle['entry_data']
    entries.__globals__.update(species=dex,out=root)
    pack['species'] = entries()


effects = dict(liftMotor='ELEBETA4', liftStop='KI_GASYAN', heal='KAIFUKU', purchase='REGI', steps='KAIDAN2', door='DOOR_OPEN', menu='WIN_OPEN')


def player_sheet(folder):
    # Compare the same walk with the player visible and hidden. A direction
    # change occupies six refreshes before left, right and up start walking.
    texture = np.asarray(Image.open(out/'actor.player.png'))
    colors = np.unique(texture[texture[:,:,3]>0,:3], axis=0)
    def rgb5(a):
        return np.rint(a.astype(float)*31/255).astype(int)
    player = Image.new('RGBA',(128,96))
    for col,key in enumerate('dlru'):
        frames = (8,14,30) if key=='d' else (10,20,36)
        poses = []
        for row,frame in enumerate(frames):
            a,b = [np.asarray(Image.open(folder/f'walk{k}{key}'/f'{frame:05d}.png'))[69:101,112:144,:3] for k in (0,1)]
            mask = (a!=b).any(axis=2)
            # DS shadow pixels contain the floor color. Composite a neutral
            # translucent shadow instead, keeping the shoes opaque.
            solid = (rgb5(a)[:,:,None,:]==rgb5(colors)).all(axis=3).any(axis=2)
            rgba = np.zeros((32,32,4),np.uint8)
            # The DS also darkens nearby terrain at sprite edges. Those
            # pixels belong to the sampled floor, not to the hat or arms.
            shadow = mask & ~solid
            shadow[:26] = False
            rgba[shadow] = (61,61,61,136)
            rgba[mask & solid,:3] = a[mask & solid]
            rgba[mask & solid,3] = 255
            poses.append(rgba)
            player.paste(Image.fromarray(rgba),(col*32,row*32))
        for i in range(3):
            if np.count_nonzero((poses[i][:26]!=poses[i-1][:26]).any(axis=2)) < 35:
                raise ValueError(f'Expected three distinct poses for {key}')
    return player


def reference_layers():
    # The camera samples contain terrain, props and lobby NPCs only.
    folder = Path('.tools/desmume')
    for land_id in [208,260,261,262,263,264]:
        for prefix in (['view.', 'track.'] if land_id==264 else ['view.', 'track.', 'ambient.']):
            key = prefix + str(land_id)
            source = folder/'camera'/(key+'.png')
            if not source.exists():
                raise FileNotFoundError(f'Run capture-league.py first: {source}')
            shutil.copyfile(source,root/source.name)
            pack['graphics'][key]='league/'+source.name

    def shot(name,frame):
        return Image.open(folder/name/('%05d.png'%frame)).crop((0,0,256,192)).convert('RGB')

    export('actor.leaguePlayer',player_sheet(folder))

    # The one-way lift runs along a fixed path. Sample at the DS task cadence.
    for n,end in enumerate((414,334,462)):
        sheet=Image.new('RGB',(256*15,192*((end//2+14)//15)))
        for frame in range(0,end,2):
            sheet.paste(shot('travel'+str(n),frame),(frame//2%15*256,frame//30*192))
        export('lift.'+str(n),sheet)

    # The League uses a white radial wipe in place of the normal trainer burst.
    wipe=Image.new('RGB',(256*6,192*6))
    for i,frame in enumerate(range(804,876,2)):
        wipe.paste(shot('aaron',frame),(i%6*256,i//6*192))
    export('vs.wipe',wipe)

    # Keep the actual League impact sparks but omit the stock mugshots and text.
    sparks=Image.new('RGBA',(256*6,192*6))
    for i,frame in enumerate(range(570,642,2)):
        rgb=np.asarray(shot('aaron',frame))
        r,g,b=rgb.astype(int).transpose(2,0,1)
        mask=(r>65)&(r>g*1.15)&(r>b*1.3)
        image=Image.fromarray(np.dstack([rgb,mask.astype('uint8')*255]))
        sparks.paste(image,(i%6*256,i//6*192))
    export('vs.sparks',sparks)
    enc=archive('graphic/field_encounteffect.narc')
    ds_color=run_path('scripts/import-capture.py')['ds_color']
    def cells(*args,**kwargs):
        return ds_color(battle['cells'](*args,**kwargs))
    export('vs.player',cells(enc[148],enc[149],palette(enc[147]),128,80))
    export('vs.mark',cells(enc[52],enc[53],palette(enc[51]),128,80))
    for i,p in enumerate([39,43,44,45,46]):
        export('vs.ribbon.'+str(i),cells(enc[40],enc[41],palette(enc[p]),192,80,cell_palettes=True))
        # Frame the upper body of each custom trainer in the 64-pixel VS strip.
        art=Image.open(root/f'portrait.{i}.png')
        l,t,r,b=art.getbbox()
        left=(l+r)//2-24
        export('vs.leader.'+str(i),art.crop((left,t-1,left+48,t+31)).resize((96,64),Image.Resampling.NEAREST))


def music():
    data = read('data/sound/pl_sound_data.sdat')
    cache = Path('.tools/pl.sdat')
    if '--reuse-audio' in sys.argv:
        assert data == cache.read_bytes()
    else:
        cache.write_bytes(data)
        subprocess.run(['node','scripts/play-sdat.cjs',*['SEQ_'+v for v in tracks.values()],
                        *['SEQ_SE_DP_'+v for v in effects.values()]],check=True)
    for key,name in effects.items():
        samples,rate = sf.read('.tools/SEQ_SE_DP_'+name+'.wav')
        last = np.flatnonzero(np.max(abs(samples),axis=1)>.0002)[-1]
        sf.write(root/(key+'.wav'),samples[:last+500]*.82/np.max(abs(samples)),rate)
        pack['audio'][key]='league/'+key+'.wav'
    for key,name in tracks.items():
        base=Path('.tools/SEQ_'+name)
        samples,rate=sf.read(base.with_suffix('.wav'))
        first,second=json.loads(base.with_suffix('.json').read_text())
        pack['loops'][key]=max(0,(2*first-second)/rate)
        samples=samples[:first]
        samples*=.82/np.max(abs(samples))
        with sf.SoundFile(root/(key+'.ogg'),"w",rate,2) as dest:
            for j in range(0,len(samples),4096):
                dest.write(samples[j:j+4096])
        pack['audio'][key]='league/'+key+'.ogg'


if __name__ == '__main__':
    for number in (208,260,261,262,263,264,306,307,308):
        scene(number)
    actor('clerk',25)
    actor('nurse',24)
    icons = archive('itemtool/itemdata/item_icon.narc')
    for key,g,p in [('potion',24,25),('revive',40,42),('elixir',58,59)]:
        export('item.'+key,bitmap(grid(tiles(icons[g]),4),palette(icons[p])))
    # Field model, trainer class and costume hue offset for each custom role.
    costumes = [(2,7,32), (39,9,236), (29,14,208), (26,27,185), (23,25,90)]
    for i,(model,cls,shift) in enumerate(costumes):
        actor('leader'+str(i),model,shift)
        index=cls*5
        export('portrait.'+str(i),recolor(portrait(tr[index+4],tr[index+1]).crop((0,0,80,80)),shift))
        stage(i)
    creatures(ndspy.soundArchive.SDAT(read('data/sound/pl_sound_data.sdat')))
    reference_layers()
    music()
    (root/'manifest.json').write_text(json.dumps(pack,indent=2)+'\n',encoding='utf8')

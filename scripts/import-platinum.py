"""Run at project root, passing the US Rev 1 file path as the sole argument."""
from platinum import *
from terrain import route_image
import ndspy.soundArchive
import soundfile as sf
import subprocess

creatures={'turtwig':387,'chimchar':390,'starly':396,'shinx':403}

def characters():
    for key,id in [('player',90),('youngster',3)]:
        textures,palettes=texture_set(actors[id])
        sheet=Image.new('RGBA',(128,96))
        framesById={int(n.split('.')[-1]):a for n,a in textures.items()}
        for col,start in enumerate([5,9,13,1]):
            for row,step in enumerate([0,1,3]):
                sheet.paste(framesById[start+step].renderAsImage(next(iter(palettes.values()))),(32*col,32*row))
        save('actor.'+key,sheet)
    save('trainer.front',portrait(tr[14],tr[11]).crop((0,0,80,80)))
    save('trainer.back',portrait(back[4],back[1]))
    for name,id in creatures.items():
        for side,offset in [('front',3),('back',1)]:
            save('creature.'+name+'.'+side,portrait(mon[id*6+offset],mon[id*6+4]))

def fonts_and_frames():
    chars='0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz'
    indexes={ch:i+288 for i,ch in enumerate(chars)}
    indexes.update({' ':477,'é':391,'É':359,'!':426,'?':427,',':428,'.':429,'/':432,"'":434,'-':445,':':451,'(':440,')':441,'♂':442,'♀':443})
    metrics={}
    for name,id in [('font',0),('large',2)]:
        b=fonts[id]
        glyphs=unpack_pixels(b[16:u32(b,4)],2).reshape(-1,4,8,8)[:,:,:,::-1]
        pal=np.array([[0,0,0,0],[65,65,65,255],[197,197,197,255],[0,0,0,0]],np.uint8)
        sheet=Image.new('RGBA',(256,96))
        metrics[name]={}
        for i,(ch,j) in enumerate(indexes.items()):
            glyph=bitmap(grid(glyphs[j],2),pal)
            sheet.paste(glyph,(i%16*16,i//16*16))
            metrics[name][ch]=[i,b[u32(b,4)+j]]
        save(name,sheet)
    Path('src/metrics.json').write_text(json.dumps(metrics,ensure_ascii=False)+'\n',encoding='utf8')
    # Nine-slice frame. The long sides reuse the original border and interior tiles.
    im=bitmap(grid(tiles(frames[2]),6),palette(frames[26]))
    dialog=Image.new('RGBA',(256,48))
    for x,sx,w in [(0,0,16),(16,16,216),(232,24,24)]:
        for y,sy,h in [(0,0,8),(8,8,32),(40,16,8)]:
            patch=im.crop((sx,sy,sx+(8 if w==216 else w),sy+8))
            dialog.paste(patch.resize((w,h),Image.Resampling.NEAREST),(x,y))
    save('dialogue',dialog)

def obj_image(idx,pal):
    a=tiles(unpack(obj[idx]))
    return bitmap(np.hstack([grid(a[:64],8),grid(a[64:],8)]),pal)

def arena():
    a=tiles(unpack(bg[3]))
    screen=np.frombuffer(unpack(bg[2])[36:],'<u2').reshape(2,32,32)[0]
    sky=bitmap(grid(a[screen&1023],32),palette(bg[172]),False).crop((0,0,256,192))
    # Set the palette entries normally filled at runtime for the grass and HUD.
    pal=palette(obj[1])
    pal[3:6]=pal[[9,8,7]]
    pal[12]=pal[11]
    distant=obj_image(134,pal)
    near=obj_image(133,pal)
    sky.alpha_composite(distant,(128,42))
    sky.alpha_composite(near.crop((0,0,128,32)),(-64,110))
    sky.alpha_composite(near.crop((0,32,128,64)),(64,110))
    save('arena',sky)
    pal=palette(obj[71])
    pal[15,:3]=[255,255,238]
    for idx,key in [(188,'rival'),(191,'player')]:
        im=obj_image(idx,pal)
        save('hud.'+key,im.crop(im.getbbox()))

def sound():
    data=read('data/sound/pl_sound_data.sdat')
    sdat=ndspy.soundArchive.SDAT(data)
    Path('.tools/pl.sdat').write_bytes(data)
    tracks={'route':'ROAD_A_D','battle':'BA_TRAIN','victory':'WINTRAIN','cursor':'SE_DP_SELECT',
            'confirm':'SE_DP_DECIDE','hit':'SE_DP_KOUKA_M','weak':'SE_DP_KOUKA_L',
            'strong':'SE_DP_KOUKA_H','faint':'SE_DP_POKE_DEAD3'}
    subprocess.run(['node','scripts/play-sdat.cjs',*['SEQ_'+v for v in tracks.values()]],check=True)
    loops={}
    for key,name in tracks.items():
        base=Path('.tools/SEQ_'+name)
        samples,rate=sf.read(base.with_suffix('.wav'))
        jumps=json.loads(base.with_suffix('.json').read_text())
        if jumps:
            assert len(jumps)==2
            loops[key]=(2*jumps[0]-jumps[1])/rate
            samples=samples[:jumps[0]]
        else:
            last=np.flatnonzero(np.max(abs(samples),axis=1)>.0002)[-1]
            samples=samples[:last+500]
        samples*=.87/np.max(abs(samples))
        file=key+('.ogg' if jumps else '.wav')
        with sf.SoundFile(out/file, "w", rate, 2) as dest:
            for j in range(0,len(samples),4096): dest.write(samples[j:j+4096])
        manifest['audio'][key]='platinum/'+file
    Path('src/loops.json').write_text(json.dumps(loops,indent=2)+'\n')
    for name,id in creatures.items():
        wave=sdat.waveArchives[id][1].waves[0]
        assert wave.waveType==0
        samples=np.frombuffer(wave.data,'int8').astype('int16')*256
        sf.write(out/(name+'.wav'),samples,wave.sampleRate)
        manifest['audio'][name]='platinum/'+name+'.wav'

if __name__=='__main__':
    route_image()
    characters()
    fonts_and_frames()
    arena()
    sound()
    (out.parent/'manifest.json').write_text(json.dumps(manifest,indent=2)+'\n')

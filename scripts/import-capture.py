"""Calibrate the Korean 256x192 renderer from a native-size DeSmuME capture.
Run after import-battle.py. Only graphic layers are exported. Inputs stay local.
"""
from pathlib import Path
import json
import numpy as np
from PIL import Image
from cartridge import archive, u32
from runpy import run_path

battle = run_path('scripts/import-battle.py')
out = battle['out']
save = battle['save']
obj = battle['obj']
captures = Path('.tools/desmume')


def shot(index, scene='young'):
    return Image.open(captures/scene/('%05d.png'%index)).convert('RGB')


def ds_color(image):
    # DeSmuME's RGB565 output expands the 5-bit green channel to six bits.
    a = np.array(image)
    g = np.rint(a[:,:,1].astype(float)*31/255).astype(int)
    a[:,:,1] = (2*g+(g>=16))*255//63
    return Image.fromarray(a)


def layer(image, background):
    a = np.array(image.convert('RGB'))
    mask = (a != np.array(background.convert('RGB'))).any(axis=2)
    return Image.fromarray(np.dstack([a,mask.astype('uint8')*255]))


def atlas(pictures, cols=6):
    w,h = pictures[0].size
    result = Image.new('RGBA',(w*cols,h*((len(pictures)+cols-1)//cols)))
    for i,im in enumerate(pictures):
        result.paste(im,(i%cols*w,i//cols*h))
    return result


def wide_sky(colors):
    # The two 32x32 DS screen blocks sit side by side in the scene.
    tiles = battle['tiles'](battle['unpack'](battle['bg'][3]))
    entries = np.frombuffer(battle['unpack'](battle['bg'][2])[36:],'<u2')
    pixels = tiles[entries & 1023].copy()
    for flag,axis in [(1024,2),(2048,1)]:
        use = entries & flag != 0
        pixels[use] = np.flip(pixels[use],axis)
    blocks = battle['grid'](pixels,32)
    return ds_color(battle['bitmap'](np.hstack([blocks[:192],blocks[256:448]]),
                                     battle['palette'](battle['bg'][colors]),False))


def stage():
    for suffix,pltt,base in [('',172,7),('Night',174,9)]:
        sky = wide_sky(pltt)
        save('sky'+suffix,sky)
        for side,tiles,cell,w,h in [('player',135,128,256,32),('rival',136,131,128,64)]:
            ground = battle['cells'](obj[tiles],obj[cell],battle['palette'](obj[base]),w,h)
            ground = ds_color(ground)
            save('path'+suffix+'.'+side,ground)
            sky.alpha_composite(ground,(-64,120) if side=='player' else (128,56))
    return sky.crop((0,0,256,144)).convert('RGB')


def interface(bg):
    # An empty text window in the interval before a move begins.
    save('dialogue',shot(98,'fight').crop((0,144,256,192)))
    save('promptIcon',shot(950).crop((208,152,232,184)))
    font = archive('graphic/pl_font.narc')[1]
    run_path('scripts/korean.py')['font_sheet'](font,'battleFont',out)
    a = np.array(Image.open(out/'battleFont.png'))
    dark = a[:,:,0]<128
    a[dark,:3] = [82,80,90]
    a[~dark,:3] = [164,165,172]
    save('battleFont',Image.fromarray(a))
    for key in ['trainer.front','ball','throwPose','level','digits','gauges','hud.player','hud.rival','hudFont',
                'creature.starly.front','creature.shinx.front','creature.turtwig.back','creature.chimchar.back']:
        save(key,ds_color(Image.open(out/(key+'.png'))))
    box = (172,81,212,91)
    shadow = layer(shot(832).crop(box),bg.crop(box))
    feet = Image.open(out/'creature.starly.front.png').crop((20,52,60,62))
    shadow.paste((0,0,0,0),(0,0,40,10),feet.getchannel('A'))
    save('shadow.starly',shadow)
    stock = layer(shot(352).crop((0,0,256,144)),bg)
    save('bar.rival',stock.crop((0,40,128,64)))
    save('bar.player',stock.crop((128,104,256,128)))
    lower = (0,192,256,384)
    save('touchIdle',shot(320).crop(lower))
    save('touchFade',atlas([shot(i).crop(lower) for i in [0,*range(26,42,2),*range(187,219,2),*range(225,239,2)]]))
    save('touchSlide',atlas([shot(i).crop(lower) for i in range(839,847)]))
    menu = np.array(shot(0,'fight').crop((0,192,256,384)))
    menu[65:94,72:107] = menu[60,100]
    save('touchMenu',Image.fromarray(menu))
    menu = np.array(shot(36,'fight').crop((0,192,256,384)))
    for x in (0,128):
        menu[39:71,x+16:x+112] = menu[40,x+17]
    save('touchMoves',Image.fromarray(menu))
    # The map is stationary between refresh 68 and 92. Retain only the
    # spinning ball so a different route and player position still work.
    box = (63,31,193,161)
    clear = shot(68).crop(box)
    save('spin',atlas([layer(shot(i).crop(box),clear) for i in range(70,93,2)]))
    # The flash on the top screen has no text, actors or party data.
    save('burst',atlas([shot(f).crop((0,0,256,192)) for f in range(163,225,2)]))


def streaks():
    # Isolate highlights relative to the moving night scene. The trainers
    # are only used for masking, so the game still draws them independently.
    sky = Image.open(out/'skyNight.png').convert('RGBA')
    rival = Image.open(out/'pathNight.rival.png')
    player = Image.open(out/'pathNight.player.png')
    front = Image.open(out/'trainer.front.png')
    back = Image.open(out/'throwPose.png').crop((0,0,116,80))
    frames = []
    for f in range(239,291,2):
        offset = 4*(291-f)
        scroll = max(0,2*(287-f))
        canvas = Image.new('RGBA',(256,144))
        canvas.paste(sky,(scroll,0))
        canvas.paste(sky,(scroll-512,0))
        canvas.alpha_composite(rival,(128-offset,56))
        canvas.alpha_composite(player,(-64+max(0,offset-8),120))
        canvas.alpha_composite(front,(152-offset,10))
        canvas.alpha_composite(back,(6+max(0,offset-8),72))
        current = np.array(shot(f))[:144]
        change = current.astype(int)-np.array(canvas)[:,:,:3]
        light = (change.min(axis=2)>0) & (change.max(axis=2)>8)
        light &= (light.sum(axis=1)>45)[:,None]
        light[40:64,:128] = False
        light[104:128,128:] = False
        frames.append(Image.fromarray(np.dstack((current,light.astype('uint8')*255))))
    save('streaksNight',atlas(frames))


def sprites(bg):
    # Extract the animated release and contact sprites against the clean
    # battlefield. Never include either health box, text, or trainer layers.
    bar = np.array(Image.open(out/'bar.player.png'))
    for key,first,stop,box in [
        ('starly',539,607,(95,0,256,144)),
        ('turtwig',723,809,(0,48,224,144)),
    ]:
        frames=[]
        for f in range(first,stop,2):
            back = shot(721) if key == 'turtwig' else bg
            im = layer(shot(f).crop(box),back.crop(box))
            a=np.array(im)
            if key=='starly':
                # Leave the live team gauge above the release.
                gauge = a[104:128,33:]
                gauge[(bar[:,:,3]!=0) & (gauge[:,:,:3]==bar[:,:,:3]).all(axis=2),3] = 0
            else:
                a[0:6,:122,3]=0
                a[45:,128:,3]=0
            frames.append(Image.fromarray(a))
        save('release.'+key,atlas(frames))
    for side,first,stop,box in [('player',188,226,(0,56,128,144)),('rival',399,437,(128,0,256,94))]:
        # The strike includes the defender's alternating one-pixel offsets.
        images=[layer(shot(i,'fight').crop(box),bg.crop(box)) for i in range(first,stop,2)]
        save('contact.'+side,atlas(images))
    # The ball arc is independent of the trainer and the monster.
    images = [layer(shot(i).crop((0,54,117,144)),bg.crop((0,54,117,144))) for i in range(669,721,2)]
    save('ballArc',atlas(images))


if __name__=='__main__':
    background=stage()
    interface(background)
    streaks()
    sprites(background)
    battle['manifest_path'].write_text(json.dumps(battle['manifest'],ensure_ascii=False,indent=2)+'\n',encoding='utf8')

"""Export camera samples from the local CPUK DeSmuME capture session.
Needs .tools/play.py and local League savestates. Never writes cartridge data.
"""
import os,sys,struct
from PIL import Image
import numpy as np

sys.path.insert(0,'.tools')
prepare = '--prepare' in sys.argv
sys.argv=['play.py','load62 1' if prepare else 'loadhall 1']
import play as em
d=em.d
def prepare_rooms():
    # CPUK DeSmuME 0.9.12 local snapshot 62 is inside the player's home.
    # Redirect only its exit in a throwaway copy. The original stays intact.
    state=bytearray((d/'62.state').read_bytes())
    warp=struct.pack('<HHHH',6,10,411,1)
    assert state.count(warp)==1
    pos=state.index(warp)+4
    for room in [175,176,177,178,179,181,183,184,185]:
        struct.pack_into('<HH',state,pos,room,1)
        (d/f'goto{room}.state').write_bytes(state)
        if room==175:
            em.run('loadgoto175 d40 180 savehall')
        elif room==185:
            em.run('loadgoto185 d40 208 savepre6')
        else:
            em.run(f'loadgoto{room} d40 270 savein{room}')


out=d/'camera'
out.mkdir(exist_ok=True)

def expose(state,x,z):
    # Only the disposable emulator snapshot is changed. Suppress player,
    # stock opponent or lobby attendant, and their map shadows.
    p=0x2aefd0
    assert struct.unpack_from('<I',state,p+8)[0]==255
    for off in (p,p+296):
        status=struct.unpack_from('<I',state,off)[0]
        struct.pack_into('<I',state,off,status | 512 | 1048576)
    for off in [88,100]:
        struct.pack_into('<iii',state,p+off,int(x),0,int(z))
    struct.pack_into('<iii',state,p+112,int(65536*(x+.5)),0,int(65536*(z+.5)))
    assert em.core.retro_unserialize(bytes(state),len(state))
    for _ in range(8):
        em.core.retro_run()
    return em.image().crop((0,0,256,192))

def save(key,img):
    img.save(out/(key+'.png'))
    print(key,img.size,flush=True)

def capture(land,state,width,bottom,center):
    source=bytearray((d/(state+'.state')).read_bytes())
    base=Image.new('RGB',(256*width,192*(bottom-2)))
    track=Image.new('RGB',(256*7,192*(bottom-3)))
    for z in range(3,bottom+1):
        for x in range(1,width+1):
            base.paste(expose(source,x,z),((x-1)*256,(z-3)*192))
        if z<bottom:
            for phase in range(1,8):
                track.paste(expose(source,center,z+phase/8),((phase-1)*256,(z-3)*192))
    save('view.'+str(land),base)
    save('track.'+str(land),track)

def ambience():
    # Reuse the first frame for unchanged pixels. Keep the stair lights,
    # entrance LEDs and lava as separate layers from the walk grid.
    for land,scene,x in [(208,'hall',11),(260,'in177',8),(261,'in179',8),(262,'in181',8),(263,'in183',8)]:
        state=bytearray((d/(scene+'.state')).read_bytes())
        sheet=Image.new('RGBA',(256*14,192*9))
        for y in range(3,12):
            first=np.array(expose(state,x,y))
            for i in range(1,14):
                for _ in range(4):
                    em.core.retro_run()
                rgb=np.asarray(em.image())[:192]
                mask=(first!=rgb).any(axis=2)
                if land==208:
                    mask[:,:120]=False
                    mask[:,136:]=False
                frame=np.zeros((192,256,4),np.uint8)
                frame[mask,:3]=rgb[mask]
                frame[mask,3]=255
                sheet.paste(Image.fromarray(frame),(i*256,(y-3)*192))
        save('ambient.'+str(land),sheet)

if __name__=='__main__':
    if prepare:
        prepare_rooms()
    ambience()
    # A sample player and its identical empty view give the sprite mask.
    for j in (0,1):
        state=bytearray((d/'hall.state').read_bytes())
        expose(state,11,6)
        if not j:
            struct.pack_into('<I',state,0x2aefd0,0x2000e431)
        (d/f'actor{j}.state').write_bytes(state)
        for key in 'dlru':
            em.run(f'loadactor{j} 12 capwalk{j}{key}:2 {key}41 16')
    em.run('loadin176 captravel0:2 u480 loadin178 captravel1:2 u480 loadin184 captravel2:2 u700')
    em.run('loadin177 capaaron:2 u65 12 a6 150 m450 680')
    for i in range(4):
        capture(260+i,'in'+str(177+2*i),15,11,8)
    capture(208,'hall',20,11,11)
    capture(264,'pre6',15,18,8)
    sys.stdout.flush()
    os._exit(0)

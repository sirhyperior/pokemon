from cartridge import *

out = Path('public/assets/platinum')
out.mkdir(parents=True, exist_ok=True)
manifest = {'graphics':{}, 'audio':{}}
def save(key, im):
    im.save(out / (key+'.png'))
    manifest['graphics'][key]='platinum/'+key+'.png'


mon=archive('poketool/pokegra/pl_pokegra.narc')
tr=archive('poketool/trgra/trfgra.narc')
back=archive('poketool/trgra/trbgra.narc')
bg=archive('battle/graphic/pl_batt_bg.narc')
obj=archive('resource/kor/battle_graphic/pl_batt_obj.narc' if rom[12:16] == b'CPUK' else 'battle/graphic/pl_batt_obj.narc')
actors=archive('data/mmodel/mmodel.narc')
maps=archive('fielddata/areadata/area_map_tex/map_tex_set.narc')
land=archive('fielddata/land_data/land_data.narc')
fonts=archive('graphic/pl_font.narc')
frames=archive('graphic/pl_winframe.narc')

def unpack(b):
    return ndspy.lz10.decompress(b) if b[:1]==b'\x10' else b


def palette(b):
    pixels = np.frombuffer(b[40:40+u32(b,32)],'<u2').astype(int)
    return np.array([*((pixels>>i&31)*255//31 for i in (0,5,10)),np.full(len(pixels),255)],np.uint8).T.copy()

def bitmap(index,pal,alpha=True):
    pal=pal.copy()
    if alpha: pal[0,3]=0
    return Image.fromarray(pal[index])

def unpack_pixels(data,bits=4):
    b=np.frombuffer(data,np.uint8)
    return (b[:,None] >> np.arange(0,8,bits) & ((1<<bits)-1)).astype('uint8').flatten()

def tiles(b):
    return unpack_pixels(b[48:48+u32(b,40)], 8 if u32(b,28)==4 else 4).reshape(-1,8,8)

def grid(t,w):
    return t.reshape(-1,w,8,8).transpose(0,2,1,3).reshape(-1,w*8)

def portrait(b,pal):
    # Platinum's scanline sprite layout uses a running 16-bit pixel mask.
    data=np.frombuffer(b[48:6448],'<u2').copy()
    mask=int(data[0])
    for i in range(len(data)):
        data[i]^=mask&65535
        mask=(mask*1103515245+24691)&0xffffffff
    return bitmap(unpack_pixels(data).reshape(80,160),palette(pal))

def texture_set(data):
    obj=ndspy.texture.NSBTX(data)
    block=data[u32(data,16):]
    for (_,pal),(_,_,_,entry) in zip(obj.palettes, ndspy._common.loadInfoBlock(block,u32(block,52),4)):
        start=u32(block,56)+8*u16(entry)
        pal.colors=np.frombuffer(block[start:start+512],"<u2").tolist()
    return dict(obj.textures),dict(obj.palettes)

ndspy.color.prepareLUTs()

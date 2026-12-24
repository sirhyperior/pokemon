"""Project the selected land models and their original UVs onto a scrolling canvas."""
from platinum import *

def signed10(n): return ((n+512)&1023)-512

def geometry(stream):
    p=0
    point=[0,0,0]
    while p<len(stream):
        commands=stream[p:p+4]
        p+=4
        for cmd in commands:
            if cmd in (0,0x41):continue
            v=u32(stream,p)
            pair=struct.unpack_from('<hh',stream,p)
            p+=4
            if cmd==0x40:
                if v!=1: raise ValueError('Expected quads')
                quad=[]
            elif cmd==0x22: uv=np.array(pair)/16
            elif cmd==0x21: continue
            elif 0x23<=cmd<=0x28:
                if cmd==0x23:
                    point=[*pair,struct.unpack_from('<h',stream,p)[0]]
                    p+=4
                if cmd==0x24: point=[signed10(v>>i)*64 for i in (0,10,20)]
                if cmd==0x25: point[0],point[1]=pair
                if cmd==0x26: point[0],point[2]=pair
                if cmd==0x27: point[1],point[2]=pair
                if cmd==0x28: point=[a+signed10(v>>(10*i)) for i,a in enumerate(point)]
                quad.append([*np.array(point)/64,*uv])
                if len(quad)==4:
                    yield np.array(quad)
                    quad=[]
            else: raise ValueError(hex(cmd))

def entries(d,off):
    return [(n,bytes(x)) for n,_,_,x in ndspy._common.loadInfoBlock(d,off,4)]

def assignments(mat, offset):
    links={}
    for name,entry in entries(mat,u16(mat,offset)):
        start=u16(entry)
        for idx in mat[start:start+entry[2]]:links[idx]=name
    return links

def model_parts(id):
    data=land[id]
    model=data[16+u32(data)+u32(data,4)+68:]
    mat=model[u32(model,8):]
    shapes=model[u32(model,12):]
    textures,palettes=assignments(mat,0),assignments(mat,2)
    shapesById=entries(shapes,0)
    for idx in range(len(shapesById)):
        matId=model[u32(model,4)+10+idx*4]
        shapeId=model[u32(model,4)+12+idx*4]
        if model[u32(model,4)+9+idx*4]!=4:raise ValueError('Unexpected material command')
        pos=u32(shapesById[shapeId][1])
        start=pos+u32(shapes,pos+8)
        length=u32(shapes,pos+12)
        yield textures[matId],palettes[matId],list(geometry(shapes[start:start+length]))


def draw_triangle(tri,tex,rgb,depth):
    x,y,h,u,v=tri.T
    left,right=max(0,int(x.min())),min(rgb.shape[1],int(x.max()+1))
    top,bottom=max(0,int(y.min())),min(rgb.shape[0],int(y.max()+1))
    if right<=left or bottom<=top:return
    py,px=np.mgrid[top:bottom,left:right]
    a,b=x[1:]-x[0]
    c,d=y[1:]-y[0]
    det=a*d-b*c
    if abs(det)<1e-6:return
    dx,dy=px+.5-x[0],py+.5-y[0]
    f,g=(d*dx-b*dy)/det,(a*dy-c*dx)/det
    def interp(w):return w[0]+f*(w[1]-w[0])+g*(w[2]-w[0])
    def coord(w,s):return np.floor(interp(w)+1e-6).astype(int)%s
    z=interp(h)
    pixel=tex[coord(v,tex.shape[0]),coord(u,tex.shape[1])]
    visible=(f>=-1e-6)&(g>=-1e-6)&(f+g<=1.000001)&(z>=depth[py,px]-1e-6)&(pixel[:,:,3]>0)
    rgb[py[visible],px[visible]]=pixel[visible]
    depth[py[visible],px[visible]]=z[visible]

def route_image():
    textures,palettes=texture_set(maps[6])
    rgb=np.zeros((448,1024,4),np.uint8)
    depth=np.zeros(rgb.shape[:2])
    rows=['']*32
    for col,id in enumerate([5,6]):
        grid=np.frombuffer(land[id][16:2064],'<u2').reshape(32,32)
        for i,row in enumerate(grid):
            rows[i]+=''.join('L' if v==32827 else '#' if v>=32768 else ':' if v==2 else '.' for v in row)
        for name,pal,quads in reversed(list(model_parts(id))):
            tex=np.asarray(textures[name].renderAsImage(palettes[pal]))
            for quad in quads:
                x,h,z,u,v=quad.T
                coords=np.stack([x+256+col*512,(z+256)*.875-(h-16)*.52,h,u,v],axis=1)
                draw_triangle(coords[[0,1,2]],tex,rgb,depth)
                draw_triangle(coords[[0,2,3]],tex,rgb,depth)
    save('route',Image.fromarray(rgb))
    save('canopy',Image.fromarray(np.where((depth>18)[:,:,None],rgb,0).astype(np.uint8)))
    Path('src/route.json').write_text(json.dumps(rows,indent=2)+'\n')

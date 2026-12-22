"""Author and export Port 510 assemblies. Run with Blender 4.5 Python.

A right-handed, Y-up rig measured in metres is converted to Blender Z-up for
modelling. Our small GLB exporter evaluates the actual Blender objects, bakes
the palette into rigid joints, and omits unused editor and material data.
"""
import argparse, json, math, pathlib, struct, sys

import bpy
from mathutils import Vector, Euler, Matrix

ROOT = pathlib.Path(__file__).resolve().parents[2]
OUT = ROOT / "city" / "art" / "glb"
LIB = ROOT / ".port510" / "blender"
YUP = Matrix(((1,0,0),(0,0,1),(0,-1,0)))
TO_BLENDER = YUP.transposed()
RAD = math.pi / 180
NAVY = "172840"
INK = "101e35"
MILK = "fff3ce"
RED = "ed352f"
GOLD = "ffc044"
GLASS = "23557a"
STEEL = "66889a"
CHARCOAL = "273751"
PAINT = "ef4934"
BROWN = "854232"

def rgb(value):
    return tuple(int(value[i:i+2],16) for i in [0,2,4])

def u8(value):
    return max(0,min(255,int(round(value))))

def rounded(value):
    return [round(float(x),6) for x in value]

def axes(x,y,z):
    return Vector((x,y,z))

def rotation(rot):
    return Euler(tuple(x*RAD for x in rot),"XYZ").to_matrix()

class Model:
    def __init__(self,name):
        self.name = name
        bpy.ops.wm.read_factory_settings(use_empty=True)
        self.scene = bpy.context.scene
        self.scene.unit_settings.system = "METRIC"
        self.materials = {}
        self.objects = {}
        self.parts = {}
        self.sockets = {}
        self.binds = {}
        self.bone("Root",(0,0,0),None)

    def bone(self,name,pivot,parent="Root",socket=False):
        empty=bpy.data.objects.new(name,None)
        self.scene.collection.objects.link(empty)
        origin=Vector(pivot)
        empty.empty_display_size=.055
        if parent:
            empty.parent=self.objects[parent]
            empty.location=TO_BLENDER @ (origin-self.binds[parent])
        else:
            empty.location=TO_BLENDER @ origin
        self.objects[name]=empty
        self.binds[name]=origin
        self.parts[name]={"pivot":rounded(origin),"parent":parent,"pieces":[]}
        if socket: self.sockets[name]=rounded(origin)
        self.current=name

    def use(self,name):
        self.current=name

    def socket(self,name,pivot,parent="Root"):
        previous=self.current
        self.bone(name,pivot,parent,True)
        self.current=previous

    def geometry(self,points,faces,colour,glow=0):
        name=self.current+".%03d"%len(self.parts[self.current]["pieces"])
        tag=colour+("."+str(glow) if glow else "")
        if tag not in self.materials:
            mat=bpy.data.materials.new(tag)
            mat.diffuse_color=(*[(x/255)**2.2 for x in rgb(colour)],1)
            self.materials[tag]=mat
        mesh=bpy.data.meshes.new(name)
        pivot=self.binds[self.current]
        mesh.from_pydata([TO_BLENDER @ (Vector(p)-pivot) for p in points],[],faces)
        mesh.materials.append(self.materials[tag])
        mesh.update()
        obj=bpy.data.objects.new(name,mesh)
        obj.parent=self.objects[self.current]
        self.scene.collection.objects.link(obj)
        self.parts[self.current]["pieces"].append((obj,colour,glow))

    def box(self,pos,size,col,rot=(0,0,0),glow=0,bevel=0):
        x,y,z=(n/2 for n in size)
        mat=rotation(rot)
        def v(i,j,k):return Vector(pos)+mat @ axes(i,j,k)
        if bevel:
            t=min(x*.72,y*.72,z*.72,bevel)
            ring=[(-x+t,-z),(x-t,-z),(x,-z+t),(x,z-t),(x-t,z),(-x+t,z),(-x,z-t),(-x,-z+t)]
        else:
            ring=[(-x,-z),(x,-z),(x,z),(-x,z)]
        n=len(ring)
        self.geometry([v(i,h,k) for h in [-y,y] for i,k in ring],
          [tuple(range(n)),tuple(reversed(range(n,2*n)))]+[(i,i+n,n+(i+1)%n,(i+1)%n) for i in range(n)],col,glow)

    def rod(self,a,b,r,col,n=8,end=None,glow=0):
        u,v=Vector(a),Vector(b)
        vec=v-u
        if vec.length<.00001:return
        e=vec.orthogonal().normalized()
        f=vec.normalized().cross(e)
        def point(i,r,p):return p+(e*math.cos(i*math.tau/n)+f*math.sin(i*math.tau/n))*r
        data=[point(i,r,u) for i in range(n)]+[point(i,r if end is None else end,v) for i in range(n)]
        self.geometry(data,[tuple(reversed(range(n))),tuple(range(n,n*2))]+[(i,(i+1)%n,n+(i+1)%n,n+i) for i in range(n)],col,glow)

    def mark(self,number,x,y,z,w,h,colour,spacing=1.25,glow=0):
        def segment(index,at):
            dx,dy,sx,sy=[(0,1,1,.22),(.46,.5,.21,.85),(.46,-.5,.21,.85),(0,-1,1,.22),(-.46,-.5,.21,.85),(-.46,.5,.21,.85),(0,0,1,.22)][index]
            self.box((at+w*dx*(-1 if z<0 else 1),y+dy*h/2,z),(w*sx,h*sy/2,.006),colour,glow=glow)
        for i,num in enumerate(number):
            for j in {"5":[0,5,6,2,3],"1":[1,2],"0":[0,1,2,3,4,5]}[num]:
                segment(j,x+(i-(len(number)-1)*.5)*w*spacing*(-1 if z<0 else 1))

    def bake(self,save=False):
        bpy.context.view_layer.update()
        depsgraph=bpy.context.evaluated_depsgraph_get()
        scene={"asset":{"version":"2.0","generator":"Port 510 • Blender 4.5 • 1"},
          "scene":0,"scenes":[{"nodes":[0]}],"nodes":[],"meshes":[],"accessors":[],"bufferViews":[],
          "materials":[{"name":"Baked paint","doubleSided":True,"pbrMetallicRoughness":{"metallicFactor":0,"roughnessFactor":.88}}],
          "extras":{"assetVersion":1,"lod":0,"model":self.name,"sockets":list(self.sockets),
          "licence":"Port 510 original","axis":"+Y up, +Z forward","units":"m"}}
        body=bytearray()
        def add(data,kind,fmt,count,target=None):
            while len(body)%4:body.append(0)
            offset=len(body)
            body.extend(struct.pack("<%d%s"%(len(data),fmt),*data))
            view={"buffer":0,"byteOffset":offset,"byteLength":len(body)-offset}
            if target:view["target"]=target
            item={"bufferView":len(scene["bufferViews"]),"componentType":{"B":5121,"H":5123,"f":5126}[fmt],"count":len(data)//count,"type":kind}
            if fmt=="B" and kind=="VEC4":item["normalized"]=True
            if fmt=="f":
                item["min"]=[min(data[i::count]) for i in range(count)]
                item["max"]=[max(data[i::count]) for i in range(count)]
            scene["bufferViews"].append(view)
            scene["accessors"].append(item)
            return len(scene["accessors"])-1
        names=list(self.parts)
        sun=Vector((.56,.83,.31)).normalized()
        triangles=0
        for name,part in self.parts.items():
            parent=part["parent"]
            bind=self.binds[name]
            node={"name":name,"translation":rounded(bind-self.binds[parent] if parent else bind)}
            children=[i for i in range(len(names)) if self.parts[names[i]]["parent"]==name]
            if children:node["children"]=children
            if part["pieces"]:
                xyz=[];rgba=[];idx=[];palette=[]
                for obj,colour,glow in part["pieces"]:
                    evaluated=obj.evaluated_get(depsgraph)
                    data=evaluated.to_mesh()
                    source=rgb(colour)
                    dye={PAINT:1,RED:2}.get(colour,0)
                    for poly in data.polygons:
                        normal=YUP @ poly.normal
                        lum=normal.dot(sun)
                        light=1.08 if lum>.64 else 1 if lum>.11 else .84 if lum>-.39 else .67
                        colour4=tuple(u8(value*light+bounce*max(0,1-light)) for value,bounce in zip(source,(18,36,71)))+(glow,)
                        start=len(xyz)//3
                        for number in poly.vertices:
                            xyz.extend(rounded(YUP @ data.vertices[number].co))
                            rgba.extend(colour4)
                            palette.append(dye)
                        for i in range(1,len(poly.vertices)-1):idx.extend([start,start+i,start+i+1])
                    evaluated.to_mesh_clear()
                triangles+=len(idx)//3
                prim={"attributes":{"POSITION":add(xyz,"VEC3","f",3,34962),"COLOR_0":add(rgba,"VEC4","B",4,34962),"_DYE":add(palette,"SCALAR","B",1,34962)},
                      "indices":add(idx,"SCALAR","H",1,34963),"material":0}
                node["mesh"]=len(scene["meshes"])
                scene["meshes"].append({"name":name,"primitives":[prim]})
            scene["nodes"].append(node)
        while len(body)%4:body.append(0)
        scene["buffers"]=[{"byteLength":len(body)}]
        doc=json.dumps(scene,sort_keys=True,separators=(",",":")).encode()
        while len(doc)%4:doc+=b" "
        glb=struct.pack("<4sIIII",b"glTF",2,28+len(body)+len(doc),len(doc),0x4e4f534a)+doc+struct.pack("<I4s",len(body),b"BIN\0")+body
        # The 20 byte prefix contains the glTF header and JSON chunk header.
        stem=self.name
        OUT.mkdir(exist_ok=True,parents=True)
        (OUT/(stem+".glb")).write_bytes(glb)
        if save:
            LIB.mkdir(exist_ok=True,parents=True)
            bpy.ops.wm.save_as_mainfile(filepath=str(LIB/(stem+".blend")),compress=True)
        print("%-16s %5d tris %6d bytes"%(stem,triangles,len(glb)))

# Width, length and wheelbase in metres.
FLEET={
    "hatch":(1.82,3.94,2.46),"sedan":(1.9,4.65,2.91),"taxi":(1.94,4.88,2.96),"coupe":(2,4.39,2.61),"wagon":(1.88,5.05,2.99),
    "pickup":(2.02,5.14,3.11),"camper":(2.35,6.35,3.75),"van":(2.12,5.89,3.5),"bus":(2.45,10.5,5.4),"tug":(3.15,7.2,4.49),
}

def wheel(m,name,x,y,z,r,thick,spokes=False):
    sign=1 if x>=0 else -1
    m.bone(name,(x,y,z))
    m.rod((x-thick/2,y,z),(x+thick/2,y,z),r,INK,14)
    def hub(a,b,rr,c):
        m.rod((x+sign*a,y,z),(x+sign*b,y,z),rr,c,12)
    hub(thick*.51,thick*.54,r*.696,STEEL)
    hub(thick*.54,thick*.58,r*.54,CHARCOAL)
    hub(thick*.58,thick*.62,r*.24,MILK)
    if spokes:
        for i in range(3):
            m.box((x+sign*thick*.586,y,z),(.022,.04,r*1.2),MILK,(i*60,0,0))
    m.use("Root")

def bodywork(m,kind):
    box,rod=m.box,m.rod
    w,d,axle=FLEET[kind]
    h={"bus":3.09,"van":2.49,"camper":2.82,"pickup":1.92,"coupe":1.212}.get(kind,1.559)
    bus=kind=="bus"
    van=kind in ["camper","van","bus"]
    pickup=kind=="pickup"
    coupe=kind=="coupe"
    r=min(w*.19,.51)
    low=r*.78
    shoulder=h*(.51 if van else .545)
    nose=d*.5
    box((0,low,0),(w*.91,r*.49,d*.985),NAVY,bevel=.14)
    box((0,(low+shoulder)*.5,0),(w,shoulder-low,d),PAINT,bevel=.186)
    box((0,shoulder-.123,0),(w*1.014,.073,d*1.005),MILK if kind in ["camper","taxi","bus"] else NAVY,bevel=.14)
    if kind in ["wagon","camper"]:
        box((0,shoulder-.238,0),(w*1.013,.13,d*1.002),BROWN if kind=="wagon" else GOLD,bevel=.135)
    if kind=="camper":
        box((0,h*.724,-d*.151),(w,h*.54,d*.68),MILK,bevel=.115)
        box((0,h*.979,-d*.151),(w*1.032,.18,d*.699),STEEL,bevel=.136)
        for s in [-1,1]:
            box((s*.503*w,h*.723,-d*.224),(.036,.64,d*.36),GLASS)
            box((s*.514*w,h*.596,-d*.154),(.026,.107,d*.67),PAINT)
    start_d=d*(-.48 if van or kind=="wagon" else -.368)
    end_d=d*(.489 if van else .241)
    if pickup:start_d=-.043*d
    if kind=="camper":start_d=d*.183
    cab_length=end_d-start_d
    mid_d=(start_d+end_d)/2
    top=h*1.012 if pickup else h
    bottom=shoulder-.021
    slim=.76 if not van else .94
    front_z=end_d-(.074 if van else .385 if coupe else .29)
    rear_z=start_d+(.074 if van else .32 if coupe else .16)
    def frame(y,left,right,breadth):
        return [(s*w*breadth/2,y,z) for s,z in [(-1,left),(1,left),(1,right),(-1,right)]]
    glass=frame(bottom,start_d,end_d,.94)+frame(top,rear_z,front_z,slim)
    m.geometry(glass,[(0,1,5,4),(1,2,6,5),(3,0,4,7)],GLASS)
    box((0,top,(front_z+rear_z)*.5),(w*(slim+.051),.128,front_z-rear_z+.11),MILK if van or kind=="wagon" else PAINT,bevel=.066)
    m.geometry(glass,[(2,3,7,6)],GLASS)
    m.geometry([(-w*.34,top-.049,front_z+.023),(w*.34,top-.049,front_z+.023),(w*.418,bottom+.071,end_d+.019),(w*.246,bottom+.071,end_d+.019)],[(0,1,2,3)],"407993")
    for s in [-1,1]:
        rod((s*w*.469,bottom,end_d),(s*w*slim/2,top,front_z),.055,PAINT,5)
        rod((s*w*.469,bottom,start_d),(s*w*slim/2,top,rear_z),.054,PAINT,5)
        for j in range(1,7 if bus else 2):
            where=j/(7 if bus else 2)
            rod((s*w*.47,bottom,start_d+cab_length*where),(s*w*slim/2,top,rear_z+(front_z-rear_z)*where),.065,NAVY,5)
        box((s*w*.512,shoulder+.084,end_d-.26),(.182,.166,.256),PAINT,bevel=.064)
        box((s*w*.344,shoulder*.77,nose+.017),(w*.182,.137,.082),MILK,glow=248,bevel=.033)
        box((s*w*.344,shoulder*.77,-nose-.017),(w*.184,.192,.082),RED,glow=201,bevel=.027)
    box((0,shoulder*.662,nose+.045),(w*.407,.161,.093),INK,bevel=.032)
    for j in range(3):box((0,shoulder*.62+j*.05,nose+.097),(w*.37,.017,.02),STEEL)
    box((0,shoulder*.58,-nose-.025),(.44,.131,.051),MILK)
    if coupe:
        box((0,shoulder+.16,-d*.405),(w*.962,.099,.294),INK,bevel=.046)
        for s in [-1,1]:box((s*w*.34,shoulder+.07,-d*.415),(.073,.17,.223),NAVY)
    if kind=="taxi":
        box((0,h+.15,mid_d),(.73,.239,.34),GOLD,glow=135)
        for i in range(9):
            for s in [-1,1]:
                box((s*w*.505,shoulder-.239+i%2*.111,.95-.25*i),(.03,.12,.25),INK)
    if pickup:
        box((0,shoulder+.019,-d*.261),(w*.836,.06,d*.36),CHARCOAL)
        for s in [-1,1]:box((s*w*.456,shoulder+.139,-d*.278),(.132,.279,d*.42),PAINT)
    if kind=="van":
        for s in [-1,1]:box((s*w*.468,h*.742,-d*.136),(.127,h*.484,d*.66),MILK)
    if bus:m.mark("510",0,h*.87,end_d+.049,.203,.238,GOLD,glow=240)
    for s,side in [(-1,"L"),(1,"R")]:
        for j,label in [(1,"Front"),(-1,"Back")]:
            wheel(m,"Wheel"+label+side,s*(w*.5-.137),r,j*axle*.5,r,.274,True)
        m.bone("Door"+side,(s*w*.481,low,end_d-.086))
        box((s*w*.504,(shoulder+low)*.51,end_d-.543),(.041,(shoulder-low)*.64,.91),PAINT)
        box((s*w*.534,shoulder-.23,end_d-.827),(.038,.042,.176),MILK)
        m.socket("Entry"+side,(s*(w/2+.38),.068,end_d-.6))
    m.use("Root")
    m.socket("Seat",(.195*w,shoulder-.18,mid_d+.148))
    m.socket("Camera",(0,top-.123,end_d-.25))
    m.socket("Tow",(0,low,-nose))

def tug(m):
    box,rod=m.box,m.rod
    w,d,_=FLEET["tug"]
    height=.766
    def hull(y,a,b,t):
        return [(s*a*w*.5,y,z*b*d*.5) for s,z in [(-.66,-1),(.66,-1),(1,-.62),(1,.33),(.65,.78),(0,t),(-.65,.78),(-1,.33)]]
    vertices=hull(-.23,.69,.77,.9)+hull(height,1,1,1)
    m.geometry(vertices,[(i,(i+1)%8,(i+1)%8+8,i+8) for i in range(8)],PAINT)
    m.geometry(vertices[8:],[tuple(range(8))],MILK)
    for i in range(8):rod(vertices[i+8],vertices[(i+1)%8+8],.065,NAVY,5)
    box((0,height+.259,-d*.047),(w*.694,.784,d*.397),MILK,bevel=.096)
    box((0,height+1.031,-d*.047),(w*.656,.858,d*.336),GLASS,bevel=.088)
    box((0,height+1.45,-d*.049),(w*.751,.172,d*.406),PAINT,bevel=.068)
    for s in [-1,1]:
        rod((s*w*.296,height+.16,d*.13),(s*w*.296,height+1.43,d*.13),.051,MILK)
        for j in [-1,0,1]:
            rod((s*w*.477,.464,j*d*.212),(s*w*.55,.464,j*d*.212),.343,INK)
    rod((0,height+1.52,0),(0,height+2.7,0),.042,NAVY)
    rod((0,height+1.5,-1.019),(0,height+2.4,-1.019),.332,PAINT,10)
    m.socket("Seat",(0,height+.169,-.34))
    m.socket("EntryL",(-w*.5-.503,height,0))
    m.socket("Camera",(0,height+1.21,.176))
    m.socket("Tow",(0,height,-d*.45))

if __name__=="__main__":
    parser=argparse.ArgumentParser()
    parser.add_argument("--save", action="store_true")
    parser.add_argument("--only", nargs="*")
    opts=parser.parse_args(sys.argv[sys.argv.index("--")+1:] if "--" in sys.argv else None)
    for name in FLEET:
        if opts.only and name not in opts.only:continue
        m=Model(name)
        if name=="tug":tug(m)
        else:bodywork(m,name)
        m.bake(opts.save)

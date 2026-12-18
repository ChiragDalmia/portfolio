"""Author and export Port 510 assemblies. Run with Blender 4.5 Python.

A right-handed, Y-up rig measured in metres is converted to Blender Z-up for
modelling. Our small GLB exporter evaluates the actual Blender objects, bakes
the palette and rigid joint tracks, and omits unused editor and material data.
"""
import argparse, json, math, pathlib, struct, sys
from collections import defaultdict

import bpy
from mathutils import Vector, Euler, Quaternion, Matrix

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
BLUE = "295779"
GOLD = "ffc044"
GLASS = "23557a"
SKY = "75c5db"
STEEL = "66889a"
CHARCOAL = "273751"
PAINT = "ef4934"
SKIN = "c5734e"
HAIR = "281c29"
LEAF = "3a8d63"
BROWN = "854232"
SNOW = "dfedf9"
LOD = 0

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
        self.scene.render.fps = 24
        self.materials = {}
        self.objects = {}
        self.tracks = {}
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
        if bevel and LOD==0:
            t=min(x*.72,y*.72,z*.72,bevel)
            ring=[(-x+t,-z),(x-t,-z),(x,-z+t),(x,z-t),(x-t,z),(-x+t,z),(-x,z-t),(-x,-z+t)]
        else:
            ring=[(-x,-z),(x,-z),(x,z),(-x,z)]
        n=len(ring)
        self.geometry([v(i,h,k) for h in [-y,y] for i,k in ring],
          [tuple(range(n)),tuple(reversed(range(n,2*n)))]+[(i,i+n,n+(i+1)%n,(i+1)%n) for i in range(n)],col,glow)

    def egg(self,pos,size,col,rot=(0,0,0),segments=9,rings=5,glow=0):
        mat=rotation(rot)
        x,y,z=(a/2 for a in size)
        n=max(4,segments//2) if LOD else segments
        r=max(2,rings//2) if LOD else rings
        def v(i,j):
            a=i*math.tau/n
            b=math.pi*(j/r-.5)
            return Vector(pos)+mat @ axes(math.sin(a)*math.cos(b)*x,math.sin(b)*y,math.cos(a)*math.cos(b)*z)
        pts=[v(0,0)]+[v(i,j) for j in range(1,r) for i in range(n)]+[v(0,r)]
        faces=[]
        for i in range(n):
            k=(i+1)%n
            faces.append((0,k+1,i+1))
            for j in range(r-2):
                b=1+j*n
                faces.append((b+i,b+k,b+k+n,b+i+n))
            b=1+(r-2)*n
            faces.append((b+i,b+k,len(pts)-1))
        self.geometry(pts,faces,col,glow)

    def rod(self,a,b,r,col,n=8,end=None,glow=0):
        u,v=Vector(a),Vector(b)
        vec=v-u
        if vec.length<.00001:return
        n=max(4,n//2) if LOD else n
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
            for j in {"2":[0,1,6,4,3],"7":[0,1,2],"5":[0,5,6,2,3],"1":[1,2],"0":[0,1,2,3,4,5]}[num]:
                segment(j,x+(i-(len(number)-1)*.5)*w*spacing*(-1 if z<0 else 1))

    def animate(self,name,length,samples):
        tracks={}
        for i,frame in enumerate(samples):
            for joint,angles in frame.items():
                q=rotation(angles).to_quaternion()
                tracks.setdefault(joint,[]).extend([q.x,q.y,q.z,q.w])
                empty=self.objects[joint]
                empty.rotation_mode="QUATERNION"
                empty.rotation_quaternion=(TO_BLENDER @ q.to_matrix() @ YUP).to_quaternion()
                empty.keyframe_insert(data_path="rotation_quaternion",frame=1+round(24*length*i/(len(samples)-1)))
        self.tracks[name]=(length,len(samples),tracks)
        for obj in self.objects.values():
            if obj.animation_data and obj.animation_data.action:
                act=obj.animation_data.action
                act.name=name+"-"+obj.name
                act.use_fake_user=True
                obj.animation_data_clear()
            obj.rotation_quaternion=Quaternion()

    def bake(self,save=False):
        bpy.context.view_layer.update()
        depsgraph=bpy.context.evaluated_depsgraph_get()
        scene={"asset":{"version":"2.0","generator":"Port 510 • Blender 4.5 • 1"},
          "scene":0,"scenes":[{"nodes":[0]}],"nodes":[],"meshes":[],"accessors":[],"bufferViews":[],
          "materials":[{"name":"Baked paint","doubleSided":True,"pbrMetallicRoughness":{"metallicFactor":0,"roughnessFactor":.88}}],
          "extras":{"assetVersion":1,"lod":LOD,"model":self.name,"sockets":list(self.sockets),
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
                    dye={"ef4934":1,"ed352f":2,"c5734e":3,"281c29":4,"295779":5}.get(colour,0)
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
        if self.tracks:scene["animations"]=[]
        for name,(duration,n,tracks) in self.tracks.items():
            anim={"name":name,"channels":[],"samplers":[]}
            time=add([duration*j/(n-1) for j in range(n)],"SCALAR","f",1)
            for joint,track in tracks.items():
                anim["channels"].append({"sampler":len(anim["samplers"]),"target":{"node":names.index(joint),"path":"rotation"}})
                anim["samplers"].append({"input":time,"output":add(track,"VEC4","f",4),"interpolation":"LINEAR"})
            scene["animations"].append(anim)
        while len(body)%4:body.append(0)
        scene["buffers"]=[{"byteLength":len(body)}]
        doc=json.dumps(scene,sort_keys=True,separators=(",",":")).encode()
        while len(doc)%4:doc+=b" "
        glb=struct.pack("<4sIIII",b"glTF",2,28+len(body)+len(doc),len(doc),0x4e4f534a)+doc+struct.pack("<I4s",len(body),b"BIN\0")+body
        # The 20 byte prefix contains the glTF header and JSON chunk header.
        stem=self.name+("-mid" if LOD else "")
        OUT.mkdir(exist_ok=True,parents=True)
        (OUT/(stem+".glb")).write_bytes(glb)
        if save:
            LIB.mkdir(exist_ok=True,parents=True)
            bpy.ops.wm.save_as_mainfile(filepath=str(LIB/(stem+".blend")),compress=True)
        print("%-16s %5d tris %6d bytes"%(stem,triangles,len(glb)))

def resident(hero):
    m=Model("avatar" if hero else "resident")
    box,egg,rod=m.box,m.egg,m.rod
    fine=hero and not LOD
    m.bone("Hips",(0,.86,0))
    egg((0,.87,0),(.39,.25,.31),NAVY,segments=8,rings=4)
    m.bone("Chest",(0,.94,0),"Hips")
    # Varsity coat, ribbed hem, pockets and cream sleeve piping.
    rod((0,.91,0),(0,1.32,0),.195,BLUE,10,.229)
    rod((0,.91,0),(0,.98,0),.201,NAVY,10)
    if fine:
        rod((0,.937,0),(0,.953,0),.204,MILK,10)
        box((0,1.129,.212),(.017,.38,.022),MILK,(-4,0,0))
        for s in [-1,1]:
            box((s*.114,1.044,.163),(.024,.122,.023),NAVY,(-2,s*30,-s*36))
        for y in [1.036,1.104,1.172,1.24]:egg((0,y,.224),(.022,.022,.019),GOLD,segments=5,rings=3)
    if hero:m.mark("27",0,1.154,-.225,.102,.19, MILK,1.33)
    else:
        box((0,1.22,.218),(.115,.136,.019),GOLD)
    rod((0,1.296,0),(0,1.495,0),.107,SKIN)
    if hero:
        rod((0,1.298,0),(0,1.403,0),.231,RED,11,.199)
        egg((.185,1.345,-.135),(.143,.139,.133),RED,segments=7,rings=4)
        m.bone("Scarf",(.17,1.35,-.145),"Chest")
        box((.183,1.335,-.277),(.142,.045,.294),RED,(-8,-5,2))
        m.bone("Hem",(.196,1.31,-.419),"Scarf")
        box((.19,1.285,-.526),(.142,.046,.238),RED,(-12,3,1))
        if fine:
            for i in range(4):box((.125+i*.041,1.247,-.666),(.025,.033,.084),RED,(-13,0,0))
            box((.184,1.271,-.598),(.144,.052,.028),GOLD,(-12,3,1))
    m.bone("Head",(0,1.43,.006),"Chest")
    egg((0,1.594,.01),(.442,.454,.419),SKIN,segments=12 if hero else 8,rings=7 if hero else 5)
    egg((0,1.698,-.03),(.484,.348,.449),HAIR,segments=11,rings=5)
    egg((0,1.614,-.102),(.431,.338,.305),HAIR,segments=9,rings=4)
    for sign in [-1,1]:
        egg((sign*.207,1.56,.016),(.077,.104,.077),SKIN,segments=6,rings=3)
        egg((sign*.203,1.646,.072),(.054,.166,.106),HAIR,(0,0,-sign*8),6,3)
        if not LOD:
            egg((sign*.09,1.58,.205),(.044,.062,.026),INK,segments=6,rings=3)
            box((sign*.089,1.641,.199),(.085,.021,.018),HAIR,(0,sign*22,sign*7))
            if hero:
                egg((sign*.087,1.593,.218),(.009,.012,.009),MILK,segments=4,rings=2)
                box((sign*.081,1.59,.221),(.116,.087,.012),STEEL,(0,sign*15,0))
                box((sign*.081,1.59,.228),(.10,.065,.01),INK,(0,sign*15,0))
                box((sign*.07,1.6,.235),(.048,.016,.011),SKY,(0,sign*15,26))
        egg((sign*.102,1.791,.082),(.281,.169,.244),(HAIR if sign<0 else "39202c"),(12,0,sign*21),8,4)
    if not LOD:
        egg((0,1.54,.212),(.053,.053,.054),SKIN,segments=5,rings=3)
        box((0,1.495,.196),(.073,.011,.01),"842f36")
        if hero:
            box((0,1.59,.23),(.062,.014,.012),STEEL)
            for i in range(4):
                egg((-.15+.086*i,1.72+.033*i,.148),(.108,.206,.117),HAIR,(-17,4,-41),6,4)
        else:
            rod((0,1.737,-.012),(0,1.865,-.012),.252,RED,9,.177)
            egg((0,1.748,.17),(.43,.04,.34),RED,segments=8,rings=3)
    for sign,side in [(-1,"L"),(1,"R")]:
        m.bone("Thigh"+side,(sign*.106,.876,0),"Hips")
        rod((sign*.107,.84,0),(sign*.114,.484,.018),.109,CHARCOAL,8,.091)
        m.bone("Knee"+side,(sign*.114,.487,.018),"Thigh"+side)
        rod((sign*.114,.505,.018),(sign*.117,.144,-.007),.099,NAVY,8,.074)
        if fine:rod((sign*.117,.204,-.004),(sign*.117,.154,-.005),.079,MILK,8)
        m.bone("Foot"+side,(sign*.117,.149,0),"Knee"+side)
        box((sign*.117,.097,.046),(.185,.136,.315),RED,bevel=.055)
        box((sign*.117,.037,.051),(.193,.068,.324),MILK,bevel=.056)
        if fine:
            box((sign*.117,.103,.174),(.162,.083,.088),MILK,bevel=.028)
            for j in range(3):box((sign*.117,.165,.041+.033*j),(.109,.008,.015),MILK)
        m.bone("Arm"+side,(sign*.211,1.271,0),"Chest")
        rod((sign*.214,1.273,0),(sign*.267,1.006,.008),.102,MILK if hero else BLUE,8,.084)
        egg((sign*.214,1.26,0),(.206,.191,.206),MILK if hero else BLUE,segments=7,rings=4)
        m.bone("Elbow"+side,(sign*.267,1.005,.008),"Arm"+side)
        rod((sign*.267,1.021,.008),(sign*.281,.791,.055),.086,MILK if hero else BLUE,8,.066)
        rod((sign*.281,.826,.052),(sign*.281,.768,.06),.072,NAVY,8)
        egg((sign*.28,.719,.066),(.129,.165,.134),SKIN,segments=7,rings=4)
        m.socket("Hand"+side,(sign*.281,.732,.087),"Elbow"+side)
        if fine and sign==1:
            box((.314,.752,.118),(.031,.194,.09),INK,(-11,0,0),bevel=.008)
            box((.332,.749,.118),(.009,.168,.067),SKY,(-11,0,0),106)
    m.socket("Camera",(0,1.64,.233),"Head")
    m.socket("Seat",(0,.805,-.014),"Hips")
    def tracks(kind,phase):
        a=math.sin(phase)
        b=math.cos(phase)
        stride=kind in ["walk","sprint"]
        run=kind=="sprint"
        seated=kind in ["sit","drive","cycle","paddle"]
        swim=kind=="swim"
        pose={"Chest":(8 if run else 18 if kind=="cycle" else 2+a*1.9,a*(9 if stride else 3),2*b),
              "Head":(-9 if run else -4,-4*a,1.6*b)}
        if hero:
            pose["Scarf"]=(-19+a*11 if stride else -56+a*7,b*18,7*a)
            pose["Hem"]=(-8+b*19,b*9,11*a)
        for sign,side in [(-1,"L"),(1,"R")]:
            t=a*sign
            thigh=-t*(52 if run else 32) if stride else -84 if seated else -21 if kind=="board" else -2
            knee=8+max(0,sign*b)*(83 if run else 43) if stride else 85 if seated else 35 if kind=="board" else 4
            arm=t*(47 if run else 28) if stride else -42 if seated else t*5
            bend=-59 if run else -17 if stride else -38 if seated else -10
            spread=6*sign
            if kind=="cycle":thigh=-64+31*t;knee=83-35*b*sign;arm=-37;bend=-31
            if kind=="paddle":thigh=-82;knee=24;arm=-63+t*45;bend=-31;spread=sign*29
            if kind=="sit":arm=-21;bend=-58
            if kind=="wave" and sign==1:arm=-47;spread=112+a*16;bend=-37
            if swim:arm=phase/RAD*sign;spread=sign*33;thigh=t*18;knee=16+b*15
            if kind=="board":arm=sign*26;spread=59*sign+t*9
            pose["Thigh"+side]=(thigh,0,0)
            pose["Knee"+side]=(knee,0,0)
            pose["Foot"+side]=(-max(0,knee+thigh)*.33,0,0)
            pose["Arm"+side]=(arm,0,spread)
            pose["Elbow"+side]=(bend,0,0)
        return pose
    for name,length in [("idle",2.4),("walk",.86),("sprint",.58),("wave",1.24),("sit",2.1),("drive",1.88),("cycle",.84),("paddle",1.31),("swim",1.1),("board",1.21)]:
        m.animate(name,length,[tracks(name,i*math.tau/8) for i in range(9)])
    return m

FLEET=json.loads((ROOT/"city"/"handling.json").read_text())

def wheel(m,name,x,y,z,r,thick,spokes=False):
    sign=1 if x>=0 else -1
    m.bone(name,(x,y,z))
    m.rod((x-thick/2,y,z),(x+thick/2,y,z),r,INK,14)
    if not LOD:
        def hub(a,b,rr,c):
            m.rod((x+sign*a,y,z),(x+sign*b,y,z),rr,c,12)
        hub(thick*.51,thick*.54,r*.696,STEEL)
        hub(thick*.54,thick*.58,r*.54,CHARCOAL)
        hub(thick*.58,thick*.62,r*.24,MILK)
        if spokes:
            for i in range(3):
                m.box((x+sign*thick*.586,y,z),(.022,.04,r*1.2),MILK,(i*60,0,0))
    m.use("Root")

def bodywork(m,w,d,h,col,kind):
    box,rod=m.box,m.rod
    bus=kind=="bus"
    van=kind in ["camper","van","bus"]
    utility=kind in ["pickup","plough","cart"]
    sports=kind in ["coupe","convertible"]
    open_top=kind in ["convertible","cart"]
    r=min(w*.19,.51)
    low=r*.78
    shoulder=h*(.51 if van else .545)
    cab_height=h-shoulder
    nose=d*.5
    box((0,low,0),(w*.91,r*.49,d*.985),NAVY,bevel=.14)
    box((0,(low+shoulder)*.5,0),(w,shoulder-low,d),col,bevel=.186)
    box((0,shoulder-.123,0),(w*1.014,.073,d*1.005),MILK if kind in ["camper","taxi","bus"] else NAVY,bevel=.14)
    if kind in ["wagon","camper"]:
        box((0,shoulder-.238,0),(w*1.013,.13,d*1.002),BROWN if kind=="wagon" else GOLD,bevel=.135)
    if kind=="camper":
        box((0,h*.724,-d*.151),(w,h*.54,d*.68),MILK,bevel=.115)
        box((0,h*.979,-d*.151),(w*1.032,.18,d*.699),STEEL,bevel=.136)
        for s in [-1,1]:
            box((s*.503*w,h*.723,-d*.224),(.036,.64,d*.36),GLASS)
            box((s*.514*w,h*.596,-d*.154),(.026,.107,d*.67),col)
    start_d=d*(-.48 if van or kind=="wagon" else -.368)
    end_d=d*(.489 if van else .241)
    if utility:start_d=-.043*d
    if kind=="camper":start_d=d*.183
    cab_length=end_d-start_d
    mid_d=(start_d+end_d)/2
    top=h if not utility else h*1.012
    bottom=shoulder-.021
    slim=.76 if not van else .94
    front_z=end_d-(.074 if van else .385 if sports else .29)
    rear_z=start_d+(.074 if van else .32 if sports else .16)
    def frame(y,left,right,breadth):
        return [(s*w*breadth/2,y,z) for s,z in [(-1,left),(1,left),(1,right),(-1,right)]]
    glass=frame(bottom,start_d,end_d,.94)+frame(top,rear_z,front_z,slim)
    if not open_top:
        m.geometry(glass,[(0,1,5,4),(1,2,6,5),(3,0,4,7)],GLASS)
        box((0,top,(front_z+rear_z)*.5),(w*(slim+.051),.128,front_z-rear_z+.11),MILK if van or kind=="wagon" else col,bevel=.066)
    else:
        box((0,bottom+.015,mid_d),(w*.84,.084,cab_length*.831),NAVY)
        for s in [-1,1]:
            box((s*w*.214,bottom+.16,mid_d-.23),(w*.297,.39,.19),BROWN,(-12,0,0),bevel=.083)
    m.geometry(glass,[(2,3,7,6)],GLASS)
    m.geometry([(-w*.34,top-.049,front_z+.023),(w*.34,top-.049,front_z+.023),(w*.418,bottom+.071,end_d+.019),(w*.246,bottom+.071,end_d+.019)],[(0,1,2,3)],"407993")
    for s in [-1,1]:
        rod((s*w*.469,bottom,end_d),(s*w*slim/2,top,front_z),.055,col,5)
        if not open_top:
            rod((s*w*.469,bottom,start_d),(s*w*slim/2,top,rear_z),.054,col,5)
            for j in range(1,7 if bus else 2):
                where=j/(7 if bus else 2)
                rod((s*w*.47,bottom,start_d+cab_length*where),(s*w*slim/2,top,rear_z+(front_z-rear_z)*where),.065,NAVY,5)
        box((s*w*.512,shoulder+.084,end_d-.26),(.182,.166,.256),col,bevel=.064)
        box((s*w*.344,shoulder*.77,nose+.017),(w*.182,.137,.082),MILK,glow=248,bevel=.033)
        box((s*w*.344,shoulder*.77,-nose-.017),(w*.184,.192,.082),RED,glow=201,bevel=.027)
    box((0,shoulder*.662,nose+.045),(w*.407,.161,.093),INK,bevel=.032)
    if not LOD:
        for j in range(3):box((0,shoulder*.62+j*.05,nose+.097),(w*.37,.017,.02),STEEL)
        box((0,shoulder*.58,-nose-.025),(.44,.131,.051),MILK)
    if kind=="coupe":
        box((0,shoulder+.16,-d*.405),(w*.962,.099,.294),INK,bevel=.046)
        for s in [-1,1]:box((s*w*.34,shoulder+.07,-d*.415),(.073,.17,.223),NAVY)
    if kind=="taxi":
        box((0,h+.15,mid_d),(.73,.239,.34),GOLD,glow=135)
        if not LOD:
            for i in range(9):
                for s in [-1,1]:
                    box((s*w*.505,shoulder-.239+i%2*.111,.95-.25*i),(.03,.12,.25),INK)
    if kind=="plough":
        m.bone("Blade",(0,.42,d*.431))
        box((0,.352,d*.509),(w*1.085,.68,.21),GOLD,(-13,11,0),bevel=.06)
        box((0,.094,d*.506),(w*1.1,.114,.242),INK,(-13,11,0))
        m.use("Root")
    if utility:
        box((0,shoulder+.019,-d*.261),(w*.836,.06,d*.36),CHARCOAL)
        for s in [-1,1]:box((s*w*.456,shoulder+.139,-d*.278),(.132,.279,d*.42),col)
    if kind=="van":
        for s in [-1,1]:box((s*w*.468,h*.742,-d*.136),(.127,h*.484,d*.66),MILK)
    if bus:m.mark("510",0,h*.87,end_d+.049,.203,.238,GOLD,glow=240)
    for s,side in [(-1,"L"),(1,"R")]:
        for j,label in [(1,"Front"),(-1,"Back")]:
            wheel(m,"Wheel"+label+side,s*(w*.5-.137),r,j*FLEET[kind]["axle"]*.5,r,.274,True)
        m.bone("Door"+side,(s*w*.481,low,end_d-.086))
        box((s*w*.504,(shoulder+low)*.51,end_d-.543),(.041,(shoulder-low)*.64,.91),col)
        box((s*w*.534,shoulder-.23,end_d-.827),(.038,.042,.176),MILK)
        m.socket("Entry"+side,(s*(w/2+.38),.068,end_d-.6))
    m.use("Root")
    m.socket("Seat",(.195*w,shoulder-.18,mid_d+.148))
    m.socket("Camera",(0,top-.123,end_d-.25))
    m.socket("Tow",(0,low,-nose))

def wheels(m,w,d,name):
    bike=name in ["bike","bmx","moto","cargo"]
    board=name=="board"
    powered=name=="moto"
    r=.318 if bike else .065 if board else .118
    length=FLEET[name]["axle"]*.5
    y=.85 if bike else .143
    rod,box=m.rod,m.box
    if bike:
        chain=(0,.31,-.042)
        seat=(0,y,-.228)
        rear=(0,r,-length)
        front=(0,r,length)
        stem=(0,.86,.283)
        for a,b in [(seat,chain),(chain,stem),(rear,seat),(rear,chain),(stem,front),(stem,seat)]:
            rod(a,b,.042 if powered else .028,PAINT,6)
        box(seat,(.178,.09,.311),NAVY,bevel=.036)
        rod(stem,(0,1.034,.231),.029,STEEL,5)
        rod((-w*.49,1.034,.231),(w*.49,1.034,.231),.031,INK,6)
        if powered:
            m.egg((0,.638,.039),(.57,.43,.81),PAINT)
            box((0,.417,-.079),(.4,.35,.66),CHARCOAL,bevel=.087)
            box((0,.85,-.422),(.397,.13,.51),INK,bevel=.062)
            m.egg((0,.808,.516),(.23,.226,.137),MILK,glow=224)
        if name=="cargo":
            box((0,.532,.754),(.67,.4,.773),BROWN,bevel=.051)
            for i in range(3):box((0,.49+i*.11,.757),(.699,.06,.801),GOLD)
        for s in [-1,1]:
            box((s*.139,.31+s*.07,0),(.149,.038,.107),INK)
    else:
        box((0,y,0),(w*.78,.072,d),PAINT,bevel=.035)
        if not board:
            rod((0,y,d*.382),(0,1.177,d*.341),.034,STEEL)
            rod((-w/2,1.177,d*.341),(w/2,1.177,d*.341),.032,INK)
        else:
            for s in [-1,1]:box((0,y+.017,s*d*.449),(w*.72,.051,.134),PAINT,(-s*18,0,0))
    for sign,suffix in [(-1,"Back"),(1,"Front")]:
        if board:
            for side,key in [(-1,"L"),(1,"R")]:wheel(m,"Wheel"+suffix+key,w*.29*side,r,sign*length,r,.051)
        elif bike and not powered:
            z=sign*length
            m.bone("Wheel"+suffix,(0,r,z))
            n=15 if not LOD else 8
            def pt(i):return (0,r+math.sin(i*math.tau/n)*r,z+math.cos(i*math.tau/n)*r)
            for i in range(n):
                rod(pt(i),pt(i+1),.03,INK,4)
                if i%2==0 and not LOD:rod((0,r,z),pt(i),.008,STEEL,3)
            m.use("Root")
        else:wheel(m,"Wheel"+suffix,0,r,sign*length,r,.187 if bike else .067,True)
    m.socket("Seat",(0,y,-.228 if bike else 0))
    m.socket("EntryL",(-w*.5-.376,0,0))
    m.socket("Grip",(w*.36,1.034,.231))
    m.socket("Camera",(0,1.57,-.175))

def streetcar(m,section):
    box,rod=m.box,m.rod
    cab=section=="tram"
    length=5.44
    box((0,.68,0),(2.47,.79,length),PAINT,bevel=.17)
    box((0,1.899,0),(2.46,1.686,length-.014),INK,bevel=.14)
    box((0,2.875,0),(2.484,.358,length),PAINT,bevel=.17)
    box((0,3.08,-.25),(2.01,.261,4.3),MILK,bevel=.133)
    box((0,.457,0),(2.494,.218,length),MILK,bevel=.141)
    for s,side in [(-1,"L"),(1,"R")]:
        for i in range(4):
            z=-1.91+i*1.245
            box((s*1.237,1.884,z),(.028,1.383,1.101),GLASS)
            box((s*1.256,2.387,z),(.012,.187,1.086),SKY,glow=42)
        box((s*1.246,.956,0),(.06,.111,length-.3),MILK)
        for j,label in [(-1,"Back"),(1,"Front")]:wheel(m,"Wheel"+label+side,s*.943,.309,1.64*j,.309,.28)
        m.use("Root")
        # A recessed vestibule behind the sliding panel, with a step,
        # contrasting tread and a yellow handrail at the leading edge.
        box((s*1.285,1.57,-.702),(.026,2.39,1.165),INK)
        box((s*1.308,.431,-.702),(.245,.125,1.188),CHARCOAL)
        box((s*1.428,.484,-.702),(.025,.038,1.131),GOLD,glow=145)
        for k in [-1,1]:
            box((s*1.309,1.705,-.702+k*.475),(.03,1.98,.053),GOLD,glow=54)
        box((s*1.276,2.43,1.196),(.054,.408,1.128),INK)
        if not LOD:
            for digit,num in enumerate("510"):
                for j in {"5":[0,5,6,2,3],"1":[1,2],"0":[0,1,2,3,4,5]}[num]:
                    dx,dy,sx,sy=[(0,1,1,.22),(.46,.5,.21,.85),(.46,-.5,.21,.85),(0,-1,1,.22),(-.46,-.5,.21,.85),(-.46,.5,.21,.85),(0,0,1,.22)][j]
                    box((s*1.314,2.43+dy*.131,1.196-s*((digit-1)*.251+.176*dx)),(.015,.131*sy,.176*sx),GOLD,glow=230)
        m.bone("Door"+side,(s*1.338,.3,-.74))
        box((s*1.344,1.607,-.702),(.049,2.286,1.126),MILK)
        for k in [-1,1]:box((s*1.378,1.73,-.704+.262*k),(.025,1.705,.447),GLASS)
        m.socket("Entry"+side,(s*1.68,.337,-.697))
        m.use("Root")
    if cab:
        box((0,1.973,2.722),(2.162,1.481,.066),GLASS,(-4,0,0),bevel=.028)
        box((0,2.479,2.747),(1.929,.37,.084),INK)
        m.mark("510",0,2.483,2.803,.164,.235,GOLD,glow=250)
        for s in [-1,1]:
            box((s*.86,.757,2.749),(.39,.224,.08),INK,bevel=.038)
            m.egg((s*.865,.785,2.812),(.253,.124,.072),MILK,segments=8,rings=3,glow=250)
            rod((s*1.057,1.917,2.532),(s*1.435,1.951,2.534),.044,INK)
            box((s*1.436,1.89,2.555),(.186,.428,.168),PAINT,bevel=.039)
        box((0,.61,2.735),(.766,.219,.055),CHARCOAL)
    else:
        for i in range(4):box((0,1.619,2.748+.121*i),(2.11,2.47,.1),STEEL if i%2 else CHARCOAL)
        for s in [-1,1]:
            rod((s*.378,3.201,-.611),(s*.378,4.49,.834),.047,INK)
            rod((s*.378,4.49,.834),(s*.378,5.746,-.478),.047,INK)
        rod((-.728,5.748,-.478),(.728,5.748,-.478),.074,INK)
    m.socket("Seat",(.527,1.025,1.741))
    m.socket("Camera",(.527,1.978,1.944))
    m.socket("Coupler",(0,.607,-2.811))

def boats(m,w,d,name):
    box,rod=m.box,m.rod
    kayak=name=="kayak"
    tug=name=="tug"
    jet=name=="jetski"
    height=.286 if kayak else .437 if jet else .766
    def hull(y,a,b,t):
        return [(s*a*w*.5,y,z*b*d*.5) for s,z in [(-.66,-1),(.66,-1),(1,-.62),(1,.33),(.65,.78),(0,t),(-.65,.78),(-1,.33)]]
    vertices=hull(-.23,.69,.77,.9)+hull(height,1,1,1)
    m.geometry(vertices,[(i,(i+1)%8,(i+1)%8+8,i+8) for i in range(8)],PAINT)
    m.geometry(vertices[8:],[tuple(range(8))],MILK)
    for i in range(8):rod(vertices[i+8],vertices[(i+1)%8+8],.027 if kayak else .065,NAVY,5)
    if kayak or jet:
        m.egg((0,height,-.2),(w*.75,.173,d*.45),INK)
        m.egg((0,height+.054,-.26),(w*.55,.17,d*.33),STEEL)
        if kayak:
            m.bone("Paddle",(0,height+.52,.18))
            rod((-1.177,height+.341,.21),(1.177,height+.694,.21),.027,INK)
            for s in [-1,1]:m.egg((s*1.178,height+.517+s*.177,.21),(.59,.173,.072),PAINT,(0,0,9))
            m.use("Root")
        else:
            rod((0,height,.482),(0,height+.451,.25),.067,INK)
            rod((-.352,height+.427,.25),(.352,height+.427,.25),.036,NAVY)
            m.egg((0,height,.582),(.81,.54,.879),PAINT)
    else:
        box((0,height+.259,-d*.047),(w*.694,.784,d*.397),MILK,bevel=.096)
        box((0,height+1.031,-d*.047),(w*.656,.858,d*.336),GLASS,bevel=.088)
        box((0,height+1.45,-d*.049),(w*.751,.172,d*.406),PAINT,bevel=.068)
        for s in [-1,1]:
            rod((s*w*.296,height+.16,d*.13),(s*w*.296,height+1.43,d*.13),.051,MILK)
            if tug:
                for j in [-1,0,1]:
                    rod((s*w*.477,.464,j*d*.212),(s*w*.55,.464,j*d*.212),.343,INK)
        rod((0,height+1.52,0),(0,height+2.7,0),.042,NAVY)
        if tug:rod((0,height+1.5,-1.019),(0,height+2.4,-1.019),.332,PAINT,10)
    m.socket("Seat",(0,height+.169,-.34))
    m.socket("EntryL",(-w*.5-.503,height,0))
    m.socket("Camera",(0,height+1.21,.176))
    m.socket("Tow",(0,height,-d*.45))

def plane(m):
    box,rod,egg=m.box,m.rod,m.egg
    egg((0,1.508,.181),(1.467,1.674,6.72),PAINT,segments=12,rings=8)
    rod((0,1.58,-4.174),(0,1.528,.46),.224,PAINT,10,.706)
    egg((0,2.106,1.14),(1.273,1.306,2.434),GLASS)
    box((0,2.71,.637),(10.4,.182,1.679),MILK,bevel=.071)
    for s in [-1,1]:
        box((s*4.448,2.711,.632),(.962,.202,1.681),PAINT)
        egg((s*1.092,.184,.573),(.573,.632,5.932),MILK)
        box((s*1.101,.172,.692),(.58,.103,3.92),PAINT)
        for z in [-.67,1.57]:
            rod((s*1.097,.391,z),(s*.37,1.138,z),.061,NAVY)
        rod((s*.447,1.264,.313),(s*3.66,2.647,.316),.058,NAVY)
        egg((s*5.15,2.735,.66),(.137,.19,.185),RED if s<0 else LEAF,glow=255)
    box((0,1.797,-3.243),(3.812,.137,1.12),PAINT,bevel=.055)
    box((0,2.272,-3.753),(.148,1.72,1.051),MILK,(-18,0,0),bevel=.068)
    box((0,2.891,-3.927),(.151,.256,1.063),RED,(-18,0,0))
    m.bone("Propeller",(0,1.521,3.561))
    for j in [0,120,240]:
        a=j*RAD
        box((math.sin(a)*.651,1.521+math.cos(a)*.651,3.567),(.164,1.297,.114),INK,(0,0,-j))
        box((math.sin(a)*1.218,1.521+math.cos(a)*1.218,3.569),(.17,.235,.125),GOLD,(0,0,-j))
    egg((0,1.52,3.62),(.537,.537,.636),PAINT)
    m.socket("Seat",(-.212,1.583,.671))
    m.socket("EntryL",(-1.3,.513,.693))
    m.socket("Camera",(-.212,2.137,1.615))

def vehicle(name):
    m=Model(name)
    if name in ["tram","bellows"]:streetcar(m,name);return m
    v=FLEET[name]
    family,w,d=v["family"],v["w"],v["d"]
    if family=="water":boats(m,w,d,name)
    elif name=="plane":plane(m)
    elif family=="wheels":wheels(m,w,d,name)
    elif name in ["sled","snowmobile"]:
        for sign in [-1,1]:
            x=w*.357*sign
            m.box((x,.079,.019),(.134,.112,d*.882),INK)
            m.box((x,.154,d*.43),(.134,.107,d*.203),PAINT,(-24,0,0))
        m.box((0,.217,0),(w*.821,.172,d*.79),PAINT,bevel=.053)
        if name=="snowmobile":
            m.egg((0,.533,.367),(w,.873,d*.761),PAINT)
            m.box((0,.651,-.526),(w*.579,.232,.896),NAVY,bevel=.095)
            m.box((0,.96,.531),(w*.763,.522,.19),GLASS,(-23,0,0))
            m.rod((-.419,1.029,.07),(.419,1.029,.07),.033,INK)
        m.socket("Seat",(0,.772 if name=="snowmobile" else .286,-.33))
        m.socket("EntryL",(-w*.5-.333,0,0))
        m.socket("Camera",(0,1.16,.065))
    elif name=="racer":
        m.box((0,.254,0),(1.789,.174,4.198),INK,bevel=.073)
        m.egg((0,.596,0),(1.411,.859,4.192),PAINT)
        m.box((0,.41,1.107),(.538,.313,2.838),PAINT,bevel=.089)
        m.box((0,.206,2.349),(2.489,.142,.401),INK)
        m.box((0,1.011,-2.29),(2.261,.176,.498),PAINT)
        m.egg((0,1.013,.091),(.481,.496,.561),GOLD)
        m.mark("27",0,1.008,-2.546,.164,.145,MILK)
        for sign,side in [(-1,"L"),(1,"R")]:
            for z,tag in [(-1.56,"Back"),(1.49,"Front")]:wheel(m,"Wheel"+tag+side,sign*1.046,.429,z,.429,.434)
        m.socket("Seat",(0,.419,.027))
        m.socket("EntryL",(-1.535,0,0))
        m.socket("Camera",(0,1.146,.326))
    else:
        h={"bus":3.09,"van":2.49,"camper":2.82,"plough":2.16,"pickup":1.92,"coupe":1.212,"convertible":1.31,"cart":1.372}.get(name,1.559)
        bodywork(m,w,d,h,PAINT,name)
    return m

def lodge():
    m=Model("lodge")
    box,rod=m.box,m.rod
    box((0,3.39,0),(26,7.13,17),BROWN)
    for i in range(9):
        box((0,.6+.655*i,0),(26.21,.12,17.17),"663445")
    for x in [-8,0,8]:
        w=5.08 if x==0 else 4.75
        height=11 if x==0 else 9.7
        for s in [-1,1]:
            m.geometry([(x, height,9.241),(x,height,-9.08),(x+s*w,6.301,-9.08),(x+s*w,6.301,9.241)],[(0,1,2,3)],SNOW)
            rod((x,height,9.25),(x+s*w,6.301,9.25),.219,MILK,6)
            rod((x+s*(w-.54),0,8.823),(x+s*(w-.54),6.654,8.823),.211,BROWN)
        m.geometry([(x,height,9.183),(x-w,6.28,9.183),(x+w,6.28,9.183)],[(0,1,2)],BROWN)
        box((x,4.01,8.59),(5.829,4.24,.248),INK)
        for j in range(3):
            for k in range(2):box((x+(j-1)*1.79,3.022+k*1.86,8.752),(1.59,1.541,.074),GOLD,glow=204)
        if x==0:
            box((0,1.681,8.883),(3.371,3.391,.223),INK)
            for s in [-1,1]:box((s*.722,1.516,9.004),(1.394,3.109,.117),RED)
    rod((-10.465,6.099,-2),(-10.465,11.201,-2),.611,BROWN,6)
    m.socket("EntryL",(0,0,9.891))
    m.socket("Camera",(0,1.69,10.1))
    return m

def wheel_ride():
    m=Model("wheel")
    rod,box=m.rod,m.box
    n=16
    for s in [-1,1]:
        for t in [-1,1]:rod((s*5.77,0,t*2.79),(0,39,t*1.37),.669,MILK,7)
    rod((0,39,-3.489),(0,39,3.489),2.424,RED,12)
    m.bone("Rim",(0,39,0))
    def node(i,r=35,z=0):return (math.sin(i*math.tau/n)*r,39-math.cos(i*math.tau/n)*r,z)
    for i in range(n):
        for z in [-1,1]:
            rod(node(i,35,z),node(i+1,35,z),.294,RED,6,glow=89)
            rod(node(i,30,z),node(i+1,30,z),.136,GOLD,5,glow=167)
            rod((0,39,z),node(i,35,z),.111,MILK,4)
        rod(node(i,35,-1.341),node(i,35,1.341),.217,STEEL,5)
        m.bone("Cabin%02d"%i,node(i),"Rim")
        x,y,z=node(i)
        box((x,y-1.868,z),(3.986,2.254,2.896),GLASS,bevel=.19)
        box((x,y-2.962,z),(4.238,1.113,3.183),[RED,SKY,GOLD,"db65ac"][i%4],bevel=.26)
        box((x,y-.776,z),(4.252,.48,3.153),MILK,glow=196,bevel=.137)
        m.use("Rim")
    m.socket("EntryL",(0,0,3.8))
    m.socket("Seat",(0,.93,0),"Cabin00")
    m.socket("Camera",(0,2.27,1.52),"Cabin00")
    return m

INTERIORS={t[0]:t[1:] for t in json.loads((ROOT/"city"/"interiors.json").read_text()).values()}

def passenger_service(name):
    m=Model(name)
    b,r=m.box,m.rod
    if name=="chair":
        for x in (-1.5,1.5):
            r((x,.16,-.45),(x,2.22,-.45),.053,NAVY)
            r((x,2.22,-.45),(0,3.12,-.45),.059,STEEL)
            r((x,1.39,-.45),(x,.91,.67),.044,STEEL)
            r((x,.91,.67),(x,-.11,.61),.042,NAVY)
        r((0,3.12,-.45),(0,4.31,-.45),.093,GOLD)
        b((0,4.285,-.45),(.26,.21,.85),INK)
        r((-1.53,.91,.61),(1.53,.91,.61),.058,GOLD)
        r((-1.5,-.11,.61),(1.5,-.11,.61),.073,NAVY)
        b((0,1.943,-.34),(3.29,.133,1.83),GOLD,(-7,0,0),bevel=.06)
        b((0,.16,0),(3.13,.12,.898),NAVY)
        for i in range(3):
            b((i-1,.276,-.034),(.973,.185,.819),RED,bevel=.076)
            b((i-1,.752,-.46),(.973,.81,.194),RED,(-5,0,0),bevel=.085)
            b((i-1,.937,-.552),(.788,.09,.062),MILK)
        m.socket("EntryL",(-1.7,0,0))
        m.socket("Seat",(0,.365,0))
        m.socket("Camera",(0,1.24,.66))
    elif name=="funicular":
        b((0,.338,0),(2.75,.532,6.3),NAVY,bevel=.153)
        for j in range(3):
            z=2.02*(j-1)
            y=.72+(2-j)*.39
            b((0,y,z),(2.87,1.06,2.13),RED,bevel=.067)
            b((0,y+1.228,z),(2.857,1.533,2.076),GLASS,bevel=.062)
            b((0,y+.49,z),(2.94,.174,2.104),GOLD,glow=89)
            b((0,y+2.06,z),(3.027,.217,2.176),MILK,bevel=.081)
            for x in (-1.414,1.414):
                b((x,y+1.183,z-.981),(.136,1.599,.144),RED)
                b((x,y+1.687,z),(.066,.21,1.86),SKY,glow=72)
                b((x,y+1.187,z),(.09,1.586,.058),INK)
        for d in (-1,1):
            for x in (-.947,.947):
                b((x,1.17,d*3.092),(.287,.232,.107),MILK,glow=248)
        m.socket("EntryL",(-1.83,.49,0))
        m.socket("Seat",(0,1.35,1))
        m.socket("Camera",(0,2.013,3.33))
    else:
        for d in (-1,1):
            b((d*2.17,.048,0),(1.275,1.45,13.6),NAVY,bevel=.53)
            b((d*2.17,.42,0),(1.31,.332,13.41),RED,bevel=.14)
        b((0,.98,0),(5.92,.531,13.11),MILK,bevel=.233)
        b((0,1.671,-.71),(5.074,.951,8.773),BLUE,bevel=.273)
        b((0,2.674,-.71),(5.033,1.323,8.545),GLASS,bevel=.289)
        b((0,3.4,-.71),(5.56,.222,9.06),MILK,bevel=.097)
        b((0,3.645,1.28),(3.78,.533,3.73),RED,bevel=.208)
        b((0,4.26,1.28),(3.65,.911,3.42),INK,bevel=.114)
        b((0,4.76,1.28),(3.96,.188,3.68),MILK,bevel=.067)
        for d in (-1,1):
            r((d*1.483,3.3,-2.883),(d*1.483,5.098,-2.883),.511,RED)
            r((d*1.483,4.98,-2.883),(d*1.483,5.173,-2.883),.539,NAVY)
            for i in range(7):
                z=-4.44+1.25*i
                b((d*2.511,2.66,z),(.109,1.34,.144),MILK)
                b((d*2.531,3.051,z),(.028,.184,1.11),SKY,glow=117)
            for i in range(9 if not LOD else 3):
                z=-5.817+i*(1.47 if not LOD else 5.89)
                r((d*2.77,1.221,z),(d*2.77,2.071,z),.045,MILK,5)
                if i%3==0:r((d*2.97,.822,z),(d*3.056,.822,z),.373,INK)
            r((d*2.77,2.071,-5.817),(d*2.77,2.071,5.984),.069,GOLD)
            b((d*1.904,1.129,6.52),(.448,.203,.101),GOLD,glow=241)
        r((0,4.81,1.322),(0,6.638,1.322),.078,STEEL)
        r((-.677,6.022,1.322),(.677,6.022,1.322),.07,MILK)
        b((0,6.708,1.322),(.177,.17,.17),RED,glow=245)
        m.socket("EntryL",(-3.226,1.222,4.55))
        m.socket("Seat",(0,1.38,3.93))
        m.socket("Camera",(0,2.637,4.71))
    return m

def companion(which):
    m=Model(which)
    cat=which=="cat"
    rabbit=which=="bun"
    fur="f78038" if cat else "eee3d2" if rabbit else "b56536"
    patch="ffd08d" if cat else "ffd2d9" if rabbit else "6c3323"
    ear=patch if rabbit else fur
    box,egg,rod=m.box,m.egg,m.rod
    egg((0,.33,-.07),(.38,.42,.65),fur)
    egg((0,.341,.16),(.31,.329,.23),MILK)
    for sign,label in [(-1,"L"),(1,"R")]:
        for i,step in enumerate([.1,-.25]):
            x=sign*.132
            m.bone(("Front" if i==0 else "Back")+label,(x,.284,step))
            rod((x,.28,step),(x,.05,step),.067,fur)
            egg((x,.064,step+.027),(.16,.121,.204),MILK)
    m.bone("Tail",(0,.412,-.321))
    for j in range(2 if rabbit else 6):
        f=j*.17
        egg((0,.427+f*.35,-.334-.234*math.sin(f*2)),(.121,.116,.125),MILK if rabbit or j>3 else patch)
    m.bone("Head",(0,.458,.131))
    egg((0,.578,.195),(.486,.437,.453),fur,segments=12,rings=6)
    for s in [-1,1]:
        if cat:
            rod((s*.137,.682,.182),(s*.207,.886,.147),.113,ear,5,.012)
            rod((s*.146,.717,.237),(s*.196,.85,.186),.065,"f69295",5,.005)
        elif rabbit:
            egg((s*.096,.956,.146),(.131,.59,.134),MILK,(0,0,-s*8))
            egg((s*.096,.956,.181),(.093,.51,.098),ear,(0,0,-s*8))
        else:egg((s*.23,.571,.105),(.171,.442,.21),patch,(11,0,s*19))
        egg((s*.102,.602,.388),(.054,.084,.055),INK)
        egg((s*.104,.619,.411),(.017,.018,.018),MILK)
        egg((s*.06,.501,.393),(.175,.127,.127),MILK)
    egg((0,.537,.446),(.069,.046,.039),"d65b63" if rabbit else INK)
    rod((0,.391,.092),(0,.437,.092),.211,RED,10)
    egg((0,.401,.307),(.083,.088,.03),GOLD)
    m.socket("EntryL",(.24,.16,.13))
    m.socket("Camera",(0,.79,1.4))
    return m

def furnishing(m,which,accent):
    box,egg,rod=m.box,m.egg,m.rod
    # Books, sconces, skirting and a small reading corner are shared.
    for z in [-2.3,1.93]:
        rod((-4.62,3.42,z),(-4.18,3.42,z),.035,INK)
        rod((-4.18,3.15,z),(-4.18,3.48,z),.253,accent,9,.116)
        egg((-4.18,3.132,z),(.363,.231,.374),MILK,glow=232)
    box((0,.218,-2.83),(9.44,.24,.113),BROWN)
    box((-4.626,.218,0),(.119,.24,6.033),BROWN)
    box((-4.557,2.169,-.259),(.247,3.185,2.525),BROWN)
    for j in range(4):
        for i in range(10):
            h=.41+((i*9+j*7)%11)*.024
            box((-4.291,.756+j*.751+h/2,-1.315+i*.233),(.417,h,.206),[MILK,GOLD,accent,LEAF,RED,SKY][(i*7+j)%6])
        box((-4.368,.723+j*.751,-.26),(.733,.122,2.62),NAVY)
    box((-2.91,.58,2.128),(1.159,.379,1.048),accent,bevel=.116)
    box((-2.91,1.026,2.569),(1.186,1.219,.23),accent,bevel=.1)
    for s in [-1,1]:
        box((-2.91+s*.559,.675,2.118),(.198,.584,1.007),MILK,bevel=.053)
        for z in [1.85,2.392]:box((-2.91+s*.45,.308,z),(.115,.497,.124),BROWN)
    for x,z in [(4.11,-2.021),(-3.5,-1.904)]:
        rod((x,.096,z),(x,.706,z),.248,RED if x<0 else accent,9,.366)
        for j in range(8):
            a=j*2.399
            h=1.153+j*.139
            tip=(x+math.sin(a)*.444,h,z+math.cos(a)*.345)
            rod((x,.63,z),tip,.031,LEAF,5)
            egg(tip,(.338,.658,.27),["7abb55","2a856e","6bd797"][j%3],(j*6,0,j*21))
    box((-.241,3.38,-2.798),(2.573,1.013,.111),NAVY,bevel=.052)
    box((-.241,3.85,-2.69),(2.51,.074,.113),accent,glow=164)
    m.socket("Reading",(-3.344,1.895,.581))
    m.socket("Object",(3.332,1.953,.785))
    # The right bay is built around the project's own demonstration.
    x,z=3.27,.621
    if which not in ("dancefloor","gatehouse","skiroom"):
        for j in [-1,1]:box((x+j*.88,.522,z),(.15,.982,1.51),NAVY)
        box((x,1.013,z),(2.285,.19,1.735),MILK if which!="kennel" else BROWN,bevel=.044)
        box((x,.867,z),(2.15,.169,1.68),accent)
    if which=="dispatch":
        for j in range(3):
            a=x+(j-1)*.691
            box((a,1.56,z),(.657,.724,.604),RED,bevel=.106)
            box((a,1.693,z),(.59,.267,.618),INK)
            box((a,1.493,z),(.663,.093,.611),MILK)
            box((a,1.923,z),(.589,.092,.589),MILK)
            for s in [-1,1]:rod((a+s*.191,1.202,z-.273),(a+s*.191,1.202,z+.276),.112,CHARCOAL)
        rod((x,1.95,z),(x-.289,2.32,z),.022,CHARCOAL)
        rod((x-.289,2.32,z),(x+.27,2.32,z),.021,CHARCOAL)
        box((x,2.395,z),(2.201,.023,.023),CHARCOAL)
    elif which in ("mentor","attic","workshop"):
        retro=which=="attic"
        box((x,1.239,z),(.543,.261,.435),STEEL)
        box((x,1.933,z-.104),(1.952,1.265,1.121 if retro else .322),MILK if retro else INK,bevel=.145)
        front=z+(.478 if retro else .085)
        box((x,1.98,front),(1.705,1.018,.047),NAVY if which!="workshop" else "fff6eb")
        if which=="workshop":
            box((x,2.208,front+.05),(1.645,.456,.022),GLASS)
            box((x-.334,1.673,front+.05),(.531,.174,.022),accent)
            box((x+.671,1.538,z+.644),(.438,.893,.095),INK,(-11,0,0),bevel=.054)
            box((x+.671,1.538,z+.697),(.376,.712,.031),accent,(-11,0,0))
        else:
            for j in range(7):
                w=.3+(j*13%6)*.111
                box((x-.697+w/2+.12*(j%3),2.329-j*.112,front+.051),(w,.043,.028),"5dff93" if retro else [accent,SKY,MILK,"f26096"][j%4],glow=133)
        box((x-.18,1.154,z+.544),(1.186,.084,.376),MILK if retro else STEEL)
    elif which in ("printshop","library"):
        box((x,1.544,z-.211),(1.937,.881,.965),accent,bevel=.127)
        box((x,1.507,z+.269),(1.719,.189,.068),INK)
        for i in range(4):
            box((x,2.078+i*.072,z-.511),(1.344,.719,.053),MILK,(-12+i*4,0,0))
        box((x,1.377,z+.601),(1.496,.053,.733),MILK,(13,0,0))
        if which=="printshop":
            for i in range(4):box((x+(i-1.5)*.327,1.409,z+.601),(.307,.054,.574),[BLUE,RED,GOLD,LEAF][i],(13,0,0))
        else:
            for i in range(6):box((x,1.447-.022*i,z+.388+i*.09),(1.063-i*.099,.026,.039),NAVY,(13,0,0))
    elif which=="gatehouse":
        for s in [-1,1]:
            box((x+s*.748,.824,z),(.371,1.524,1.842),STEEL,bevel=.113)
            box((x+s*.748,1.606,z),(.422,.119,1.939),accent)
            box((x+s*.748,1.713,z+.642),(.326,.121,.406),INK)
            box((x+s*.748,1.791,z+.642),(.216,.055,.226),GOLD,glow=144)
            box((x+s*.32,.777,z),(.608,.881,.078),SKY)
        box((x,.994,z+.076),(1.321,.094,.055),MILK)
    elif which=="metrics":
        for i,h in enumerate([.477,.701,1.618,.866,1.991,.569]):
            box((x-.839+i*.341,1.119+h/2,z),(.265,h,.639),[SKY,accent,GOLD][i%3],glow=66)
    elif which=="kennel":
        box((x,1.472,z), (1.761,.779,1.52),"bc7045")
        box((x,1.726,z+.158),(.846,1.08,.702),INK)
        for s in [-1,1]:
            box((x+s*.497,2.088,z),(1.293,.173,1.713),RED,(0,0,-s*33))
        egg((x,1.642,z+.638),(.669,.601,.412),"efac69")
        for s in [-1,1]:
            egg((x+s*.293,1.614,z+.653),(.199,.511,.241),BROWN)
            egg((x+s*.123,1.689,z+.84),(.069,.091,.04),INK)
        egg((x,1.573,z+.839),(.141,.074,.085),INK)
    elif which=="anatomy":
        rod((x,1.106,z),(x,1.182,z),.631,GLASS)
        egg((x,2.899,z),(.409,.451,.405),MILK)
        egg((x,2.261,z),(.624,.801,.353),SKY)
        egg((x+.096,2.392,z+.171),(.211,.256,.148),RED)
        for s in [-1,1]:
            rod((x+s*.15,1.958,z),(x+s*.24,1.156,z),.089,MILK)
            rod((x+s*.19,2.49,z),(x+s*.692,1.855,z),.079,MILK)
    elif which=="grocer":
        for j in range(3):
            for i in range(4):egg((x-.728+i*.489,1.461,z-.431+j*.411),(.518,.654,.5),[LEAF,GOLD,RED][j])
        for j in range(2):box((x,1.168+j*.196,z+.688),(2.021,.146,.05),BROWN)
        for i in range(3):box((x-.521+i*.49,1.557,z+.713),(.303,.189,.04),MILK)
    elif which=="conservatory":
        for i in range(3):
            rod((x,1.106+i*.071,z),(x,1.168+i*.071,z),.78-i*.111,[STEEL,LEAF,"87ffff"][i],12,glow=122)
        for i in range(6):
            a=i*math.tau/6
            egg((x+.709*math.sin(a),1.683+i*.166,z+.601*math.cos(a)),(.121,.121,.121),[SKY,GOLD][i%2],glow=244)
    elif which=="room510":
        box((x,1.921,z),(.949,1.759,.176),INK,bevel=.073)
        box((x,1.956,z+.105),(.856,1.593,.028),SKY)
        egg((x+.18,2.329,z+.134),(.316,.316,.039),GOLD)
        for s in [-1,1]:box((x+s*.147,1.611,z+.138),(.531,.373,.025),BLUE,(0,0,s*35))
        rod((x-.842,1.11,z-.268),(x-.842,1.601,z-.268),.152,RED)
    elif which=="dancefloor":
        for j in range(5):
            for i in range(4):
                box((x-.923+i*.611,.117,z-1.21+j*.611),(.58,.11,.58),[accent,GOLD,SKY,"b882e6"][((j+2)*7+i)%4],glow=123)
        for a in [x-.67,x+.67]:
            box((a,1.078,z-1.639),(1.053,2.105,.743),INK,bevel=.092)
            for h in [.629,1.551]:
                rod((a,h,z-1.234),(a,h,z-1.201),.394,accent,12)
                rod((a,h,z-1.193),(a,h,z-1.091),.326,NAVY,12,.117)
        egg((x,3.66,z-.99),(.925,.921,.921),SKY,glow=146)
    elif which=="skiroom":
        for i in range(3):
            rod((x+(i-1)*.488,.083,z-.26),(x+(i-1)*.488+.6,2.939,z-.26),.135,[GOLD,RED,SKY][i],7)
        for i in [-1,1]:
            rod((x+i*.731,.081,z+1.24),(x+i*.731,1.711,z+1.24),.044,RED)
            box((x+i*.731,1.46,z+1.24),(.371,.344,.066),MILK)
        box((x,.476,z+.238),(1.238,.139,1.632),BROWN)
        for s in [-1,1]:box((x+s*.461,.267,z+.242),(.131,.39,1.761),RED)
    elif which=="college":
        box((x,1.503,z),(1.955,.832,1.286),BROWN)
        box((x,1.951,z),(2.074,.167,1.473),MILK)
        for j in range(6):
            box((x-.784+j*.31,1.594,z+.66),(.176,.348,.046),SKY)
        box((x,2.326,z),(.735,.761,.788),accent)
        rod((x,2.77,z),(x,3.311,z),.53,NAVY,4,.002)
        egg((x,2.435,z+.414),(.381,.381,.041),MILK)

def room(which):
    m=Model(which)
    box,rod=m.box,m.rod
    lamp=which=="room510"
    paint,accent,_=INTERIORS[which]
    furnishing(m,which,accent)
    box((0,-.189,0),(9.753,.395,6.17),NAVY)
    for j in range(13):
        box((0,.034,-2.769+j*.469),(9.462,.072,.455),"c78055" if j%2 else "d98d5c")
    box((0,2.18,-3.005),(9.721,4.43,.216),paint)
    box((-4.791,2.17,0),(.204,4.422,6.059),paint)
    box((0,4.329,-2.914),(9.73,.222,.352),MILK)
    box((-.178,.117,.437),(4.751,.082,3.447),accent,bevel=.038)
    for x in [-3.011,2.856]:
        box((x,2.443,-2.879),(2.57,2.876,.123),MILK)
        box((x,2.487,-2.766),(2.36,2.594,.133),GLASS)
        for i in range(7):
            y=.31+(i*5%7)*.169
            box((x+(i-3)*.32,1.173+y/2,-2.681),(.331,y,.073),BLUE if i%2 else SKY)
        for add in [-.54,.54]:box((x+add,2.449,-2.592),(.06,2.672,.06),MILK)
    box((0,1.028,-.938),(4.441,.199,1.453),BROWN,bevel=.073)
    for x in [-1.79,1.79]:box((x,.539,-.918),(.232,.928,1.183),NAVY)
    for x in ([0] if lamp else [-1.215,.846]):
        box((x,1.719,-1.097),(1.917,1.122,.148),INK,bevel=.061)
        box((x,1.719,-1.01),(1.788,1.008,.071),BLUE if lamp else GLASS,glow=99)
        for j in range(4):box((x-.311+.077*j,1.969-j*.169,-.965),(.941-.047*j,.057,.017),MILK if j%2 else SKY,glow=135)
        box((x,1.159,-.563),(1.37,.068,.448),STEEL)
    rod((1.76,1.178,-.67),(1.978,1.969,-.67),.045,INK)
    rod((1.978,1.949,-.67),(1.494,2.326,-.691),.042,INK)
    rod((1.449,2.145,-.663),(1.514,2.441,-.661),.297,GOLD,9,.104)
    m.egg((1.439,2.127,-.656),(.276,.236,.271),MILK,glow=252)
    box((-3.37,.983,.115),(1.332,.153,3.21),BROWN)
    for i in range(9):
        box((-3.399,1.144+i*.126,.841),(.787,.106,.504),[RED,SKY,MILK,GOLD][i%4],(0,i*6,0))
    for s in [-1,1]:
        box((-3.37,.541,s*1.294+.087),(1.157,.831,.168),NAVY)
    box((0,.681,.617),(1.151,.257,1.031),GOLD,bevel=.087)
    box((0,1.091,1.056),(1.171,.953,.158),RED,bevel=.052)
    rod((0,.168,.618),(0,.713,.618),.121,STEEL)
    rod((0,.129,.618),(0,.212,.618),.448,NAVY,8)
    m.socket("EntryL",(1.226,0,2.541))
    m.socket("Screen",(0,1.72,-.913))
    m.socket("Camera",(4.831,4.926,8.951))
    return m

if __name__=="__main__":
    parser=argparse.ArgumentParser()
    parser.add_argument("--save", action="store_true")
    parser.add_argument("--only", nargs="*")
    opts=parser.parse_args(sys.argv[sys.argv.index("--")+1:] if "--" in sys.argv else None)
    builders={"avatar":lambda:resident(True),"resident":lambda:resident(False),"lodge":lodge,"wheel":wheel_ride}
    for key in ["ferry","funicular","chair"]:builders[key]=lambda k=key:passenger_service(k)
    for key in INTERIORS:builders[key]=lambda k=key:room(k)
    for key in ["cat","pup","bun"]:builders[key]=lambda k=key:companion(k)
    for key in list(FLEET)+["bellows"]:builders[key]=lambda k=key:vehicle(k)
    for name,build in builders.items():
        if opts.only and name not in opts.only:continue
        for LOD in (0,1):build().bake(opts.save and not LOD)

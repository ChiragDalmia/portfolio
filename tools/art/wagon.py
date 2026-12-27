from closed import *
SHOWN=(.30,.12,.045)
def shape():
    # A long family wagon from the seventies.
    return Car(R=.35,axles=(1.55,-1.47),arch=.392,half=.95,waist=.66,sill=.20,tuck=.30,lean=.26,flare=.010,crown=.045,shoulder=.055,
        plan=curve((2.6,.88),(2.1,.925),(1.55,.948),(0,.952),(-1.47,.95),(-2.1,.935),(-2.6,.89)),crease=(curve((2.5,.80),(0,.855),(-2.5,.90)),.26,.010),scallop=(.014,curve((1.2,.44),(-1.2,.46)),.10,-1.1,1.2),
        top=curve((2.6,.86),(2.2,.905),(1.5,.945),(1.0,.965),(.5,.98),(-1.0,1.0),(-2.0,1.01),(-2.6,1.0)),wing=None,power=(.016,curve((2.4,.34),(1.1,.44)),1.0,2.55),
        nose=curve((.2,2.50),(.4,2.55),(.6,2.58),(.78,2.60),(.95,2.57)),bow=(.03,.09),edge=(.045,.035),tail=curve((.2,2.50),(.4,2.56),(.7,2.585),(.9,2.57),(1.1,2.53)),stern=(.035,.08),
        belt=.985,glass=curve((1.1,.80),(0,.80),(-1.2,.79),(-2.4,.755)),tumble=.36,barrel=.26,rail=.055,dome=.055,roof=curve((.7,1.425),(.3,1.468),(0,1.478),(-.6,1.482),(-1.3,1.475),(-2.4,1.445)),screen=(1.18,1.18,.10),post=.045,rear=(2.50,.62,.06),blend=.02,ledge=(curve((1.1,.98),(0,.995),(-1.2,1.01)),1.05,-1.3,.03))
def make(lod=0):
    c=shape();m=Model("wagon");c.start(m,[NEAR,MID,FAR][lod],lod);near=lod==0
    b=Closed(c,m,lod,cowl=.075,hood=(.75,.72,2.44,.05),screen=(1.01,1.415,.72,.61),back=(1.05,1.395,.65,.56),
        glass=[(1.0,1.022),(.56,1.405),(.46,1.420),(-1.9,1.415),(-2.02,1.395),(-2.12,1.06),(-2.08,1.038)],pillars=[(-.20,-.215,.06),(-1.21,-1.225,.055)],
        doors=[[(1.0,1.05),(1.02,.94),(1.02,.70),(1.02,.45),(1.0,.24)],[(-.19,1.05),(-.195,.85),(-.195,.6),(-.195,.4),(-.19,.24)],[(-1.24,1.06),(-1.225,.94),(-1.14,.80),(-1.03,.55),(-.98,.24)]],roofline=[(1.05,1.01),(0,1.017),(-1.36,1.026)],
        nose=[(2.46,.90),(2.45,.80),(2.42,.70),(2.28,.62),(2.05,.585),(1.84,.55)],tail=[(.80,.60,-2.6),(.90,.60,-2.5),(.93,.60,-2.3),(.945,.60,-2.1),(.95,.58,-1.92),(.95,.53,-1.80)],gate=(.60,.735,1.415,.60),
        front={"lamp":("front",[(.42,.66),(.83,.66),(.83,.81),(.42,.81)],dict(r=.03,bend=False)),"grille":("front",[(-.385,.645),(.385,.645),(.385,.825),(-.385,.825)],dict(r=.02,bend=False))},
        rear={"tail":("back",[(.785,.62),(.90,.62),(.90,.93),(.785,.93)],dict(r=.015,bend=False)),"number":("back",[(-.28,.66),(.28,.66),(.28,.80),(-.28,.80)],dict(r=.012,bend=False))},fuel=None,sills="paint")
    c.floor(z0=-1.3,z1=1.25);c.wheels(("cover",0),.81,wide=.215,rim=.205,face="satin",caliper="iron")
    b.lamp("lamp",(0,0,1),.05,(),back="black" if lod<2 else "head",taper=.95)
    for x in(.525,.725):round_lamp(m,(x,.735,2.565 if x<.6 else 2.545),.076,lod)
    c.pocket("grille",(0,0,1),.07,.97,"black",twin=False);slats(c,[(y,.38) for y in(.67,.692,.714,.758,.780,.802)],"chrome",.0045,.012,n=5);slats(c,[(.736,.385)],"chrome",.010,.006,n=7)
    if near:
        for n,k in(("middle grille",(.2,.74,2.6)),("lamp",None)):c.ring((0,0,1),n,k,.012,"chrome",deep=.015,lift=.006)
        for x in np.linspace(-.30,.30,5):q=c.skin.shifted(.010).cast(np.array([(x,.655,0),(x,.735,0),(x,.815,0)]),V(0,0,1));m.add(tube(q,.004,5),"chrome")
        q=c.skin.cast(V(0,1.0,2.40)[None],V(0,1,.2))[0];m.add(loft([[(a*w,q[1]+h-.003,2.40+z) for a,z in((-1,.018),(1,.018),(1,-.018),(-1,-.018))] for w,h in((.012,0),(.010,.03),(.002,.05))],True,True,40),"chrome")
    b.lamp("tail",TAIL,.03,(),"tail","red",taper=.94)
    if lod<2:
        for y,g in((.70,"tail"),(.78,"reverse"),(.865,"amber")):m.add(box((.842,y,-2.515),(.085,.062,.012),.004),g,twin=True)
    if near:c.ring(TAIL,"tail",None,.009,"chrome",deep=.012,lift=.005)
    c.pocket("number",(0,0,-1),.03,.96,"black",twin=False);number(m,(0,.73,-2.572),True,lod);number(m,(0,.46,2.695),False,lod,wide=.46,high=.10)
    bumper(c,.47,.055,wrap=.42,guards=(.36,));bumper(c,.48,.055,back=True,wrap=.42,guards=(.40,))
    # Wood along the sides and over the back, framed in pale strips.
    A,B=c.axles;ar=lambda z,s:[(z+np.cos(t)*(c.arch+.05),c.R+np.sin(t)*(c.arch+.05)) for t in np.radians(np.linspace(30,150,9))[::s]];lo,hi=.545,.835;fr="cream"
    if lod<2:
        k=[(2.38,hi),(2.36,.72),(2.30,.68),*[p for p in ar(A,1) if .60<p[1]],(1.035,lo+.05),(1.035,hi)];plank(c,[(z,max(y,.66) if z>1.1 else y) for z,y in k],"wood",edge=fr)
        plank(c,[(1.0,lo),(-.18,lo),(-.18,hi),(1.0,hi)],"wood","DoorL",edge=fr)
        plank(c,[(-.21,lo),(-1.02,lo),(-1.125,.76),(-1.165,hi+.015),(-.21,hi)],"wood",edge=fr)
        plank(c,[(-1.19,hi+.015),(-1.155,.79),*ar(B,1)[3:],(-2.0,.67),(-2.34,.68),(-2.36,hi+.02)],"wood",edge=fr)
        plank(c,[(-.58,.835),(.58,.835),(.60,.955),(-.60,.955)],"wood",view="back",way=(0,.1,-1))
        trim(c,[(1.1,1.03,.98),(1.1,1.03,-2.08)],.007,"chrome",(1,.2,0),.002)
    # The rack on the roof, with a board on it.
    bar="chrome";y=1.535
    for z in(.05,-.85,-1.75):
        if lod<2:m.add(tube([(-.50,y,z),(.50,y,z)],.013,[8,5][lod]),bar)
    if lod<2:m.add(tube([(.50,1.455,.28),(.50,y,.18),(.50,y,-1.92),(.50,1.45,-2.02)],.013,[8,5][lod]),bar,twin=True)
    n=[25,11,5][lod];z=np.linspace(-1,1,n);rows=[]
    for k in z:
        w=.27*max(1-abs(k)**2.6,.012)**.55;t=.032*max(1-abs(k)**4,.05);yy=y+.050+.10*max(k,0)**4+.03*max(-k,0)**4;rows.append([(np.cos(a)*w-.12,yy+np.sin(a)*t,-.78+k*1.28) for a in np.arange(10)/10*2*np.pi])
    m.add(loft(rows,True,True,60),"cream");
    if lod<2:
        m.add(tube([(-.12,y+.083+.10*max(k,0)**4+.03*max(-k,0)**4,-.78+k*1.28) for k in np.linspace(-.93,.93,[15,7][lod])],.012,4,flat=.4),"orange")
        for z in(-.1,-1.45):m.add(tube([(-.42,y+.01,z),(-.36,y+.093,z),(.12,y+.093,z),(.18,y+.01,z)],.010,5,flat=2),"canvas")
    pipe(m,(.58,.27,-2.52),.028,lod);mirror(m,(1.0,1.055,.86),lod,"chrome",wide=.17,high=.105)
    for z in(-.02,-1.02):handle(c,z,.905,lod,"DoorL" if z>-.1 else "Body",flush=False)
    wiper(c,(.04,1.035,1.13),(.64,1.035,1.03),(.02,.99,1.2),lod);wiper(c,(-.60,1.035,1.05),(-.03,1.035,1.13),(-.52,.99,1.15),lod)
    if near:m.add(tube([(.80,.96,1.30),(.80,1.55,1.18)],.0025,5),"chrome")
    b.room(.02,(.37,.90,.58),30,(1.18,.78),.98,rear=-.92,seat_y=.52,floor=.24,back=-2.2,bench_w=1.36,visor=(1.36,.56),head=False)
    if near:m.add(box((0,.62,-1.85),(1.36,.03,1.05),.01),"carpet")
    return m

from closed import *
SHOWN=(.85,.45,.01)
def shape():
    # A big square saloon of the kind that used to wait at every rank.
    return Car(R=.345,axles=(1.46,-1.46),arch=.392,half=.93,waist=.66,sill=.20,tuck=.22,lean=.16,flare=.008,crown=.035,shoulder=.045,
        plan=curve((2.45,.90),(2.0,.922),(1.46,.93),(0,.932),(-1.46,.93),(-2.0,.922),(-2.5,.90)),crease=(curve((2.4,.80),(0,.84),(-2.4,.86)),.22,.010),scallop=(.012,curve((1.2,.50),(-1.2,.50)),.10,-1.2,1.2),
        top=curve((2.45,.865),(2.0,.915),(1.4,.955),(1.0,.975),(.5,.985),(-1.0,1.0),(-1.6,1.01),(-2.45,.995)),wing=None,power=(.012,curve((2.3,.40),(1.1,.46)),1.0,2.45),
        nose=curve((.2,2.36),(.4,2.405),(.6,2.425),(.8,2.42),(.95,2.38)),bow=(.05,.05),edge=(.04,.04),tail=curve((.2,2.38),(.4,2.43),(.7,2.455),(.9,2.45),(1.05,2.42)),stern=(.035,.045),
        belt=.985,glass=curve((1.1,.815),(0,.815),(-1.2,.80),(-1.8,.78)),tumble=.30,barrel=.22,rail=.05,dome=.05,roof=curve((.7,1.455),(.3,1.485),(0,1.492),(-.6,1.488),(-1.0,1.468),(-1.5,1.41)),screen=(1.14,.98,.09),post=.04,rear=(1.66,.72,.05),blend=.018,ledge=(curve((1.1,.985),(0,.995),(-1.2,1.01)),1.05,-1.3,.03))
def make(lod=0):
    c=shape();m=Model("taxi");c.start(m,[NEAR,MID,FAR][lod],lod);near=lod==0
    b=Closed(c,m,lod,cowl=.075,hood=(.74,.74,2.30,.05),screen=(1.01,1.435,.735,.635),back=(1.04,1.425,.70,.62),
        glass=[(.985,1.022),(.60,1.425),(.50,1.437),(-1.12,1.43),(-1.20,1.415),(-1.36,1.055),(-1.33,1.035)],pillars=[(-.12,-.13,.06),(-1.03,-1.06,.035)],
        doors=[[(.98,1.05),(1.0,.94),(1.0,.70),(1.0,.45),(.99,.24)],[(-.10,1.05),(-.105,.85),(-.105,.6),(-.105,.4),(-.10,.24)],[(-1.20,1.06),(-1.18,.94),(-1.10,.79),(-1.00,.55),(-.96,.24)]],roofline=[(1.05,1.01),(0,1.016),(-1.32,1.024)],
        nose=[(2.30,.90),(2.27,.80),(2.23,.70),(2.12,.63),(1.95,.60),(1.75,.555)],tail=[(.70,.60,-2.46),(.85,.60,-2.42),(.92,.60,-2.3),(.935,.60,-2.1),(.94,.58,-1.88),(.94,.52,-1.80)],lid=(.70,.72,-1.76,-2.40,.62),
        front={"lamp":("front",[(.47,.675),(.735,.675),(.735,.815),(.47,.815)],dict(r=.012,bend=False)),"side":("front",[(.76,.675),(.905,.675),(.905,.815),(.76,.815)],dict(r=.012,bend=False)),"grille":("front",[(-.44,.675),(.44,.675),(.44,.815),(-.44,.815)],dict(r=.012,bend=False))},
        rear={"tail":("back",[(.74,.64),(.905,.64),(.905,.89),(.74,.89)],dict(r=.012,bend=False)),"number":("back",[(-.28,.66),(.28,.66),(.28,.80),(-.28,.80)],dict(r=.012,bend=False))},fuel=(-1.72,.80),sills="paint")
    c.floor(z0=-1.25,z1=1.2);c.wheels(("steel",0),.80,wide=.215,rim=.205,face="satin",caliper="iron")
    if lod<2:m.add(lathe([(.112,.0),(.110,.06),(.098,.10),(.088,.115)],[24,10][lod],crease=40),"chrome",tuple("Wheel"+n+"L" for n in "FB"),True)
    # Square lamps, ambers round the corner, a grille of thin bars, and real bumpers.
    b.lamp("lamp",(0,0,1),.07,((.605,.745,2.36,.055),) if lod<2 else (),back="chrome" if lod<2 else "head",taper=.8)
    c.panel(FRONT,"side",None,"amber" if lod<2 else "head",gap=.002,deep=0,r=0)
    c.pocket("grille",(0,0,1),.07,.97,"black",twin=False);slats(c,[(y,.435) for y in(.70,.722,.745,.768,.79)],"chrome",.005,.012,n=5)
    if near:c.ring((0,0,1),"middle grille",(.2,.74,2.4),.012,"chrome",deep=.015,lift=.006);c.ring((0,0,1),"lamp",None,.012,"chrome",deep=.015,lift=.006)
    b.lamp("tail",TAIL,.04,(),"tail","red",taper=.92)
    if lod<2:m.add(box((.82,.70,-2.375),(.13,.075,.012),.004),"reverse",twin=True);m.add(box((.82,.80,-2.375),(.13,.06,.012),.004),"tail",twin=True)
    c.pocket("number",(0,0,-1),.03,.96,"black",twin=False);number(m,(0,.73,-2.443),True,lod);number(m,(0,.47,2.525),False,lod,wide=.46,high=.10)
    bumper(c,.46,.055,wrap=.36,guards=(.34,));bumper(c,.48,.055,back=True,wrap=.36,guards=(.36,))
    if lod<2:trim(c,[(1.1,.52,2.0),(1.1,.52,1.88)],.022,"rubber",flat=.4);trim(c,[(1.1,.56,1.02),(1.1,.56,-1.0)],.022,"black",flat=.35);trim(c,[(1.1,1.03,.98),(1.1,1.03,-1.34)],.007,"chrome",(1,.2,0),.002)
    # A chequered band, and the lamp on the roof.
    if near:
        for i in range(30):
            z=.95-i*.0655
            if abs(z+.10)<.03:continue
            for r in(0,1):
                if (i+r)%2:q=c.skin.cast(np.array([(1.1,.655+r*.05+a*.05,z-e*.0655) for a,e in((0,0),(0,1),(1,1),(1,0))]),V(1,0,0));n=c.skin.normal(q);m.add((q+n*.0012,n,np.array([(0,1,2),(0,2,3)]) if np.cross(q[1]-q[0],q[2]-q[0])@n[0]>0 else np.array([(0,2,1),(0,3,2)])),"black","DoorL" if z>-.1 else "Body",True)
    if lod<2:m.add(box((0,1.52,.02),(.54,.03,.16),.01),"black")
    s=soft((0,1.60,.02),(.50,.16,.15),[5,2,1][lod],5);m.add(s,"head" if lod else "white")
    if near:
        for f in(-1,1):m.add(slab(rect(-.20,-.045,.20,.045),.002,0,lambda q:np.stack([q[:,0]*f,1.60+q[:,1],.02+f*(.0755+q[:,2])],-1),back=False),"amber")
    pipe(m,(.55,.27,-2.40),.030,lod);mirror(m,(.985,1.055,.84),lod,"chrome")
    for z in(.06,-.88):handle(c,z,.90,lod,"DoorL" if z>0 else "Body",flush=False)
    wiper(c,(.04,1.035,1.10),(.64,1.035,1.0),(.02,.99,1.18),lod);wiper(c,(-.60,1.035,1.02),(-.03,1.035,1.10),(-.52,.99,1.12),lod)
    b.room(.06,(.37,.90,.60),30,(1.16,.80),.985,rear=-.80,seat_y=.54,floor=.24,back=-1.34,bench_w=1.36,visor=(1.375,.60))
    # The meter, and the screen between front and back.
    if near:m.add(box((.02,1.02,.83),(.17,.07,.08),.008),"black");m.add(slab(rect(-.07,-.022,.07,.022),.001,0,lambda q:np.stack([.02+q[:,0],1.02+q[:,1],.789-q[:,2]],-1),back=False),"screen",uv=lambda p:np.stack([.5-(p[:,0]-.02)/.14,.5+(p[:,1]-1.02)/.044],-1));m.add(tube([(-.66,.95,-.36),(-.60,1.38,-.36),(.60,1.38,-.36),(.66,.95,-.36)],.012,8),"satin");m.add(slab(rect(-.60,.96,.60,1.37),.006,0,lambda q:np.stack([q[:,0],q[:,1],-.36+q[:,2]],-1)),"glass")
    return m

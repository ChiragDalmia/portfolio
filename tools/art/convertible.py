from open import *
def shape():
    # A small open tourer with round lamps and a chrome bumper: fenders that run through from lamp to tail.
    return Car(R=.325,axles=(1.38,-1.38),arch=.365,half=.86,waist=.56,sill=.185,tuck=.30,lean=.62,flare=.012,crown=.10,shoulder=.10,
        plan=curve((2.1,.76),(1.8,.825),(1.38,.858),(.6,.848),(0,.845),(-.7,.85),(-1.38,.858),(-1.8,.815),(-2.15,.72)),
        crease=(curve((2.0,.62),(1.2,.655),(0,.63),(-.9,.66),(-1.38,.72),(-2.1,.68)),.32,.016),scallop=(.012,curve((1.2,.42),(-1.1,.46)),.12,-1.1,1.1),
        top=curve((2.15,.70),(1.9,.765),(1.5,.815),(1.0,.85),(.6,.862),(0,.852),(-.6,.862),(-1.2,.865),(-1.7,.825),(-2.2,.735)),
        wing=(.045,.66,.16,1.55,.62),power=(.018,curve((2.0,.22),(.9,.32)),.72,2.2),
        nose=curve((.18,1.98),(.35,2.06),(.55,2.085),(.7,2.06),(.82,1.98)),bow=(.10,.24),edge=(.075,.05),tail=curve((.18,1.98),(.35,2.08),(.55,2.11),(.7,2.08),(.85,1.98)),stern=(.10,.24),
        belt=.80,roof=None,ledge=None)
def make(lod=0):
    c=shape();m=Model("convertible");c.start(m,[NEAR,MID,FAR][lod],lod);near=lod==0
    round_=lambda x,y,r:[(x+r*np.cos(a),y+r*np.sin(a)) for a in np.arange(20)/10*np.pi]
    b=Open(c,m,lod,hood=(.60,.455,.90,1.99,.12),tub=[(0,.52),(.30,.515),(.50,.49),(.62,.42),(.665,.20),(.67,-.3),(.655,-.62),(.60,-.76),(.42,-.82),(0,-.84)],
        nose=[(1.93,.80),(1.88,.70),(1.82,.58),(1.76,.48),(1.70,.38)],tail=[(.405,.624,-2.10),(.60,.618,-2.02),(.78,.602,-1.95),(.83,.55,-1.86),(.85,.47,-1.78),(.85,.36,-1.71)],
        doors=[[(1,.22,.47),(1,.40,.505),(1,.60,.52),(1,.78,.50),(.60,.90,.40)],[(1,.22,-.42),(1,.40,-.50),(1,.60,-.545),(1,.78,-.55),(.60,.90,-.53)]],lid=(.46,.44,-1.04,-1.96,.66),
        front={"lamp":("front",round_(.595,.665,.098),dict(bend=False,r=.004,round=.6)),"grille":("front",[(-.34,.36),(.34,.36),(.42,.42),(.44,.50),(.36,.575),(-.36,.575),(-.44,.50),(-.42,.42)],dict(r=.03,bend=False))},
        rear={"tail":("back",[(.555,.65),(.62,.65),(.645,.70),(.625,.765),(.565,.765),(.545,.69)],dict(r=.02))},fuel=(-1.05,.72),deep=.50)
    c.floor(z0=-.1,z1=.1);c.wheels(("cover",0),.735,wide=.185,rim=.215,face="chrome",caliper="iron")
    c.pocket("lamp",FRONT,.07,.8,"chrome" if lod<2 else "head");q=c.lines["lamp"].p.mean(0);round_lamp(m,q+V(-.01,0,-.030),.088,lod,way=6)
    # A chrome mouth with thin bars, and the badge above it.
    c.pocket("grille",(0,0,1),.08,.95,"black",twin=False)
    if near:
        c.ring(FRONT,"middle grille",(.2,.46,2.1),.018,"chrome",deep=.02,lift=.008)
        for x in np.linspace(-.32,.32,15):q=c.skin.shifted(.022).cast(np.array([(x,.385,0),(x,.47,0),(x,.555,0)]),V(0,0,1));m.add(tube(q,.0045,5),"chrome")
        m.add(moved(lathe([(-.004,.030),(.008,.030),(.011,.024),(.008,.018),(.008,.0)],24,"z"),c.skin.cast(V(0,.655,0)[None],V(0,0,1))[0],spin(x=-14)),"chrome")
        trim(c,[(0,3,1.86),(0,3,1.4),(0,3,.94)],.007,"chrome",(0,1,.1),.002,twin=False)
        trim(c,[(1,.60,1.70),(1,.615,1.0),(1,.60,.55)],.008,"chrome",lift=.001);trim(c,[(1,.60,.49),(1,.592,0),(1,.605,-.51)],.008,"chrome",lift=.001,joint="DoorL");trim(c,[(1,.606,-.57),(1,.62,-1.0),(1,.655,-1.55)],.008,"chrome",lift=.001)
    bumper(c,.345,.046,"chrome",flat=1.5,wrap=.40,guards=(.36,));bumper(c,.375,.046,"chrome",True,1.5,.40,guards=(.36,))
    b.lamp("tail",TAIL,.03,(),"tail","red",taper=.9);q=c.lines["tail"].p.mean(0);n=unit(c.skin.normal(q[None])[0])
    if lod<2:
        for d,k in((-.026,"tail"),(.030,"amber")):m.add(soft(q+V(0,d,0)-n*.008,(.05,.044,.03),[4,2][lod],2.6),k,twin=True)
    if lod<2:
        at=lambda y,s:c.skin.cast(V(0,y,0)[None],V(0,0,s))[0][2];z=at(.52,-1);number(m,(0,.52,z-.022),True,lod);number(m,(0,.27,at(.27,1)+.012),False,lod,wide=.44,high=.10);m.add(tube([(-.10,.60,z-.025),(0,.612,z-.035),(.10,.60,z-.025)],.012,6),"chrome")
    pipe(m,(.40,.215,-2.0),.024,lod)
    windscreen(m,lod,.66,.845,1.20,.655,.565,.62,.15)
    if near:
        for i in(-1,1):m.add(tube([(i*.655,.835,.52),(i*.655,.86,.50)],.022,8),"chrome")
        m.add(soft((0,1.13,.44),(.20,.05,.03),4,3),"chrome");m.add(tube([(0,1.15,.45),(0,1.195,.445)],.006,6),"chrome")
        z=lambda x,y:.66-(y-.845)*.62-.15*(x/.6)**2+.012
        for a,e in((.50,.03),(-.05,-.50)):m.add(tube([(a,.852,z(a,.852)+.02),((a+e)/2,.868,z((a+e)/2,.868)+.012),(e,.880,z(e,.880))],.006,5),"satin")
    handle(c,-.40,.745,lod,flush=False,wide=.15)
    m.add(moved(lathe([(-.03,.0),(-.03,.045),(-.018,.062),(.0,.066),(.006,.060),(.004,0)],[20,8,6][lod],"z"),(.80,.965,.50),spin(y=180)),"chrome","DoorL",True);m.add(tube([(.76,.84,.50),(.79,.90,.51),(.80,.95,.515)],.009,[6,4,3][lod]),"chrome","DoorL",True)
    # The roof lies folded behind the seats, under its cover.
    m.add(soft((0,.88,-.90),(1.20,.13,.27),[9,4,2][lod],3.4,lambda p:np.c_[p[:,0],p[:,1]+.012*np.cos(p[:,0]*9)*(p[:,1]>0),p[:,2]+.05*(p[:,0]/.6)**2]),"canvas")
    if near:
        for x in(-.45,-.15,.15,.45):m.add(lathe_at([(0,.010),(.006,.008),(.007,0)],(x,.945,-.88+.05*(x/.6)**2),8),"chrome")
    b.cockpit((.34,.46,-.36),(.34,.80,.18),28,(.60,.34),.86,floor=.30,pad="tan",wide=.60,rest=False,back=.50);return m

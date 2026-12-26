from road import *
def shape():
    return Car(R=.345,axles=(1.36,-1.34),arch=.385,half=.93,waist=.58,sill=.165,tuck=.42,lean=.55,flare=.016,crown=.085,shoulder=.075,
        plan=curve((2.3,.86),(1.9,.905),(1.36,.948),(.7,.932),(0,.915),(-.7,.935),(-1.34,.968),(-1.9,.945),(-2.3,.90)),
        crease=(curve((2.1,.70),(1.3,.775),(0,.80),(-1,.855),(-2.2,.885)),.40,.016),
        scallop=(.026,curve((1.2,.40),(-1.1,.50)),.13,-1.15,1.15),
        top=curve((2.35,.62),(2.15,.70),(1.8,.782),(1.4,.842),(1.0,.892),(.5,.93),(-.6,.96),(-1.3,.985),(-1.8,.992),(-2.1,1.0),(-2.35,1.012)),
        wing=(.040,.70,.15,1.25,.75),power=(.016,curve((2.1,.30),(1.0,.46)),.75,2.35),
        nose=curve((.15,2.17),(.3,2.205),(.45,2.215),(.58,2.205),(.7,2.155),(.85,2.05)),bow=(.085,.25),edge=(.075,.028),
        tail=curve((.15,2.10),(.32,2.17),(.5,2.215),(.7,2.222),(.86,2.262),(1.0,2.30)),stern=(.05,.16),
        belt=.93,glass=curve((1,.80),(.3,.79),(-.4,.775),(-1.0,.73),(-1.7,.62)),tumble=.56,barrel=.35,rail=.06,dome=.10,
        roof=curve((.7,1.235),(.3,1.290),(-.1,1.305),(-.5,1.285),(-1.0,1.195),(-1.5,1.065),(-2.0,.93)),screen=(.965,1.72,.115),post=.045,rear=None,blend=.03,ledge=(curve((1,.935),(0,.95),(-1.1,.985)),.92,-1.05,.045))
def make(lod=0):
    c=shape();m=Model("coupe");c.start(m,[NEAR,MID,FAR][lod],lod);near=lod==0
    F,B=Chart((.35,.25,1)),Chart((.35,.1,-1))
    if near:c.flow()
    c.line("hoodside","top",[(.70,.80),(.715,1.2),(.70,1.6),(.668,1.95),(.65,2.18)]);c.line("hoodfront","top",[(-.05,2.12),(.3,2.10),(.55,2.02),(.70,1.90),(.82,1.74)])
    c.line("cowl","top",[(-.05,1.09),(.3,1.065),(.62,.985),(.80,.90)])
    c.line("screen","top",[(-.7,.93),(-.35,.975),(0,.995),(.35,.975),(.665,.87),(.70,.82),(.545,.30),(.30,.345),(0,.36),(-.30,.345),(-.545,.30),(-.7,.82)][3:9] and [(0,.99),(.2,.985),(.4,.957),(.60,.895),(.68,.80),(.63,.62),(.56,.36),(.53,.305),(.3,.335),(0,.348),(-.3,.335),(-.53,.305),(-.56,.36),(-.63,.62),(-.68,.80),(-.6,.895),(-.4,.957),(-.2,.985)],loop=True,r=.03)
    c.line("cowlside","top",[(.655,.80),(.69,.88),(.73,.99)],bend=False)
    c.line("glass","side",[(.80,.962),(.72,1.018),(.40,1.195),(.27,1.232),(0,1.252),(-.3,1.250),(-.6,1.218),(-.95,1.135),(-1.18,1.055),(-1.16,1.012),(-.9,.995),(-.5,.982),(0,.970),(.5,.962)],loop=True,r=.02)
    c.line("pillar","side",[(-.575,.94),(-.645,1.28)],bend=False);c.line("pillar2","side",[(-.625,.94),(-.695,1.28)],bend=False)
    c.line("backlight","top",[(0,-.62),(.3,-.63),(.50,-.68),(.545,-.76),(.52,-1.1),(.475,-1.42),(.44,-1.50),(.25,-1.535),(0,-1.545),(-.25,-1.535),(-.44,-1.50),(-.475,-1.42),(-.52,-1.1),(-.545,-.76),(-.5,-.68),(-.3,-.63)],loop=True,r=.02)
    c.line("lidfront","top",[(-.05,-1.60),(.3,-1.585),(.52,-1.54),(.62,-1.50)]);c.line("lidside",(0,1,-.9),[(.60,1,-1.42),(.615,1,-1.6),(.625,1,-1.9),(.60,1,-2.2),(.585,.85,-2.24),(.57,.72,-2.2),(.565,.66,-2.2)])
    c.line("lidlow","back",[(-.05,.72),(.4,.72),(.60,.725)])
    c.line("doorF","side",[(.86,.99),(.885,.90),(.905,.7),(.90,.45),(.865,.20)]);c.line("doorB","side",[(-.60,1.01),(-.63,.85),(-.62,.65),(-.55,.42),(-.44,.20)])
    c.line("doorT","side",[(.95,.957),(.5,.955),(0,.963),(-.5,.975),(-.75,.982)]);c.line("sill","side",[(1.3,.232),(.9,.236),(-.9,.246),(-1.3,.25)],bend=False)
    c.line("fend","side",[(.93,1.02),(.83,.90)],bend=False)
    c.line("noseside","side",[(2.02,.68),(1.94,.62),(1.85,.54),(1.74,.44),(1.60,.33)]);c.line("tailside",(1,0,-1),[(.50,.725,-2.25),(.72,.725,-2.18),(.88,.715,-2.06),(.94,.68,-1.96),(.95,.60,-1.87),(.95,.48,-1.77),(.95,.34,-1.66)])
    
    lamp=[(.45,.605),(.52,.592),(.64,.592),(.78,.618),(.93,.672),(.90,.692),(.80,.700),(.66,.684),(.50,.648),(.45,.625)]
    c.line("lamp","front",lamp,loop=True,r=.006);c.line("grille","front",[(-.50,.265),(.50,.265),(.555,.285),(.55,.33),(.47,.46),(.42,.515),(.36,.525),(-.36,.525),(-.42,.515),(-.47,.46),(-.55,.33),(-.555,.285)],loop=True,r=.02)
    c.line("vent","front",[(.70,.262),(.78,.27),(.83,.30),(.868,.44),(.862,.49),(.835,.495),(.79,.44),(.70,.30),(.685,.27)],loop=True,r=.012)
    c.line("tail","back",[(.40,.80),(.62,.80),(.80,.795),(.885,.80),(.90,.856),(.80,.862),(.62,.852),(.40,.846)],loop=True,r=.008)
    c.line("bar","back",[(-.36,.807),(.36,.807),(.36,.84),(-.36,.84)],loop=True,r=.004,bend=False);c.line("number","back",[(-.28,.48),(.28,.48),(.265,.635),(-.265,.635)],loop=True,r=.015,bend=False)
    c.line("skirt","back",[(-.05,.34),(.55,.34),(.70,.30),(.95,.27)])
    c.line("fuel","side",[(-1.56,.78),(-1.40,.785),(-1.41,.90),(-1.55,.895)],loop=True,r=.02)
    p=c.panel;front=(.55,.1,1);tail=(.55,.1,-1);up=(1,.75,-.5)
    p((0,1,.12),"middle hoodside hoodfront cowl",(.2,0,1.6))
    p((1,.75,.15),"hoodside doorF noseside archF sill low lamp cowl fend glass",(.9,.62,.94))
    p((1,0,.0001),"doorF doorB doorT sill low",(.9,.6,0),joint="DoorL")
    p((1,-.35,0),"archF archB sill low",(.9,.21,0),"black")
    p(up,"middle screen glass backlight doorB doorT doorF fend lidfront lidside tailside archB sill low tail cowl fuel cowlside",(.9,.75,-.9));p(up,"fuel",None,r=.004)
    p((0,1,-.9),"middle lidfront lidside lidlow bar tail",(.2,1.0,-1.9))
    p(front,"middle hoodfront hoodside noseside archF low lamp grille vent",(.62,.52,2.1))
    p(tail,"middle lidlow lidside tailside archB low tail skirt number",(.6,.55,-2.2));p((.4,-.2,-1),"middle skirt archB low tailside",(.3,.25,-2.2),"plastic")
    p((0,1,.6),"middle cowl screen cowlside",(.2,.92,1.02),"plastic",deep=0,gap=0,r=0)
    # Glass, with the black edge that hides its glue, and rubber where it meets the paint.
    screen,back,side=(0,1,1.2),(0,1,-.4),(1,.4,0)
    for way,names,at,joint in((screen,"middle screen",(.2,1.1,.6),"Body"),(side,"glass pillar pillar2",(.8,1.08,0),"DoorL"),(side,"glass pillar pillar2",(.8,1.08,-.85),"Body"),(back,"middle backlight",(.2,1.2,-1.0),"Body")):
        p(way,names,at,"glass" if lod<2 else "pane",joint=joint,gap=.001,lip=0,deep=0,r=0)
        if near:c.ring(way,names,at,.022 if joint=="Body" and "glass" not in names else .012,"black",joint,lift=.0006)
    p(side,"glass pillar pillar2",(.8,1.08,-.64),"black",gap=0,deep=0,r=0)
    c.gaps("hoodside hoodfront cowl doorF doorB doorT lidfront lidside lidlow noseside tailside sill fuel")
    c.liners();c.floor(z0=-1.0,z1=1.05);c.wheels(("twin",5),.815,wide=.262,rim=.258,dish=.05)
    # Lamps: a clear cover, and behind it a dark box with two lenses and a line of light.
    if lod<2:p(front,"lamp",None,"lens",gap=.001,lip=0,deep=0,r=0)
    c.pocket("lamp",front,.10,.72,"black" if lod<2 else "head")
    if lod<2:
        for x,z in((.585,2.065),(.695,2.01)):projector(m,(x,.628,z),.027,lod,d=dict(y=8))
        q=c.loop("lamp",60);q=q[(q[:,1]<.632)&(q[:,0]<.84)];q=q[np.argsort(q[:,0])];strip(m,q[2:-2]-V(.006,-.010,.016),.0055,"drl",lod)
        q=c.loop("lamp",60);q=q[(q[:,0]>.80)&(q[:,1]>.655)];q=q[np.argsort(q[:,0])];strip(m,q-V(.02,.012,.02),.006,"amber",lod)
    
    c.pocket("grille",(0,0,1),.12,.96,"black",twin=False);c.pocket("vent",front,.09,.9,"black")
    c.panel(front,"middle grille",(.2,.4,2.28),"mesh",skin=c.skin.shifted(.035),grow=.02,gap=0,deep=0,r=0,lip=0) if near else None
    if near:
        c.ring(front,"middle grille",(.2,.4,2.28),.014,"black",deep=.02,lift=.004);c.ring(front,"vent",None,.008,"black",deep=.02,lift=.002)
        for y in(.305,.35,.395,.44,.485):
            e=.52-(y-.30)*.62;x=np.linspace(-e,e,13);q=c.skin.shifted(.022).cast(np.stack([x,0*x+y,0*x],-1),V(0,0,1));m.add(tube(q,.0065,6),"satin")
        q=c.skin.cast(V(0,.578,0)[None],V(0,0,1))[0];m.add(moved(lathe([(-.004,.030),(.006,.030),(.009,.026),(.006,.022),(.006,.0)],24,"z"),q),"chrome")

    for n,at in(("tail",None),("bar",(.2,.82,-2.25))):
        w=(.55,.1,-1) if n=="tail" else (0,.2,-1);names=n if n=="tail" else "middle bar"
        if lod<2:p(w,names,at,"red",gap=.001,lip=0,deep=0,r=0)
    c.pocket("tail",tail,.05,.9,"black" if lod<2 else "tail");c.pocket("bar",(0,.1,-1),.045,.97,"black" if lod<2 else "tail",twin=False)
    for f,(n,k) in enumerate((("tail",56),)):
        q=c.loop(n,k);y=q[:,1];hi=q[y>.832];lo=q[y<.822];hi,lo=[g[np.argsort(-g[:,2])][::-1] for g in(hi,lo)]
        for g,d in((hi,-.012),(lo,.012)):g=g[(g[:,0]>.42)&(g[:,2]<-2.0)];strip(m,g+V(-.004,d,.018),.0055,"tail",lod)
        strip(m,(lambda g:(g+V(-.006,-.026,.022)))(hi[(hi[:,0]>.60)&(hi[:,0]<.80)&(hi[:,2]<-2.05)]),.007,"amber",lod);strip(m,(lambda g:(g+V(-.004,-.026,.022)))(hi[(hi[:,0]>.43)&(hi[:,0]<.56)]),.007,"reverse",lod)
    q=c.loop("bar",60);q=q[q[:,1]>.825];q=q[np.argsort(q[:,0])]
    if lod<2:m.add(tube(q[::[3,12][lod]]+V(0,-.017,.016),.0055,[6,4][lod]),"tail")
    c.pocket("number",(0,0,-1),.03,.96,"black",twin=False);number(m,(0,.557,-2.205),True,lod,lean=0);number(m,(0,.30,2.205),False,lod,wide=.46,high=.10) if near else None
    for x in(.52,.64):pipe(m,(x,.265,-2.19),.042,lod)
    if near:
        for x in(.12,.24,.36):m.add(box((x,.245,-2.13),(.010,.10,.20),.003),"plastic",twin=True)
        m.add(box((0,.245,-2.13),(.010,.10,.20),.003),"plastic")
    # What hangs on it.
    mirror(m,(.985,.985,.62),lod);handle(c,-.40,.865,lod)
    wiper(c,(.02,.97,.93),(.60,.97,.82),(.02,.93,1.02),lod);wiper(c,(-.60,.97,.86),(-.04,.97,.94),(-.52,.93,.95),lod)
    if near:m.add(soft((0,1.262,-.62),(.045,.085,.17),5,2.6,lambda p:np.c_[p[:,0]*(1-.6*step(-.02,.04,p[:,1])),p[:,1],p[:,2]-.7*np.maximum(p[:,1],0)]),"black")
    # Inside.
    if lod<2:
        c.inside("middle screen glass backlight doorB doorT doorF fend lidfront lidside tailside archB sill low tail cowl",up,(.9,.75,-.9),.030,"roof")
        c.inside("doorF doorB doorT sill low",(1,0,.0001),(.9,.6,0),.055,"soft","DoorL")
        for z in(-.18,):seat(m,(.37,.44,z),lod)
        bench(m,(0,.47,-.92),1.02,lod,back=.42,lean=30,deep=.40);dash(m,lod,x=.76,top=.905,z=(1.0,.58),low=.42);console(m,lod,z0=-.44,z1=.64,y=(.30,.52),floor=.19)
        m.add(slab(rect(-.60,-1.62,.60,-1.12),.02,0,lambda q:np.stack([q[:,0],.885+q[:,2],q[:,1]],-1),back=False),"carpet");m.add(slab(rect(-.72,.19,.72,.90),.02,0,lambda q:np.stack([q[:,0],q[:,1],-1.10-(q[:,1]-.19)*.25+q[:,2]],-1),back=False),"carpet")
        m.add(slab(rect(-.78,.19,.78,.80),.02,0,lambda q:np.stack([q[:,0],q[:,1],1.02-q[:,2]],-1),back=False),"carpet")
        helm(m,(.37,.80,.40),24,lod)
    if near:
        m.add(tube([(.37,.80,.41),(.37,.74,.60)],.03,10),"soft")
        for i in(-1,1):m.add(tube([(.37,.80,.45),(.37+i*.13,.815,.44)],[.010,.007],6),"black")
        m.add(soft((.775,.60,.10),(.07,.055,.62),5,4),"leather","DoorL",True);m.add(soft((.80,.80,.05),(.045,.10,1.05),4,5),"leather","DoorL",True);m.add(box((.765,.70,.42),(.02,.018,.11),.006),"satin","DoorL",True)
        pedals(m,.37,.24,.86);m.add(soft((0,1.175,.33),(.22,.055,.03),4,3),"black");m.add(slab(rect(-.095,-.018,.095,.018).buffer(.006,quad_segs=2),.002,.0,lambda q:np.stack([-q[:,0],1.175+q[:,1],.313-q[:,2]],-1),back=False),"mirror")
        m.add(tube([(0,1.20,.335),(0,1.255,.37)],.008,6),"black")
        for x in(-1,1):m.add(soft((x*.33,1.215,.285),(.36,.012,.13),3,5,spin=spin(x=-14)),"roof")
    m.joint("DoorL",(.90,.55,.86));m.joint("DoorR",(-.90,.55,.86));return m

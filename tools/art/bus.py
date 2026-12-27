from coach import *
def shape():
    return Box(R=.47,axles=(2.75,-2.65),arch=.545,half=1.25,sill=.30,high=3.05,tumble=.030,crown=.07,rail=.17,belt=1.2,bow=.17,stern=.05,edge=(.13,.12),flare=.012,
        nose=curve((.3,5.28),(.8,5.33),(1.3,5.32),(2.2,5.24),(3.0,5.10)),tail=curve((.3,5.24),(.8,5.28),(2.5,5.27),(3.0,5.22)))
def make(lod=0):
    c=shape();m=Model("bus");c.start(m,[Lod(.003,.24,.6,.03),Lod(.01,.4,1.1,.1),Lod(.02,.7,1.8,.2)][lod],lod);near=lod==0;E,S=(.45,.15,1),(.45,.12,-1);UP=(1,.8,0)
    b=Closed.__new__(Closed);b.c,b.m,b.lod=c,m,lod
    c.line("cornerF",UP,[(-.05,4,4.86),(.9,4,4.86),(1.3,2.8,4.86),(1.3,.2,4.86)],bend=False);c.line("cornerB",UP,[(-.05,4,-5.02),(.9,4,-5.02),(1.3,2.8,-5.02),(1.3,.2,-5.02)],bend=False);c.line("sill","side",[(5.2,.40),(-5.2,.40)],bend=False)
    loop=lambda n,v,q,r=.03:c.line(n,v,q,loop=True,r=r,bend=False);pane_=lambda a,b,y0=1.28,y1=2.42:[(a,y0),(b,y0),(b,y1),(a,y1)]
    # Windows down the side. The driver has a glass door on either hand, and the people one more in the middle of the kerb side.
    runs=[(3.32,1.96),(1.88,.52),(-.52,-1.90),(-1.98,-3.36),(-3.44,-4.70)];W=[]
    for i,(z0,z1) in enumerate(runs):loop(f"w{i+1}","side",pane_(z1,z0));W.append(f"w{i+1}")
    loop("w0d","side",pane_(3.44,4.62,.42,2.46),.04);loop("way","side",pane_(-.42,.44,.42,2.46),.04)
    loop("screen","front",[(-1.05,1.12),(1.05,1.12),(1.06,2.38),(-1.06,2.38)],.05);loop("sign","front",[(-.86,2.50),(.86,2.50),(.84,2.80),(-.84,2.80)],.03);loop("lamp","front",[(.70,.62),(1.06,.64),(1.08,.80),(.70,.78)],.03);loop("grille","front",[(-.52,.62),(.52,.62),(.52,.76),(-.52,.76)],.02);loop("number","front",[(-.29,.40),(.29,.40),(.29,.54),(-.29,.54)],.015)
    loop("rear","back",[(-.86,1.62),(.86,1.62),(.84,2.42),(-.84,2.42)],.05);loop("tail","back",[(1.02,.72),(1.13,.72),(1.13,1.36),(1.02,1.36)],.03);loop("vent","back",[(-.78,.72),(.78,.72),(.78,1.34),(-.78,1.34)],.03);loop("plate","back",[(-.29,.46),(.29,.46),(.29,.61),(-.29,.61)],.015)
    c.knit(("cornerF","low"),("cornerB","low"));p=c.panel;full="middle cornerF cornerB sill low archF archB ";on=lambda y,z:c.skin.cast(V(2,y,z)[None],V(1,0,0))[0]
    right=p(UP,full+" ".join(W)+" w0d way",on(1.1,1.2),"paint",twin=False);m.parts.pop();left=p(UP,full+" ".join(W)+" w0d way",on(1.1,1.2),"paint",twin=False);m.parts.pop();split(c,right,"paint",None);split(c,left,None,"paint")
    p((1,.1,0),"way",None,"paint",twin=False)
    for a,b_ in(("cornerF","archF"),("archF","archB"),("archB","cornerB")):p((1,-.3,0),f"cornerF cornerB sill low archF archB",on(.35,{"cornerF":4.0,"archF":0,"archB":-4.0}[a]),"black")
    p(E,"middle cornerF low screen sign lamp grille number",c.skin.cast(V(.62,.9,0)[None],V(0,0,1))[0]);p(S,"middle cornerB low rear tail vent plate",c.skin.cast(V(.90,1.5,0)[None],V(0,0,-1))[0])
    for n in W:window(c,n)
    q=lambda n,way=SIDE:c.panel(way,n,None,"glass" if lod<2 else "pane",gap=.001,lip=0,deep=0,r=0,twin=False)
    # Two panes of glass in a black frame. The ones beside the driver swing, on a hinge at the front.
    m.joint("DoorL",(1.18,1.3,4.60));m.joint("DoorR",(-1.18,1.3,4.60))
    for n in("w0d","way"):
        g=q(n);m.parts.pop();own=n=="w0d";J="DoorL" if own else "Body"
        if own:c.panel(SIDE,n,None,"glass" if lod<2 else "pane",J,gap=.001,lip=0,deep=0,r=0)
        else:split(c,g,"glass" if lod<2 else "pane",None)
        z=c.lines[n].p[:,2];z0,z1=z.min(),z.max();k=(z0+z1)/2
        if lod<2:
            for a,e in((z0+.03,k-.012),(k+.012,z1-.03)):
                o=np.array([(1.6,.45,a),(1.6,.45,e),(1.6,2.43,e),(1.6,2.43,a)]);path=c.skin.cast(np.concatenate([np.linspace(o[i],o[(i+1)%4],[7,3][lod],endpoint=False) for i in range(4)]),V(1,0,0));path=path*(1 if own else -1,1,1);m.add(tube(path,.030,[6,4][lod],True,flat=1.0),"black",J,own)
            m.add(tube([(1.17*(1 if own else -1),1.0,k+.10),(1.16*(1 if own else -1),1.5,k+.10)],.014,6),"yellow",J,own)
    window(c,"screen",E,twin=False,wide=.05,at=(.2,1.7,5.2));window(c,"rear",S,twin=False,wide=.05,at=(.2,2.0,-5.2));p(E,"middle sign",(.2,2.65,5.2),"black",gap=.001,lip=0,deep=0,r=0)
    if near:
        # Where it goes: figures of amber light.
        seg={"5":"acdfg","1":"bc","0":"abcdef"};bar={"a":(0,.09,1),"g":(0,0,1),"d":(0,-.09,1),"f":(-.045,.045,0),"b":(.045,.045,0),"e":(-.045,-.045,0),"c":(.045,-.045,0)};z=c.skin.cast(V(0,2.65,0)[None],V(0,0,1))[0][2]
        for i,ch in enumerate("510"):
            for s in seg[ch]:x,y,w=bar[s];x0=-.55+i*.16+x;m.add(box((x0,2.65+y,c.skin.cast(V(x0,2.65+y,0)[None],V(0,0,1))[0][2]+.004),(.075,.014,.006) if w else (.014,.075,.006),.002),"drl")
        # The rest of it, BEACH, in the same light.
        for i,ch in enumerate(("111101111101111","111100111100111","010101111101101","111100100100111","101101111101101")):
            for k,on_ in enumerate(ch):
                if on_=="1":x,y=.02+i*.13+k%3*.032,2.65+(2-k//3)*.044;m.add(box((x,y,c.skin.cast(V(x,y,0)[None],V(0,0,1))[0][2]+.004),(.024,.034,.005),.002),"drl")
    b.lamp("lamp",(.45,.05,1),.10,((.80,.712,5.215,.052),(.95,.722,5.165,.052)) if lod<2 else ());b.edge("lamp",(0,.012,-.02),.010,"amber",lambda v:v[:,0]>1.04)
    c.pocket("grille",(0,0,1),.06,.96,"black",twin=False);c.pocket("vent",(0,0,-1),.06,.98,"black",twin=False);b.lamp("tail",S,.05,(),"tail","red",taper=.95)
    if lod<2:
        for y,g,h in((1.24,"amber",.13),(1.02,"tail",.22),(.80,"reverse",.09)):m.add(box((1.07,y,c.skin.cast(V(1.07,y,0)[None],V(0,0,-1))[0][2]+.018),(.07,h,.02),.005),g,twin=True)
        for i in range([9,4][lod]):y=.78+i*[.062,.14][lod];m.add(box((0,y,-5.245),(1.52,.026,.03),.004,spin(x=30)),"black")
    if near:slats(c,[(.66,.50),(.69,.51),(.72,.50)],"satin",.008,.012)
    for n,y,s in(("number",.47,1),("plate",.535,-1)):
        c.pocket(n,(0,0,s),.03,.97,"black",twin=False);number(m,(0,y,c.skin.cast(V(0,y,0)[None],V(0,0,s))[0][2]-s*.008),s<0,lod)
    # A coloured band, bumpers, and what stands on the roof.
    if lod<2:
        for z0,z1 in((3.36,2.1),(1.9,-2.0),(-3.3,-4.95)):trim(c,[(2,1.16,z0),(2,1.16,(z0+z1)/2),(2,1.16,z1)],.030,"white",lift=0,flat=.12)
        for z0,z1 in((2.05,-2.0),):trim(c,[(2,.58,z0),(2,.58,z1)],.022,"rubber",flat=.5)
    for back in(False,True):bumper(c,.43,.075,"plastic",back,1.7,.55)
    m.add(soft((0,3.09,-2.9),(1.5,.24,2.3),[7,3,2][lod],6),"white");m.add(soft((0,3.06,1.6),(1.2,.13,1.2),[5,2,1][lod],6),"white")
    if near:
        for i in range(8):m.add(box((0,3.215,-3.7+i*.22),(1.1,.012,.05),.003),"black")
    # Mirrors on long arms.
    for s in(-1,1):
        if lod<2:m.add(tube([(s*1.12,2.46,5.02),(s*1.30,2.44,5.26),(s*1.34,2.30,5.30)],.018,[7,4][lod],bend=[9,4][lod]),"black")
        g=soft((s*1.34,2.05,5.30),(.20,.44,.11),[5,3,1][lod],3.6);m.add(g if lod<2 else reach(g,(s*1.34,2.05,5.30),(s*1.08,2.35,5.0)),"black")
        if lod<2:m.add(box((s*1.34,2.05,5.243),(.16,.38,.006),.002),"mirror")
        if near:m.add(tube([(s*.42,1.13,5.33),(s*.62,1.75,5.29)],.010,6),"black");m.add(tube([(s*.62,1.22,5.31),(s*.62,2.25,5.25)],.007,5),"rubber")
    c.liners(.72);c.floor(y=.36,top=.02,z0=-4.9,z1=4.9);c.wheels(("steel",0),1.04,wide=.30,rim=.29,face="satin",caliper="iron",disc=.21,dish=.03)
    if lod==2:
        helm(m,(.62,1.54,4.42),58,lod,.23);return m
    c.inside(full+" ".join(W)+" w0d way",UP,on(1.1,1.2),.045,"grey") if lod==0 else None
    # Rows of seats with an aisle, a bench at the back, poles and rails.
    F=.80;m.add(box((0,F-.02,-.2),(2.36,.04,8.9),.004),"carpet")
    # A step inside either front door.
    m.add(box((.98,.57,4.02),(.36,.04,1.10),.004),"rubber",twin=True)
    for i in range([9,9][lod]):
        z=2.75-i*.82
        if -.75<z<.55:continue
        for s in(-1,1):
            if s<0 and z>3.0:continue
            for x in(.95,.55) if near else (.75,):m.add(soft((s*x,F+.42,z),(.40 if near else .80,.09,.42),[3,1][lod],4),"navy");m.add(soft((s*x,F+.76,z-.22),(.40 if near else .80,.62,.08),[3,1][lod],4,spin=spin(x=-8)),"navy")
            if near:m.add(box((s*.75,F+.20,z),(.06,.40,.34),.01),"satin");m.add(tube([(s*.50,F+1.02,z-.27),(s*.50,F+1.11,z-.28),(s*.98,F+1.11,z-.28),(s*.98,F+1.02,z-.27)],.013,6),"yellow")
    m.add(soft((0,F+.46,-4.72),(2.2,.10,.46),[4,2][lod],5),"navy");m.add(soft((0,F+.80,-4.96),(2.2,.62,.09),[4,2][lod],5),"navy")
    for z in(3.35,1.0,-1.1,-3.1):
        for s in(-1,1):grab(m,[(s*.42,F,z),(s*.42,2.86,z)],lod=lod)
    for s in(-1,1):grab(m,[(s*.42,2.62,3.35),(s*.42,2.62,-4.2)],lod=lod)
    for s in(-1,1):m.add(box((s*.75,2.88,-.3),(.10,.02,8.4),.004),"drl")
    # The driver's place.
    seat(m,(.62,1.22,3.72),lod,"canvas",twin=False,low=.24);helm(m,(.62,1.54,4.42),58,lod,.23);m.add(box((.62,1.14,4.74),(1.05,.46,.40),.05),"soft");m.add(box((0,.92,4.98),(2.1,.36,.24),.04),"soft");m.add(box((.62,1.16,3.30),(1.10,1.2,.03),.01),"grey")
    if near:m.add(tube([(.62,1.54,4.42),(.62,1.05,4.62)],.035,10),"soft");m.add(moved(slab(rect(-.20,-.06,.20,.06).buffer(.012,quad_segs=2),.006,.002,lambda q:np.stack([q[:,0],q[:,1],-q[:,2]],-1)),(.62,1.392,4.60),spin(x=40)),"dial",uv=lambda p:np.stack([.5-(p[:,0]-.62)/.42,.5+(p[:,1]-1.392)/.12],-1));m.add(box((-.05,1.15,4.55),(.26,.75,.24),.03),"grey")
    return m

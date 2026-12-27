from coach import *
def shape():
    # A motorhome in one piece: a soft nose under a big windscreen, and a house behind it.
    return Box(R=.37,axles=(1.90,-1.80),arch=.425,half=1.09,sill=.30,high=2.72,tumble=.075,crown=.05,rail=.22,belt=1.15,bow=.20,stern=.06,edge=(.13,.13),flare=.018,
        nose=curve((.3,3.12),(.6,3.20),(1.0,3.16),(1.25,3.04),(1.7,2.72),(2.2,2.38),(2.8,2.08)),tail=curve((.3,3.12),(.8,3.18),(2.0,3.17),(2.8,3.08)))
def make(lod=0):
    c=shape();m=Model("camper");c.start(m,[Lod(.0025,.22,.45,.03),Lod(.009,.4,.8,.09),Lod(.018,.65,1.4,.18)][lod],lod);near=lod==0;E,S,UP=(.45,.15,1),(.45,.12,-1),(1,.8,0)
    b=Closed.__new__(Closed);b.c,b.m,b.lod=c,m,lod;loop=lambda n,v,q,r=.05:c.line(n,v,q,loop=True,r=r,bend=False);pane_=lambda a,b_,y0,y1:[(a,y0),(b_,y0),(b_,y1),(a,y1)];on=lambda y,z:c.skin.cast(V(2,y,z)[None],V(1,0,0))[0]
    c.line("cornerF",UP,[(-.05,4,1.84),(.8,4,1.84),(1.3,2.60,2.00),(1.3,2.0,2.34),(1.3,1.6,2.60),(1.3,1.25,2.76),(1.3,.9,2.80),(1.3,.2,2.78)]);c.line("cornerB",UP,[(-.05,4,-2.86),(.9,4,-2.86),(1.3,2.6,-2.86),(1.3,.2,-2.86)],bend=False);c.line("sill","side",[(3.1,.40),(-3.1,.40)],bend=False);c.line("band","side",[(3.2,1.02),(-3.4,1.02)],bend=False)
    # The cab window sits in the driver's door. The house has windows with round corners, and its own door on the kerb side.
    c.line("door0","side",[(2.30,.2),(2.32,.80),(2.28,1.20),(1.78,1.98),(1.70,2.03)],bend=False);c.line("door1","side",[(1.18,.2),(1.18,2.03)],bend=False);c.line("doortop","side",[(1.80,2.0),(1.10,2.0)],bend=False)
    loop("cab","side",[(2.17,1.24),(1.75,1.89),(1.27,1.89),(1.27,1.24)],.06);loop("wide","side",pane_(-1.02,.62,1.30,1.92),.07);loop("back","side",pane_(-2.55,-1.45,1.42,1.92),.07);loop("way","side",pane_(-.02,.68,.46,2.18),.06)
    loop("rearside","side",pane_(-2.55,-.52,1.34,1.92),.07);loop("locker","side",pane_(-2.66,-2.30,.52,.94),.03);loop("vent","side",pane_(-1.24,-.92,.62,.92),.02)
    loop("screen","front",[(-.86,1.26),(.86,1.26),(.80,2.02),(-.80,2.02)],.07);loop("lamp","front",[(.62,.74),(.84,.75),(.90,.84),(.88,.96),(.62,.95)],.05);loop("grille","front",[(-.46,.78),(.46,.78),(.46,.92),(-.46,.92)],.04)
    loop("rear","back",[(-.72,1.36),(.72,1.36),(.70,1.94),(-.70,1.94)],.07);loop("tail","back",[(.86,.62),(.97,.62),(.97,1.02),(.86,1.02)],.03);loop("plate","back",[(-.28,.50),(.28,.50),(.28,.65),(-.28,.65)],.015)
    c.knit(("cornerF","low"),("cornerB","low"),("door0","low"),("door1","low"));p=c.panel;D="door0 door1 doortop ";full="middle cornerF cornerB sill low archF archB "+D
    def side(windows,stuff,sel):
        for y,z,w in((2.3,.0,"upper"),(.7,.3,"lower")):
            g=p(UP if w=="upper" else (1,.25,0),full+"band "+windows,on(y,z) if w=="upper" else on(y,1.0 if sel else .95),stuff[w=="lower"],twin=False);m.parts.pop();split(c,g,None if sel else stuff[w=="lower"],stuff[w=="lower"] if sel else None)
    L="wide back locker";R="way rearside vent";side(L,("cream","paint"),True);side(R,("cream","paint"),False)
    # The fender ahead of the door, and the door.
    p((1,.2,.1),full+"band",on(.95,2.45),"paint")
    m.joint("DoorL",(1.05,.9,2.28));m.joint("DoorR",(-1.05,.9,2.28));p((1,.2,0),D+"sill low archF band cab",on(.95,1.6),"paint",joint="DoorL");p((1,.2,0),D+"sill low archF band cab",on(1.12,1.4),"cream",joint="DoorL")
    for z in(1.1,-1.0,-2.6) if lod<2 else (0,):
        try:p((1,-.3,0),"cornerF cornerB sill low archF archB "+D,on(.345,z),"black",joint="Body")
        except Open:pass
    q=c.skin.cast(V(.70,1.08,0)[None],V(0,0,1))[0];c.line("bandF","front",[(-.05,1.10),(1.2,1.10)],bend=False);c.line("bandB","back",[(-.05,1.02),(1.2,1.02)],bend=False);c.knit(("bandF","cornerF"),("bandB","cornerB"))
    at=lambda x,y,e:c.skin.cast(V(x,y,0)[None],V(0,0,e))[0]
    p(E,"middle cornerF low screen bandF",at(.95,1.4,1),"cream");p(E,"middle cornerF low lamp grille bandF",at(.55,.62,1),"paint");p(S,"middle cornerB low rear tail plate bandB",at(.8,1.5,-1),"cream");p(S,"middle cornerB low rear tail plate bandB",at(.6,.85,-1),"paint")
    g_=lambda n,s_:(split(c,(p(SIDE,n,None,"glass" if lod<2 else "pane",gap=.001,lip=0,deep=0,r=0,twin=False),m.parts.pop())[0],None if s_ else ("glass" if lod<2 else "pane"),("glass" if lod<2 else "pane") if s_ else None))
    window(c,"cab",joint="DoorL",wide=.022)
    for n in("wide","back"):g_(n,True)
    g_("rearside",False)
    window(c,"screen",E,twin=False,wide=.045,at=(.2,1.7,2.7));window(c,"rear",S,twin=False,wide=.04,at=(.2,1.6,-3.1))
    # The house door with its own window, the lockers, and frames round the windows.
    for y,k in((1.5,"cream"),(.8,"paint")):split(c,(p((1,.1,0),"way band",on(y,.33),k,twin=False),m.parts.pop())[0],k,None)
    for n,s_ in(("wide",1),("back",1),("rearside",-1)):
        if lod<2:m.add(tube(c.loop(n,[84,20][lod])*(s_,1,1)+V(s_*.004,0,0),.014,[6,4][lod],True),"rubber")
    if lod<2:
        w=c.skin.cast(np.array([(2,y,z) for y,z in((1.40,.12),(1.40,.54),(1.92,.54),(1.92,.12))]),V(1,0,0))*(-1,1,1);m.add(slab(rounded(.12,1.40,.54,1.94,.05),.006,.002,lambda q:np.stack([-1.085-q[:,2]+.055*np.maximum(q[:,1]-1.15,0),q[:,1],q[:,0]],-1)),"black");m.add(soft((-1.10,1.10,.60),(.03,.10,.035),[3,1][lod],4),"chrome")
    split(c,(p((1,.1,0),"locker",None,"paint",twin=False),m.parts.pop())[0],None,"paint");split(c,(p((1,.1,0),"vent",None,"black",twin=False),m.parts.pop())[0],"black",None)
    if near:
        for i in range(6):m.add(box((-1.092,.655+i*.046,-1.08),(.014,.012,.28),.003,spin(z=-25)),"grey")
        m.add(moved(lathe([(0,.010),(.012,.009),(.014,0)],10),(1.088,.62,-2.4)),"chrome")
    b.lamp("lamp",(.55,.05,1),.08,((.755,.845,3.02,.075),) if lod<2 else (),back="chrome");b.edge("lamp",(.012,0,-.02),.012,"amber",lambda v:v[:,0]>.85);c.pocket("grille",(0,0,1),.06,.95,"black",twin=False);b.lamp("tail",S,.04,(),"tail","red",taper=.95)
    if lod<2:
        for y,g,h in((.95,"amber",.10),(.80,"tail",.12),(.68,"reverse",.07)):m.add(box((.915,y,at(.915,y,-1)[2]+.014),(.075,h,.02),.005),g,twin=True)
    if near:slats(c,[(.82,.43),(.85,.44),(.88,.43)],"chrome",.007,.010)
    c.pocket("plate",(0,0,-1),.03,.97,"black",twin=False);number(m,(0,.575,at(0,.575,-1)[2]+.012),True,lod);number(m,(0,.56,at(0,.56,1)[2]+.006),False,lod)
    for back in(False,True):bumper(c,.42,.07,"white",back,1.6,.50)
    for s in(-1,1):
        if lod<2:m.add(tube([(s*.98,1.30,2.46),(s*1.16,1.36,2.62),(s*1.22,1.44,2.62)],.014,[6,4][lod],bend=[7,4][lod]),"black")
        g=soft((s*1.24,1.55,2.62),(.17,.30,.09),[4,2,1][lod],3.4);m.add(g if lod<2 else reach(g,(s*1.24,1.55,2.62),(s*.98,1.33,2.48)),"black")
        if lod<2:m.add(box((s*1.24,1.55,2.573),(.135,.25,.006),.002),"mirror")
    # On the roof: a cooler, a vent, a rolled awning on the kerb side and a ladder up the back.
    m.add(soft((0,2.83,-.9),(.80,.20,1.05),[6,3,1][lod],5),"white");m.add(soft((0,2.77,.55),(.56,.10,.56),[4,2,1][lod],6),"white")
    m.add(tube([(-1.07,2.36,1.0),(-1.07,2.36,-2.5)],.075,[14,8,5][lod]),"white")
    if lod<2:
        m.add(tube([(-1.07,2.36,.98),(-1.07,2.36,-2.48)],.079,3,flat=.2),"grey")
        for x in(-.52,-.20):m.add(tube([(x,2.70,-2.80),(x,2.74,-3.08),(x,2.60,-3.24),(x,1.0,-3.28),(x,.94,-3.18)],.016,[7,4][lod],bend=[14,7][lod]),"satin")
        for i in range(7):m.add(tube([(-.52,1.10+i*.23,-3.28),(-.20,1.10+i*.23,-3.28)],.012,[6,4][lod]),"satin")
        for z0,z1 in((2.26,1.22),(1.12,-2.8)):trim(c,[(2,1.02,z0),(2,1.02,(z0+z1)/2),(2,1.02,z1)],.012,"chrome",lift=.001,joint="DoorL" if z1>1.2 else "Body")
        spare=lathe([(-.09,.0),(-.09,.24),(-.05,.31),(.05,.31),(.09,.24),(.10,.12),(.10,0)],[30,12][lod],"z");m.add(moved(spare,(.42,1.05,-3.30)),"canvas")
    c.liners(.60);c.floor(y=.34,top=.02,z0=-2.9,z1=2.6);c.wheels(("steel",0),.90,wide=.23,rim=.235,face="white",caliper="iron",dish=.02)
    if lod==2:helm(m,(.46,1.36,2.08),42,lod,.20);return m
    F=.60;m.add(box((0,F-.02,-.2),(1.95,.04,5.4),.004),"wood" if near else "carpet");m.add(box((0,F-.12,2.2),(1.9,.2,.9),.02),"carpet")
    # Inside: two seats, a kitchen under the wide window, a table with benches, and a bed across the back.
    seat(m,(.46,1.02,1.42),lod,"tan",low=.18,back=.66);dash(m,lod,x=.90,top=1.29,z=(2.74,2.30),low=.76,bow=.16,wheel=(.46,1.36,2.12));helm(m,(.46,1.36,2.08),42,lod,.20)
    m.add(box((.74,.95,-.30),(.60,.70,1.5),.015),"wood");m.add(box((.74,1.315,-.30),(.62,.03,1.52),.008),"grey");m.add(soft((.62,1.02,-2.35),(.85,.30,1.2),[3,2][lod],5),"stripe");m.add(soft((-.45,1.02,-2.35),(1.0,.30,1.2),[3,2][lod],5),"stripe")
    m.add(box((0,2.35,-2.5),(1.7,.34,.5),.02),"wood");m.add(soft((-.78,.95,-1.0),(.42,.22,.55),[3,1][lod],5),"tan")
    for z in(.95,-1.50):m.add(box((.55,1.5,z),(.80,1.75,.03),.008),"wood")
    for s,a,e in((1,-1.04,.66),(1,-2.6,-1.42),(-1,-2.6,-.5)):
        if near:
            for z in(a+.10,e-.10):m.add(loft([[(s*(.95-.03*(k%2)-.02*(y>1.5)),y,z-.10+k*.033) for k in range(7)] for y in(1.96,1.28)],False,False,20),"cream")
    if near:pedals(m,.46,.72,2.36)
    return m

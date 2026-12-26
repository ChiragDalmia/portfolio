from closed import *
SHOWN=(.62,.62,.60)
def shape():
    # A tall delivery van: a short sloping nose and a box that hides its size in soft edges.
    return Car(R=.36,axles=(1.80,-1.62),arch=.405,half=.985,waist=.80,sill=.27,tuck=.12,lean=.05,flare=.018,crown=.09,shoulder=.09,
        plan=curve((2.75,.86),(2.4,.935),(1.8,.978),(1.0,.985),(-1.6,.985),(-2.4,.975),(-2.9,.955)),crease=None,scallop=(.018,curve((1.2,.70),(-2.4,.70)),.10,-2.3,1.3),
        top=curve((2.75,.86),(2.5,1.00),(2.2,1.12),(1.9,1.21),(1.5,1.27),(.5,1.30),(-3,1.30)),wing=None,power=None,
        nose=curve((.27,2.68),(.45,2.74),(.65,2.74),(.85,2.66),(1.0,2.52),(1.15,2.32)),bow=(.12,.26),edge=(.08,.035),tail=curve((.27,2.84),(.5,2.88),(1.0,2.89),(1.4,2.88)),stern=(.015,.045),
        belt=1.24,glass=curve((1.8,.90),(1.0,.955),(0,.965),(-2.9,.94)),tumble=.09,barrel=.055,rail=.13,dome=.035,roof=curve((1.4,2.18),(1.0,2.27),(.6,2.30),(0,2.32),(-2.0,2.32),(-2.9,2.29)),screen=(1.98,.92,.17),post=.07,rear=(2.88,.02,.035),blend=.05,ledge=None)
def make(lod=0):
    c=shape();m=Model("van");c.start(m,[NEAR,MID,FAR][lod],lod);near=lod==0
    b=Closed(c,m,lod,cowl=.10,hood=(.68,.56,2.52,.17),screen=(1.30,2.06,.80,.70),back=(1.42,1.98,.74,.70),
        glass=[(1.70,1.32),(1.20,1.86),(1.08,1.93),(.95,1.945),(.50,1.945),(.46,1.92),(.46,1.33),(.50,1.30),(1.2,1.285)],pillars=[],
        doors=[[(1.62,1.36),(1.60,1.24),(1.52,1.05),(1.36,.80),(1.28,.55),(1.26,.31)],[(.40,1.36),(.40,1.1),(.40,.8),(.40,.55),(.40,.31)]],roofline=[(1.70,1.262),(1.0,1.268),(.30,1.275)],
        nose=[(2.50,.94),(2.48,.86),(2.42,.76),(2.33,.68),(2.25,.60),(2.14,.54)],tail=[(.90,.52,-2.95),(.955,.52,-2.80),(.975,.52,-2.6),(.98,.52,-2.3),(.98,.50,-2.05),(.98,.46,-1.95)],gate=(.845,.86,2.18,.54),
        front={"lamp":("front",[(.52,.80),(.70,.80),(.84,.88),(.88,1.0),(.84,1.05),(.72,1.02),(.54,.92)],dict(r=.03,round=.42)),"grille":("front",[(-.42,.72),(.42,.72),(.46,.80),(.42,.875),(-.42,.875),(-.46,.80)],dict(r=.03,bend=False)),"vent":("front",[(-.52,.40),(.52,.40),(.58,.46),(.54,.59),(-.54,.59),(-.58,.46)],dict(r=.03,bend=False)),"fog":("front",[(.66,.42),(.78,.43),(.79,.55),(.66,.54)],dict(r=.04,bend=False))},
        rear={"tail":("back",[(.875,.86),(.965,.86),(.965,1.30),(.875,1.30)],dict(r=.02,bend=False,round=.12)),"number":("back",[(-.30,.80),(.30,.80),(.30,.94),(-.30,.94)],dict(r=.015,bend=False))},fuel=(-.05,.72),sills="black",fall=.17)
    c.floor(z0=-2.6,z1=1.9);c.wheels(("steel",0),.845,wide=.225,rim=.215,face="satin",caliper="iron")
    b.lamp("lamp",FRONT,.10,((.66,.885,2.41,.050),(.775,.955,2.30,.044)) if lod<2 else (),taper=.86);b.edge("lamp",(-.004,.012,-.014),.007,"drl",lambda q:(q[:,1]<.90)&(q[:,0]<.84));b.edge("lamp",(-.012,-.012,-.02),.008,"amber",lambda q:(q[:,1]>1.0))
    for n in("grille","vent"):c.pocket(n,(0,0,1),.08,.97,"black",twin=False)
    c.pocket("fog",FRONT,.05,.8,"black")
    if near:
        slats(c,[(.765,.43),(.80,.45),(.835,.43)],"black",.010,.010,flat=1.5);c.panel((0,0,1),"middle vent",(.2,.5,2.7),"mesh",skin=c.skin.shifted(.035),grow=.02,gap=0,deep=0,r=0,lip=0)
        q=c.skin.shifted(.02).cast(V(.72,.485,0)[None],V(0,0,1))[0];round_lamp(m,q,.040,lod,"black",16)
        m.add(moved(lathe([(-.004,.042),(.010,.042),(.013,.035),(.010,.028),(.010,.0)],24,"z"),c.skin.cast(V(0,.915,0)[None],V(0,0,1))[0],spin(x=-24)),"chrome")
        # The doors behind the driver and at the back, and the rail the side one runs on.
        cut(c,"side",[(.22,1.30),(.22,2.06),(-1.05,2.06),(-1.05,.36),(.22,.36),(.22,1.30)],bend=False);trim(c,[(1.2,1.30,-1.08),(1.2,1.30,-2.50)],.011,"black",lift=.001,flat=.5)
        cut(c,"side",[(-1.55,2.10),(-1.55,1.36)],bend=False)
        for y in(.70,1.20,1.85):m.add(box((.935,y,-2.855),(.05,.09,.05),.012),"black",twin=True)
    b.lamp("tail",TAIL,.03,(),"tail","red",taper=.94)
    if lod<2:
        for y,g,h in((1.22,"amber",.07),(1.06,"tail",.18),(.92,"reverse",.06)):m.add(box((.918,y,-2.842),(.05,h,.012),.004),g,twin=True)
        q=c.skin.cast(np.array([(0,y,0) for y in np.linspace(.56,2.2,14)]),V(0,0,-1));m.add(tube(q+V(0,0,.002),.005,5),"well")
        m.add(box((-.10,1.08,-2.90),(.05,.20,.03),.012),"black")
    c.pocket("number",(0,0,-1),.03,.96,"black",twin=False);number(m,(0,.87,-2.878),True,lod);number(m,(0,.655,2.75),False,lod,wide=.46,high=.10)
    bumper(c,.42,.060,"plastic",True,1.6,.30);
    if lod<2:trim(c,[(1.2,.60,1.18),(1.2,.60,.42)],.034,"plastic",flat=.35,joint="DoorL");trim(c,[(1.2,.60,.36),(1.2,.60,-1.14)],.034,"plastic",flat=.35);trim(c,[(1.2,.60,-2.12),(1.2,.60,-2.80)],.034,"plastic",flat=.35)
    if near:
        # Ribs in the roof, and a ladder up there.
        for x in(.25,.55):trim(c,[(x,3,.6),(x,3,-2.6)],.012,"paint",(0,1,0),-.004)
    if lod<2:
        for x in(-.62,-.20):m.add(tube([(x,2.43,.75),(x,2.43,-2.45)],.020,[8,5][lod]),"satin")
        for i in range([11,6][lod]):z=.6-i*[.295,.59][lod];m.add(tube([(-.62,2.43,z),(-.20,2.43,z)],.012,6),"satin")
        for z in(.35,-.85,-2.1):m.add(tube([(-.80,2.24,z),(-.78,2.385,z),(.78,2.385,z),(.80,2.24,z)],.018,[8,5][lod]),"black")
    mirror(m,(1.11,1.46,1.50),lod,"black",wide=.18,high=.30,foot=(-.09,-.10,-.02));handle(c,.56,1.14,lod,"DoorL",flush=False)
    if near:m.add(box((.99,1.14,.10),(.03,.05,.20),.012),"black",twin=True)
    wiper(c,(.06,1.33,1.80),(.72,1.33,1.62),(.04,1.27,1.95),lod);wiper(c,(-.66,1.33,1.65),(-.02,1.33,1.80),(-.56,1.27,1.85),lod)
    b.room(.82,(.44,1.12,1.42),42,(1.92,1.58),1.24,seat_y=.74,x=.44,floor=.42,back=.30,low=.10,pad="canvas",console_=False,visor=(2.0,1.36));return m

from closed import *
SHOWN=(.05,.13,.22)
def shape():
    # A working truck: tall, square in the shoulder, a short cab and an open bed.
    return Car(R=.40,axles=(1.63,-1.52),arch=.455,half=.97,waist=.78,sill=.40,tuck=.28,lean=.20,flare=.030,crown=.05,shoulder=.075,
        plan=curve((2.6,.90),(2.1,.95),(1.63,.968),(0,.962),(-1.5,.968),(-2.2,.955),(-2.7,.935)),crease=(curve((2.5,.93),(0,.98),(-2.6,1.0)),.30,.014),scallop=(.022,curve((1.2,.66),(-1.2,.68)),.11,-1.1,1.2),
        top=curve((2.6,1.04),(2.2,1.10),(1.6,1.15),(1.1,1.175),(.5,1.18),(-1.0,1.18),(-2.7,1.18)),wing=None,power=(.035,curve((2.45,.44),(1.1,.54)),1.0,2.6),
        nose=curve((.40,2.46),(.6,2.52),(.8,2.555),(1.0,2.555),(1.15,2.50)),bow=(.07,.12),edge=(.07,.03),tail=curve((.40,2.62),(.7,2.66),(1.0,2.665),(1.2,2.655)),stern=(.012,.045),
        belt=1.165,glass=curve((1.1,.83),(0,.835),(-.8,.82)),tumble=.36,barrel=.25,rail=.07,dome=.06,roof=curve((.8,1.775),(.35,1.835),(0,1.848),(-.4,1.845),(-.9,1.815)),screen=(1.22,1.02,.11),post=.05,rear=(.86,.16,.05),blend=.025,ledge=(curve((1.1,1.165),(-.8,1.18)),1.05,-.65,.03))
def make(lod=0):
    c=shape();m=Model("pickup");c.start(m,[NEAR,MID,FAR][lod],lod);near=lod==0
    b=Closed(c,m,lod,cowl=.075,hood=(.73,.66,2.40,.08),screen=(1.19,1.765,.735,.61),back=(1.28,1.72,.62,.55),
        glass=[(1.02,1.20),(.52,1.725),(.40,1.765),(.10,1.775),(-.56,1.76),(-.64,1.74),(-.68,1.24),(-.64,1.215)],pillars=[(-.27,-.285,.05)],
        doors=[[(1.03,1.23),(1.05,1.12),(1.055,.90),(1.05,.62),(1.03,.44)],[(-.33,1.24),(-.335,1.0),(-.335,.8),(-.335,.6),(-.33,.44)]],roofline=[(1.08,1.187),(.3,1.193),(-.45,1.203)],
        nose=[(2.40,1.06),(2.36,.96),(2.30,.86),(2.22,.78),(2.10,.72),(2.0,.66)],tail=[(.86,.66,-2.7),(.92,.66,-2.62),(.94,.66,-2.4),(.95,.66,-2.2),(.95,.64,-2.05),(.95,.60,-1.92)],gate=(.76,.76,1.125,.70),
        front={"lamp":("front",[(.56,.80),(.80,.805),(.86,.84),(.86,1.0),(.80,1.03),(.56,1.02)],dict(r=.02,bend=False)),"grille":("front",[(-.50,.76),(.50,.76),(.52,.80),(.52,1.0),(.49,1.035),(-.49,1.035),(-.52,1.0),(-.52,.80)],dict(r=.02,bend=False)),"vent":("front",[(-.42,.50),(.42,.50),(.45,.60),(-.45,.60)],dict(r=.02,bend=False)),"fog":("front",[(.56,.50),(.70,.50),(.70,.59),(.56,.59)],dict(r=.03,bend=False))},
        rear={"tail":("back",[(.80,.80),(.915,.80),(.915,1.10),(.80,1.10)],dict(r=.02,bend=False))},fuel=(-1.95,1.0),sills="black",
        extra={"bed":("top",[(-.76,-2.56),(.76,-2.56),(.76,-.98),(-.76,-.98)],dict(r=.03,bend=False))})
    if lod<2:c.pocket("bed",(0,1,0),.50,1,"plastic",twin=False)
    else:m.add(slab(rect(-.76,.98,.76,2.56),.004,0,lambda q:np.stack([q[:,0],1.12+q[:,2],-q[:,1]],-1),back=False),"plastic")
    if near:
        for i in range(13):x=(i-6)*.11;m.add(box((x,.685,-1.77),(.05,.014,1.52),.006),"plastic")
        for s in(-1,1):m.add(box((s*.67,.80,-1.52),(.20,.26,.84),.05),"plastic")
        trim(c,[(.86,1.5,-.96),(.86,1.5,-2.6)],.050,"black",(0,1,0),-.004,flat=.28)
    c.floor(z0=-.72,z1=1.15);c.wheels(("star",6),.815,wide=.265,rim=.245,dish=.05,caliper="iron")
    b.lamp("lamp",FRONT,.09,((.655,.905,2.445,.066),) if lod<2 else (),taper=.86);b.edge("lamp",(.014,0,-.02),.010,"amber",lambda q:(q[:,0]>.80));b.edge("lamp",(0,.012,-.014),.007,"drl",lambda q:(q[:,1]<.83)&(q[:,0]<.80))
    c.pocket("grille",(0,0,1),.09,.97,"black",twin=False);c.pocket("vent",(0,0,1),.08,.96,"black",twin=False);c.pocket("fog",(0,0,1),.05,.8,"black")
    if near:
        q=c.skin.shifted(.018).cast(V(.63,.545,0)[None],V(0,0,1))[0];round_lamp(m,q,.036,lod,"black")
        c.ring((0,0,1),"middle grille",(.2,.9,2.6),.030,"chrome",deep=.03,lift=.010);slats(c,[(.90,.49)],"chrome",.022,.004,flat=1.4);c.panel((0,0,1),"middle grille",(.2,.9,2.6),"mesh",skin=c.skin.shifted(.045),grow=.01,gap=0,deep=0,r=0,lip=0)
    b.lamp("tail",TAIL,.04,(),"tail","red",taper=.92)
    if lod<2:
        for y,g,h in((.875,"tail",.10),(.965,"reverse",.05),(1.035,"amber",.06)):m.add(box((.862,y,-2.60),(.075,h,.012),.004),g,twin=True)
    if near:m.add(box((0,.965,-2.665),(.24,.055,.014),.006),"black");m.add(box((0,.968,-2.674),(.17,.018,.010),.004),"satin")
    if near:plank(c,[(-.50,.80),(.50,.80),(.50,.905),(-.50,.905)],"paint",view="back",way=(0,.1,-1),lift=-.004)
    bumper(c,.60,.060,"chrome",wrap=.34,flat=1.7);bumper(c,.565,.062,"chrome",True,1.5,.28);number(m,(0,.565,-2.735),True,lod,wide=.44,high=.10);number(m,(0,.60,2.665),False,lod,wide=.44,high=.10)
    if lod<2:m.add(box((0,.64,-2.70),(1.1,.010,.13),.004),"rubber");m.add(box((0,.47,-2.68),(.09,.07,.16),.01),"iron");m.add(moved(soft((0,0,0),(.052,.052,.052),3,2),(0,.555,-2.77)),"chrome") if near else None
    if lod<2:
        for s in(-1,1):m.add(tube([(s*.965,.385,1.02),(s*.965,.385,-1.0)],.038,[8,5][lod],flat=.8),"black")  # Steps along the sills.
        for a in c.axles:m.add(box((.80,.42,a-.47),(.24,.30,.012),.004),"rubber",twin=True)
    pipe(m,(.62,.42,-2.50),.032,lod);mirror(m,(1.06,1.25,.86),lod,"black",wide=.20,high=.20)
    handle(c,-.20,1.075,lod,"DoorL",flush=False)
    wiper(c,(.04,1.215,1.15),(.64,1.215,1.04),(.02,1.17,1.22),lod);wiper(c,(-.60,1.215,1.06),(-.03,1.215,1.15),(-.52,1.17,1.17),lod)
    b.room(-.02,(.38,1.07,.60),28,(1.20,.80),1.16,seat_y=.71,x=.39,floor=.45,back=-.72,visor=(1.70,.52),low=.06);return m

from craft import *
def make(lod=0):
    # One seat, four bare wheels, wings front and back.
    m=Model("racer");near=lod==0;b=lambda a,c,d:[a,c,d][lod];t_=lambda p,r,s,j="Body",twin=True,n=(9,5,3),**k:m.add(tube(p,r,n[lod],**k),s,j,twin);F,B=1.75,-1.70
    for n,a,x,r,w,rim in(("F",F,.80,.315,.29,.205),("B",B,.78,.335,.37,.205)):
        for k,s in(("L",1),("R",-1)):m.joint("Wheel"+n+k,(s*x,r,a))
        wheel(m,("Wheel"+n+"L",),r,w,rim,("multi",10),lod,"dark",.03)
        if lod<2:m.add(lathe([(w*.488,r*.80),(w*.494,r*.83),(w*.480,r*.86)],b(44,20,8)),"redpaint",("Wheel"+n+"L",),True)
    for k,s in(("L",1),("R",-1)):m.joint("HubF"+k,(s*.80,.315,F))
    if near:brakes(m,("WheelFL","WheelBL"),"HubFL",.14,"brake")
    # The tub: a nose like a beak, shoulders round the cockpit, an engine cover that falls to the gearbox.
    zz=along(2.95,-2.05,b(64,26,12),1.25);w=curve((2.95,.075),(2.6,.12),(2.0,.17),(1.4,.24),(.8,.33),(.2,.38),(-.4,.38),(-.9,.28),(-1.5,.17),(-2.05,.10));top=curve((2.95,.24),(2.6,.34),(2.0,.46),(1.4,.555),(.85,.62),(.45,.66),(0,.70),(-.42,.73),(-.60,.71),(-.9,.66),(-1.4,.56),(-2.05,.44));low=curve((2.95,.16),(2.4,.14),(1.6,.115),(.8,.08),(-1.5,.08),(-2.05,.20))
    hole=lambda q:-.42<q<.60;rows=[]
    for q in np.unique(np.r_[zz,[.60,.599,-.42,-.419]])[::-1]:
        a,h,l=w(q),top(q),low(q);t=np.linspace(-np.pi/2,np.pi/2,b(26,13,7));e=[(a*np.abs(np.cos(u))**.55,(h+l)/2+(h-l)/2*np.sign(np.sin(u))*np.abs(np.sin(u))**.72,q) for u in t]
        if hole(q):
            lip=.245 if q<.42 else .245*np.clip((.60-q)/.18,0,1)**.5;e=[p if p[1]<(h+l)/2 or p[0]>lip else (lip,h-.05*(lip/a)**3,q) for p in e]
        rows.append(e)
    o=np.array([(0,.36,r[0][2]) for r in rows]);m.add(half(ends(rows),50,o),"paint",twin=True)
    q=[.58,*np.linspace(.42,-.41,b(9,5,3))];lip=lambda k:.245 if k<.42 else .08;m.add(sheet([[(lip(k),top(k)-.02,k),(lip(k)-.01,.35,k),(lip(k)-.05,.17,k),(0,.15,k)] for k in q],40,np.array([(2,.4,k) for k in q])),"soft",twin=True);m.add(half([[(0,top(-.42)+.02,-.415),(.245,top(-.42)-.03,-.415)],[(0,.15,-.415),(.20,.15,-.415)]],30,(0,.4,-2)),"soft",twin=True)
    t_([(.02,top(.6)+.004,.60),(.13,top(.55)-.008,.55),(.235,top(.42)-.024,.42),(.247,top(.2)-.02,.20),(.247,top(-.2)-.02,-.20),(.235,top(-.41)-.02,-.41)],.017,"rubber",bend=b(24,10,6))
    # The air box behind his head: narrow, and falling away to the gearbox.
    zb=along(-.40,-1.95,b(26,12,5));hb=curve((-.40,.955),(-.62,.96),(-1.0,.87),(-1.5,.69),(-1.95,.47));wb=curve((-.40,.105),(-.8,.10),(-1.4,.07),(-1.95,.03))
    m.add(half(ends([[(wb(q)*np.abs(np.cos(u))**.7*(1+.5*(1-(np.sin(u)+1)/2)),(top(q)-.10+hb(q))/2+(hb(q)-top(q)+.10)/2*np.sin(u),q) for u in np.linspace(-np.pi/2,np.pi/2,b(16,9,5))] for q in zb]),50,np.array([(0,top(q),q) for q in zb])),"paint",twin=True)
    if lod<2:
        m.add(half([[(x,top(.62)+.012-.10*x*x,.62-x*x*1.6) for x in np.linspace(0,.21,b(8,4,2))],[(x*.88,top(.62)+.13-1.6*x*x,.52-x*x*1.6) for x in np.linspace(0,.21,b(8,4,2))]],60,(0,.7,-1)),"glass",twin=True)
        m.add(moved(lathe([(-.10,.075),(.0,.082),(.012,.076),(.0,.066),(-.10,.05),(-.10,0)],b(24,10,6),"z"),(0,.905,-.47),spin(x=4)),"black")
    # Pods beside the driver, their mouths, and the flat floor.
    zp=along(.56,-1.42,b(30,12,6));pw=curve((.56,.80),(.0,.84),(-.6,.74),(-1.42,.34));ph=curve((.56,.52),(0,.53),(-.7,.44),(-1.42,.26));m.add(sheet([[(.20,.115,q),(pw(q)-.05,.115,q),(pw(q)-.01,.15,q),(pw(q),(.13+ph(q))/2,q),(pw(q)-.02,ph(q)-.045,q),(pw(q)-.08,ph(q)-.005,q),(.20,ph(q)+.03,q)] for q in zp],50,np.array([(.4,.3,q) for q in zp])),"paint",twin=True)
    m.add(sheet([[(.30,.14,.555),(pw(.56)-.03,.15,.555)],[(.30,ph(.56)-.01,.555),(pw(.56)-.05,ph(.56)-.03,.555)]],30,(.5,.3,-1)),"mesh" if lod<2 else "black",twin=True)
    if near:t_([(.32,.13,.57),(pw(.56)-.04,.14,.57),(pw(.56)-.015,.30,.57),(pw(.56)-.06,ph(.56)-.018,.57),(.32,ph(.56)+.008,.57)],.014,"white",bend=30);t_([(.30,.30,.565),(pw(.56)-.02,.30,.565)],.008,"black",flat=.4)
    m.add(slab(Polygon([(-.30,1.15),(.30,1.15),(.82,.62),(.84,-.9),(.52,-1.35),(.5,-2.0),(-.5,-2.0),(-.52,-1.35),(-.84,-.9),(-.82,.62)]),.025,.004,lambda q:np.stack([q[:,0],.07+q[:,2],q[:,1]],-1)),"black")
    # Wings: each a stack of blades between end plates.
    def blade(xs,y,z,chord,lift,camber=.10,thick=.10,droop=lambda x:0,sweep=lambda x:0,stuff="black",twin=False):
        t=np.linspace(0,1,b(8,5,3));u=np.r_[t,t[::-1][1:-1]];s=np.r_[np.ones(len(t)),-np.ones(len(t)-2)];sec=[(.5-k,(-camber*4*k*(1-k)+e*thick*.5*np.sqrt(k+.001)*(1-k)*2.6)) for k,e in zip(u,s)];c,n=np.cos(np.radians(lift)),np.sin(np.radians(lift));m.add(loft([[(x,y+droop(x)+chord*(v*c-p*n),z+sweep(x)+chord*(p*c+v*n)) for p,v in sec] for x in xs],True,True,40),stuff,twin=twin)
    xs=np.linspace(-.86,.86,b(15,7,3));sw=lambda x:-.22*abs(x);blade(xs,.12,2.86,.34,2,.06,sweep=sw,stuff="paint");blade(np.linspace(.16,.86,b(8,4,2)),.18,2.66,.20,16,sweep=sw,twin=True);blade(np.linspace(.22,.86,b(8,4,2)),.245,2.56,.15,30,sweep=sw,twin=True)
    m.add(slab(Polygon([(2.84,.09),(2.84,.15),(2.52,.29),(2.36,.29),(2.34,.09)]).buffer(.012),.012,.003,lambda q:np.stack([.866+q[:,2],q[:,1],q[:,0]],-1)),"black",twin=True);t_([(.07,.21,2.84),(.075,.13,2.84)],.016,"black",flat=2.4)
    xs=np.linspace(-.50,.50,b(9,5,2));blade(xs,.86,-2.18,.34,12);blade(xs,.945,-2.34,.18,40,stuff="paint");blade(xs,.44,-2.16,.22,10);m.add(slab(rounded(-2.47,.40,-1.98,1.02,.05),.014,.004,lambda q:np.stack([.505+q[:,2],q[:,1],q[:,0]],-1)),"paint",twin=True)
    t_([(.10,.36,-1.95),(.10,.60,-2.10),(.10,.82,-2.16)],.012,"black",flat=2.6)
    if near:
        for y in(.55,.62,.69):m.add(box((.521,y,-2.06),(.004,.014,.14),.001),"black",twin=True)
    # Arms, springs, driveshafts, mirrors, the lamp at the back, pipe.
    for a,x,y0,y1,sp in((F,.18,.24,.44,.34),(B,.16,.24,.42,.34)):
        for y in(y0,y1):
            for d in(-1,1):t_([(x+(0 if y<.3 else .02),y,a+d*sp-.06),(.66,y0-.03+(0 if y<.3 else .16),a)],.011,"black",flat=1.9)
        t_([(x,y1,a+.05),(.66,y0,a+.02)],.010,"satin")
    t_([(.10,.33,B),(.66,.335,B)],.018,"satin");t_([(.22,.36,F+.16),(.66,.33,F+.13)],.010,"satin")
    m.add(moved(soft((0,0,0),(.17,.075,.07),b(5,2,1),3),(.52,.70,.62)),"paint",twin=True);t_([(.31,.60,.50),(.46,.68,.60)],.009,"black",flat=2)
    if lod<2:m.add(box((.52,.70,.582),(.145,.055,.004),.001),"mirror",twin=True)
    m.add(box((0,.34,-2.115),(.09,.15,.03),.008),"tail");pipe(m,(0,.50,-2.02),.045,lod);m.add(box((.70,.12,2.80),(.02,.02,.02),.004),"head",twin=True)
    # The halo over the cockpit, the seat, belts and the small wheel.
    t_([(0,top(.72)+.01,.74),(0,.86,.52)],.022,"black",twin=False,flat=.6);t_([(-.24,.76,-.44),(-.262,.90,-.20),(-.23,.915,.24),(0,.885,.53),(.23,.915,.24),(.262,.90,-.20),(.24,.76,-.44)],.026,"black",twin=False,bend=b(30,13,7),n=(10,6,4))
    if lod<2:
        m.add(moved(soft((0,.22,0),(.40,.52,.10),b(6,2,1),4),(0,.18,-.30),spin(x=-24)),"soft");m.add(soft((0,.20,-.05),(.40,.10,.50),b(5,2,1),4),"soft")
        m.add(soft((0,.80,-.40),(.22,.12,.09),b(4,2,1),3),"soft")
        # Numbers in a white disc on the nose, and a stripe along the flank.
        n=b(24,10,6);q=1.62;m.add(half([[(r*np.sin(a),top(q+r*np.cos(a))+.005-1.6*(r*np.sin(a))**2,q+r*np.cos(a)) for a in np.linspace(0,np.pi,n)] for r in(.001,.05,.095)],70,(0,-1,q)),"white",twin=True)
    m.joint("Steer",(0,.60,.36));R_=spin(x=22);j=("Steer",);m.add(moved(box((0,0,0),(.24,.11,.03),.02),turn=R_),"black",j)
    for s in(-1,1):m.add(moved(tube([(s*.115,-.065,0),(s*.135,0,-.005),(s*.115,.065,0)],.016,[8,5,4][lod],bend=b(8,4,3)),turn=R_),"grip",j)
    if lod<2:m.add(moved(slab(rect(-.05,-.028,.05,.028),.002,0,lambda q:np.stack([q[:,0],q[:,1]+.010,-.0155-q[:,2]],-1),back=False),turn=R_),"screen",j,uv=lambda p:np.stack([.5-p[:,0]/.10,.5+p[:,1]/.075],-1))
    if near:
        for x,y,s in((-.08,.03,"brake"),(.08,.03,"yellow"),(-.08,-.02,"white"),(.08,-.02,"orange")):m.add(moved(lathe([(-.006,.008),(.0,.008),(.002,0)],8,"z"),V(x,y,-.018)@R_.T,R_@spin(y=180)),s,j)
    return m

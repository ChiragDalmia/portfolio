from craft import *
def make(lod=0):
    # An open sports launch: white hull, a stripe in the owner's colour, a teak floor and a big outboard.
    m=Model("launch");near=lod==0;b=lambda a,c,d:[a,c,d][lod];t_=lambda p,r,s,j="Body",twin=True,n=(9,5,3),**k:m.add(tube(p,r,n[lod],**k),s,j,twin)
    L0,L1=2.95,-2.30;z=along(L0,L1,b(52,20,10),1.3)
    beam=curve((2.95,.03),(2.80,.24),(2.4,.55),(1.8,.83),(1.0,1.02),(0,1.08),(-1.2,1.07),(-2.30,1.0));gun=curve((2.95,.86),(2.0,.80),(1.0,.72),(0,.66),(-1.2,.63),(-2.3,.62));keel=curve((2.95,.70),(2.75,.36),(2.4,.05),(1.8,-.20),(1.0,-.33),(0,-.38),(-2.3,-.38));chine=curve((2.95,.76),(2.6,.44),(2.0,.20),(1.2,.05),(.2,-.03),(-2.3,-.06))
    under,side,band=[],[],[]
    for q in z:
        w,g=beam(q),gun(q);c=min(chine(q),g-.02);k=min(keel(q),c-.01);u=w*(.80+.06*np.clip((1.5-q)/3,0,1));row=[(0,k,q)]
        for f in(.30,.33,.62,.65):row.append((u*f,k+(c-k)*f**1.1-.020*(f in(.33,.65))*np.clip((2.4-q)/2,0,1),q))
        under.append(row+[(u,c,q)]);p=lambda f:(u+(w-u)*f**.75+.012*np.sin(f*3.1),c+(g-c)*f,q);side.append([(u+.035*min(1,w),c-.018,q) if f==0 else p(f) for f in(0,.06,.2,.4,.55)]);band.append([p(f) for f in(.55,.70,.85,1.0)])
    o=np.array([(0,.4,q) for q in z]);m.add(half(under,28,np.array([(0,.6,q) for q in z])),"navy",twin=True);m.add(half(side,30,o),"white",twin=True);m.add(half(band,30,o),"paint",twin=True)
    if lod<2:t_([V(*[np.interp(q,z[::-1],np.array([r[-1][i] for r in side])[::-1]) for i in(0,1)],q)+V(.003,0,0) for q in np.linspace(2.75,-2.28,b(36,14,6))],.010,"chrome")
    t_([(beam(q)+.008,gun(q)-.01,q) for q in np.linspace(2.93,-2.30,b(44,18,8))],.030,"rubber",flat=1.0)
    # Side decks round an open cockpit, and the floor.
    inn=lambda q:min(beam(q)-.16,.86);zc0,zc1=1.55,-1.72;zz=np.r_[along(L0,zc0,b(18,8,4)),np.linspace(zc0,zc1,b(22,9,4))[1:],np.linspace(zc1,L1,b(8,4,3))[1:]];rows=[]
    for q in zz:
        w,g=beam(q),gun(q);open_=zc1<q<zc0;crown=.10*np.clip((q-1.2)/1,0,1)*np.clip((2.95-q)/.6,0,1);e=inn(q) if open_ else 0;rows.append([(w-(w-e)*f,g+.012*min(1,f*8)+(0 if open_ else crown*(1-(1-f)**2)),q) for f in np.linspace(0,1,b(9,5,3))])
    m.add(half([r[::-1] for r in rows],50,(0,-3,0)),"white",twin=True)
    m.add(half([[(0,gun(zc0)+.012+.10*np.clip((zc0-1.2)/1,0,1),zc0),(inn(zc0),gun(zc0)+.012,zc0)],[(0,.16,zc0-.12),(inn(zc0)*.95,.16,zc0-.12)]],30,(0,.4,3)),"white",twin=True)
    q=np.linspace(zc0,zc1,b(18,8,4));m.add(sheet([[(inn(k),gun(k)+.012,k),(inn(k)-.02,gun(k)-.03,k),(inn(k)-.05,.18,k),(inn(k)-.08,.16,k)] for k in q],40,np.array([(2.5,.4,k) for k in q])),"white",twin=True);m.add(half([[(0,gun(zc1)+.012,zc1),(inn(zc1),gun(zc1)+.012,zc1)],[(0,.16,zc1),(inn(zc1)-.05,.16,zc1)]],30,(0,.4,-3)),"white",twin=True)
    n=13
    if near:
        for i in range(n):x=(i-(n-1)/2)*.122;a=1.36-.55*max(0,abs(x)-.45);m.add(box((x,.168,(a+zc1)/2),(.112,.020,a-zc1-.02),.003),"wood")
    m.add(box((0,.150,-.12),(1.60,.02,3.1),.004),"black" if near else "wood")
    m.add(half([[(0,-.38,L1),(beam(L1)*.86,-.06,L1),(beam(L1),.25,L1),(beam(L1),.62,L1)],[(0,.62,L1)]*4],20,(0,.1,0)),"white",twin=True)
    # Deck in teak ahead of the glass, a hatch, cleats, bow rail, lamps.
    if near:
        for i in range(9):
            x=(i-4)*.10;a=2.62-abs(x)*1.35;q=np.linspace(1.75,a,9);y=lambda k:gun(k)+.012+.10*np.clip((k-1.2)/1,0,1)*np.clip((2.95-k)/.6,0,1)*(1-(abs(x)/max(beam(k),.1))**2)+.004;m.add(sheet([[(x-.045,y(k),k),(x+.045,y(k),k)] for k in q],40,(0,-3,2)),"wood")
        m.add(soft((0,.835,2.02),(.42,.03,.42),4,6),"black")
    r=lambda q:beam(q)-.09;t_([V(r(q),gun(q)+(.0 if i==0 else .24),q) for i,q in enumerate((1.35,1.45,1.9,2.3,2.62))]+[V(0,gun(2.8)+.27,2.86)],.013,"chrome",bend=b(26,10,5))
    if lod<2:
        for q in(1.9,2.42):t_([(r(q),gun(q)+.01,q),(r(q)-.01,gun(q)+.235,q)],.010,"chrome")
        for q in(2.55,0.0,-1.98):x=beam(q)-.10;t_([(x,gun(q)+.045,q-.09),(x,gun(q)+.045,q+.09)],.012,"chrome");m.add(box((x,gun(q)+.025,q),(.025,.04,.06),.006),"chrome",twin=True)
    m.add(soft((.10,.905,2.66),(.10,.05,.10),b(3,1,1),2.6),"head",twin=True);m.add(soft((.74,.50,-2.31),(.16,.06,.03),b(3,1,1),3),"tail",twin=True)
    # Windscreen in three panes, and the console behind it.
    ws=spline([(0,0,1.42),(.40,0,1.36),(.70,0,1.12),(.86,0,.55)],b(16,8,5));base=lambda p:gun(p[2])+.012+.05*(1-(p[0]/.86)**2);lowr=[V(p[0],base(p),p[2]) for p in ws];up=[V(p[0]*.90,base(p)+.36*(1-.55*(i/(len(ws)-1))**2),p[2]-.24) for i,p in enumerate(ws)];m.add(half([lowr,up],60,(0,.8,-2)),"glass" if lod<2 else "pane",twin=True);t_(up,.013,"chrome");t_(lowr,.010,"rubber")
    if lod<2:
        for i in(int(len(ws)*.45),len(ws)-1):t_([lowr[i],up[i]],.011,"chrome")
    m.add(loft([[(x,y,q) for y,q in((.16,.92),(.16,.42),(.74,.36),(.86,.47),(.90,.70),(.80,.98))] for x in(-.40,-.38,.38,.40)],True,True,30),"white")
    if lod<2:
        m.add(slab(rect(-.33,-.055,.33,.055).buffer(.01,quad_segs=2),.01,.002,lambda q:np.stack([q[:,0],.80+q[:,1]*.72,.415+q[:,1]*.68-q[:,2]*.7],-1)),"black");m.add(slab(rect(-.15,-.045,.15,.045),.002,0,lambda q:np.stack([.12+q[:,0],.80+q[:,1]*.72+.004,.405+q[:,1]*.68-q[:,2]*.7],-1),back=False),"dial",uv=lambda p:np.stack([.5-(p[:,0]-.12)/.32,.5+(p[:,1]-.804)/.07],-1));m.add(slab(rect(-.10,-.045,.10,.045),.002,0,lambda q:np.stack([-.18+q[:,0],.80+q[:,1]*.72+.004,.405+q[:,1]*.68-q[:,2]*.7],-1),back=False),"screen",uv=lambda p:np.stack([.5-(p[:,0]+.18)/.21,.5+(p[:,1]-.804)/.07],-1))
        t_([(-.33,.90,.62),(-.33,1.00,.55)],.012,"chrome",twin=False);m.add(soft((-.33,1.01,.545),(.05,.05,.05),3,2.2),"black");t_([(.42,.30,.66),(.42,.62,.60),(.42,.62,.44)],.012,"chrome",bend=7)
    helm(m,(0,1.0,.36),34,lod,.19,stuff="black",flat=False)
    # A leaning post for the driver, a bench across the back with cushions, cushions in the bow.
    m.add(box((0,.42,-.42),(.80,.52,.42),.03),"white");m.add(soft((0,.75,-.43),(.86,.15,.44),b(5,2,1),4.4),"cream" if lod>1 else "leather");m.add(soft((0,.90,-.62),(.84,.20,.10),b(4,2,1),4),"leather")
    m.add(box((0,.34,-1.50),(1.44,.36,.42),.02),"white");m.add(soft((0,.57,-1.48),(1.42,.13,.46),b(5,2,1),4.6),"leather");m.add(moved(soft((0,.16,0),(1.42,.36,.11),b(5,2,1),4.4),(0,.58,-1.69),spin(x=-8)),"leather")
    if near:
        for x in(-.24,.24):m.add(box((x,.57,-1.24),(.006,.10,.02),.002),"black")
        t_([(.40,.50,-.20),(.40,.66,-.10),(-.40,.66,-.10),(-.40,.50,-.20)],.013,"chrome",twin=False,bend=17)
    # Fenders over the side, a ladder, and a swim step.
    for q in(.55,-.75):
        m.add(moved(lathe([(-.24,.0),(-.235,.04),(-.19,.085),(.19,.085),(.235,.04),(.27,.022),(.27,0)],b(16,8,5),"y"),(beam(q)+.085,.32,q)),"white",twin=True)
        if lod<2:t_([(beam(q)+.085,.57,q),(beam(q)+.05,gun(q)+.02,q),(beam(q)-.08,gun(q)+.03,q)],.006,"navy")
    if lod<2:
        m.add(box((-.62,.17,-2.47),(.52,.035,.36),.012),"wood")
        for x in(-.76,-.48):t_([(x,.18,-2.62),(x,-.20,-2.66)],.011,"chrome",twin=False)
        for y in(.06,-.10):t_([(-.76,y,-2.64),(-.48,y,-2.64)],.010,"chrome",twin=False)
    # The outboard: cowl, leg, a fin over the propeller.
    m.joint("Propeller",(0,-.40,-2.86));c=lambda p:np.c_[p[:,0]*(1-.18*(p[:,1]>0)),p[:,1],p[:,2]+.10*np.maximum(p[:,1],0)]
    m.add(soft((0,.80,-2.66),(.42,.50,.62),b(8,4,2),3.6,c),"black");m.add(soft((0,.795,-2.665),(.434,.06,.634),b(8,4,1),3.6),"paint");m.add(soft((0,.44,-2.62),(.30,.26,.42),b(4,2,1),4),"grey");m.add(box((0,.42,-2.40),(.32,.42,.12),.03),"dark")
    m.add(loft([[(x*wd,y,zz-ln*k) for x,k in((0,-.5),(1,-.15),(1,.25),(0,.5),(-1,.25),(-1,-.15))] for y,zz,ln,wd in((.36,-2.62,.34,.09),(-.02,-2.66,.28,.06),(-.30,-2.70,.26,.05),(-.58,-2.72,.16,.012))],True,True,40),"grey");m.add(box((0,-.14,-2.74),(.24,.018,.46),.006),"grey");m.add(moved(soft((0,0,0),(.13,.13,.52),b(5,2,1),2.2),(0,-.40,-2.66)),"grey")
    for i in range(3):a=i*2*np.pi/3;u=spin(z=np.degrees(a));m.add(moved(loft([[(x,y,q-tw*x/.09) for x,q in((-wd,-.006),(wd,-.006),(wd,.006),(-wd,.006))] for y,wd,tw in((.03,.03,.05),(.10,.07,.05),(.17,.05,.03))],True,True,30),(0,-.40,-2.90),u),"dark","Propeller")
    m.add(moved(lathe([(-.05,.0),(-.03,.035),(.05,.045)],b(12,6,4),"z"),(0,-.40,-2.92)),"dark","Propeller")
    return m

from craft import *
def make(lod=0):
    # A harbour tug: a round stern, a high bow, a wheelhouse to see from and tyres all round.
    m=Model("tug");near=lod==0;b=lambda a,c,d:[a,c,d][lod];t_=lambda p,r,s,j="Body",twin=True,n=(9,5,3),**k:m.add(tube(p,r,n[lod],**k),s,j,twin)
    L0,L1=3.90,-3.70;z=along(L0,L1,b(48,20,10),1.7)
    beam=curve((3.9,.10),(3.7,.52),(3.2,1.02),(2.4,1.42),(1.2,1.62),(-.4,1.66),(-2.0,1.58),(-3.0,1.28),(-3.5,.80),(-3.7,.36));rail=curve((3.9,1.78),(2.6,1.42),(1.0,1.12),(-1.0,.98),(-3.7,1.06));deck=curve((3.9,1.20),(2.6,.92),(1.0,.70),(-1.0,.62),(-3.7,.66))
    rows,low,inner=[],[],[]
    for q in z:
        w=beam(q);g=rail(q);y=lambda f:-.52+.60*f;low.append([(w*(.30+.62*f**.6)*(1-.12*np.clip((q-2)/2,0,1)*(1-f)),y(f),q+(-.35*(1-f)*np.clip((q-3)/.9,0,1))) for f in(0,.35,.7,1)]);rows.append([(w*(.92+.08*f**.7),.08+(g-.08)*f,q) for f in np.linspace(0,1,b(8,4,3))]);inner.append([(w-.02,g,q),(w-.09,g,q),(max(w-.11,.02),deck(q),q)])
    o=np.array([(0,.3,q) for q in z]);m.add(half([[(0,-.52,r[0][2]),*r] for r in low],50,o),"redpaint",twin=True);m.add(half([[r[0],(r[0][0]*1.002,r[0][1]+.10,r[0][2])] for r in rows],50,o),"white",twin=True);m.add(half(rows,50,o),"paint",twin=True);m.add(half(inner,30,np.array([(3,.9,q) for q in z])),"cream",twin=True)
    m.add(half([[(0,deck(q)+.02,q),(max(beam(q)-.11,.02),deck(q),q)] for q in z],50,(0,-9,0)),"green",twin=True);m.add(half([[(0,rail(L0),L0),(beam(L0),rail(L0),L0)],[(0,.1,L0-.1),(beam(L0)*.92,.08,L0)]],50,(0,.5,0)),"paint",twin=True);m.add(half([[(0,rail(L1),L1),(beam(L1),rail(L1),L1)],[(0,.08,L1),(beam(L1)*.92,.08,L1)]],50,(0,.5,0)),"paint",twin=True)
    edge_=[(beam(q)-.03,rail(q)+.02,q) for q in z];t_([V(0,rail(L0)+.02,L0),*edge_,V(0,rail(L1)+.02,L1)],.055,"rubber",flat=1);t_([(beam(q)*.965+.06,rail(q)-.42,q) for q in np.linspace(3.75,-3.65,b(40,16,8))],.075,"rubber")
    # The bow wears a thick pudding of rope, the sides wear old tyres.
    a=np.linspace(-.72,.72,b(17,9,5));t_([(np.sin(u)*.98,rail(3.7)-.22-.10*np.cos(u*2),3.32+.66*np.cos(u)**.8-.10) for u in a],[.09,.16,.17,.16,.09],"canvas",twin=False,n=(12,7,5))
    for q in(2.1,1.0,-.1,-1.2,-2.3):
        x=beam(q)*.985+.10;g=lathe([(-.085,.17),(-.10,.24),(-.075,.32),(0,.34),(.075,.32),(.10,.24),(.085,.17)],b(26,12,6),shut=True) if lod<2 else lathe([(-.08,.2),(0,.34),(.08,.2)],6);m.add(moved(g,(x,.50+.06*(q>1.5),q),spin(y=-np.degrees(np.arctan2(beam(q-.2)-beam(q+.2),.4)))),"tyre",twin=True)
        if lod<2:t_([(x-.02,.80,q),(beam(q),rail(q)+.05,q)],.014,"canvas")
    # Deckhouse with a wheelhouse on top of it.
    def house(y0,y1,z0,z1,w0,w1,lean,stuff,r=.12):
        q=rounded(-1,-1,1,1,.16);c=np.array(q.exterior.coords)[:-1]
        if lod:c=c[::2] if lod==1 else np.array([(-1,-1),(1,-1),(1,1),(-1,1)])
        row=lambda y,w,a,e:[(u*w,y,(a+e)/2+v*(a-e)/2) for u,v in c];m.add(loft([row(y0,w0,z0,z1),row(y1,w1,z0-lean,z1+lean*.2)],True,True,30),stuff)
    d=deck(0);house(d,d+.98,1.30,-1.55,.98,.96,.05,"white");house(d+.98,d+1.06,1.44,-1.65,1.08,1.08,0,"paint")
    y0,y1=d+1.06,d+2.02;house(y0,y0+.42,1.16,-.42,.82,.82,.02,"white");house(y1-.10,y1,1.12,-.52,.82,.84,0,"white");house(y1,y1+.09,1.36,-.68,.98,.98,0,"paint")
    # The windows go all the way round, with posts between them.
    ya,yb=y0+.42,y1-.10;C=[(.80,1.13),(.80,.62),(.80,.10),(.80,-.41)];glass="glass" if lod<2 else "pane"
    m.add(sheet([[(x,ya,q) for x,q in C],[(x,yb,q-.02) for x,q in C]],30,(0,ya,.3)),glass,twin=True);m.add(sheet([[(x,ya,1.13) for x in(-.80,-.27,.27,.80)],[(x,yb,1.11) for x in(-.80,-.27,.27,.80)]],30,(0,ya,0)),glass);m.add(sheet([[(x,ya,-.41) for x in(-.8,.8)],[(x,yb,-.43) for x in(-.8,.8)]],30,(0,ya,2)),glass)
    for x,q in C if lod<2 else ():m.add(box((x,(ya+yb)/2,q-.01),(.055,yb-ya,.075),.012),"white",twin=True)
    for q in(1.13,-.42) if lod<2 else ():m.add(box((.27,(ya+yb)/2,q-.01),(.055,yb-ya,.055),.012),"white",twin=True)
    if lod<2:
        # Portholes, a door each side, a handrail, a visor over the glass.
        for q in(.95,.35,-.25):
            p=(.968,d+.60,q);m.add(moved(lathe([(-.01,.0),(-.01,.115)],b(24,10,6)),p),"black",twin=True);m.add(moved(lathe([(-.01,.115),(.02,.118),(.025,.145),(-.01,.150)],b(24,10,6)),p),"chrome",twin=True)
        m.add(box((.968,d+.46,-.95),(.03,.86,.52),.012),"wood",twin=True);t_([(.995,d+.48,-.76),(1.01,d+.48,-.80),(1.01,d+.48,-.86)],.013,"chrome")
        t_([(1.02,y0+.42,1.38),(1.02,y0+.42,-1.60)],.014,"satin");t_([(1.02,y0+.22,1.38),(1.02,y0+.22,-1.60)],.010,"satin");t_([(-1.02,y0+.42,-1.60),(1.02,y0+.42,-1.60)],.014,"satin",twin=False)
        for q in np.linspace(1.38,-1.60,b(8,4,1)):t_([(1.02,y0,q),(1.02,y0+.42,q)],.012,"satin")
        if near:
            for i in range(9):m.add(box((-.62,d+.12+i*.105,-1.62),(.42,.025,.12),.006),"satin")
            for x in(-.83,-.41):m.add(box((x,d+.52,-1.62),(.02,1.04,.10),.004),"satin")
    # Funnel with a band, a mast with lamps, a searchlight, a horn, rings to throw.
    n=b(28,14,7);o=[(np.cos(a)*.27,np.sin(a)*.36) for a in np.arange(n)/n*2*np.pi];fy=y0;row=lambda y,k=1,dz=0:[(u*k,y,-1.12+v*k-(y-fy)*.10+dz) for u,v in o]
    m.add(loft([row(fy),row(fy+.95)],True,True,50),"paint");m.add(loft([row(fy+.55,1.03),row(fy+.75,1.03)],True,True,50),"white");m.add(loft([row(fy+.95,1.05),row(fy+1.06,1.05),row(fy+1.06,.86),row(fy+.9,.8)],True,False,40),"black");t_([(-.08,fy+.8,-1.18),(-.08,fy+1.22,-1.24)],.05,"iron",n=(12,7,4))
    t_([(0,y1+.05,-.20),(0,y1+1.55,-.32)],[.05,.03],"white",twin=False,n=(12,7,4));t_([(-.42,y1+1.02,-.28),(.42,y1+1.02,-.28)],.018,"white",twin=False)
    if lod<2:
        for y,g in((1.55,"head"),(1.28,"head")):m.add(moved(lathe([(-.06,.0),(-.06,.045),(.05,.045),(.06,.03),(.06,0)],b(14,8,4),"y"),(0,y1+y+.02,-.26)),g)
        m.add(box((0,y1+1.12,-.10),(.70,.07,.10),.02),"white");t_([(0,y1+.09,.75),(0,y1+.24,.75)],.03,"dark",twin=False);m.add(moved(lathe([(-.13,.0),(-.11,.07),(.05,.12),(.10,.125),(.10,.11)],b(24,10,5),"z"),(0,y1+.33,.75)),"dark");m.add(moved(lathe([(.09,.11),(.10,.0)],b(24,10,5),"z"),(0,y1+.33,.75)),"head")
        m.add(moved(lathe([(-.18,.02),(.02,.025),(.10,.06),(.11,.058)],b(16,8,4),"z"),(.40,y1+.14,.98)),"chrome");t_([(.42,y1+.09,-.45),(.42,y1+1.35,-.45)],.007,"black",twin=False)
        g=lathe([(-.03,.20),(0,.17),(.03,.20),(.03,.25),(0,.28),(-.03,.25)],b(28,12,6),shut=True);m.add(moved(g,(.86,y0+.22,.36),None),"orange",twin=True)
        for q in range(4):a=q*np.pi/2+.78;m.add(moved(box((0,.225*np.cos(a),.225*np.sin(a)),(.085,.13,.05),.01,spin(x=np.degrees(a))),(.86,y0+.22,.36)),"white",twin=True)
    # The tow: a winch drum with rope, a big hook, bitts and an arch to keep the line off the deck.
    D=deck(-2.3);m.add(moved(lathe([(-.42,.0),(-.42,.27),(-.38,.27),(-.38,.17),(.38,.17),(.38,.27),(.42,.27),(.42,0)],b(26,12,7)),(0,D+.33,-2.15)),"dark")
    if near:
        for i in range(17):m.add(moved(lathe([(.022*np.cos(a),.185+.022*np.sin(a)) for a in np.arange(6)/6*2*np.pi],20,shut=True),(-.35+i*.0437,D+.33,-2.15)),"canvas")
    elif lod<2:m.add(moved(lathe([(-.37,.20),(.37,.20)],b(20,12,6)),(0,D+.33,-2.15)),"canvas")
    m.add(box((.47,D+.18,-2.15),(.08,.40,.52),.03),"iron",twin=True);t_([(-1.30,deck(-2.8),-2.75),(-1.22,D+.72,-2.75),(1.22,D+.72,-2.75),(1.30,deck(-2.8),-2.75)],.055,"yellow",twin=False,bend=b(22,10,5),n=(12,7,4))
    for q,x in((2.75,.26),(-3.05,.55)) if lod<2 else ():
        Y=deck(q);m.add(moved(lathe([(0,.075),(.30,.075),(.31,.10),(.36,.10),(.37,0)],b(18,8,5),"y"),(x,Y,q)),"iron",twin=True)
    if lod<2:t_([(-.36,deck(2.75)+.20,2.75),(.36,deck(2.75)+.20,2.75)],.035,"iron",twin=False);m.add(soft((1.0,.86,3.02),(.16,.26,.32),b(4,2,1),3),"dark",twin=True)
    m.add(soft((.45,.90,-3.62),(.18,.06,.05),b(3,1,1),3),"tail",twin=True);m.add(soft((.62,y1+.01,1.36),(.16,.07,.06),b(3,1,1),3),"head",twin=True);number(m,(0,.50,-3.74),True,lod,wide=.80,high=.22)
    # Inside the wheelhouse: a desk with dials and the wheel.
    if lod<2:m.add(box((0,y0+.02,.35),(1.55,.03,1.5),.004),"wood");m.add(box((0,y0+.50,.90),(1.5,.10,.36),.02),"wood");m.add(slab(rect(-.34,-.05,.34,.05),.004,0,lambda q:np.stack([q[:,0],y0+.60+q[:,1],.80-q[:,2]],-1)),"dial",uv=lambda p:np.stack([.5-p[:,0]/.70,.5+(p[:,1]-y0-.6)/.11],-1))
    helm(m,(0,y0+.58,.62),18,lod,.24,stuff="wood",flat=False,spokes=3);return m

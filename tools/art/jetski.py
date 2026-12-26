from craft import *
def make(lod=0):
    # A runabout for two: a low hull with a hard edge, and a deck that climbs to the bars.
    m=Model("jetski");near=lod==0;b=lambda a,c,d:[a,c,d][lod];t_=lambda p,r,s,j="Body",twin=True,n=(9,5,3),**k:m.add(tube(p,r,n[lod],**k),s,j,twin)
    L0,L1=1.58,-1.46;z=along(L0,L1,b(46,18,9),1.35)
    beam=curve((1.58,.03),(1.50,.17),(1.30,.33),(1.0,.45),(.5,.555),(-.2,.585),(-1.0,.57),(-1.46,.53));gun=curve((1.58,.43),(1.2,.395),(.6,.34),(-.2,.30),(-1.46,.29));keel=curve((1.58,.36),(1.45,.10),(1.2,-.10),(.7,-.24),(0,-.28),(-1.46,-.27));chine=curve((1.58,.40),(1.4,.20),(1.0,.08),(.3,.0),(-1.46,-.03))
    # Below: a deep vee with strakes, then the rubber rail.
    under=[];side=[]
    for q in z:
        w=beam(q);g=gun(q);c=min(chine(q),g-.02);k=min(keel(q),c-.01);u=w*.84;row=[(0,k,q)]
        for f in(.33,.36,.68,.71):lift=.014*(f in(.36,.71));row.append((u*f,k+(c-k)*f**1.15-lift*(1-abs(q)/2.2),q))
        under.append(row+[(u,c,q)]);side.append([(u,c,q),(u+.03*w,c-.012,q),(w*.97,(c+g)/2,q),(w,g-.03,q)])
    m.add(half(under,28,np.array([(0,.35,q) for q in z])),"white",twin=True);m.add(half(side,28,np.array([(0,.2,q) for q in z])),"paint",twin=True)
    e=np.array([(beam(q)+.004,gun(q)-.008,q) for q in np.linspace(L0-.02,L1,b(40,16,8))]);t_(e,.024,"rubber",flat=1.0);t_([V(0,.42,1.60),V(.02,.425,1.585)],.03,"rubber",twin=False)
    # The deck: a spine that carries the seat, footwells on both sides, a hood that runs out over the bow.
    top=curve((1.58,.44),(1.40,.53),(1.1,.64),(.75,.775),(.50,.86),(.34,.86),(.15,.72),(-.1,.63),(-.6,.65),(-1.0,.68),(-1.25,.62),(-1.46,.50));wide=curve((1.58,.02),(1.35,.17),(1.0,.28),(.6,.29),(.3,.225),(0,.165),(-.6,.18),(-1.1,.22),(-1.46,.25));well=curve((1.58,.44),(1.2,.47),(.85,.50),(.55,.37),(.35,.27),(-.6,.255),(-1.46,.25))
    n=b(26,12,7);rows=[]
    for q in z:
        w=beam(q);h=top(q);a=min(wide(q),w*.62);f=min(well(q),h-.01);g=gun(q);o=max(w-.075,a+.01)
        rows.append(spline([(0,h,q),(a*.55,h-.012,q),(a*.92,h-.055*min(1,(h-f)/.2),q),(a+.022,h*.45+f*.55,q),(a+.055*(w/.55),f+.02,q),((a+o)/2+.03,f,q),(o-.012,f+(g-f)*.25,q),(o+.010,g+.012,q),(w-.02,g+.016,q),(w,g-.004,q)],n))
    m.add(half(rows,46,np.array([(0,-.2,q) for q in z])),"paint",twin=True)
    low=np.array(under[-1]+side[-1]);m.add(half([rows[-1],[(x,np.interp(x,low[:,0],low[:,1]),L1) for x,*_ in rows[-1]]],20,(0,.1,0)),"plastic",twin=True)
    if lod<2:
        # Mats in the footwells, and a white flash down each side.
        q=np.linspace(.40,-1.36,b(20,8,4));m.add(half([[(x,well(k)+.012+(.004 if i in(0,3) else 0),k) for i,x in enumerate(np.linspace(wide(k)+.075,beam(k)-.115,4))] for k in q],40,(0,-1,0)),"rubber",twin=True)
        for r,s,w0 in((.60,"white",.022),(.42,"black",.012)):
            q=np.linspace(1.10,-1.30,b(24,10,4));o=[]
            for k in q:
                c=chine(k);g=gun(k);x0,x1=beam(k)*.87,beam(k)*.985;y=c+(g-c)*r;f=(y-c)/(g-c);hh=w0*np.clip((1.10-k)/.5,0,1)*np.clip((k+1.34)/.3,0,1);o.append([(x0+(x1-x0)*np.clip(f*1.55,0,1)+.0045,y-hh,k),(x0+(x1-x0)*np.clip(f*1.55,0,1)+.006,y+hh,k)])
            m.add(sheet(o,40,(0,.2,0)),s,twin=True)
    # Seat: one long saddle with a step, and a colour line round it.
    sh=curve((.22,.775),(.10,.755),(-.25,.745),(-.50,.775),(-.72,.815),(-1.0,.815),(-1.16,.79));sw=curve((.22,.10),(.05,.135),(-.3,.18),(-.6,.185),(-1.0,.20),(-1.16,.165));zz=along(.24,-1.18,b(30,12,6));k=b(14,7,5)
    m.add(half(ends([[(sw(q)*np.sin(a)**.62,sh(q)-.085+.085*np.cos(a)**.8,q) for a in np.linspace(0,np.pi/2,k)]+[(sw(q)*.99,sh(q)-.17,q)] for q in zz]),60,np.array([(0,.55,q) for q in zz])),"leather",twin=True)
    if near:t_([(sw(q)*.985+.006,sh(q)-.105,q) for q in np.linspace(.16,-1.10,24)],.006,"white");t_([(.16,.70,-1.20),(.15,.78,-1.30),(0,.80,-1.33)],.013,"satin",bend=9)
    # Hood lid, vents, windscreen, lamp.
    if lod<2:
        q=np.linspace(1.34,.78,b(12,6,3));m.add(half([[(x*wide(k)*.70,np.interp(x*wide(k)*.70,[r[0] for r in rows[np.abs(z-k).argmin()]][:n//2],[r[1] for r in rows[np.abs(z-k).argmin()]][:n//2])+.008,k) for x in np.linspace(0,1,b(7,4,2))] for k in q],60,(0,-1,.9)),"black",twin=True)
        m.add(half([[(0,.86,.585),(.10,.855,.56),(.185,.83,.47)],[(0,1.0,.50),(.095,.985,.48),(.165,.935,.41)]],60,(0,.9,0)),"glass",twin=True);t_(spline([(0,1.002,.50),(.095,.987,.48),(.167,.936,.41),(.187,.83,.47)],b(12,6,3)),.006,"black")
        for i in range(b(4,3,1)):m.add(box((.262-.008*i,.66-i*.026,.62-.012*i),(.05,.010,.15),.003,spin(y=-10,z=-52)),"black",twin=True)
    # Bars on their post.
    m.joint("Fork",(0,.84,.33));t_([(0,.80,.36),(0,.965,.29)],.05,"black","Fork",False,n=(16,8,5));m.add(soft((0,.985,.285),(.17,.075,.11),b(5,2,1),3.4),"black","Fork");t_([(.04,.985,.28),(.16,1.02,.255),(.27,1.03,.205),(.36,1.03,.155)],.0125,"dark","Fork",bend=b(12,5,3));grips(m,(.245,1.031,.218),(.365,1.030,.152),.0185,"Fork",lod)
    if lod<2:
        t_([(.23,1.02,.255),(.30,1.01,.25),(.37,1.01,.205)],.006,"satin","Fork",flat=.7);m.add(moved(slab(rect(-.055,-.026,.055,.026).buffer(.005,quad_segs=2),.002,0,lambda q:np.stack([-q[:,0],q[:,1],-q[:,2]],-1),back=False),(0,1.004,.226),spin(x=40)),"dial","Fork",uv=lambda p:np.stack([.5-p[:,0]/.12,.5+(p[:,1]-1.004)/.05],-1))
        m.add(moved(soft((0,0,0),(.17,.095,.09),b(5,3,1),3),(.335,.90,.50),spin(y=-10)),"paint",twin=True);t_([(.20,.83,.55),(.30,.88,.52)],.022,"black",flat=.5);m.add(moved(slab(rounded(-.066,-.034,.066,.034,.018),.003,.001,lambda q:np.stack([-q[:,0],q[:,1],-.044-q[:,2]],-1)),(.335,.90,.50),spin(y=-10)),"mirror",twin=True)
    m.add(soft((.10,.602,1.215),(.10,.030,.055),b(4,2,1),2.8,spin=spin(x=16,z=-10)),"head",twin=True);m.add(soft((.40,.262,-1.462),(.10,.04,.02),b(3,1,1),3),"tail",twin=True)
    # The jet, a step to climb back on, a ring for the rope and the number.
    m.add(moved(lathe([(-.20,.105),(.0,.10),(.02,.085),(-.02,.075),(-.16,.07),(-.16,0)],b(22,10,6),"z"),(0,-.10,-1.50),spin(y=180)),"dark")
    if lod<2:t_([(.17,.02,-1.46),(.17,-.02,-1.56),(0,-.02,-1.57)],.012,"satin",bend=7);number(m,(0,.36,-1.485),True,lod,wide=.44,high=.10);t_([(0,.28,1.50),(0,.25,1.57),(0,.21,1.49)],.010,"chrome",twin=False)
    return m

from craft import *
def make(lod=0):
    # For the dunes: a glass-fibre tub in a cage of tube, fat tyres and the engine out at the back.
    m=Model("buggy");near=lod==0;b=lambda a,c,d:[a,c,d][lod];t_=lambda p,r,s,j="Body",twin=True,n=(10,6,4),**k:m.add(tube(p,r,n[lod],**k),s,j,twin)
    z=along(1.62,-1.02,b(40,16,8),1.4);w=curve((1.62,.24),(1.45,.36),(1.0,.44),(.55,.56),(0,.66),(-.6,.66),(-1.02,.58));top=curve((1.62,.52),(1.45,.60),(1.0,.70),(.62,.79),(.45,.80),(.2,.70),(-.6,.70),(-1.02,.84));low=curve((1.62,.40),(1.4,.30),(1.0,.27),(-1.02,.27))
    open_=lambda q:-.80<q<.50;rows,tub=[],[];zz=np.unique(np.r_[z,[.50,.499,-.80,-.799]])[::-1]
    for q in zz:
        a,h,l=w(q),top(q),low(q);r=spline([(a*.62,l,q),(a*.93,l+.05,q),(a,l+(h-l)*.45,q),(a*.985,h-.07,q),(a*.93,h-.012,q),(a*.86,h,q)],b(14,8,5));k=[(a*.86*(1-f),h+(.05*np.sin(f*np.pi/2) if q>=.5 or q<=-.8 else 0),q) for f in np.linspace(0,1,b(8,4,3))[1:]]
        rows.append(([*r,*k] if not open_(q) else [*r]+[(a*.86-.001*i,h,q) for i in range(len(k))]))
    out=np.array([(0,.45,q) for q in zz]);m.add(half(rows,46,out),"paint",twin=True);m.add(half([[(0,low(1.62),1.62),(w(1.62)*.62,low(1.62),1.62)],[(0,top(1.62)+.05,1.62),(w(1.62)*.86,top(1.62),1.62)]],60,(0,.4,0)),"paint",twin=True)
    m.add(half([[(0,low(q),q),(w(q)*.62,low(q),q)] for q in z],60,(0,3,0)),"under",twin=True)
    q=np.linspace(.50,-.80,b(12,5,3));m.add(sheet([[(w(k)*.86,top(k),k),(w(k)*.84,.55,k),(w(k)*.80,.33,k)] for k in q],40,np.array([(3,.5,k) for k in q])),"plastic",twin=True);m.add(half([[(0,.33,k),(w(k)*.80,.33,k)] for k in q],40,(0,-3,0)),"carpet",twin=True)
    for k in(.50,-.80):m.add(half([[(0,.33,k),(w(k)*.80,.33,k)],[(0,top(k)+.05,k),(w(k)*.86,top(k),k)]],30,(0,.5,k*3)),"plastic",twin=True)
    t_([(w(k)*.86,top(k)+.006,k) for k in q],.018,"rubber")
    # Four wheels that stick out, on arms with springs. The back ones are wide, with paddles.
    F,B=1.20,-1.15;R=.35
    for i,(a,x,wd,rim) in enumerate(((F,.80,.23,.19),(B,.80,.34,.20))):
        n="WheelF" if not i else "WheelB";r_=R
        for k,s in(("L",1),("R",-1)):m.joint(n+k,(s*x,r_,a))
        wheel(m,(n+"L",),r_,wd,rim,("star",5) if i else ("twin",4),lod,"alloy",.03)
        if lod<2:
            for k in range(b(22,11,0)):
                t=k*2*np.pi/b(22,11,1);u=spin(x=np.degrees(t));e=wd*.40
                for s in(-1,1):m.add(moved(box((s*e*.52,r_+.004,.012*s),(e*.92,.030,.034),.006,spin(y=s*24)),turn=u),"tyre",(n+"L",),True)
        if lod<2:t_([(.34,.40,a+.14),(x-wd*.35,R,a),(.34,.40,a-.14)],.018,"satin");t_([(.36,.56,a+.10),(x-wd*.35,R+.08,a),(.36,.56,a-.10)],.015,"satin")
        t_([(.46,.86 if i else .74,a+(-.06 if i else .0)),(x-wd*.5-.06,.40,a)],.030,"dark");
        if near:t=np.linspace(0,1,80);p0,p1=V(.46,.83 if i else .71,a-.06*i),V(x-wd*.5-.05,.44,a);d=unit(p1-p0);e1=unit(np.cross(d,(0,0,1)));e2=np.cross(d,e1);t_([p0+(p1-p0)*k+.045*(np.cos(k*44)*e1+np.sin(k*44)*e2) for k in t],.0085,"yellow",n=(5,4,3))
        # A mudguard that follows the tyre.
        g=np.radians(np.linspace(18,158,b(18,8,4)));m.add(sheet([[(x+u,r_+(r_+.075-.05*(abs(u)/(wd*.62))**3)*np.sin(t),a+(r_+.075-.05*(abs(u)/(wd*.62))**3)*np.cos(t)) for u in np.linspace(-wd*.62,wd*.60,b(8,4,3))] for t in g],60,(x,r_,a)),"paint",twin=True)
    for k,s in(("L",1),("R",-1)):m.joint("HubF"+k,(s*.8,R,F))
    # The cage.
    A,C,D=V(.60,.76,.52),V(.50,1.52,.10),V(.52,1.54,-.62);E=V(.42,.90,-1.36);T=lambda p,r=.0225,**k:t_(p,r,"black",**k)
    T([A,A*.35+C*.65+V(0,0,.045),C,D,V(.50,1.12,-1.12),E],bend=b(26,12,7));T([V(.62,.72,-.60),D]);T([V(.60,.70,-.62),V(.50,1.12,-1.12)],.018)
    for p,k in((C,.02),(D,.02),(V(.60,.80,.50),.0)):T([p*(-1,1,1)+V(0,k,0),p+V(0,k,0)],twin=False)
    if lod<2:T([D,V(-.50,1.52,.10)+V(0,.015,0)],.017,twin=False);T([V(.62,1.05,-.60),V(-.62,1.05,-.60)],.02,twin=False)
    T([V(.30,.46,1.60),V(.30,.50,1.80),V(.26,.62,1.86)],.02);T([V(-.40,.62,1.80),V(-.26,.64,1.88),V(.26,.64,1.88),V(.40,.62,1.80)],.0225,twin=False,bend=b(16,8,5));T([V(-.36,.46,1.76),V(-.24,.47,1.83),V(.24,.47,1.83),V(.36,.46,1.76)],.0225,twin=False,bend=b(16,8,5))
    if lod<2:m.add(box((0,.45,1.66),(.62,.015,.36),.005,spin(x=-28)),"satin")
    # Lamps: two on the nose and a row on the roof. Tail lamps on the cage.
    i=len(m.parts);round_lamp(m,V(0,0,0),.095,lod);m.add(lathe([(-.10,0),(-.09,.06),(-.02,.105)],b(24,10,6),"z"),"black",twin=True) if lod<2 else None
    for p in m.parts[i:]:p[0]=p[0]+V(.34,.80,1.42)
    if lod<2:
        t_([(.34,.62,1.38),(.34,.74,1.38)],.018,"black")
        for x in(.15,.40):m.add(moved(lathe([(-.05,.0),(-.045,.05),(.02,.075),(.025,.07)],b(20,9,5),"z"),(x,1.63,.10)),"black",twin=True);m.add(moved(lathe([(.012,.068),(.03,.0)],b(20,9,5),"z"),(x,1.63,.10)),"drl",twin=True)
        m.add(soft((.60,.50,1.42),(.02,.02,.02),1,2),"amber",twin=True)
    m.add(moved(lathe([(-.02,0),(-.02,.055),(.012,.055),(.022,0)],b(20,10,6),"z"),(.43,.90,-1.385),spin(y=180)),"tail",twin=True)
    # Seats, wheel, dash, lever and a fire bottle.
    seat(m,(.30,.56,-.30),lod,"canvas",wide=.46,back=.62,lean=16,rest=lod<2,shell="orange" if near else "soft")
    helm(m,(.30,.86,.20),26,lod,.165,stuff="soft",flat=False)
    m.add(box((0,.76,.44),(1.02,.18,.05),.015,spin(x=-12)),"black")
    if lod<2:
        m.add(slab(rect(-.13,-.045,.13,.045).buffer(.008,quad_segs=2),.004,.001,lambda q:np.stack([.30+q[:,0],.785+q[:,1],.405-q[:,2]],-1)),"dial",uv=lambda p:np.stack([.5-(p[:,0]-.30)/.28,.5+(p[:,1]-.785)/.10],-1));t_([(0,.36,.0),(0,.62,-.02)],.012,"satin",twin=False);m.add(soft((0,.65,-.02),(.05,.05,.05),b(4,2,1),2),"black");t_([(.30,.86,.22),(.30,.74,.44)],.02,"satin",twin=False)
        m.add(moved(lathe([(-.17,.0),(-.17,.05),(.12,.05),(.15,.025),(.19,.02),(.19,0)],b(18,8,5),"y"),(0,.62,-.70)),"redpaint")
        # Its flag.
        m.add(sheet([[(-.555,2.52-.09*j,-1.23-.30*k+.03*np.sin(k*6)) for j in(0,1,2)] for k in np.linspace(0,1,b(9,4,2))],60,(3,2.4,-1.3)),"orange")
        m.add(sheet([[(-.553,2.52-.09*j,-1.23-.30*k+.03*np.sin(k*6)) for j in(0,1,2)] for k in np.linspace(0,1,b(9,4,2))],60,(-3,2.4,-1.3)),"orange")
    t_([(-.52,1.10,-1.12),(-.53,1.9,-1.16),(-.56,2.55,-1.24)],[.008,.004],"white",twin=False,bend=b(9,4,0) or None,n=(6,4,3))
    # The engine: a flat four with fins, a fan, pipes that sweep up.
    m.add(soft((0,.50,-1.28),(.42,.36,.52),b(5,2,1),4.5),"iron");fins(m,(.33,.48,-1.30),(.24,.20,.34),6,"satin",spin(z=90),lod,twin=True);m.add(moved(lathe([(-.06,.0),(-.05,.17),(.05,.17),(.06,.15),(.06,0)],b(30,12,6),"z"),(0,.78,-1.30)),"dark");m.add(moved(lathe([(-.05,.0),(-.05,.085),(.05,.085),(.05,0)],b(22,10,6),"y"),(0,.92,-1.16)),"chrome")
    t_([(.46,.44,-1.20),(.52,.38,-1.48),(.30,.42,-1.66),(.14,.62,-1.70),(.12,.98,-1.76)],.030,"chrome",bend=b(22,10,5),n=(12,7,4))
    number(m,(0,.52,-1.70),True,lod,wide=.34,high=.12)
    if lod<2:t_([(-.22,.56,-1.60),(.22,.56,-1.60)],.014,"black",twin=False)
    return m

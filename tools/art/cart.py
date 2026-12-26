from craft import *
def make(lod=0):
    # A golf cart: a rounded cowl, a bench under a roof on four posts, and bags on the back.
    m=Model("cart");near=lod==0;b=lambda a,c,d:[a,c,d][lod];t_=lambda p,r,s,j="Body",twin=True,n=(9,5,4),**k:m.add(tube(p,r,n[lod],**k),s,j,twin);R=.23;F,B=.82,-.82;X=.49
    for n in"FB":
        for k,s in(("L",1),("R",-1)):m.joint("Wheel"+n+k,(s*X,R,F if n=="F" else B))
    for k,s in(("L",1),("R",-1)):m.joint("HubF"+k,(s*X,R,F))
    wheel(m,("WheelFL","WheelBL"),R,.21,.135,("star",5),lod,"alloy",.02)
    # Body as one shell along the car: cowl, sill, and the hump over the back wheels. The wheels cut into it from below.
    def arch(q):
        for a in(F,B):
            k=(R+.065)**2-(q-a)**2
            if k>0:yield R+k**.5
    zz=np.unique(np.r_[along(1.23,-1.20,b(46,20,10),1.3),[a+s*(R+.0651) for a in(F,B) for s in(-1,1)]])[::-1];wide=curve((1.23,.40),(1.1,.515),(.82,.585),(.40,.575),(-.3,.575),(-.82,.60),(-1.20,.56));top=curve((1.23,.50),(1.12,.66),(.98,.76),(.80,.83),(.62,.88));back=curve((-.12,.60),(-.30,.63),(-.82,.66),(-1.20,.60));cowl,rear,sill=[],[],[]
    for q in zz:
        w=wide(q);l=max([.20,*arch(q)])
        if q>=.60:h=top(q);k=min(l,h-.05);cowl.append(spline([(w*.985,k,q),(w,(k+h)/2,q),(w*.985,h-.07,q),(w*.90,h-.012,q),(w*.70,h+.012,q),(w*.35,h+.030,q),(0,h+.034,q)],b(16,9,6)))
        if q<=-.12:h=back(q);k=min(l,h-.05);rear.append(spline([(w*.985,k,q),(w,(k+h)/2,q),(w*.985,h-.06,q),(w*.90,h-.010,q),(w*.70,h,q),(0,h+.004,q)],b(14,8,5)))
    o=lambda r:np.array([(0,.45,p[0][2]) for p in r]);m.add(half(cowl,50,o(cowl)),"paint",twin=True);m.add(half(rear,50,o(rear)),"paint",twin=True)
    m.add(half([cowl[0],[(p[0],max(.20,min(p[1],.24)),1.22) for p in cowl[0]]],50,(0,.4,0)),"paint",twin=True);m.add(half([rear[-1],[(p[0],.24,-1.20) for p in rear[-1]]],50,(0,.4,0)),"paint",twin=True);m.add(half([rear[0],[(p[0],.24,rear[0][0][2]) for p in rear[0]]],50,(0,.4,-1)),"cream",twin=True);m.add(half([cowl[-1],[(p[0],.24,.60) for p in cowl[-1]]],50,(0,.4,2)),"plastic",twin=True)
    m.add(box((0,.225,.0),(1.14,.05,1.36),.015),"black");m.add(box((0,.256,.24),(1.06,.014,.74),.005),"rubber");m.add(box((.565,.235,.24),(.035,.085,.82),.015),"satin",twin=True)
    if near:
        for i in range(7):m.add(box((0,.265,.02+i*.075),(1.0,.006,.018),.002),"rubber")
        for a in(F,B):
            g=np.radians(np.linspace(-6,186,20));m.add(sheet([[(x,R+(R+.062)*np.sin(t),a+(R+.062)*np.cos(t)) for x in(.30,.575)] for t in g],60,(.4,2,a)),"well",twin=True)
    m.add(box((0,.225,0),(.96,.03,2.30),.01),"under")
    # Bumpers, lamps, badge and a grille in the cowl.
    t_([(-.50,.31,1.17),(-.42,.31,1.265),(0,.31,1.285),(.42,.31,1.265),(.50,.31,1.17)],.042,"rubber",twin=False,bend=b(20,10,5));t_([(-.54,.31,-1.16),(-.46,.31,-1.245),(.46,.31,-1.245),(.54,.31,-1.16)],.040,"rubber",twin=False,bend=b(18,9,5))
    i=len(m.parts);round_lamp(m,V(0,0,0),.062,lod)
    for p in m.parts[i:]:p[0]=p[0]@spin(y=16,x=-14).T+V(.34,.565,1.215);p[1]=p[1]@spin(y=16,x=-14).T
    if lod<2:
        for k in range(4):m.add(box((0,.43+k*.026,1.235-k*.001),(.30,.010,.02),.003),"black")
        m.add(moved(lathe([(0,.028),(.008,.028),(.011,.022),(.012,0)],20,"z"),(0,.60,1.18),spin(x=-40)),"chrome");number(m,(0,.44,-1.212),True,lod,wide=.34,high=.10);m.add(soft((.45,.56,1.155),(.05,.03,.04),b(4,2,1),2.6),"amber",twin=True)
    m.add(soft((.42,.50,-1.205),(.12,.055,.03),b(4,2,1),3.4),"tail",twin=True)
    # Bench, backrest, arm rails, and the cup shelf in front.
    m.add(box((0,.52,-.30),(1.04,.18,.44),.03),"cream")
    for x in(-.265,.265):m.add(soft((x,.70,-.28),(.51,.13,.50),b(6,2,1),4.2,spin=spin(x=-5)),"leather");m.add(moved(soft((0,.18,0),(.51,.34,.10),b(6,2,1),4),(x,.76,-.52),spin(x=-12)),"leather")
    t_([(.545,.62,-.56),(.55,.86,-.52),(.55,.87,-.30),(.545,.64,-.20)],.014,"satin",bend=b(16,8,4))
    m.add(loft([[(x,y,q) for y,q in((.62,.60),(.86,.60),(.90,.66),(.93,.70),(.90,.44),(.80,.42),(.64,.50))] for x in(-.50,.50)],True,True,30),"plastic")
    helm(m,(.27,.86,.27),42,lod,.165,stuff="soft",flat=False);t_([(.27,.86,.29),(.27,.60,.56)],.022,"soft",twin=False)
    if lod<2:
        m.add(slab(rect(-.10,-.032,.10,.032).buffer(.006,quad_segs=2),.004,.001,lambda q:np.stack([.27+q[:,0],.875+q[:,1],.405-q[:,2]],-1)),"dial",uv=lambda p:np.stack([.5-(p[:,0]-.27)/.22,.5+(p[:,1]-.875)/.075],-1))
        for x in(-.06,.06):m.add(lathe_at([(0,.040),(.006,.042),(.006,.035),(0,.034),(0,0)],(x-.10,.918,.60),b(20,9,5)),"black")
        pedals(m,.27,.26,.50)
    # The roof on four posts, with a pane in front.
    f=[(.53,.88,.68),(.51,1.35,.50),(.485,1.80,.33)];r_=[(.53,.62,-.62),(.52,1.20,-.70),(.485,1.80,-.76)];t_(f,.018,"satin",bend=b(9,4,3));t_(r_,.018,"satin",bend=b(9,4,3))
    c=np.array(rounded(-1,-1,1,1,.30).exterior.coords)[:-1];c=c if near else c[::2];row=lambda y,w,l:[(u*w,y,-.20+v*l) for u,v in c];m.add(loft([row(1.775,.60,.80),row(1.80,.635,.835),row(1.83,.63,.83),row(1.862,.55,.75),row(1.875,.30,.45)],True,True,50),"cream")
    if lod<2:
        y=np.linspace(.92,1.72,b(9,4,2));m.add(sheet([[(x,k,.665-(k-.92)*.385+.02) for x in np.linspace(-.49,.49,b(7,3,2))] for k in y],60,(0,1.2,-1)),"glass");t_([(-.49,1.32,.53),(.49,1.32,.53)],.007,"rubber",twin=False)
        m.add(box((0,1.735,.30),(.24,.06,.03),.01),"black");m.add(box((0,1.735,.283),(.21,.045,.004),.001),"mirror")
    # Rack at the back with two bags of clubs.
    t_([(-.40,.62,-1.02),(-.40,1.02,-.86),(.40,1.02,-.86),(.40,.62,-1.02)],.013,"satin",twin=False,bend=b(18,8,4));m.add(box((0,.665,-1.02),(.92,.02,.32),.008),"black")
    for x,s in((.22,"navy"),(-.22,"redpaint")):
        u=spin(x=9);n=b(20,9,6);g=lathe([(0,.0),(0,.115),(.03,.125),(.30,.120),(.62,.125),(.66,.135),(.70,.130),(.70,.115),(.66,0)],n,"y");m.add(moved(g,(x,.675,-1.03),u),s)
        if lod<2:
            m.add(moved(lathe([(.56,.128),(.56,.131),(.60,.131),(.60,.128)],n,"y",shut=True),(x,.675,-1.03),u),"white");m.add(moved(soft((0,.28,-.12),(.15,.26,.07),b(4,2,1),4),(x,.675,-1.03),u),s)
            for i in range(b(7,3,0)):
                a=i*2.4;q=V(.06*np.cos(a),0,.06*np.sin(a));h=.86+.07*np.sin(i*2.1);m.add(moved(tube([q+V(0,.62,0),q*1.25+V(0,h,0)],.0055,[5,3][lod]),(x,.675,-1.03),u),"satin");m.add(moved(soft(q*1.25+V(.012,h+.012,.02),(.035,.045,.085) if i%3 else (.085,.06,.10),2,3),(x,.675,-1.03),u),"chrome" if i%3 else "black")
    return m

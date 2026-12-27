from craft import *
def make(lod=0):
    # A small floatplane: one high wing on struts, a cabin for two in a row, and two floats to land on.
    m=Model("plane");near=lod==0;b=lambda a,c,d:[a,c,d][lod];t_=lambda p,r,s,j="Body",twin=True,n=(10,6,4),**k:m.add(tube(p,r,n[lod],**k),s,j,twin)
    # Fuselage: round at the engine, square with soft corners at the cabin, an edge on at the rudder.
    L0,L1=2.42,-4.30;zz=np.unique(np.r_[along(L0,L1,b(56,24,11),1.25),[1.30,1.299,-.60,-.601]])[::-1]
    w=curve((2.42,.34),(2.2,.43),(1.7,.47),(1.2,.49),(0,.50),(-.8,.46),(-2.0,.30),(-3.3,.14),(-4.3,.035));top=curve((2.42,1.86),(2.1,1.98),(1.6,2.06),(1.3,2.10),(.9,2.42),(.2,2.50),(-.7,2.46),(-1.3,2.24),(-2.4,2.05),(-4.3,1.96));low=curve((2.42,1.16),(2.1,1.06),(1.2,1.0),(-.6,1.03),(-2.0,1.30),(-4.3,1.74));sq=curve((2.42,1.0),(1.4,.62),(.3,.42),(-1.2,.45),(-4.3,.8))
    glassy=lambda q:-.60<q<1.30;belt=1.78;rows=[];pane=[]
    def ring(q,n):
        a,h,l,e=w(q),top(q),low(q),sq(q);u=np.linspace(-np.pi/2,np.pi/2,n);return [(a*np.abs(np.cos(t))**e*(1-.10*np.clip((y:=(h+l)/2+(h-l)/2*np.sign(np.sin(t))*np.abs(np.sin(t))**e)-1.8,0,1)),y,q) for t in u]
    rows=[ring(q,b(27,13,7)) for q in zz];o=np.array([(0,1.5,q) for q in zz])
    # The sides of the cabin are glass from the belt to under the wing.
    sk=half(rows,48,o);P,N,T=sk;c=P[T].mean(1)
    roof=lambda q:top(q)-.10;hole=(c[:,2]<1.30)&(c[:,2]>-1.0)&(c[:,1]>belt)&(c[:,1]<np.array([roof(q) for q in c[:,2]]))&(c[:,2]<1.30)&(c[:,0]>.05)
    hole|=(c[:,2]<1.30)&(c[:,2]>.86)&(c[:,1]>2.08);m.add((P,N,T[~hole]),"paint",twin=True);m.add((P,N,T[hole]),"glass" if lod<2 else "pane",twin=True)
    m.add(half(ends([rows[0]])[:2],60,(0,1.5,0)),"dark",twin=True)
    if lod<2:
        side=lambda y,q:next((p for p in [V(np.interp(y,[r[1] for r in ring(q,41)],[r[0] for r in ring(q,41)]),y,q)]));bar=lambda pts,r=.017,s="paint":t_([side(y,q)+V(.002,0,0) for y,q in pts],r,s)
        bar([(belt,q) for q in np.linspace(1.30,-1.0,b(22,9,4))],.016,"black")
        for q in(.80,.10,-.55):bar([(y,q-(y-belt)*.05) for y in np.linspace(belt,roof(q),5)])
        bar([(belt+(top(1.02)-belt)*f*.98,1.30-.42*f) for f in np.linspace(0,1,7)]);t_([(0,2.10,1.30),(0,2.40,.92)],.014,"paint",twin=False)
        # A door line, a handle, a step, and a stripe that runs back to the tail.
        if near:
            for q in(.80,.10):bar([(y,q) for y in np.linspace(1.10,belt,6)],.0035,"black")
            bar([(1.10,q) for q in np.linspace(.10,.80,6)],.0035,"black");m.add(soft(side(1.66,.22)+V(.012,0,0),(.02,.03,.12),3,4),"chrome",twin=True)
        for y0,y1,h,s in((1.50,1.80,.060,"white"),(1.41,1.745,.016,"white")):
            q=np.linspace(2.20,-3.6,b(40,16,6));f=lambda k:y0+(y1-y0)*np.clip((1.0-k)/4.6,0,1)**1.2;g=lambda k:h*(1-.55*np.clip((-k)/3.6,0,1));m.add(sheet([[side(f(k)-g(k),k)+V(.004,0,0),side(f(k),k)+V(.005,0,0),side(f(k)+g(k),k)+V(.004,0,0)] for k in q],60,np.array([(0,1.6,k) for k in q])),s,twin=True)
    # The cowl: lips round two air holes, cylinders that look out, a spinner and two blades.
    for x in(.19,):
        m.add(moved(lathe([(-.05,.0),(.0,.105)],b(22,10,6),"z"),(x,1.60,2.425)),"well",twin=True);t_([(x+.115*np.cos(a),1.60+.115*np.sin(a),2.43) for a in np.linspace(0,2*np.pi,b(25,11,7))[:-1]],.02,"paint",shut=True)
    if lod<2:
        for i,q in enumerate((2.02,1.70)):fins(m,(.50,1.40,q),(.16,.16,.22),7,"dark",spin(z=90),lod,twin=True);t_([(.52,1.30,q),(.46,1.14,q-.04),(.36,1.02,q-.16)],.022,"iron")
        t_([(.36,1.02,1.5),(.36,1.0,1.1),(.38,.92,.95)],.035,"iron");m.add(moved(lathe([(-.05,.0),(.03,.055),(.05,.055),(.05,0)],b(16,8,4),"z"),(0,1.18,2.43)),"head")
    P0=(0,1.55,2.60);m.joint("Propeller",P0);m.add(moved(lathe([(-.16,.0),(-.16,.15),(-.02,.145),(.10,.095),(.18,.035),(.20,0)],b(28,12,7),"z"),P0),"chrome","Propeller")
    for s in(0,180):
        k=np.linspace(0,1,b(12,6,3));bl=[]
        for f in k:
            r=.10+.86*f;ch=.07+.065*np.sin(np.pi*min(1,f*1.15+.08))**.8*(1-.55*f**6);a=np.radians(62-46*f**.6);t=.030*(1-.8*f)+.004;bl.append([(u*np.cos(a)*ch-v*np.sin(a)*t,r,-(u*np.sin(a)*ch+v*np.cos(a)*t)) for u,v in((-1,0),(-.4,.7),(.4,.6),(1,0),(.4,-.35),(-.4,-.35))])
        m.add(moved(loft(bl,True,True,50),P0,spin(z=s)),"dark","Propeller");n=len(bl)*3//4
        if lod<2:m.add(moved(loft([[V(*p)*(1.03,1,1.10) for p in r] for r in bl[-2:]],True,True,50),P0,spin(z=s)),"yellow","Propeller")
    # Wing, struts, ailerons and flaps as cut lines, lamps at the tips.
    def foil(n):u=(1-np.cos(np.linspace(0,np.pi,n)))/2;up=lambda k:.30*(.2969*k**.5-.126*k-.3516*k*k+.2843*k**3-.1036*k**4)*2.0+.055*4*k*(1-k)*.5;dn=lambda k:-.30*(.2969*k**.5-.126*k-.3516*k*k+.2843*k**3-.1036*k**4)*.75+.055*4*k*(1-k)*.5;return [(k,up(k)) for k in u]+[(k,dn(k)) for k in u[::-1][1:-1]]
    WL="WingL";m.joint(WL,(.30,2.5,.30));m.joint("WingR",(-.30,2.5,.30));sec=foil(b(17,9,5));chord=1.50;X=[0,.5,2.4,3.8,4.35,4.62,4.74];C=[1,1,1,.93,.80,.58,.30];Y=lambda x:2.50+.028*x
    if lod==2:X=[0,3.8,4.62,4.74]
    wing=[[(x,Y(x)+v*chord*c_*(.95 if x<4.3 else .8),1.05-(1-c_)*.35*chord-k*chord*c_) for k,v in sec] for x,c_ in zip(X,C if lod<2 else [1,.93,.58,.30])];g=sheet(wing,46,(2.2,2.53,.4),True);m.add(g,"paint",WL,twin=True);m.add(sheet([[wing[-1][i] for i in range(len(sec))],[np.mean(wing[-1],0)]*len(sec)],60,(4,2.6,.3),True),"paint",WL,twin=True)
    if near:
        up=lambda x,k:V(x,Y(x)+np.interp(k,[p[0] for p in sec[:17]],[p[1] for p in sec[:17]])*chord*.95+.002,1.05-k*chord)
        for x0,x1 in((.62,2.35),(2.42,3.95)):t_([up(x,.76) for x in np.linspace(x0,x1,9)],.004,"black",WL);
        for x in(.62,2.38,3.95):t_([up(x,k) for k in np.linspace(.76,.98,4)],.004,"black",WL)
        for x in np.linspace(.8,3.9,12):t_([up(x,k)-V(0,.0012,0) for k in np.linspace(.03,.74,12)],.0022,"paint",WL,n=(5,3,3))
    # Every strut begins inside the body and ends inside the wing.
    def flank(y,q,deep=.03):p=ring(q,41);return V(np.interp(y,[k[1] for k in p],[k[0] for k in p])-deep,y,q)
    under=lambda x,z:V(x,Y(x)+np.interp((1.05-z)/chord,[k for k,_ in foil(33)[33:]][::-1],[v for _,v in foil(33)[33:]][::-1])*chord*.95+.012,z)
    for zq,z0 in((.72,.62),(-.12,-.10)):
        a,e=flank(1.24,z0),under(2.55,zq);t_([a,e],.026,"white",WL,flat=2.0)
        if lod<2:m.add(soft(e-V(.02,.008,0),(.09,.022,.075),b(5,3,1),2.4),"white",WL,twin=True);m.add(soft(a+V(.022,.01,0),(.035,.05,.075),b(5,3,1),2.4),"white",twin=True)
    if lod<2:t_([(1.50,1.86,.66),(1.50,1.88,-.11)],.012,"white",WL);t_([(1.52,1.87,.66),(1.60,2.50,.62)],.012,"white",WL)
    m.add(soft((4.66,Y(4.6)+.035,.62),(.10,.05,.14),b(3,1,1),2.4),"head",WL,twin=True)
    # Tail: a fin that grows out of the back, a rudder, and planes with rounded ends.
    def plate(o,t,place,stuff,twin=False):m.add(slab(Polygon(o).buffer(-.05).buffer(.05,quad_segs=b(3,2,1)),t,min(.012,t*.45),place),stuff,twin=twin)
    up_=lambda q:np.stack([q[:,2]-.03,q[:,1],q[:,0]],-1);plate([(-2.55,2.00),(-3.45,2.42),(-3.72,3.02),(-4.06,3.06),(-4.08,1.85),(-3.0,1.90)],.06,up_,"paint");plate([(-4.10,3.04),(-4.40,2.95),(-4.62,2.40),(-4.55,1.72),(-4.10,1.68)],.06,up_,"white")
    flat=lambda q:np.stack([q[:,0],2.02+q[:,2],q[:,1]],-1);plate([(.02,-3.05),(.55,-3.18),(1.45,-3.62),(1.50,-3.86),(.04,-3.86)],.05,flat,"paint",True);plate([(.05,-3.89),(1.50,-3.89),(1.40,-4.18),(.70,-4.34),(.12,-4.22)],.05,flat,"white",True)
    if lod<2:t_([(1.0,2.02,-3.75),(.03,2.72,-3.85)],.007,"satin");t_([(1.0,2.0,-3.72),(.08,1.72,-3.72)],.010,"satin")
    m.add(soft((0,3.10,-3.98),(.05,.07,.10),b(3,1,1),2.4),"tail")
    # Floats: a step halfway, a keel, a small rudder behind; and the struts that carry the plane.
    FX=1.02;fz=along(2.35,-2.70,b(40,18,8),1.4);fb=curve((2.35,.04),(2.15,.17),(1.6,.30),(.8,.34),(-.4,.34),(-1.6,.24),(-2.70,.06));ft=curve((2.35,.34),(1.8,.36),(0,.34),(-2.70,.30));fk=lambda q:np.interp(q,[-2.70,-.52,-.50,.6,1.5,2.0,2.35],[.12,-.12,-.26,-.27,-.18,.02,.28]);R_=[]
    for q in np.unique(np.r_[fz,[-.50,-.52]])[::-1]:
        a,h,k=fb(q),ft(q),fk(q);c_=k+(h-k)*.42;R_.append([(FX+s*x,y,q) for s,x,y in((1,0,k),(1,a*.5,k+(c_-k)*.46),(1,a*.93,c_),(1,a,c_+.03),(1,a*.96,(c_+h)/2+.02),(1,a*.70,h-.03),(1,0,h),(-1,a*.70,h-.03),(-1,a*.96,(c_+h)/2+.02),(-1,a,c_+.03),(-1,a*.93,c_),(-1,a*.5,k+(c_-k)*.46))])
    # The paint below the water line ends on the edge of the hull, not somewhere in the middle of a panel.
    o=np.array([(FX,.08,r[0][2]) for r in R_])
    for part,s in(([r[9:]+r[:4] for r in R_],"navy"),([r[3:10] for r in R_],"white")):m.add(sheet(part,34,o),s,twin=True)
    m.add(sheet([R_[0],[np.mean(R_[0],0)]*12],60,(FX,.2,2.2),True),"white",twin=True);m.add(sheet([R_[-1],[np.mean(R_[-1],0)]*12],60,(FX,.2,-2.6),True),"white",twin=True)
    for z0,z1 in((1.25,1.15),(-.62,-.45)):t_([flank(1.16,z1,.05),(FX,.31,z0)],.030,"white",flat=1.9);t_([(-FX,.31,z0),(FX,.31,z0)],.022,"white",twin=False,flat=1.7)
    if lod<2:
        t_([flank(1.18,1.13,.03),(FX,.31,-.30)],.010,"satin")
        for q in(1.9,-1.9):m.add(box((FX,ft(q)+.03,q),(.05,.05,.12),.012),"chrome",twin=True)
        m.add(box((FX,.20,-2.70),(.05,.13,.10),.010),"satin",twin=True);t_([(FX,.30,-2.735),(FX,-.02,-2.735)],.014,"satin");m.add(box((FX,.07,-2.80),(.022,.30,.15),.006),"white",twin=True);m.add(box((FX,.355,.35),(.34,.012,1.5),.004),"grip",twin=True);t_([(.78,.62,.62),(.95,.62,.62)],.014,"satin");t_([(.50,1.14,.62),(.78,.62,.62)],.012,"satin")
    # Wheels for a runway: a small one under each bow, a bigger one behind each step, on legs that come out of the float.
    for z,y,r,h in((1.72,-.265,.125,.02),(-.72,-.215,.175,-.02)):
        wheel_=lathe([(-.055,r*.55),(-.06,r*.86),(-.035,r),(.035,r),(.06,r*.86),(.055,r*.55)],b(24,12,7),"x");m.add(moved(wheel_,(FX,y,z)),"tyre",twin=True);m.add(moved(lathe([(-.045,0),(-.045,r*.56),(.045,r*.56),(.045,0)],b(16,8,5),"x"),(FX,y,z)),"alloy",twin=True)
        if lod<2:
            for e in(-.085,.085):t_([(FX+e,y,z),(FX+e,y+r*.7,z+.05),(FX+e*.8,h+.03,z+.09)],.016,"satin")
            t_([(FX-.095,y,z),(FX+.095,y,z)],.014,"satin")
    # Inside: two seats, one behind the other, a panel and the yoke.
    if lod<2:
        m.add(box((0,1.12,.15),(.80,.03,1.9),.004),"carpet");seat(m,(0,1.46,.20),lod,"tan",wide=.46,back=.58,twin=False,low=.06);seat(m,(0,1.46,-.52),lod,"tan",wide=.46,back=.58,twin=False,low=.06) if near else None
        m.add(box((0,1.72,1.12),(.86,.36,.10),.03),"soft");m.add(slab(rect(-.30,-.11,.30,.11).buffer(.012,quad_segs=2),.006,.002,lambda q:np.stack([q[:,0],1.77+q[:,1],1.068-q[:,2]],-1)),"dial",uv=lambda p:np.stack([.5-p[:,0]/.62,.5+(p[:,1]-1.77)/.25],-1))
    J=("Steer",);m.joint("Steer",(0,1.62,.80));t_([(-.15,.075,0),(-.135,-.02,0),(0,-.045,0),(.135,-.02,0),(.15,.075,0)],.015,"soft",J,False,bend=b(14,7,4));t_([(0,-.04,0),(0,-.03,.28)],.018,"satin",J,False)
    return m

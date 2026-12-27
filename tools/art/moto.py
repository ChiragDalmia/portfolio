from craft import *
from closed import *
def make(lod=0):
    # A bare street bike: frame of tubes, one big tank, and nothing hidden.
    m=Model("moto");near=lod==0;R=.315;F,B=.72,-.70;t_=lambda p,r,s,j="Body",twin=True,n=(10,6,4),**k:m.add(tube(p,r,n[lod],**k),s,j,twin);b=lambda a,c,d:[a,c,d][lod]
    rake=.44;head=V(0,.88,.40);d=V(0,-np.cos(rake),np.sin(rake));foot=lambda k:head+d*k  # The fork leans as much as the front wheel is ahead of it.
    m.joint("Fork",head);m.joint("WheelF",(0,R,F),1);m.joint("WheelB",(0,R,B))
    for n,z,w in(("WheelF",F,.12),("WheelB",B,.18)):
        bikewheel(m,n,R,w,.222,("fan",5),lod)
        if near:
            for s in(1,) if n=="WheelB" else(1,-1):
                m.add(lathe([(s*.062,.075),(s*.062,.150),(s*.067,.150),(s*.067,.075)],36,shut=True),"disc",(n,))
                for k in range(5):a=k*2*np.pi/5;m.add(box((s*.064,.055*np.cos(a),.055*np.sin(a)),(.006,.05,.03),.002,spin(x=np.degrees(a))),"dark",(n,))
    # The fork: bright upper legs, dark sliders, two clamps, a mudguard and the brakes.
    ax=V(0,R,F);top=ax-d*(ax[1]-1.0)/d[1];side=V(.098,0,0);leg=lambda k:ax-d*k
    t_([side+leg(.0),side+leg(.30)],.030,"dark","Fork");t_([side+leg(.28),side+leg(.70)],.021,"chrome" if near else "satin","Fork");t_([ax-V(.11,0,0),ax+V(.11,0,0)],.014,"satin","Fork",False)
    for k in(.52,.67):q=leg(k);m.add(box(q-V(0,0,.028),(.27,.035,.075),.012,spin(x=-np.degrees(rake))),"satin","Fork")
    if near:
        m.add(moved(caliper_at(.26),ax+V(.070,.0,-.0),size=.55),"brake","Fork",True)
        t_([side+leg(.05)+V(-.02,.03,-.04),side+leg(.40)+V(-.03,0,-.04),V(.05,.98,.40)],.005,"rubber","Fork",bend=9)
    a=np.radians(np.linspace(28,152,b(17,8,4)));g=lambda u:[(x,R+(R+.028-.02*(abs(x)/.06)**2)*np.sin(u),F+(R+.028-.02*(abs(x)/.06)**2)*np.cos(u)) for x in np.linspace(-.066,.066,b(9,5,3))];m.add(sheet([g(u) for u in a],50,ax),"paint","Fork")
    if lod<2:t_([(.066,R+R*.98,F-.02),(.085,R+.23,F-.03)],.008,"dark","Fork")
    # Bars, grips, levers, mirrors, dials and the lamp.
    t_([(-.36,1.075,.245),(-.20,1.09,.325),(-.09,1.045,.345),(.09,1.045,.345),(.20,1.09,.325),(.36,1.075,.245)],.0125,"dark","Fork",False,bend=b(24,10,6));grips(m,(.245,1.088,.300),(.37,1.073,.240),.0185,"Fork",lod)
    if lod<2:
        t_([(.23,1.075,.335),(.30,1.062,.335),(.375,1.05,.295)],.006,"satin","Fork",flat=.7);m.add(soft((.215,1.09,.32),(.05,.035,.045),b(3,1,1)),"black","Fork",True);t_([(.20,1.09,.33),(.27,1.17,.33),(.30,1.215,.31)],.006,"dark","Fork",bend=7)
        m.add(moved(soft((0,0,0),(.15,.088,.045),b(5,3,1),2.8),(.325,1.235,.305),spin(y=-6)),"black","Fork",True);m.add(moved(slab(rounded(-.062,-.033,.062,.033,.03),.003,.001,lambda q:np.stack([-q[:,0],q[:,1],-.0235-q[:,2]],-1)),(.325,1.235,.305),spin(y=-6)),"mirror","Fork",True)
        t_([(.09,.93,.44),(.17,.93,.44)],.007,"dark","Fork");m.add(soft((.19,.93,.445),(.05,.034,.055),b(4,2,1),2.6),"amber","Fork",True)
        m.add(soft((0,1.09,.44),(.17,.10,.05),b(5,2,1),4,spin=spin(x=-42)),"black","Fork");m.add(moved(slab(rect(-.07,-.035,.07,.035).buffer(.006,quad_segs=2),.001,0,lambda q:np.stack([-q[:,0],q[:,1],-q[:,2]],-1),back=False),(0,1.108,.421),spin(x=48)),"dial","Fork",uv=lambda p:np.stack([.5-p[:,0]/.16,.5+(p[:,1]-1.108)/.07],-1))
    i=len(m.parts);m.add(lathe([(-.10,.0),(-.10,.05),(-.05,.088),(.01,.098),(.03,.098),(.03,.090)],b(30,12,8),"z"),"black" if lod<2 else "head");round_lamp(m,V(0,0,.0),.092,lod);
    for p in m.parts[i:]:p[0]=p[0]+V(0,.95,.545);p[4]="Fork";p[5]=False
    # Frame: a trellis on each side, the engine hung from it.
    A,Bq,C,D=V(.045,.90,.33),V(.13,.80,.02),V(.14,.60,-.24),V(.12,.70,.24)
    for p in([A,Bq,C],[V(.045,.78,.36),D,V(.14,.60,.02),C],[A,D],[D,Bq],[Bq,V(.14,.60,.02)],[C,V(.13,.42,-.27)],[C+V(0,.05,0),V(.10,.78,-.45),V(.085,.86,-.78)],[C,V(.10,.72,-.45),V(.085,.84,-.74)]):t_(p,.0155,"satin")
    t_([V(0,.99,.355),V(0,.74,.445)],.032,"satin",twin=False)
    # Swing arm, chain, shock.
    m.add(loft([[(x,y,z) for x,y in((x0-.015,y0-h),(x0+.015,y0-h),(x0+.015,y0+h),(x0-.015,y0+h))] for x0,y0,z,h in((.115,.43,-.24,.045),(.125,.40,-.45,.036),(.125,R+.01,B-.04,.028))],True,True,30),"satin",twin=True);t_([(-.14,R,B),(.14,R,B)],.014,"dark",twin=False)
    t_([(0,.44,-.38),(0,.70,-.34)],.026,"dark",twin=False)
    if near:
        q=[V(.040*np.cos(u),.47+u*.0062,-.373+.040*np.sin(u)) for u in np.linspace(0,10*np.pi,70)];t_(q,.007,"orange",twin=False,n=(5,4,3))
    u=np.radians(np.linspace(90,270,9));v=np.radians(np.linspace(-90,90,7));loop=[V(-.098,R+.080*np.sin(a),B+.080*np.cos(a)) for a in u]+[V(-.098,.43+.036*np.sin(a),-.20+.036*np.cos(a)) for a in v]
    if lod<2:m.add(tube(loop,.008,[4,3][lod],True,flat=.6),"iron")
    # The engine: cases, a cylinder with fins, covers, the pipes that bend out of it and the silencer.
    m.add(soft((0,.42,-.02),(.30,.27,.46),b(6,3,2),4.5),"dark");m.add(soft((0,.34,.02),(.22,.18,.36),b(4,2,1),4),"satin")
    fins(m,(0,.61,.10),(.24,.20,.22),7,"dark",spin(x=24),lod);m.add(moved(box((0,.13,0),(.22,.07,.20),.02),(0,.61,.10),spin(x=24)),"satin")
    if lod<2:
        for s in(1,-1):m.add(moved(lathe([(0,.0),(0,.105),(.018,.100),(.030,.075),(.033,.0)],b(26,12,8)),(s*.148,.42,-.03 if s>0 else .06),None if s>0 else spin(y=180)),"satin")
        for x in(.05,):t_([(x,.60,.22),(x,.55,.33),(x*1.1,.38,.345),(x*1.2,.245,.24),(x*1.3,.205,.02),(-.10,.205,-.16)],.021,"iron",bend=b(18,8,4),n=(12,7,4))
    t_([(-.10,.205,-.16),(-.155,.25,-.36),(-.165,.33,-.50)],.022,"iron",twin=False,bend=b(8,4,3));t_([(-.165,.31,-.46),(-.17,.35,-.56),(-.185,.50,-.90)],.049,"satin",twin=False,n=(18,9,5))
    if near:q=unit(V(-.015,.15,-.34));o=V(-.185,.50,-.90);t_([o,o+q*.02],.036,"well",twin=False,n=(16,8,5));t_([V(-.165,.33,-.50),V(-.168,.348,-.535)],.052,"dark",twin=False,n=(18,8,5));t_([V(-.183,.483,-.862),o+q*.006],.0515,"dark",twin=False,n=(18,8,5))
    # The tank swells over the knees and narrows to the seat.
    z=along(.36,-.17,b(26,12,7));w=curve((.36,.075),(.28,.128),(.12,.158),(-.05,.130),(-.17,.088));h=curve((.36,.955),(.26,1.025),(.12,1.045),(-.04,1.0),(-.17,.905));lo=curve((.36,.88),(.1,.82),(-.17,.83));k=b(22,10,6);rows=[]
    for i,zz in enumerate(z):
        e=min(1,(1-abs(i/(len(z)-1)*2-1))*3.2)**.5;a=np.linspace(-np.pi/2,np.pi/2,k);c_=(h(zz)+lo(zz))/2;v=(h(zz)-lo(zz))/2;rows.append([(w(zz)*np.cos(q)**.62*(.25+.75*e),c_+v*np.sin(q)*(.35+.65*e),zz) for q in a])
    o=np.array([(0,.92,q) for q in z]);m.add(half(rows,60,o),"paint",twin=True)
    if near:m.add(lathe_at([(0,.040),(.010,.040),(.014,.034),(.015,0)],(0,1.040,.13),24),"chrome");m.add(tube([(0,h(q)+.002,q) for q in np.linspace(.09,-.12,9)],.006,6,flat=.5),"black");m.add(tube([(0,h(q)+.002,q) for q in np.linspace(.30,.18,6)],.006,6,flat=.5),"black")
    # Seat and tail.
    sh=curve((-.12,.885),(-.26,.865),(-.42,.875),(-.52,.935),(-.80,.985));sw=curve((-.12,.075),(-.26,.125),(-.42,.135),(-.6,.105),(-.80,.070));zz=along(-.12,-.80,b(24,10,6));k=b(14,7,5)
    m.add(half(ends([[((sw(q)*np.sin(a)**.6),sh(q)-.055+.055*np.cos(a),q) for a in np.linspace(0,np.pi/2,k)]+[(sw(q)*.98,sh(q)-.075,q)] for q in zz]),60,np.array([(0,.80,q) for q in zz])),"leather",twin=True)
    zz=along(-.20,-.88,b(16,8,5));m.add(half(ends([[(sw(max(q,-.80))*1.02,sh(max(q,-.80))-.07,q),(sw(max(q,-.80))*1.0,sh(max(q,-.80))-.115,q),(sw(max(q,-.80))*.6,sh(max(q,-.80))-.150,q),(0,sh(max(q,-.80))-.155,q)] for q in zz]),50,np.array([(0,.86,q) for q in zz])),"paint",twin=True)
    m.add(soft((0,.945,-.855),(.14,.07,.09),b(5,2,1),3.2),"paint");m.add(soft((0,.935,-.895),(.115,.040,.03),b(4,2,1),3),"tail")
    if lod<2:
        # A hanger for the plate and the back lights, and guards for the knees of the frame.
        t_([(0,.90,-.84),(0,.76,-.96),(0,.68,-1.0)],.016,"black",twin=False,flat=1.6,bend=6);number(m,(0,.69,-1.018),True,lod,wide=.22,high=.13,lean=-12);t_([(.02,.80,-.93),(.12,.80,-.93)],.007,"black");m.add(soft((.14,.80,-.935),(.05,.034,.055),b(4,2,1),2.6),"amber",twin=True)
        m.add(loft([[(x,y,z_) for y,z_ in((.80,-.14),(.63,-.10),(.60,-.26),(.74,-.36))] for x in(.128,.140)],True,True,30),"paint",twin=True)
        t_([(.13,.385,-.20),(.24,.375,-.215)],.011,"rubber");t_([(.12,.50,-.42),(.20,.52,-.47)],.009,"rubber");t_([(.15,.385,-.20),(.165,.36,-.05)],.008,"satin")
        m.add(box((.10,.40,-.27),(.02,.16,.10),.01),"satin",twin=True);t_([(.10,.30,-.12),(.16,.14,.10)],.012,"dark",twin=False)
    if lod<2:
        a=np.radians(np.linspace(60,150,b(10,5,3)));m.add(sheet([[(x,R+(R+.03)*np.sin(u),B+(R+.03)*np.cos(u)) for x in np.linspace(-.075,.075,b(5,3,2))] for u in a],50,(0,R,B)),"black")
    return m

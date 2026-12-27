from craft import *
def make(lod=0):
    # A small bike for tricks: a frame of three thick tubes, high bars and fat tyres.
    m=Model("bmx");near=lod==0;R=.255;F,B=.50,-.44;b=lambda a,c,d:[a,c,d][lod];t_=lambda p,r,s,j="Body",twin=False,n=(12,6,4),**k:m.add(tube(p,r,n[lod],**k),s,j,twin)
    rake=.29;d=V(0,-np.cos(rake),np.sin(rake));ax=V(0,R,F);leg=lambda k:ax+V(0,0,-.03)-d*k;head=leg(.42);crank=V(0,.29,-.075)
    m.joint("Fork",head);m.joint("WheelF",(0,R,F),1);m.joint("WheelB",(0,R,B));m.joint("Crank",crank);m.joint("Stand",(.062,.20,-.24))
    for n in("WheelF","WheelB"):
        bikewheel(m,n,R,.054,.205,("none",0),lod,"satin",.0,"tan");m.parts=[p for p in m.parts if not(p[4]==(n,) and p[3]=="iron")];wire(m,R,.200,n,lod,36,.024,.030);m.add(lathe([(-.045,.010),(-.034,.012),(-.034,.026),(-.026,.026),(-.020,.016),(.020,.016),(.026,.026),(.034,.026),(.034,.012),(.045,.010)],b(16,8,5)),"dark",(n,))
        z=F if n=="WheelF" else B;j="Fork" if n=="WheelF" else "Body";t_([(-.075,R,z),(.075,R,z)],.007,"chrome",j)
    # Fork, headset, stem and bars.
    for s in(-1,1):t_([ax+V(s*.058,0,0),ax+V(s*.055,.10,-.045),leg(.29)+V(s*.045,0,0)],[.012,.017,.017],"satin","Fork",bend=b(9,4,3))
    t_([leg(.29)+V(-.06,0,0),leg(.29)+V(.06,0,0)],.019,"satin","Fork");t_([leg(.28),leg(.54)],.017,"dark","Fork");t_([leg(.32),leg(.45)],.025,"paint")
    if lod<2:t_([leg(.315),leg(.330)],.029,"chrome");t_([leg(.445),leg(.462)],.029,"chrome")
    st=leg(.50);m.add(box(st+V(0,0,.028),(.052,.045,.085),.008,spin(x=-16)),"dark","Fork");c=st+V(0,.004,.055);up=V(0,.225,-.018)
    t_([c+V(-.06,0,0),c+V(.06,0,0)],.0125,"chrome","Fork");t_([c+V(.05,0,0),c+V(.075,.012,0),c+up+V(.155,-.02,0),c+up+V(.185,0,0),c+up+V(.35,.022,-.055)],.0125,"chrome","Fork",True,bend=b(18,8,5));t_([c+up*.72+V(-.128,0,0),c+up*.72+V(.128,0,0)],.010,"chrome","Fork")
    grips(m,c+up+V(.245,.009,-.026),c+up+V(.355,.0225,-.056),.0165,"Fork",lod)
    if near:
        for k in np.linspace(0,1,9):o=c+up+V(.25+.10*k,.0095+.013*k,-.0275-.027*k);m.add(moved(lathe([(-.002,.0165),(0,.0185),(.002,.0165)],12),o),"grip","Fork",True)
        t_([c+up+V(-.21,.004,-.004),c+up+V(-.24,-.02,.03),c+up+V(-.31,-.012,.012)],.005,"satin","Fork",bend=7);t_([c+up+V(-.21,-.01,.01),c+V(-.10,.05,.09),leg(.40)+V(-.02,.05,.06),(-.03,.60,.05),(-.02,.56,-.22),(-.02,.44,-.36)],.004,"rubber",bend=22,n=(6,4,3))
    # Frame. The seat stays and chain stays run in pairs to the back axle.
    top=leg(.43);low=leg(.34);seat_=V(0,.565,-.185)
    t_([top,seat_],.0185,"paint");t_([low,V(0,.40,.13),crank],.0215,"paint",bend=b(9,4,3));t_([crank,seat_+V(0,.04,-.012)],.018,"paint")
    for s in(-1,1):
        t_([V(s*.03,.29,-.10),V(s*.052,R+.012,B+.13),V(s*.062,R,B)],.0105,"paint",bend=b(9,4,3));t_([seat_+V(s*.018,-.03,-.01),V(s*.050,.42,-.31),V(s*.062,R,B)],.0095,"paint",bend=b(9,4,3))
        if lod<2:m.add(box((s*.062,R,B-.004),(.007,.045,.05),.003),"paint")
    # It leans on this when nobody holds it.
    t_([(.062,.20,-.24),(.115,.10,-.235),(.172,.034,-.23),(.198,.030,-.228)],.0075,"satin","Stand",bend=b(9,4,3))
    # Post and saddle.
    sp=seat_+V(0,.135,-.040);t_([seat_,sp],.0125,"chrome");
    if near:t_([seat_+V(0,.035,-.010),seat_+V(0,.055,-.016)],.022,"dark")
    w=curve((.11,.018),(.04,.030),(-.05,.062),(-.11,.070),(-.135,.050));z=along(.11,-.135,b(22,9,5));k=b(12,6,4);m.add(half(ends([[(w(q)*np.sin(a)**.7,.022*np.cos(a)+.018*(q/.13)**2,q) for a in np.linspace(0,np.pi*.62,k)]+[(w(q)*.86,-.030+.018*(q/.13)**2,q),(0,-.022,q)] for q in z]),50,np.array([(0,-.01,q) for q in z])),"leather",twin=True)
    for p in m.parts[-1:]:p[0]=p[0]@spin(x=9).T+sp+V(0,.035,.02)
    # Cranks, sprocket, pedals and chain.
    J="Crank";t_([crank+V(-.055,0,0),crank+V(.055,0,0)],.012,"satin",J)
    for s in(-1,1):
        e=crank+V(s*.072,0,s*.170);t_([crank+V(s*.055,0,0),crank+V(s*.064,0,s*.06),e],[.015,.011,.011],"satin",J,flat=.7);m.add(box(e+V(s*.058,0,0),(.095,.018,.092),.005),"dark",J)
        if near:
            for q in(-.036,.036):m.add(box(e+V(s*.058,.011,q),(.090,.006,.012),.002),"dark",J)
            t_([e,e+V(s*.10,0,0)],.006,"chrome",J)
    n=b(25,12,8);m.add(moved(lathe([(-.003,.020),(-.003,.058),(.003,.058),(.003,.020)],b(50,16,8),shut=True),crank+V(-.045,0,0)),"dark",J)
    if near:
        for i in range(5):a=i*2*np.pi/5;m.add(moved(box((0,.040*np.cos(a),.040*np.sin(a)),(.008,.024,.016),.004,spin(x=np.degrees(a))),crank+V(-.045,0,0)),"satin",J)
        for i in range(n):a=i*2*np.pi/n;m.add(moved(box((0,.0605*np.cos(a),.0605*np.sin(a)),(.003,.007,.006),.001,spin(x=np.degrees(a))),crank+V(-.045,0,0)),"dark",J)
    if lod<2:
        u=np.radians(np.linspace(-90,90,9));v=np.radians(np.linspace(90,270,7));t_([crank+V(-.045,.061*np.sin(a),.061*np.cos(a)) for a in u]+[V(-.045,R+.024*np.sin(a),B+.024*np.cos(a)) for a in v],.0042,"iron",shut=True,n=(5,3,3),flat=.8)
        m.add(soft((0,.47,-.285),(.05,.034,.022),b(4,2,1),3),"red");m.add(soft((0,.47,-.283),(.036,.022,.02),2,3),"tail")
    # Pegs for tricks on both axles, and a number board on the bars.
    t_([(.075,R,F),(.165,R,F)],.018,"satin","Fork",True);t_([(.075,R,B),(.165,R,B)],.018,"satin",twin=True)
    if lod<2:m.add(moved(slab(rounded(-.095,-.085,.095,.085,.03),.006,.002,lambda q:np.stack([q[:,0],q[:,1],q[:,2]],-1)),c+up*.62+V(0,.0,.016),spin(x=-6)),"white","Fork");m.add(moved(soft((0,0,0),(.05,.04,.035),3,3),c+up*.72+V(.09,.03,.02)),"head","Fork")
    return m

"""Cars without a roof: the same pressed body, with a tub cut into the top of it."""
from closed import *

class Open:
    """tub: the outline of the opening, seen from above, one side of it. doors: where each door starts and ends, as points on the body from its sill up to the tub; none for a car one climbs into."""
    def __init__(s,c,m,lod,hood,tub,nose,tail,doors=None,cowl=None,lid=None,front={},rear={},extra={},skirt=None,deep=.44,taper=.94,lining="soft",sills="black",fuel=None,edge="rubber"):
        s.c,s.m,s.lod,s.doors=c,m,lod,doors;near=lod==0;p=c.panel;j=lambda l:" ".join(l)
        if near:c.flow()
        h0,h1,z0,zf,bow=hood;c.line("hoodside","top",[(h0-.01,z0-.06),(h0,z0+.2),(h0*.6+h1*.4,(z0+zf)/2),(h1+.01,zf-.12),(h1,zf-bow+.02)]);c.line("hoodfront","top",[(x,zf-bow*(x/h1)**2) for x in(-.05,.2,.4,h1,h1+.10)]);c.line("cowl","top",cowl or [(-.05,z0),(h0*.6,z0-.015),(h0+.02,z0-.05)])
        q=[tuple(v) for v in tub];c.line("tub","top",q+[(-x,z) for x,z in q[::-1]],loop=True,r=.03)
        if doors:
            for i,d in enumerate(doors):c.line(f"door{i}",(1,.8,0),d)
        c.line("sill","side",[(c.axles[0]-.05,c.sill+.065),(c.axles[1]+.05,c.sill+.075)],bend=False);c.line("noseside","side",nose);c.line("tailside",(1,0,-1),tail)
        for n,(view,q,k) in {**front,**rear,**extra}.items():k=dict(k);c.line(n,view,Closed.tuck(s,view,q,k.pop("round",.2 if n in rear else .5)) if n not in extra else q,**{"loop":True,"r":.008,**k})
        F,B=j(front),j(rear);E="";fuel_="fuel" if fuel else ""
        if fuel:z,y=fuel;c.line("fuel","side",[(z-.07,y-.06),(z+.07,y-.06),(z+.07,y+.06),(z-.07,y+.06)],loop=True,r=.03)
        if lid:
            x0,x1,za,zb,yl=lid;c.line("lidfront","top",[(-.05,za),(x0*.5,za+.012),(x0*.85,za+.05),(x0+.02,za+.09)]);c.line("lidside",(0,1,-.9),[(x0,1,za+.12),(x0+.01,1,za-.1),(x1,1,(za+zb)/2),(x1,1,zb),(x1-.01,(c.top(zb)+yl)/2,zb-.03),(x1-.02,yl,zb),(x1-.03,yl-.16,zb)]);c.line("lidlow","back",[(-.05,yl),(x1*.6,yl),(x1+.01,yl+.004)]);E="lidfront lidside lidlow"
        if skirt:c.line("skirt","back",skirt)
        D=[f"door{i}" for i in range(len(doors or ()))]
        if skirt:c.knit(("skirt","archB"))
        if lid:c.knit(("lidfront","lidside"),("lidside","lidlow"))
        c.knit(("noseside","hoodfront"),("noseside","archF"),("tailside","archB"),*((("tailside","lidside"),) if lid else ()),("hoodside","hoodfront"),("hoodside","cowl"),("cowl","hoodside"),("archF","low"),("archB","low"),*((d,"low") for d in D),*((d,"tub") for d in D))
        face_=lambda x,y,e:c.skin.cast(V(x,y,0)[None],V(0,0,e))[0];on=lambda y,z:c.skin.cast(V(1.3,y,z)[None],V(1,0,0))[0];ra=c.axles[1];mid=(c.sill+c.belt)/2;al=" ".join(D)
        p((0,1,.12),"middle hoodside hoodfront cowl",(.2,0,(z0+zf)/2))
        s.top=f"middle hoodside hoodfront cowl tub {al} noseside tailside archF archB sill low {E} {F} {B} {j(extra)}"
        if doors:
            s.at=on(mid,(doors[0][1][2]+doors[1][1][2])/2);p((1,.55,0),f"{al} tub sill low",s.at,joint="DoorL");p((1,.75,.15),s.top,on(c.R+c.arch+.05,c.axles[0]))
        p(QUARTER,s.top+" "+fuel_,on(c.R+c.arch+.05,ra))
        if fuel:p(QUARTER,"fuel",None,r=.004)
        p((1,-.35,0),"archF archB sill low",on(c.sill+.045,0),sills)
        if lid:p((0,1,-.9),"middle lidfront lidside lidlow "+B,(.2,1.0,(za+zb)/2))
        p(FRONT,"middle hoodfront hoodside noseside archF low "+F,Closed.clear(s,front,.62*c.half/.93,c.sill+.10,1));p(TAIL,"middle "+("lidlow lidside " if lid else "")+"tailside archB low "+("skirt " if skirt else "")+B,face_(.6*c.half/.93,(lid[4] if lid else c.belt)-.10,-1))
        if skirt:p((.4,-.2,-1),"middle skirt archB low tailside "+B,face_(.3,c.sill+.06,-1),"plastic")
        c.gaps(j(["hoodside hoodfront cowl",*D,E,"noseside tailside sill",fuel_]));c.liners();s.well(deep,taper,lining,edge)
    lamp,edge=Closed.lamp,Closed.edge
    def well(s,deep,taper,lining,edge):
        """The walls of the tub. Where there is a door, the wall belongs to it and swings with it."""
        c,m,lod=s.c,s.m,s.lod
        if s.doors:m.joint("DoorL",(c.half-.03,.6,s.doors[0][1][2]));m.joint("DoorR",(-c.half+.03,.6,s.doors[0][1][2]))
        n=[90,44,22][lod];p=c.loop("tub",n);mid=V(0,0,p[:,2].mean());low=(p-mid)*(taper,1,taper)+mid;low[:,1]=p[:,1].mean()-deep;half=(p-mid)*(.985,1,.985)+mid;half[:,1]-=.05
        P,N,T=auto(np.r_[p,half,low],weave(3,n,False,True),50)
        if ((mid-P)[:,[0,2]]*N[:,[0,2]]).sum()<0:N=-N;T=T[:,::-1]
        t=P[T].mean(1);d=np.zeros(len(T),bool)
        if s.doors:d=(t[:,2]<s.doors[0][-1][2])&(t[:,2]>s.doors[1][-1][2])&(np.abs(t[:,0])>.3)
        m.add((P,N,T[~d]),lining)
        if d.any():m.add((P,N,T[d&(t[:,0]>0)]),lining,"DoorL",True)
        m.add(slab(Polygon(low[:,[0,2]]),.004,0,lambda q:np.stack([q[:,0],low[0,1]+q[:,2],q[:,1]],-1),back=False),"carpet")
        if edge and lod<2:m.add(tube(p+V(0,.004,0),.011,[7,4][lod],True),edge)
    def cockpit(s,at,wheel,rake,dash_z,top,floor=.2,pad="leather",console_=True,wide=.62,rest=True,low=0,r=.182,back=.60):
        m,lod=s.m,s.lod;helm(m,wheel,rake,lod,r)
        if lod>1:return
        seat(m,at,lod,pad,rest=rest,low=low,back=back,twin=at[0]>0);dash(m,lod,x=wide,top=top,z=dash_z,low=floor+.2,wheel=wheel)
        if console_:console(m,lod,z0=at[2]-.24,z1=dash_z[1]+.06,y=(.30,top-.36),floor=floor)
        if lod:return
        X,Y,Z=wheel;t=spin(x=rake);m.add(tube([(X,Y,Z+.02),V(X,Y,Z)+V(0,0,.24)@t.T],.03,10),"soft");pedals(m,X,floor+.05,dash_z[0]-.14)
def windscreen(m,lod,z,y0,y1,w0,w1,cot,bow=.12,frame="chrome",r=.013):
    """A curved pane in its frame, standing on the body."""
    n,k=[(17,6),(7,3),(5,2)][lod];P=np.array([((w0+(w1-w0)*b)*a,y0+(y1-y0)*b,z-(y1-y0)*b*cot-bow*a*a) for b in np.linspace(0,1,k) for a in np.linspace(-1,1,n)]);rows=P.reshape(k,n,3);P,N,T=auto(P,weave(k,n),60)
    if N[:,2].sum()<0:N=-N;T=T[:,::-1]
    e=[7,5,3][lod];m.add((P,N,T),"glass" if lod<2 else "pane");m.add(tube(np.r_[rows[:,0],rows[-1,1:],rows[::-1][1:,-1]],r,e),frame);m.add(tube(rows[0],r*.9,e),frame if lod else "rubber")

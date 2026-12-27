"""Cars with a roof: hood, doors, glass and tail pressed from one body, each car by its own numbers."""
from road import *

FENDER,QUARTER,FRONT,TAIL,SIDE,FLAT=(1,.75,.15),(1,.75,-.5),(.55,.1,1),(.55,.1,-1),(1,.4,0),(1,0,.0001)
def pane(c,front,y0,y1,w0,w1,sag=.012):
    """A windscreen or a back window on the slope of the cabin: heights and half widths, bottom then top."""
    zs,cot,b=c.screen if front else c.rear;s=1 if front else -1;at=lambda x,y:(x,y,s*(zs-(y-c.belt)*cot-b*(x/.65)**2));t=np.linspace(-1,1,9)
    return (0,max(cot,.12),s),[at(x*w0,y0+sag*(1-x*x)) for x in t]+[at(x*w1,y1+sag*(1-x*x)) for x in t[::-1]]
def trim(c,q,r,stuff,way=(1,0,0),lift=0,flat=.6,joint="Body",n=None,twin=True):
    """A bar that lies on the body along a line of points."""
    if c.level==2:return
    q=np.array(q,float);k=np.r_[0,np.cumsum(np.linalg.norm(np.diff(q,axis=0),axis=1))];t=np.linspace(0,k[-1],n or [22,9][c.level]);q=np.stack([np.interp(t,k,q[:,i]) for i in range(3)],-1);p=c.skin.cast(q,unit(V(*way)));p=p[~np.isnan(p[:,0])];c.m.add(tube(p+c.skin.normal(p)*lift,r,[8,4][c.level],flat=flat),stuff,joint,twin)
class Closed:
    """hood: half width at the back and front, where it ends. lid or gate: how the back opens. holes: openings for lamps and grilles, front and back."""
    def __init__(s,c,m,lod,hood,screen,glass,pillars,doors,nose,tail,back=None,lid=None,gate=None,front={},rear={},skirt=None,fuel=None,sills="black",posts="black",joints=("DoorL","Body"),cowl=.115,roofline=None,extra={},fall=.03):
        s.c,s.m,s.lod,s.joints,s.doors=c,m,lod,joints,doors;near=lod==0;p=c.panel;s.L=" ".join
        if near:c.flow()
        zs,_,b=c.screen;h0,h1,zf,bow=hood;cw=lambda x:zs+cowl-b*(x/.65)**2;zd=doors[0][1][0]
        c.line("hoodside","top",[(h0-.01,cw(h0)-.06),(h0,cw(h0)+.2),(h0*.6+h1*.4,(cw(h0)+zf)/2+.1),(h1+.01,zf-.12),(h1,zf-bow+.02)]);c.line("hoodfront","top",[(x,zf-bow*(x/h1)**2) for x in(-.05,.2,.4,h1,h1+.10)])
        c.line("cowl","top",[*((x,cw(x)) for x in(-.05,.25,.5,h0)),(c.plan(zd)+.02,zd-fall)]);w0=screen[2];c.line("cowlside","top",[(w0-.03,zs-b*(w0/.65)**2-.10),(w0+.01,cw(w0)-.10),(w0+.05,cw(w0+.05)+.03)],bend=False)
        s.SW,q=pane(c,True,*screen);c.line("screen",s.SW,q,loop=True,r=.02,bend=False)
        if back:s.BW,q=pane(c,False,*back);c.line("backlight",s.BW,q,loop=True,r=.02,bend=False)
        c.line("glass","side",glass,loop=True,r=.02,bend=len(glass)>8);pl=[]
        for i,(a,e,wide) in enumerate(pillars):
            for k,o in(("a",.5),("b",-.5)):c.line(f"post{i}{k}","side",[(a+wide*o,c.belt-.06),(e+wide*o,c.roof(e)+.05)],bend=False);pl.append(f"post{i}{k}")
        for i,d in enumerate(doors):c.line(f"door{i}","side",d,bend=len(d)>2)
        c.line("doorT","side",[(doors[0][0][0]+.07,c.belt+.025),(0,c.belt+.03),(doors[-1][0][0]-.10,c.belt+.045)] if roofline is None else roofline);c.line("sill","side",[(c.axles[0]-.05,c.sill+.065),(c.axles[1]+.05,c.sill+.075)],bend=False)
        c.line("noseside","side",nose);c.line("tailside",(1,0,-1),tail if lid else [(gate[1]-.06,gate[3]+.05,tail[0][2])]+tail)
        for n,(view,q,k) in {**front,**rear,**extra}.items():c.line(n,view,s.tuck(view,q,k.pop("round",.2 if n in rear else .5)) if n not in extra else q,**{"loop":True,"r":.008,**k})
        F,B=s.L(front),s.L(rear);fuel_="fuel" if fuel else "";bl="backlight" if back else ""
        if fuel:z,y=fuel;c.line("fuel","side",[(z-.075,y-.065),(z+.075,y-.06),(z+.07,y+.06),(z-.07,y+.055)],loop=True,r=.02)
        if lid:
            x0,x1,za,zb,yl=lid;c.line("lidfront","top",[(-.05,za),(x0*.5,za+.012),(x0*.85,za+.05),(x0+.02,za+.09)]);c.line("lidside",(0,1,-.9),[(x0,1,za+.12),(x0+.01,1,za-.1),(x1,1,(za+zb)/2),(x1,1,zb),(x1-.01,(c.top(zb)+yl)/2,zb-.03),(x1-.02,yl,zb),(x1-.025,yl-.06,zb)]);c.line("lidlow","back",[(-.05,yl),(x1*.6,yl),(x1+.01,yl+.004)]);E="lidfront lidside lidlow"
        else:gx0,gx1,gt,gb=gate;q=[(gx0,gt),(gx0+(gx1-gx0)*.5,(gt+gb)/2),(gx1,gb)];q=[tuple(v) for v in s.tuck("back",q,.45)];c.line("gate","back",q+[(-x,y) for x,y in q[::-1]],loop=True,r=.07,bend=False);E="gate"
        if skirt:c.line("skirt","back",skirt)
        if skirt:c.knit(("skirt","archB"))
        if lid:c.knit(("lidfront","lidside"),("lidside","lidlow"))
        c.knit(("noseside","hoodfront"),("noseside","archF"),("tailside","archB"),("tailside","gate" if gate else "lidside"),("cowl","door0"),("hoodside","cowl"),("hoodside","hoodfront"),*(("arch"+k,"low") for k in"FB"),*((d,"low") for d in("door0",f"door{len(doors)-1}")),*((f"door{i}","doorT") for i in range(len(doors))))
        s.names=[f"door{i}" for i in range(len(doors))];last=s.names[-1];mid=(c.sill+c.belt)/2;face_=lambda x,y,s:c.skin.cast(V(x,y,0)[None],V(0,0,s))[0];on=lambda y,z:c.skin.cast(V(1.1,y,z)[None],V(1,0,0))[0];s.at=[on(mid+.08,(a[1][0]+b[1][0])/2) for a,b in zip(doors,doors[1:])];ra=c.axles[1]
        p((0,1,.12),"middle hoodside hoodfront cowl "+F,(.2,0,(cw(0)+zf)/2));p(FENDER,f"hoodside hoodfront door0 noseside archF sill low cowl "+F,on(c.R+c.arch+.05,c.axles[0]))
        for i,at in enumerate(s.at):p(FLAT,f"door{i} door{i+1} doorT sill low archB",at,joint=joints[i])
        p((1,-.35,0),"archF archB sill low",on(c.sill+.045,0),sills)
        s.top=f"middle screen glass {bl} {last} door0 doorT {E} tailside archB sill low cowl cowlside "+B+" "+s.L(extra);s.crown=on(c.R+c.arch+.05,ra)
        p(QUARTER,s.top+" "+fuel_,s.crown)
        if fuel:p(QUARTER,"fuel",None,r=.004)
        if lid:p((0,1,-.9),"middle lidfront lidside lidlow "+B,(.2,1.0,(za+zb)/2))
        else:p((0,.12,-1),f"middle gate {bl} "+B,face_(.15,gb+.05,-1))
        p(FRONT,"middle hoodfront hoodside noseside archF low "+F,s.clear(front,.62,c.sill+.10,1));low=lid[4] if lid else gate[3]
        p(TAIL,"middle "+("lidlow lidside" if lid else "gate")+" tailside archB low "+("skirt " if skirt else "")+B,face_(.6,low-.10,-1))
        if skirt:p((.4,-.2,-1),"middle skirt archB low tailside "+B,face_(.3,c.sill+.06,-1),"plastic")
        p((0,1,.6),"middle cowl screen cowlside",(.2,c.belt,zs+cowl*.6),"plastic",deep=0,gap=0,r=0)
        # Glass, the black edge that hides its glue, and the posts between the windows.
        G="glass" if lod<2 else "pane";gz=[v[0] for v in glass];yg=np.median([v[1] for v in glass]);cuts=[max(gz)]+[(a+b)/2 for a,b,_ in pillars]+[min(gz)];pl="glass "+s.L(pl)
        # Seeds of the end windows sit off the middle of their span, where a slanted end leaves the most glass.
        panes=[(s.SW,"middle screen",(.1,sum(screen[:2])/2,3),"Body")]+([(s.BW,"middle backlight",(.1,sum(back[:2])/2,-3),"Body")] if back else [])+[(SIDE,pl,(1.1,yg,cuts[i]*.42+cuts[i+1]*.58 if i==0 else cuts[i]*.6+cuts[i+1]*.4 if i==len(cuts)-2 else (cuts[i]+cuts[i+1])/2),joints[i] if i<len(joints) else "Body") for i in range(len(cuts)-1)]
        for way,n,at,j in panes:
            at=c.skin.cast(V(*at)[None],V(1,0,0) if way is SIDE else V(0,0,np.sign(at[2])))[0];p(way,n,at,G,joint=j,gap=.001,lip=0,deep=0,r=0)
            # Simple models keep the black edge at the front only, wider: without it the windscreen posts fall apart.
            if near or lod==1 and at[2]>0:c.ring(way,n,at,(.022 if near else .034) if "middle" in n else .012 if near else .026,"black",j,lift=.0006 if near else .004)
        for a,b,w in pillars:p(SIDE,pl,c.skin.cast(V(1.1,yg,(a+b)/2)[None],V(1,0,0))[0],posts,gap=0,deep=0,r=0)
        c.gaps(s.L(["hoodside hoodfront cowl",*s.names,"doorT",E,"noseside tailside sill",fuel_]));c.liners()
    def clear(s,holes,x,y,e):
        """A point of the bumper that is in none of the openings."""
        P=[Polygon(q).buffer(.02) for v,q,_ in holes.values() if v=="front"]
        while any(g.contains(Point(x,y)) for g in P):y+=.02
        return s.c.skin.cast(V(x,y,0)[None],V(0,0,e))[0]
    def tuck(s,view,q,deep):
        """Drawn from the end of the car, a lamp may run off its corner. Its points are drawn in until they land no further along the side than deep."""
        way=1 if view=="front" else -1;q=np.array(q,float);end=(s.c.nose if way>0 else s.c.tail)(q[:,1])-deep;hit=lambda k:s.c.skin.cast(np.c_[q[:,0]*k,q[:,1],0*k],V(0,0,way))[:,2]*way;lo,hi=0*end,0*end+1;ok=hit(hi)>=end
        for _ in range(18):m=(lo+hi)/2;good=hit(m)>=end;lo,hi=np.where(good,m,lo),np.where(good,hi,m)
        return np.c_[q[:,0]*np.where(ok,1,lo),q[:,1]]
    def lamp(s,name,way,deep=.09,units=(),glow="head",cover="lens",back="black",twin=True,taper=.82):
        """The cover of a lamp, the dark box behind it and what shines in there. units: (x,y,z,radius)."""
        c,lod=s.c,s.lod;names=("" if twin else "middle ")+name
        if lod<2:c.panel(way,names,None if twin else (.05,c.lines[name].p[:,1].mean(),c.lines[name].p[:,2].mean()),cover,twin=twin,gap=.001,lip=0,deep=0,r=0)
        c.pocket(name,way,deep,taper,back if lod<2 else "head" if glow=="head" else "tail",twin=twin)
        for x,y,z,r in units:projector(s.m,(x,y,z),r,lod,glow=glow,d=dict(y=0 if z>0 else 180))
    def edge(s,name,by,r,glow,keep,n=60,twin=True):
        """A line of light along part of a lamp's outline."""
        if s.lod==2:return
        q=s.c.loop(name,n);q=q[keep(q)];
        if len(q)<2:return
        q=q[np.argsort(q[:,0])] if np.ptp(q[:,0])>np.ptp(q[:,1]) else q[np.argsort(q[:,1])];strip(s.m,q+V(*by),r,glow,s.lod) if twin else s.m.add(tube(q+V(*by),r,[6,4][s.lod]),glow)
    def room(s,seat_z,wheel,rake,dash_z,top,rear=None,seat_y=.46,x=.37,floor=.20,wide=None,pad="leather",door="soft",lining="roof",console_=True,back=-1.2,bench_w=1.2,visor=None,low=0,shell="soft",head=True):
        """Lining, seats, dash, console and wheel."""
        c,m,lod=s.c,s.m,s.lod;m.joint("DoorL",(c.half-.03,.6,s.doors[0][1][0]));m.joint("DoorR",(-c.half+.03,.6,s.doors[0][1][0]))
        if lod>1:return
        W=wide or c.half-.15;c.inside(s.top,QUARTER,s.crown,.030,lining)
        for i,at in enumerate(s.at):c.inside(f"door{i} door{i+1} doorT sill low archB",FLAT,at,.055,door,s.joints[i])
        seat(m,(x,seat_y,seat_z),lod,pad,low=low,shell=shell,rest=head)
        if rear is not None:bench(m,(0,seat_y+.02,rear),bench_w,lod,pad,back=.52,lean=24,deep=.46,parts=2 if lod else 3)
        dash(m,lod,x=W+.01,top=top,z=dash_z,low=floor+.24,wheel=wheel);helm(m,wheel,rake,lod)
        if console_:console(m,lod,z0=seat_z-.24,z1=dash_z[1]+.06,y=(.30,top-.385),floor=floor)
        for z,h,o in((dash_z[0]+.02,top-.06,1),(back,c.belt-.02,-1)):m.add(slab(rect(-W,floor,W,h),.02,0,lambda q:np.stack([q[:,0],q[:,1],z-o*q[:,2]],-1),back=False),"carpet")
        if lod:return
        X,Y,Z=wheel;t=spin(x=rake);m.add(tube([(X,Y,Z+.02),V(X,Y,Z)+V(0,0,.24)@t.T],.03,10),"soft")
        for i in(-1,1):m.add(tube([(X,Y,Z+.05),(X+i*.13,Y+.015,Z+.04)],[.010,.007],6),"black")
        pedals(m,X,floor+.05,dash_z[0]-.14)
        for i,at in enumerate(s.at):
            z=at[2];l=abs(s.doors[i][1][0]-s.doors[i+1][1][0])*.6;w=c.half-.155;m.add(soft((w,c.belt-.33,z),(.08,.055,l),5,4),pad,s.joints[i],True);m.add(box((w-.012,c.belt-.23,z+l*.3),(.02,.018,.11),.006),"satin",s.joints[i],True)
        if visor:
            y,z=visor;m.add(soft((0,y,z),(.22,.055,.03),4,3),"black");m.add(slab(rect(-.095,-.018,.095,.018).buffer(.006,quad_segs=2),.002,.0,lambda q:np.stack([-q[:,0],y+q[:,1],z-.017-q[:,2]],-1),back=False),"mirror");m.add(tube([(0,y+.025,z+.005),(0,y+.09,z+.03)],.008,6),"black")
            for i in(-1,1):m.add(soft((i*.35,y+.05,z-.03),(.36,.012,.13),3,5,spin=spin(x=-10)),"roof")
def round_lamp(m,at,r,lod,rim="chrome",way=0,glow="head"):
    """An old round headlamp: a rim, a bowl and its glass."""
    u=spin(y=way)
    if lod==2:m.add(moved(lathe([(0,r),(.01,r*.8),(.02,0)],8,"z"),at),glow,"Body",True);return
    n=[28,12][lod];m.add(moved(lathe([(-.05,r*1.10),(.010,r*1.12),(.022,r*1.06),(.018,r*.98),(.0,r*.95)],n,"z"),at,u),rim,"Body",True)
    m.add(moved(lathe([(-.03,r*.3),(-.012,r*.8),(.004,r*.96)],n,"z"),at,u),"chrome","Body",True);m.add(moved(lathe([(-.028,r*.34),(-.010,r*.24),(-.006,0)],12,"z"),at,u),glow,"Body",True);m.add(moved(lathe([(.006,r*.97),(.024,r*.6),(.032,0)],n,"z"),at,u),"lens","Body",True)
def bumper(c,y,r=.05,stuff="chrome",back=False,flat=1.6,wrap=.42,guards=(),out=None):
    """A bar that follows the body from one side round to the other, a little way off it."""
    s=-1 if back else 1;a=np.linspace(-1.5,1.5,240);q=c.reach(V(0,y,s*1.2),np.stack([np.sin(a),0*a,s*np.cos(a)],-1));n=c.skin.normal(q);n[:,1]=0;q=q+unit(n)*(r*.75 if out is None else out);z=(q[:,2]*s).max();q=q[q[:,2]*s>z-wrap]
    for _ in range(30):q[1:-1]=(q[:-2]+q[1:-1]*2+q[2:])/4  # A bar is bent round a corner, never folded.
    k=np.r_[0,np.cumsum(np.linalg.norm(np.diff(q,axis=0),axis=1))];t=np.linspace(0,k[-1],[31,15,7][c.level]);c.m.add(tube(np.stack([np.interp(t,k,q[:,i]) for i in range(3)],-1),r,[10,6,4][c.level],flat=flat),stuff);z=z+r*.25
    if c.level<2:
        for g in guards:c.m.add(box((g,y,s*(z+r*.7)),(.05,r*3.2,.05),.018),"rubber",twin=True)
def fin(c,z):
    """The aerial on the roof."""
    if c.level:return
    p=c.skin.cast(V(0,0,z)[None],V(0,1,0))[0];c.m.add(soft(p+V(0,.018,0),(.045,.075,.16),5,2.6,lambda p:np.c_[p[:,0]*(1-.6*step(-.02,.04,p[:,1])),p[:,1],p[:,2]-.7*np.maximum(p[:,1],0)]),"black")
def slats(c,rows,stuff="satin",r=.0065,lift=.022,way=(0,0,1),n=13,flat=1):
    """Bars across a grille: (height, half width) each."""
    if c.level:return
    for y,e in rows:x=np.linspace(-e,e,n);q=c.skin.shifted(lift).cast(np.stack([x,0*x+y,0*x],-1),V(*way));c.m.add(tube(q[~np.isnan(q[:,0])],r,6,flat=flat),stuff)
def cut(c,view,q,joint="Body",r=.0035,**k):
    """The gap round something that opens but never does in the game: a sliding door, a flap."""
    if c.level:return
    p=c.skin.seam(view,q,**k).p;c.m.add(tube(p[::3]-c.skin.normal(p[::3])*r*.4,r,5),"well",joint,True)
def plank(c,q,stuff,joint="Body",lift=.003,view="side",way=SIDE,edge=None,**k):
    """A sheet stuck on the body: wood, a stripe, a sign. edge frames it."""
    lift+=c.level*.009  # Coarse bodies wander further from the true shape than fine ones.
    n=f"plank{len(c.lines)}";c.line(n,view,q,**{"loop":True,"r":.008,"bend":False,**k});u=Chart(way);at=Polygon(u.flat(c.lines[n].p)).buffer(0).representative_point();c.panel(way,n,c.skin.lift(u,np.array([[at.x,at.y]]))[0],stuff,joint,skin=c.skin.shifted(-lift),gap=0,deep=0,r=0)
    if edge and c.level==0:p=c.loop(n,90);c.m.add(tube(p+c.skin.normal(p)*lift,.007,6,True),edge,joint,True)

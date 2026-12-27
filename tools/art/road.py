"""Cars, from one set of ideas: a body, a cabin on top of it, and the lines that cut both into panels."""
import numpy as np
from shapely.geometry import Polygon, box as rect
from shapely.ops import unary_union
from shell import *
from parts import *

NEAR,MID,FAR=Lod(.0022,.2,.26,.02),Lod(.004,.24,.34,.04),Lod(.016,.6,.9,.14)
rounded=lambda a,b,c,d,r:rect(a,b,c,d).buffer(-r).buffer(r,quad_segs=2)

class Car:
    def __init__(s,**k):
        s.__dict__.update(k)
        s.skin=Skin(s.f)
    # ---- the surface
    def lower(s,p):
        x,y,z=np.abs(p[:,0]),p[:,1],p[:,2];yw=s.waist
        w=s.plan(z)-s.tuck*np.maximum(0,yw-y)**2-s.lean*np.maximum(0,y-yw)**2
        if s.crease:c,k,b=s.crease;w=w-k*fold(y-c(z),b)
        if s.scallop:a,cy,cw,z0,z1=s.scallop;w=w-a*bell(y-cy(z),cw)*step(z0,z0+.45,z)*(1-step(z1-.45,z1,z))
        for az in s.axles:
            r=np.hypot(z-az,y-s.R);w=w+s.flare*np.exp(-(np.maximum(r-s.arch,0)/.055)**2)*(1-step(.1,-.1,y-s.R)*.4)
        h=s.top(z)-s.crown*x*x
        if s.wing:a,cx,cw,cz,cl=s.wing;h=h+a*bell(x-cx,cw)*bell(z-cz,cl)
        if s.power:a,wx,z0,z1=s.power;h=h+a*(1-step(wx(z)-.035,wx(z)+.035,x))*step(z0,z0+.4,z)*(1-step(z1-.5,z1,z))
        g=most(x-w,y-h,s.shoulder)
        k=x/s.half;g=most(g,z-(s.nose(y)-s.bow[0]*k*k-s.bow[1]*k**5),s.edge[0])
        g=most(g,-z-(s.tail(y)-s.stern[0]*k*k-s.stern[1]*k**5),s.edge[1])
        return most(g,s.sill-y+.0*x,.03)
    def cabin(s,p):
        x,y,z=np.abs(p[:,0]),p[:,1],p[:,2];u=y-s.belt
        w=s.glass(z)-s.tumble*fold(u,.012)-s.barrel*np.maximum(u,0)**2;g=most(x-w,y-(s.roof(z)-s.dome*x*x),s.rail)
        k=x/.65;zs,cot,b=s.screen;g=most(g,(z-(zs-u*cot-b*k*k))/np.hypot(1,cot)*1.6,s.post)
        if s.rear:zr,cot,b=s.rear;g=most(g,(-z-(zr-np.maximum(u,0)*cot-b*k*k))/np.hypot(1,cot)*1.6,s.post)
        else:g=np.maximum(g,-z-s.axles[1]*-1-.5)
        return most(g,s.belt-.25-y,.02)
    def f(s,p):return least(s.lower(p),s.cabin(p),s.blend) if s.roof else s.lower(p)
    # ---- lines and panels
    def reach(s,o,d):
        """How far the inside goes from a point, in each direction."""
        k=np.linspace(0,8,1100);w=s.f((o+d[:,None]*k[None,:,None]).reshape(-1,3)).reshape(len(d),-1);i=np.maximum((w>0).argmax(1),1);lo,hi=k[i-1],k[i]
        for _ in range(20):
            g=(lo+hi)/2;q=s.f(o+d*g[:,None])<0;lo=np.where(q,g,lo);hi=np.where(q,hi,g)
        return o+d*lo[:,None]
    def line(s,name,view,pts,**k):s.lines[name]=s.skin.seam(view,pts,**k);return s.lines[name]
    def circle(s,name,z,y,r,low=.62):
        a=np.radians(np.linspace(-low*90,180+low*90,90));s.line(name,"side",np.stack([z+r*np.cos(a),y+r*np.sin(a)],-1),bend=False)
    def start(s,m,L,level):
        s.m,s.L,s.level,s.lines=m,L,level,{}
        # The middle of the car all the way round, and the line where its sides turn under.
        t=np.linspace(0,2*np.pi,1100);a=np.arctan2(np.sin(t)*.5,np.cos(t));p=s.reach(V(0,.55,0),np.stack([0*t,np.sin(a),np.cos(a)],-1));p=np.roll(p,-np.argmin(p[:,1]),0);s.lines["middle"]=Line(p[p[:,1]>s.sill+.006],s.skin,True)
        a=np.arctan2(np.sin(t)*.4,np.cos(t));p=s.reach(V(0,s.sill+.02,0),np.stack([np.sin(a),0*t,np.cos(a)],-1));s.lines["low"]=Line(np.r_[p,p[1:4]],s.skin)
        for n,a in zip(("archF","archB"),s.axles):s.circle(n,a,s.R,s.arch)
    def flow(s,rows=17):
        """Lines along the car for the mesh to follow, close together where the body turns, so that reflections run smooth from end to end."""
        z=np.linspace(s.axles[0]+.55,s.axles[1]-.55,40);y=s.crease[0](z) if s.crease else 0*z+(s.sill+s.belt)/2;mid=(s.sill+s.belt)/2;s.skin.ridge((1,.15,0),np.stack([0*z+s.half,mid+.6*(y-y.mean()),z],-1),(0,1,0),(s.belt-s.sill)/2+.02,rows,m=121)
        # And along the hollow under the windows.
        if s.ledge:z=np.linspace(s.ledge[1],s.ledge[2],36);s.skin.ridge((1,.55,0),np.stack([0*z+s.half,s.ledge[0](z),z],-1),(-.35,1,0),s.ledge[3],8,m=81)
        if s.power:z=np.linspace(s.nose(.7)-.06,.95,24);s.skin.ridge((0,1,0),np.stack([s.power[1](z),0*z,z],-1),(-1,0,0),.12,5,m=81)
        x=np.linspace(-.05,s.half-.07,24);k=x/s.half;h=s.top(-s.tail(.9));s.skin.ridge((0,1,-1),np.stack([x,0*x+h,-s.tail(h)+s.stern[0]*k*k+s.stern[1]*k**5],-1),(0,1,1),.06,4)
    def seed(s,names,way,at):return s.skin.cast((V(*at) if at is not None else s.lines[names.split()[-1]].p.mean(0))[None],unit(V(*way)))[0]
    def knit(s,*pairs):
        """Carries the near end of one line on until it crosses another, where a drawing stopped a hair short."""
        for a,b in pairs:
            l,o=s.lines[a],s.lines[b];d=np.linalg.norm(l.p[:,None]-o.p[None],axis=2)
            e=0 if d[0].min()<d[-1].min() else -1;far=d[e].min()
            if d.min()<.0045 and far>.05:continue
            p,q=l.p[e],o.p[d[e].argmin()];out=unit(l.p[0]-l.p[2] if e==0 else l.p[-1]-l.p[-3]);q=q+(out if far<.012 else unit(q-p))*.014;w=unit(l.n[e]+o.n[d[e].argmin()]);k=max(4,int(np.linalg.norm(q-p)/.006));t=np.linspace(0,1,k)[1:,None];g=s.skin.cast(p*(1-t)+q*t,w);g=g[~np.isnan(g[:,0])]
            s.lines[a]=Line(np.r_[g[::-1],l.p] if e==0 else np.r_[l.p,g],s.skin,l.middle)
    def panel(s,way,names,at,stuff="paint",joint="Body",twin=True,rim=None,**k):
        """One panel: seen from way, inside these lines, round the point at."""
        c=Chart(way);sk=k.pop("skin",s.skin);fine=s.level==0
        for n,v in(("deep",.014),("gap",.0022),("r",.008),("lip",.0022)):k[n]=k.get(n,v)*fine  # Further off a real gap is thinner than a dot of the screen and would break up.
        seed=s.seed(names,way,at);g=panel(sk,c,[s.lines[n] for n in names.split()],seed,k.pop("lod",s.L),**k);s.m.add(g,stuff,joint,twin,rim);return g
    def gaps(s,names,joint="Body"):
        """Up close there is something dark behind a gap. From further off a gap is a soft line in the paint."""
        if s.level>1:return
        for n in names.split():
            l=s.lines[n];p=l.p;ok=(p[:,1]>s.sill+.03)&np.all([np.hypot(p[:,2]-a,p[:,1]-s.R)>s.arch+.01 for a in s.axles],0);cut=np.where(np.diff(ok.astype(int)))[0]+1
            for q,k in zip(np.split(p,cut),np.split(ok,cut)):
                if k[0] and len(q)>4:s.m.add(ribbon(Line(q,s.skin),s.skin,s.L) if s.level==0 else ribbon(Line(q,s.skin),s.skin,s.L,.011,-.0015),"well" if s.level==0 else "seam",joint,True)
    def ring(s,way,names,at,wide,stuff,joint="Body",twin=True,gap=0,deep=0,skin=None,lift=0,**k):
        """A band just inside a loop: a seal, a bezel, the black edge of a screen."""
        c=Chart(way);seed=s.seed(names,way,at);g=face(c,[s.lines[n] for n in names.split()],seed,s.skin);g=g.buffer(-gap) if gap else g;h=Polygon(g.exterior,[g.buffer(-wide).exterior.coords])
        if "middle" in names.split():# A band that crosses the middle of the car carries on over it.
            u=LineString(c.flat(s.lines["middle"].p));w=g.boundary.difference(u.buffer(1e-4));h=max((lambda k:k.geoms if hasattr(k,"geoms") else [k])(g.intersection(w.buffer(wide))),key=lambda k:k.area)
        s.m.add(edge(skin or (s.skin.shifted(-lift) if lift else s.skin),c,h,s.L,.0015,deep if s.level<2 else 0),stuff,joint,twin)
    def loop(s,name,n=48):
        p=s.lines[name].p;k=np.r_[0,np.cumsum(np.linalg.norm(np.diff(p,axis=0),axis=1))];t=np.linspace(0,k[-1],n,endpoint=False);return np.stack([np.interp(t,k,p[:,i]) for i in range(3)],-1)
    def pocket(s,name,way,deep,taper=.8,stuff="black",back=None,joint="Body",twin=True,n=40):
        """The box behind an opening. From far off it is only a dark shape."""
        if s.level==2:s.panel(way,("middle " if not twin else "")+name,None,stuff,joint,gap=0,deep=0,r=0);return
        n=n if s.level<1 else 14
        p=s.loop(name,n);N=s.skin.normal(p);d=unit(V(*way));c=p.mean(0);far=(p-c-np.outer((p-c)@d,d))*taper+c-d*deep;half=(p*.55+far*.45);P,N,T=loft([p-N*.004,half,far],True,False,45)
        if ((c-P[T[:,0]])*np.cross(P[T[:,1]]-P[T[:,0]],P[T[:,2]]-P[T[:,0]])).sum()<0:T=T[:,::-1];N=-N
        s.m.add((P,N,T),stuff,joint,twin);q=np.r_[far,far.mean(0)[None]];i=np.arange(n);T=np.stack([i,(i+1)%n,np.full(n,n)],1)
        if (np.cross(q[T[:,1]]-q[T[:,0]],q[T[:,2]]-q[T[:,0]])@d).sum()<0:T=T[:,::-1]
        s.m.add((q,np.tile(d,(n+1,1)),T),back or stuff,joint,twin);return far
    def liners(s,inner=.50):
        n=[22,14,8][s.level]
        for a in s.axles:
            t=np.radians(np.linspace(-34,214,n));o=np.stack([0*t+2,s.R+np.sin(t)*(s.arch+.004),a+np.cos(t)*(s.arch+.004)],-1);P=s.skin.cast(o,V(1,0,0));bad=np.isnan(P[:,0]);P[bad]=o[bad];P[bad,0]=s.half-.06;P[:,0]-=.006;Q=P.copy();Q[:,0]=inner
            g=loft([P,Q],False,False,60);N,T=g[1],g[2];c=V(0,s.R,a);v=((c-g[0])*(0,1,1)*N).sum()<0;s.m.add((g[0],-N if v else N,T[:,::-1] if v else T),"well",twin=True)
            q=np.r_[Q,[[inner,s.R-.2,a]]];i=np.arange(n-1);T=np.stack([i,i+1,np.full(n-1,n)],1);T=T if np.cross(q[1]-q[0],q[n]-q[0])[0]>0 else T[:,::-1];s.m.add((q,np.tile(V(1,0,0),(n+1,1)),T),"well",twin=True)
    def floor(s,y=None,top=.03,stuff="under",inside="carpet",z0=-1.0,z1=1.0):
        """The underside, cut away over the wheels, and the carpet on top of it."""
        y=s.sill if y is None else y;p=s.lines["low"].p;g=Polygon(p[:,[0,2]]).buffer(-.012).simplify(.01)
        for a in s.axles:
            for x in(-1,1):g=g.difference(rect(min(x*.5,x*1.2),a-s.arch,max(x*.5,x*1.2),a+s.arch))
        s.m.add(slab(g,.004,0,lambda q:np.stack([q[:,0],y-q[:,2],q[:,1]],-1),back=False),stuff)
        if s.level<1:g=g.intersection(rect(-.8,z0,.8,z1));s.m.add(slab(g,.004,0,lambda q:np.stack([q[:,0],y+top+q[:,2],q[:,1]],-1),back=False),inside)
    def wheels(s,style,track,wide=.25,rim=.255,face="alloy",caliper="brake",dish=.035,names=("F","B"),disc=.17,hub=True):
        for n,a in zip(names,s.axles):
            for k,x in(("L",1),("R",-1)):s.m.joint("Wheel"+n+k,(x*track,s.R,a))
            if n=="F":
                for k,x in(("L",1),("R",-1)):s.m.joint("Hub"+n+k,(x*track,s.R,a))
        wheel(s.m,tuple("Wheel"+n+"L" for n in names),s.R,wide,rim,style,s.level,face,dish)
        if s.level==0:brakes(s.m,tuple("Wheel"+n+"L" for n in names),"HubFL",disc,caliper);s.m.add(moved(caliper_at(disc),(track,s.R,s.axles[1])),caliper,twin=True)
        elif s.level==1:s.m.add(lathe([(.012,.0),(.012,disc)],14),"disc",tuple("Wheel"+n+"L" for n in names),True)
    def inside(s,names,way,at,by,stuff,joint="Body",twin=True,**k):
        """The trim on the inner side of a panel, without the bits that would come out through the paint."""
        c=Chart(way);seed=s.skin.cast(V(*at)[None],unit(V(*way)))[0];P,N,T=panel(s.skin.shifted(by),c,[s.lines[n] for n in names.split()],seed,MID if s.level<1 else FAR,gap=0,deep=0,r=0,flip=True)[:3]
        t=P[T]
        deep=np.max([s.f(np.einsum('ijk,j->ik',t,V(*w))+V(0,.006,0)) for w in((1,0,0),(0,1,0),(0,0,1),(.5,.5,0),(0,.5,.5),(.5,0,.5),(.33,.33,.34))],0);far=np.min([np.hypot(P[:,2]-a,P[:,1]-s.R) for a in s.axles],0)>s.arch+.012;s.m.add((P,N,T[(deep<-.004)&far[T].all(1)]),stuff,joint,twin)

def wheel(m,joint,R,wide,rim,style,level,face="alloy",dish=.035,tyre="tyre"):
    """Tyre, rim and spokes, standing on the left side: the outer face looks along +x."""
    w=wide/2;n=[44,20,10][level];h=R-rim
    if level==2:
        m.add(lathe([(-w,rim),(-w,R-.02),(-w*.8,R),(w*.8,R),(w,R-.02),(w*.96,rim)],n,crease=50),tyre,joint,True);m.add(lathe([(w*.9,rim+.004),(w*.55,rim*.5),(w*.6,.0)],n,crease=60),"dark" if face=="dark" else "alloy",joint,True);return
    wall=[(w*.84,rim),(w*.97,rim+h*.22),(w,rim+h*.5),(w*.965,R-.022),(w*.88,R-.007),(w*.74,R)] if level==0 else [(w*.86,rim),(w,rim+h*.5),(w*.93,R-.012),(w*.74,R)]
    m.add(lathe([(-x,r) for x,r in wall]+[(x,r) for x,r in wall[::-1]],n,crease=40),tyre,joint,True)
    lip=[(w*.84,rim+.003),(w*.90,rim-.001),(w*.90,rim-.009),(w*.80,rim-.016),(w*.55,rim-.026),(-w*.75,rim-.030),(-w*.9,rim+.002)] if level==0 else [(w*.88,rim+.003),(w*.80,rim-.014),(-w*.9,rim-.02)]
    g=lathe(lip,n);m.add(facing(g,V(0,0,0)),face,joint,True);x0=w*.80
    kind,count=style;blades=[];steps=[4,2][level]
    def blade(turn,w0,w1,lean=0,thick=.030):
        t=np.linspace(0,1,steps);rows=[]
        for u in t:
            r=.045+(rim-.018-.045)*u;x=x0-dish*(1-u**1.6)-.004;v=w0+(w1-w0)*u**1.3;q=lean*u*u;b=min(.006,v*.3)
            c=[(-v,x-thick),(-v,x-b),(-v+b,x),(v-b,x),(v,x-b),(v,x-thick)];a=turn+q/max(r,.05)
            rows.append([(xx,r*np.cos(a)-y*np.sin(a),r*np.sin(a)+y*np.cos(a)) for y,xx in c])
        return loft(rows,True,False,32)
    for i in range(count):
        a=2*np.pi*i/count
        if kind=="twin":blades+=[blade(a-.13,.016,.011,-.030),blade(a+.13,.016,.011,.030)]
        elif kind=="fan":blades.append(blade(a,.019,.030,.05))
        elif kind=="star":blades.append(blade(a,.042,.028))
        elif kind=="y":blades+=[blade(a-.03,.014,.010,-.055),blade(a+.03,.014,.010,.055)]
        elif kind=="multi":blades.append(blade(a,.013,.010))
    for g in blades:m.add(g,face,joint,True)
    if kind=="steel":m.add(lathe([(w*.45,rim-.022),(w*.5,rim*.82),(w*.30,rim*.70),(w*.34,rim*.42),(w*.62,rim*.30),(w*.66,.03),(w*.66,0)],n,crease=50),face,joint,True)
    elif kind=="cover":m.add(lathe([(w*.84,rim-.012),(w*.90,rim*.86),(w*.96,rim*.5),(w*1.0,.04),(w*1.0,0)],n,crease=50),"chrome",joint,True)
    else:m.add(lathe([(x0-dish-.03,.066),(x0-dish-.004,.062),(x0-dish+.004,.050),(x0-dish+.004,.032),(x0-dish+.012,.028),(x0-dish+.013,0)],[24,12][level],crease=32),face,joint,True)
    if level==0:
        for i in range(5):a=2*np.pi*(i+.5)/5;m.add(moved(lathe([(0,.009),(.012,.008),(.013,0)],6),(x0-dish-.004,.043*np.cos(a),.043*np.sin(a))),"iron",joint,True)
def facing(g,c):
    """Turns a drum so that it is seen from inside."""
    P,N,T=g;v=((P-c)*(0,1,1)*N).sum();return (P,-N,T[:,::-1]) if v>0 else g
def brakes(m,joint,hub,r,caliper):
    m.add(lathe([(-.002,.062),(-.002,r),(.022,r),(.022,.068),(.034,.066),(.034,.0)],24),"disc",joint,True);m.add(caliper_at(r),caliper,(hub,),True)
def caliper_at(r):
    """A clamp over the back edge of the disc."""
    n=6;rows=[]
    for i in range(n):
        a=np.radians(150+60*i/(n-1));k=.92 if i in(0,n-1) else 1;q=[(-.030,r-.055),(-.032,r+.016*k),(-.02,r+.026*k),(.04,r+.026*k),(.054*k,r+.014),(.056*k,r-.05),(.034,r-.062)];rows.append([(x,v*np.sin(a),v*np.cos(a)) for x,v in q])
    return loft(rows,True,True,40)

def seat(m,at,level,stuff="leather",wide=.50,back=.60,lean=20,rest=True,shell="soft",size=1,twin=True,low=0):
    """A front seat with bolsters that hold: at is where the hips go."""
    x,y,z=at;k=[7,3,2][level];h=wide/2
    def base(p):u=np.abs(p[:,0])/h;p=p.copy();up=p[:,1]>0;p[:,1]+=np.where(up,.040*step(.45,.95,u)-.012*np.cos(np.clip(u,0,1)*1.5),0);p[:,1]+=np.where(up,.02*step(.1,.26,p[:,2]),0);return p
    def rear(p):u=np.abs(p[:,0])/h;v=p[:,1]/(back/2);p=p.copy();up=p[:,2]>0;p[:,2]+=np.where(up,.055*step(.45,.95,u)*(1-step(.35,.95,v))-.01,0);p[:,0]*=1-.20*step(.2,1.05,v);p[:,2]+=np.where(up,.018*bell(v+.45,.3),0);return p
    m.add(soft((x,y-.09,z+.10),(wide,.17,.54),k,4.2,base,spin(x=-9)),stuff,twin=twin)
    m.add(moved(soft((0,back/2-.02,0),(wide,back,.15),k,3.8,rear),(x,y-.05,z-.17),spin(x=-lean)),stuff,twin=twin)
    if level==0:
        m.add(moved(soft((0,back/2-.03,-.055),(wide*.93,back*.95,.09),3,5,lambda p:np.c_[p[:,0]*(1-.2*step(.1,.35,p[:,1])),p[:,1:]]),(x,y-.05,z-.17),spin(x=-lean)),shell,twin=twin)
        for i in(-1,1):m.add(box((x+i*(h-.07),y-.21-low/2,z+.08),(.03,.08+low,.42),.006),"iron",twin=twin)
    if rest:
        u=spin(x=-lean+4);m.add(moved(soft((0,back+.075,.0),(.26,.17,.10),[5,2,2][level],3.0),(x,y-.05,z-.17),u),stuff,twin=twin)
        if level==0:
            for i in(-1,1):m.add(moved(tube([(i*.05,back-.05,-.01),(i*.05,back+.04,0)],.007,6),(x,y-.05,z-.17),u),"chrome",twin=twin)
def bench(m,at,wide,level,stuff="leather",back=.52,lean=24,deep=.46,parts=2):
    x,y,z=at;k=[3,2,2][level]
    for i in range(parts):
        w=wide/parts;c=x+(i-(parts-1)/2)*w;m.add(soft((c,y-.09,z+.08),(w*.985,.18,deep),k,4.5,spin=spin(x=-6)),stuff);m.add(moved(soft((0,back/2-.03,0),(w*.985,back,.15),k,4.5),(c,y-.05,z-.14),spin(x=-lean)),stuff)
def helm(m,at,rake,level,r=.182,joint="Steer",stuff="soft",spokes=3,flat=True):
    """The steering wheel, on its own joint. rake is how far it lies back from upright, in degrees."""
    m.joint(joint,at);R=spin(x=rake);n=[26,14,8][level];a=np.arange(n)/n*2*np.pi;p=np.stack([np.sin(a)*r,np.maximum(-np.cos(a)*r,-r*.90) if flat else -np.cos(a)*r,0*a],-1);j=(joint,)
    m.add(moved(tube(p,.0155,[7,5,4][level],True),turn=R),stuff,j)
    m.add(moved(soft((0,-.005,-.022),(.15,.12,.05),[4,2,1][level],3),turn=R),stuff,j)
    for s,(b,c) in enumerate([(90,1),(-90,1),(180,1)][:spokes]):
        d=V(np.sin(np.radians(b)),np.cos(np.radians(b)),0);m.add(moved(tube([d*.06+V(0,0,-.018),d*(r*.75)+V(0,0,-.010),d*r*.98],[.017,.013,.012],6,flat=.5),turn=R),"satin" if level==0 else stuff,j)
    if level==0:
        m.add(moved(lathe([(0,.0),(.004,.017),(.0,.020)],16,"z"),V(0,0,.004)@R.T,R),"chrome",j)
        for i in(-1,1):m.add(moved(box((i*.105,.012,-.004),(.036,.030,.012),.004),turn=R),"black",j)
    return R
def dash(m,level,x=.74,top=.93,z=(.98,.60),low=.47,bow=.10,stuff="soft",mid="leather",wheel=(.37,.80,.42)):
    """The dashboard: a pad that reaches to the windscreen, a face, and a knee roll."""
    z0,z1=z;n=[13,7,3][level];rows=[]
    for u in np.linspace(-1,1,n):
        b=bow*u*u;k=.012*(abs(u)>.97);q=[(z0-b*1.4,top-.05),(z0-b*1.4,top-.012-k),(z0-.12-b,top-k),(z1+.10-b*.6,top-.004-k),(z1+.02-b*.4,top-.022-k),(z1-b*.3+.004,top-.050),(z1+.03-b*.3,top-.085),(z1+.035-b*.3,top-.19),(z1+.02-b*.3,top-.21),(z1+.03-b*.3,top-.30),(z1+.10,low),(z0,low)];rows.append([(u*x,y,zz) for zz,y in q])
    m.add(loft(rows,True,True,34),stuff)
    if level:return
    wx,wy,wz=wheel;f=z1-bow*.3*.25+.0
    m.add(soft((wx,top-.006,z1+.10),(.42,.085,.27),6,3.4),stuff)
    m.add(slab(rect(-.165,-.052,.165,.052).buffer(.012,quad_segs=2),.006,.002,lambda q:np.stack([wx+q[:,0],top-.056+q[:,1]*.96,z1-.012+q[:,1]*.28-q[:,2]],-1)),"dial",uv=lambda p:np.stack([.5-(p[:,0]-wx)/.36,.5+(p[:,1]-top+.056)/.13],-1))
    m.add(slab(rect(-.15,-.062,.15,.062).buffer(.008,quad_segs=2),.012,.003,lambda q:np.stack([q[:,0],top-.045+q[:,1]*.98,z1-.022+q[:,1]*.18-q[:,2]],-1)),"black");m.add(slab(rect(-.143,-.055,.143,.055),.001,0,lambda q:np.stack([q[:,0],top-.045+q[:,1]*.98,z1-.0345+q[:,1]*.18-q[:,2]],-1),back=False),"screen",uv=lambda p:np.stack([.5-p[:,0]/.29,.5+(p[:,1]-top+.045)/.112],-1))
    m.add(box((0,top-.135,z1+.028),(x*1.5,.012,.018),.004),"satin")
    for c in(-.115,.115,x-.10,-(x-.10)):
        g=bow*.3*(c/x)**2;m.add(box((c,top-.165,z1+.022-g),(.13,.042,.02),.006),"black")
        for i in range(3):m.add(box((c,top-.153-i*.012,z1+.012-g),(.118,.003,.012),.001),"satin")
    for i in range(3):m.add(moved(lathe([(0,.017),(-.018,.016),(-.020,.013),(-.020,0)],16,"z"),((i-1)*.07,top-.235,z1+.032)),"satin")
def console(m,level,z0=-.42,z1=.62,y=(.30,.50),wide=.115,stuff="soft",floor=.2):
    rows=[]
    for z,h in((z1,y[1]+.02),(z1-.18,y[1]-.05),(z1-.34,y[1]-.09),(.02,y[1]-.10),(-.04,y[1]-.02),(z0,y[1]-.02)):rows.append([(-wide,floor,z),(-wide,h-.02,z),(-wide+.02,h,z),(wide-.02,h,z),(wide,h-.02,z),(wide,floor,z)])
    m.add(loft(rows,True,True,30),stuff)
    if level:return
    m.add(soft((0,y[1]+.0,(z0-.04)/2),(wide*1.9,.06,abs(z0+.02)),4,4),"leather");t=y[1]-.092
    m.add(box((0,t+.004,.17),(wide*1.6,.008,.30),.003),"black");m.add(tube([(0,t,.22),(0,t+.055,.215)],.012,8),"satin");m.add(soft((0,t+.085,.21),(.045,.06,.055),3,2.6),"leather")
    for i in(-1,1):m.add(lathe_at([(0,.036),(.004,.037),(.004,.033),(-.0,.032),(-.0,0)],(i*.042,t+.008,.06),20),"satin")
    for i in range(4):m.add(box((-.045+i*.03,t+.011,.31),(.022,.006,.018),.002),"plastic")
def lathe_at(p,at,n):return moved(lathe(p,n,"y"),at)
def pedals(m,x,y,z):
    for i,(dx,w,h) in enumerate(((-.10,.06,.13),(0,.075,.06))):m.add(box((x+dx,y+.12-i*.0,z+i*-.01),(w,h,.012),.004,spin(x=-28)),"satin");m.add(tube([(x+dx,y+.14,z+.01),(x+dx,y+.27,z+.06)],.007,6),"iron")

def mirror(m,at,level,stuff="paint",joint="DoorL",wide=.19,high=.115,foot=(-.07,-.075,.0)):
    """A door mirror on its foot."""
    x,y,z=at;fx,fy,fz=foot;u=spin(y=-8);g=moved(soft((0,0,.012),(wide,high,.13),[6,3,1][level],3.2,lambda p:np.c_[p[:,0],p[:,1]*(1-.18*(p[:,0]>0)*p[:,0]/(wide/2)),p[:,2]*np.where(p[:,2]<0,.55,1)]),at,u)
    # From far off the mirror and its foot are one block that narrows towards the car.
    if level==2:g=reach(g,at,(x+max(-.24,fx*2.9),y+fy*1.2,z+fz))
    m.add(g,stuff,joint,True)
    if level==2:return
    m.add(moved(slab(rect(-wide*.36,-high*.30,wide*.36,high*.30).buffer(.014,quad_segs=2),.004,.001,lambda q:np.stack([-q[:,0],q[:,1],-.033-q[:,2]],-1)),at,u),"mirror",joint,True)
    if level==0:m.add(moved(slab(rect(-wide*.36,-high*.30,wide*.36,high*.30).buffer(.020,quad_segs=2),.004,.001,lambda q:np.stack([-q[:,0],q[:,1],-.029-q[:,2]],-1)),at,u),"black",joint,True)
    m.add(loft([[(x+fx+a*.02-.03,y+fy+.01*b-.01,z+fz+.05*c+.02) for a,b,c in((-1,-1,-1),(-1,-1,1),(1,1,1),(1,1,-1))],[(x-wide*.28+a*.02,y-high*.32+.01*b,z+.03*c+.02) for a,b,c in((-1,-1,-1),(-1,-1,1),(1,1,1),(1,1,-1))]],True,True,40),"black",joint,True)
def wiper(car,a,b,pivot,level):
    """An arm and a blade that lie on the windscreen."""
    if level:return
    way=(0,1,1.2);c=Chart(way);t=np.linspace(0,1,9)[:,None];q=V(*a)*(1-t)+V(*b)*t;p=car.skin.lift(c,c.flat(q));n=car.skin.normal(p);car.m.add(tube(p+n*.012,.006,5),"rubber");car.m.add(tube(p+n*.020,.0045,5),"black")
    k=p[4]+n[4]*.026;o=car.skin.lift(c,c.flat(V(*pivot)[None]))[0];car.m.add(tube([o+V(0,.012,0),(o+k)/2+V(0,.03,0),k],[.010,.007,.005],6),"black");car.m.add(moved(lathe([(0,.018),(.012,.016),(.014,0)],12,"y"),o),"black")
def projector(m,at,r,level,joint="Body",glow="head",d=None):
    """A lamp unit: a bright bowl and a lens in front of it."""
    if level==2:return
    u=None if d is None else spin(**d);n=[20,8][level]
    m.add(moved(lathe([(-.045,r*.35),(-.012,r*.92),(.004,r*1.04),(.008,r*1.1),(.003,r*1.16)],n,"z"),at,u),"chrome",joint,True)
    m.add(moved(lathe([(.0,r*.80),(.010,r*.6),(.017,r*.32),(.020,0)],n,"z"),at,u),glow,joint,True)
def strip(m,p,r,glow,level,joint="Body",flat=1):
    if level==2 or len(p)<2:return
    n=[14,5][level];p=np.stack([np.interp(np.linspace(0,1,n),np.linspace(0,1,len(p)),p[:,i]) for i in range(3)],-1) if len(p)>n else p
    m.add(tube(p,r,[6,4,3][level],flat=flat),glow,joint,True)
def number(m,at,back,level,wide=.50,high=.115,lean=0,joint="Body"):
    """A made-up number plate: the picture of its letters is drawn by the game."""
    if level==2:return
    k=-1 if back else 1;u=spin(x=lean*k)
    m.add(moved(slab(rounded(-wide/2,-high/2,wide/2,high/2,.008),.006,.0015,lambda q:np.stack([q[:,0]*k,q[:,1],q[:,2]*k],-1)),at,u),"plate",joint,uv=lambda p:np.stack([.5+(p[:,0]-at[0])*k/wide,.5+(p[:,1]-at[1])/high],-1))
    if level==0:m.add(moved(box((0,0,-.004*k),(wide+.03,high+.03,.008),.003),at,u),"black",joint)
def pipe(m,at,r,level,long=.18,n=None,flat=1):
    if level==2:return
    n=[22,10,6][level];g=lathe([(-long,r*.92),(0,r),(.004,r*.97),(0,r*.90),(-.05,r*.86),(-long*.8,r*.86),(-long*.8,0)],n,"z");P,N,T=g;P=P*(1,1,-1);N=N*(1,1,-1);m.add((P*(1,flat,1)+V(*at),N,T[:,::-1]),"chrome",twin=True)
def handle(car,z,y,level,joint="DoorL",wide=.19,flush=True):
    """A pull that sits in the door skin."""
    if level==2:return
    q=np.array([(0,y,z-wide/2),(0,y,z),(0,y,z+wide/2)]);p=car.skin.cast(q,V(1,0,0));o=p[1];n=car.skin.normal(p)[1]
    car.m.add(soft(o+n*.001,(.012,.040,wide+.03),[3,1][level],6),"black",joint,True);car.m.add(soft(o+n*.012,(.018,.026,wide),[4,2][level],4),"paint" if flush else "chrome",joint,True)

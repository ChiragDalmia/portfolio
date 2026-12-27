"""Bodywork as one smooth surface, cut into panels.

A body is a function that is negative inside. Panels are faces between seam lines drawn on it, and every
corner takes its normal from the function itself, so a cut never leaves a mark in the reflections."""
import bpy, numpy as np, shapely  # bpy brings mathutils with it
from mathutils import Vector
from mathutils.geometry import delaunay_2d_cdt
from scipy.interpolate import CubicSpline
from shapely.geometry import LineString, Point, Polygon
from shapely.ops import polygonize, unary_union

V=lambda *v:np.array(v,float)
unit=lambda v:v/np.maximum(np.linalg.norm(v,axis=-1,keepdims=True),1e-12)

def curve(*pts):
    """A line through points, smooth to the second derivative and straight beyond its ends."""
    k=np.array(sorted(pts),float);x,y=k.T
    if len(k)==1:return lambda t:np.full_like(np.asarray(t,float),y[0])
    s=CubicSpline(x,y,bc_type="natural");a,b=s(x[0],1),s(x[-1],1)
    return lambda t:np.where(t<x[0],y[0]+(t-x[0])*a,np.where(t>x[-1],y[-1]+(t-x[-1])*b,s(np.clip(t,x[0],x[-1]))))
def most(a,b,r,p=2.5):
    """The larger of two, with a rounded edge of about r that starts gently, the way a stylist draws it."""
    return np.minimum(np.maximum(a,b),-r)+(np.maximum(a+r,0)**p+np.maximum(b+r,0)**p)**(1/p)
least=lambda a,b,r,p=2.5:-most(-a,-b,r,p)
step=lambda a,b,t:(lambda k:k*k*k*(k*(k*6-15)+10))(np.clip((t-a)/(b-a),0,1))
bell=lambda t,w:np.exp(-(t/w)**2)
fold=lambda t,w:w*np.logaddexp(0,t/w)

class Chart:
    """Looks at the body along one direction, so a panel is a flat shape."""
    def __init__(s,d,up=(0,1,0)):
        s.d=unit(V(*d));u=V(*up)
        if abs(s.d@u)>.95:u=V(0,0,1)
        s.a=unit(np.cross(u,s.d));s.b=np.cross(s.d,s.a)
    def flat(s,p):return np.stack([p@s.a,p@s.b],-1)
    def deep(s,q,t):return q[...,:1]*s.a+q[...,1:2]*s.b+np.asarray(t)[...,None]*s.d
views={"side":(lambda q:np.stack([0*q[:,0],q[:,1],q[:,0]],-1),V(1,0,0)),"top":(lambda q:np.stack([q[:,0],0*q[:,0],q[:,1]],-1),V(0,1,0)),
    "front":(lambda q:np.stack([q[:,0],q[:,1],0*q[:,0]],-1),V(0,0,1)),"back":(lambda q:np.stack([q[:,0],q[:,1],0*q[:,0]],-1),V(0,0,-1))}

class Skin:
    def __init__(s,f,far=3.6,folds=None):s.f=f;s.far=far;s.folds=[] if folds is None else folds
    def cast(s,o,d,near=None):
        """Where rays coming in along -d first meet the body. Those that miss come back as nan."""
        n=len(o);t=np.linspace(s.far,-s.far,241);P=o[None]+t[:,None,None]*d
        v=s.f(P.reshape(-1,3)).reshape(len(t),n);inside=v<0;hit=inside.any(0);i=np.maximum(inside.argmax(0),1)
        hi,lo=t[i-1].copy(),t[i].copy()
        for _ in range(22):
            m=(hi+lo)/2;w=s.f(o+m[:,None]*d)<0;lo=np.where(w,m,lo);hi=np.where(w,hi,m)
        p=o+((hi+lo)/2)[:,None]*d;p[~hit]=np.nan;return p
    def lift(s,c,q):return s.cast(c.deep(q,np.zeros(len(q))),c.d)
    def normal(s,p,h=6e-4):
        g=np.stack([s.f(p+h*e)-s.f(p-h*e) for e in np.eye(3)],-1);return unit(g)
    def shifted(s,by):return Skin(lambda p:s.f(p)+by,s.far,s.folds)
    # ---- lines on the body
    def seam(s,view,pts,loop=False,bend=True,r=0):
        """A line drawn in one view and laid on the body. A loop may have round corners."""
        q=np.array(pts,float)
        if not isinstance(view,str):view=Chart(view);q=view.flat(q)  # Points in space, laid on along any direction.
        if loop:
            for _ in range(3 if bend else 0):n=np.roll(q,-1,0);q=np.stack([q*.75+n*.25,q*.25+n*.75],1).reshape(-1,2)
            g=Polygon(q)
            if r:g=g.buffer(-r,quad_segs=10).buffer(2*r,quad_segs=10).buffer(-r,quad_segs=10)
            q=np.array(g.exterior.coords)
        elif bend and len(q)>2:
            k=np.r_[0,np.cumsum(np.linalg.norm(np.diff(q,axis=0),axis=1))];q=CubicSpline(k,q)(np.linspace(0,k[-1],80))
        g=LineString(q);q=np.array([g.interpolate(t).coords[0] for t in np.linspace(0,g.length,max(8,int(g.length/.006)))])
        if isinstance(view,Chart):p=s.lift(view,q)
        else:place,d=views[view];p=s.cast(place(q),d)
        return Line(p[~np.isnan(p[:,0])],s)
    def ridge(s,way,pts,across,wide=.06,levels=(.15,.5,.85),n=60,m=41):
        """Finds where a fold runs, near a guide, so the corners of the mesh can follow it and its highlight stays straight."""
        d=unit(V(*way));q=np.array(pts,float);k=np.r_[0,np.cumsum(np.linalg.norm(np.diff(q,axis=0),axis=1))];q=np.stack([np.interp(np.linspace(0,k[-1],n),k,q[:,i]) for i in range(3)],-1);v=unit(V(*across));t=np.linspace(-wide,wide,m)
        P=s.cast((q[:,None]+t[None,:,None]*v).reshape(-1,3),d);N=s.normal(P).reshape(n,m,3);P=P.reshape(n,m,3);a=np.c_[np.zeros(n),np.cumsum(np.linalg.norm(np.nan_to_num(np.diff(N,axis=1)),axis=2),1)]
        for u in levels if hasattr(levels,"__len__") else np.linspace(.03,.97,levels):
            line=[]
            for i in range(n):
                if np.isnan(P[i]).any():continue
                line.append([np.interp(a[i,0]+(a[i,-1]-a[i,0])*u,a[i]+np.arange(m)*1e-9,P[i,:,c]) for c in range(3)])
            if len(line)>3:
                line=np.array(line)
                for _ in range(4):line[1:-1]=(line[:-2]+line[1:-1]*2+line[2:])/4
                line=s.cast(line,d);line=line[~np.isnan(line[:,0])];s.folds.append(Line(line,s))
class Line:
    """A seam. It knows which way the body faces along it, so no panel is cut by a line on the far side of the car."""
    def __init__(s,p,skin,middle=False):s.p=p;s.n=skin.normal(p);s.middle=middle
    def seen(s,d,least=.04):
        ok=s.n@d>least;i=np.where(np.diff(np.r_[1,ok.astype(int),1]))[0]
        # A line that dips into a crease for a moment is still the same line.
        for a,b in zip(i[::2],i[1::2]):
            if a and b<len(ok) and np.linalg.norm(s.p[b]-s.p[a-1])<.09:ok[a:b]=True
        cut=np.where(np.diff(ok.astype(int)))[0]+1
        return [q for q,k in zip(np.split(s.p,cut),np.split(ok,cut)) if k[0] and len(q)>1]

def thin(P,N,sag,turn,long,shut=True):
    """Keeps the corners of a dense line that its shape and its shading need."""
    n=len(P);keep=[0];i=0;turn=np.cos(turn);end=n if shut else n-1
    while i<end:
        j=i+1;best=j
        while j<=end:
            a,b=P[i],P[j%n];d=b-a;l=np.linalg.norm(d)
            if j>i+1:
                if l>long or N[i]@N[j%n]<turn:break
                m=P[np.arange(i+1,j)%n]-a;e=m-np.outer(m@d,d)/max(l*l,1e-12)
                if np.linalg.norm(e,axis=1).max()>sag:break
            best=j;j+=1 if j-i<24 else 3
        i=best
        if i<end or not shut:keep.append(i)
    return np.unique(np.array(keep)%n)

class Lod:
    """How finely things are cut: the largest error of place, of direction, and the longest side."""
    def __init__(s,sag,turn,long,small):s.sag=sag;s.turn=turn;s.long=long;s.small=small
def tile(skin,chart,poly,lod,hold=None):
    """Triangles over a flat shape, finer where the body curves."""
    rings=[];wide=poly.buffer(-.04).buffer(.045);shapely.prepare(wide)
    for g in [poly.exterior,*poly.interiors]:
        k=max(12,int(g.length/.004));q=np.array([g.interpolate(t,normalized=True).coords[0] for t in np.arange(k)/k])
        q=np.unique(np.r_[q,np.array(g.coords)[:-1]].round(6),axis=0);t=np.array([g.project(Point(*v)) for v in q]);q=q[np.argsort(t)]
        P=skin.lift(chart,q);ok=~np.isnan(P[:,0]);q,P=q[ok],P[ok];N=skin.normal(P);i=thin(P,N,lod.sag,lod.turn*1.3,lod.long)
        # Both edges of a window post are cut from fine points, or they would cross and take the post away.
        if lod.small>.03:j=thin(P,N,.0025,lod.turn,lod.long*.5);i=np.union1d(i,j[~shapely.contains_xy(wide,q[j,0],q[j,1])])
        rings.append((q[i],P[i],N[i]))
    q=np.concatenate([r[0] for r in rings]);P=np.concatenate([r[1] for r in rings]);N=np.concatenate([r[2] for r in rings])
    ends=np.cumsum([0]+[len(r[0]) for r in rings]);edges=[(a+i,a+(i+1)%(b-a)) for a,b in zip(ends,ends[1:]) for i in range(b-a)];edge=len(q);turns=None
    x0,y0,x1,y1=poly.bounds;h=lod.long;gx,gy=np.meshgrid(np.arange(x0+h*.4,x1,h),np.arange(y0+h*.4,y1,h*.87));gx=gx+(np.arange(len(gx))%2*h/2)[:,None]
    seeds=np.stack([gx.ravel(),gy.ravel()],-1);inner=poly.buffer(-lod.small*1.2);shapely.prepare(poly)
    def add(c):
        nonlocal q,P,N
        c=c[shapely.contains_xy(inner,c[:,0],c[:,1])] if len(c) and not inner.is_empty else c[:0]
        if not len(c):return 0
        p=skin.lift(chart,c);ok=~np.isnan(p[:,0]);c,p=c[ok],p[ok];q=np.r_[q,c];P=np.r_[P,p];N=np.r_[N,skin.normal(p)] if len(p) else N;return len(c)
    if lod.small<.04:
        for l in skin.folds:
            for b in l.seen(chart.d,.12):
                h=LineString(chart.flat(b)).intersection(inner)
                for c in h.geoms if hasattr(h,"geoms") else [h]:
                    if c.length<lod.small*2:continue
                    n=max(2,int(c.length/(lod.long*.3))+1);v=np.array([c.interpolate(t,normalized=True).coords[0] for t in np.linspace(0,1,n)]);p=skin.lift(chart,v);ok=~np.isnan(p[:,0]);v,p=v[ok],p[ok];i=len(q);q=np.r_[q,v];P=np.r_[P,p];N=np.r_[N,skin.normal(p)];edges+=[(i+j,i+j+1) for j in range(len(v)-1)]
        near=[q[edge:]] if len(q)>edge else []
        if near:# Folds may cross each other or an edge: let the cutter settle that once, before anything is refined.
            m,e,_,was,kept,_=delaunay_2d_cdt([Vector(v) for v in q],edges,[],0,1e-6,True);m=np.array([v[:] for v in m]);to=np.full(len(q),-1)
            for i,o in enumerate(was):
                for k in o:to[k]=i
            fresh=np.array([not o for o in was]);P2=np.empty((len(m),3));N2=np.empty((len(m),3));keep=[(i,o[0]) for i,o in enumerate(was) if o];i,o=np.array(keep).T;P2[i]=P[o];N2[i]=N[o]
            if fresh.any():P2[fresh]=skin.lift(chart,m[fresh]);N2[fresh]=skin.normal(P2[fresh])
            q,P,N=m,P2,N2;edges=[tuple(a) for a,o in zip(e,kept) if o];turns=[to[np.arange(a,b)] for a,b in zip(ends,ends[1:])]
        if near:seeds=seeds[np.min(np.linalg.norm(seeds[:,None]-near[0][None],axis=2),1)>lod.long*.28]
    add(seeds)
    def cut():
        out=delaunay_2d_cdt([Vector(v) for v in q],edges,[],0,1e-7,False);T=np.array(out[2]);T=T.reshape(-1,3)
        m=np.array([v[:] for v in out[0]]);c=m[T].mean(1);T=T[shapely.contains_xy(poly,c[:,0],c[:,1])]
        return m,T
    for _ in range(9):
        m,T=cut()
        if len(m)!=len(q):break
        E=np.unique(np.sort(np.r_[T[:,:2],T[:,1:],T[:,[2,0]]],1),axis=0)
        a,b=E.T;c=(q[a]+q[b])/2;l=np.linalg.norm(P[a]-P[b],axis=1);go=l>lod.small*2;a,b,c,l=a[go],b[go],c[go],l[go]
        inb=shapely.contains_xy(inner,c[:,0],c[:,1]);a,b,c,l=a[inb],b[inb],c[inb],l[inb]
        if not len(c):break
        p=skin.lift(chart,c);n=skin.normal(p);turn=np.arccos(np.clip((unit(N[a]+N[b])*n).sum(1),-1,1));sag=np.linalg.norm(p-(P[a]+P[b])/2-((p-(P[a]+P[b])/2)*unit(P[b]-P[a])).sum(1)[:,None]*unit(P[b]-P[a]),axis=1)
        bend=np.arccos(np.clip((N[a]*N[b]).sum(1),-1,1))
        bad=np.nan_to_num(np.maximum(np.maximum(turn/(lod.turn*.28),sag/lod.sag),np.where(bend>lod.turn,bend/lod.turn,0)));w=np.where(bad>1)[0]
        if not len(w):break
        # The worst first, and nothing within half a side of a point just added.
        w=w[np.argsort(-bad[w])];taken=[];tree=None;pick=[]
        cells={}
        for i in w:
            r=max(lod.small,l[i]*.45);k=(int(c[i][0]//r),int(c[i][1]//r));near=False
            for u in taken[-400:]:
                if abs(u[0]-c[i][0])<r and abs(u[1]-c[i][1])<r:near=True;break
            if not near:taken.append(c[i]);pick.append(i)
        if not add(c[pick]):break
    m,T=cut()
    if len(m)!=len(q):# The cutter merged some points: read the body again at the ones it kept.
        P=skin.lift(chart,m);N=skin.normal(P)
    on=np.abs(P[:,0])<max(2.5e-3,lod.sag*1.2);P[on,0]=0;N[on,0]=0;N=unit(N)
    # Outward is towards the eye of the chart.
    flip=np.einsum("ij,j->i",np.cross(P[T[:,1]]-P[T[:,0]],P[T[:,2]]-P[T[:,0]]),chart.d)<0;T[flip]=T[flip][:,::-1]
    return P,N,T,(turns or [np.arange(a,b) for a,b in zip(ends,ends[1:])]) if len(m)==len(q) else []

class Open(Exception):
    """No closed face round a seed."""
def face(chart,lines,seed,skin):
    """The face between some lines that holds a seed point."""
    flat=[]
    for l in lines:
        flat+=[LineString(chart.flat(q)) for q in l.seen(chart.d)]
    net=unary_union(flat);at=Point(*chart.flat(V(*seed)[None])[0]);faces=[g for g in polygonize(net) if g.contains(at)]
    if not faces:raise Open(chart,lines,seed)
    return min(faces,key=lambda g:g.area)

def panel(skin,chart,lines,seed,lod,gap=.0022,lip=.0022,deep=.012,r=.006,grow=0,flip=False,mid=True):
    """One pressed panel: its face, a rolled edge and a flange that turns in. Returns corners, normals, triangles and which are flange."""
    g=face(chart,lines,seed,skin);g=g.buffer(grow) if grow else g;d=gap+lip;h=g
    if d or r:
        # Edges draw back from their seams, but not from the middle of the car, where the other half goes on.
        m=[LineString(chart.flat(q)) for l in lines if l.middle for q in l.seen(chart.d,0)];m=unary_union(m) if m else None;rim=g.boundary if m is None else g.boundary.difference(m.buffer(1e-4))
        h=g.difference(rim.buffer(max(d,1e-5),quad_segs=4));big=lambda k:max(k.geoms,key=lambda i:i.area) if hasattr(k,"geoms") else k;h=big(h)
        if r:k=h.buffer(-r,quad_segs=4).buffer(r,quad_segs=4);h=big(k if m is None else unary_union([k,h.intersection(m.buffer(r*3))]).buffer(1e-5))
    return edge(skin,chart,h,lod,lip,deep,flip,mid)
def edge(skin,chart,h,lod,lip,deep,flip=False,mid=True):
    P,N,T,rings=tile(skin,chart,h,lod);Ps,Ns,Ts,rim=[P],[N],[T],[np.zeros(len(P),bool)];n=len(P)
    if deep:
        for ring in rings:
            p,m=P[ring],N[ring];k=len(ring)
            # The middle of the car is no edge.
            on=mid&(np.abs(p[:,0])<2e-3);t=unit(np.roll(p,-1,0)-np.roll(p,1,0));a,b=p-np.roll(p,1,0),np.roll(p,-1,0)-p
            t=unit(unit(a)+unit(b));out=unit(np.cross(t,m))
            probe=p[k//3:k//3+1]+out[k//3:k//3+1]*.002
            if h.contains(Point(*chart.flat(probe)[0])):out=-out
            for d,w,dirn in [(lip*.35,lip*.75,unit(m*.6+out)),(deep,lip,out)]:
                Ps.append(p+out*w-m*d);Ns.append(dirn);rim.append(np.ones(k,bool))
            i=np.arange(k);j=(i+1)%k;use=~(on&on[j]);i,j=i[use],j[use]
            for lo,hi in [(ring,n),(None,n+k)]:
                a0,b0=(ring[i],ring[j]) if lo is not None else (n+i,n+j);a1,b1=hi+i,hi+j;q=np.r_[np.stack([a0,a1,b1],1),np.stack([a0,b1,b0],1)];Ts.append(q)
            n+=2*k
    P,N,T,rim=np.concatenate(Ps),np.concatenate(Ns),np.concatenate(Ts),np.concatenate(rim)
    if deep:
        g=np.cross(P[T[:,1]]-P[T[:,0]],P[T[:,2]]-P[T[:,0]]);w=(g*(N[T].sum(1))).sum(1)<0;T[w]=T[w][:,::-1]
    if flip:N=-N;T=T[:,::-1]
    return P,N,T,rim
def ribbon(line,skin,lod,wide=.024,deep=.011):
    """The dark strip behind a gap, so nobody looks through the car."""
    p,n=line.p,line.n;i=thin(p,n,lod.sag*2,lod.turn*1.6,lod.long,False);p,n=p[i],n[i]
    if len(p)<2:return None
    t=np.gradient(p,axis=0);s=unit(np.cross(unit(t),n))*wide/2;k=len(p);P=np.r_[p-n*deep-s,p-n*deep+s];a=np.arange(k-1)
    T=np.r_[np.stack([a,a+1,a+k],1),np.stack([a+1,a+k+1,a+k],1)];g=np.cross(P[T[:,1]]-P[T[:,0]],P[T[:,2]]-P[T[:,0]]);N=np.r_[n,n]
    w=(g*N[T[:,0]]).sum(1)<0;T[w]=T[w][:,::-1];return P,N,T,np.ones(len(P),bool)

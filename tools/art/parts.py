"""Turned, lofted, pressed and padded parts, and the model they are put into."""
import json, os, struct, subprocess, tempfile
import numpy as np
from mathutils import Vector
from mathutils.bvhtree import BVHTree
from mathutils.geometry import delaunay_2d_cdt
from scipy.interpolate import CubicSpline
from shell import V, unit

# What each thing is made of: how the game shades it, then colour and roughness. Paint takes the colour of the car.
KINDS=["paint","trim","gloss","rubber","chrome","alloy","glass","lens","red","head","tail","amber","reverse","leather","plastic","cloth","dial","plate","tyre","disc","under","wood","mesh","flat","screen","mirror","pane"]
STUFF={"paint":("paint",(1,1,1),.3),"seam":("paint",(.62,.62,.62),.4),"trim":("trim",(1,1,1),.35),"black":("gloss",(.012,.012,.014),.08),"plastic":("plastic",(.03,.031,.034),.55),"rubber":("rubber",(.014,.014,.015),.8),
    "chrome":("chrome",(.78,.79,.8),.06),"satin":("alloy",(.42,.43,.45),.28),"alloy":("alloy",(.5,.51,.53),.2),"dark":("alloy",(.05,.052,.058),.25),"iron":("alloy",(.12,.115,.11),.6),
    "glass":("glass",(.02,.028,.027),.02),"pane":("pane",(.016,.021,.022),.05),"lens":("lens",(.9,.92,.95),.02),"red":("red",(.5,.008,.012),.05),"head":("head",(.9,.95,1),.1),"drl":("head",(.95,.97,1),.2),"tail":("tail",(.9,.02,.015),.2),
    "amber":("amber",(1,.36,.02),.2),"reverse":("reverse",(.9,.92,.95),.2),"leather":("leather",(1,1,1),.5),"soft":("plastic",(.022,.022,.025),.7),"grey":("plastic",(.16,.165,.175),.6),"roof":("cloth",(.42,.41,.39),.9),
    "carpet":("cloth",(.02,.02,.022),.95),"dial":("dial",(.02,.02,.025),.2),"screen":("screen",(.02,.03,.05),.1),"plate":("plate",(.8,.8,.76),.4),"tyre":("tyre",(.021,.021,.022),.82),"disc":("disc",(.4,.4,.41),.3),
    "brake":("trim",(1,1,1),.35),"under":("under",(.013,.013,.014),.9),"well":("under",(.008,.008,.009),.95),"wood":("wood",(.3,.15,.06),.35),"mesh":("mesh",(.02,.02,.022),.4),"mirror":("mirror",(.8,.82,.85),.02),
    "white":("flat",(.82,.82,.8),.35),"cream":("flat",(.75,.68,.53),.45),"navy":("flat",(.02,.045,.12),.4),"orange":("flat",(.85,.24,.03),.4),"yellow":("flat",(.9,.6,.04),.35),"redpaint":("flat",(.55,.03,.025),.35),
    "canvas":("cloth",(.055,.05,.047),.92),"tan":("leather",(.3,.16,.08),.5),"stripe":("cloth",(.7,.66,.58),.85),"green":("flat",(.03,.16,.12),.4),"grip":("rubber",(.02,.02,.02),.9)}

def auto(P,T,crease=38,weld=True):
    """Normals for made geometry: smooth across gentle folds, sharp across hard ones."""
    P=np.asarray(P,float);T=np.asarray(T,int).reshape(-1,3)
    if weld:_,first,inv=np.unique(P.round(5),axis=0,return_index=True,return_inverse=True);P=P[first];T=inv.reshape(-1)[T]
    T=T[(T[:,0]!=T[:,1])&(T[:,1]!=T[:,2])&(T[:,0]!=T[:,2])];g=np.cross(P[T[:,1]]-P[T[:,0]],P[T[:,2]]-P[T[:,0]]);ok=np.linalg.norm(g,axis=1)>1e-12;T,g=T[ok],g[ok];u=unit(g)
    e=np.stack([P[T[:,(k+1)%3]]-P[T[:,k]] for k in range(3)],1);w=np.stack([np.arccos(np.clip((unit(e[:,k])*unit(-e[:,(k+2)%3])).sum(1),-1,1)) for k in range(3)],1)
    use=[[] for _ in P]
    for i,t in enumerate(T):
        for k in range(3):use[t[k]].append((i,k))
    c=np.cos(np.radians(crease));pos,nor,out,seen=[],[],np.zeros_like(T),{}
    for v,l in enumerate(use):
        if not l:continue
        f=[a for a,_ in l];U=u[f];W=(w[[a for a,_ in l],[b for _,b in l]]*np.sqrt(np.linalg.norm(g[f],axis=1)))[:,None];near=(U@U.T)>c;N=unit((near[:,:,None]*(U*W)[None]).sum(1))
        for (a,b),n in zip(l,N):
            key=(v,*np.round(n,2));i=seen.get(key)
            if i is None:seen[key]=i=len(pos);pos.append(P[v]);nor.append(n)
            out[a,b]=i
    return np.array(pos),np.array(nor),out
def weave(m,n,shut_m=False,shut_n=False):
    """Triangles of a grid of m rows of n."""
    i,j=np.meshgrid(np.arange(m if shut_m else m-1),np.arange(n if shut_n else n-1),indexing="ij");i,j=i.ravel(),j.ravel();a,b=i*n+j,i*n+(j+1)%n;c,d=((i+1)%m)*n+(j+1)%n,((i+1)%m)*n+j
    return np.r_[np.stack([a,b,c],1),np.stack([a,c,d],1)]
def loft(rows,shut=True,caps=True,crease=38):
    """Skin over a row of sections of equal count. Corners run anticlockwise seen from the far end."""
    R=np.array(rows,float);m,n=R.shape[:2];P=R.reshape(-1,3);T=[weave(m,n,False,shut)]
    if caps and shut:
        for r,flip in((0,False),(m-1,True)):
            i=np.arange(1,n-1);t=np.stack([np.full(n-2,r*n),r*n+i,r*n+i+1],1);T.append(t if flip else t[:,::-1])
    T=np.concatenate(T);c=P.mean(0);return outward(*auto(P,T,crease))
def outward(P,N,T):
    v=np.einsum("ij,ij->i",P[T[:,0]],np.cross(P[T[:,1]],P[T[:,2]])).sum()
    return (P,N,T) if v>=0 else (P,-N,T[:,::-1])
def lathe(profile,n=32,axis="x",crease=30,sweep=1,start=0,shut=False):
    """Turns (along, radius) pairs round an axis."""
    a=(np.arange(n if sweep==1 else n+1)/n*sweep+start)*2*np.pi;q=np.array(profile,float);R=np.stack([np.stack([np.full(len(a),x),r*np.cos(a),r*np.sin(a)],-1) for x,r in q])
    T=weave(len(q),len(a),shut,sweep==1);P,N,T=auto(R.reshape(-1,3),T,crease);g=np.cross(P[T[:,1]]-P[T[:,0]],P[T[:,2]]-P[T[:,0]])
    return turn(P,N,T,axis)
def turn(P,N,T,axis):
    if axis=="x":return P,N,T
    k=[1,0,2] if axis=="y" else [2,1,0];return P[:,k],N[:,k],T[:,::-1]
def tube(path,r,n=8,shut=False,bend=0,caps=True,flat=1):
    """A bar along a path, the same all the way or with a radius per point."""
    p=np.array(path,float)
    if bend and len(p)>2:k=np.r_[0,np.cumsum(np.linalg.norm(np.diff(p,axis=0),axis=1))];p=CubicSpline(k,p)(np.linspace(0,k[-1],bend))
    r=np.interp(np.linspace(0,1,len(p)),np.linspace(0,1,len(np.atleast_1d(r))),np.atleast_1d(r));t=unit(np.roll(p,-1,0)-np.roll(p,1,0)) if shut else unit(np.gradient(p,axis=0));u=np.cross(t[0],(0,1,0) if abs(t[0][1])<.9 else (1,0,0));rows=[]
    for i in range(len(p)):
        u=unit(u-t[i]*(u@t[i]));w=np.cross(t[i],u);a=np.arange(n)/n*2*np.pi;rows.append(p[i]+r[i]*(np.cos(a)[:,None]*u+flat*np.sin(a)[:,None]*w))
    if shut:return outward(*auto(np.array(rows).reshape(-1,3),weave(len(p),n,True,True),50))
    return loft(rows,True,caps,50)
def box(at,size,r=.004,spin=None):
    """A box with bevelled edges that keep the light of the faces beside them."""
    h=np.array(size,float)/2;r=min(r,h.min()*.95);s=np.array([(a,b,c) for a in(-1,1) for b in(-1,1) for c in(-1,1)],float);P,N=[],[]
    for k in range(3):
        o=np.eye(3)[k];P.append(s*(h-r*(1-o)));N.append(s*o)
    P,N=np.concatenate(P),np.concatenate(N);T=[];idx=lambda a,b,c:(a>0)*4+(b>0)*2+(c>0)
    def quad(q):
        g=np.cross(P[q[1]]-P[q[0]],P[q[2]]-P[q[0]]);m=N[list(q)].sum(0);q=q if g@m>0 else q[::-1];T.extend([(q[0],q[1],q[2]),(q[0],q[2],q[3])])
    for k in range(3):
        a,b=(k+1)%3,(k+2)%3
        for e in(-1,1):
            f=[]
            for i,j in((-1,-1),(1,-1),(1,1),(-1,1)):c=[0,0,0];c[k]=e;c[a]=i;c[b]=j;f.append(k*8+idx(*c))
            quad(f)
        for i in(-1,1):
            for j in(-1,1):
                c=[0,0,0];c[a]=i;c[b]=j;c[k]=-1;d=c.copy();d[k]=1;quad([a*8+idx(*c),b*8+idx(*c),b*8+idx(*d),a*8+idx(*d)])
    for c in s:
        i=idx(*c);t=[i,8+i,16+i];g=np.cross(P[t[1]]-P[t[0]],P[t[2]]-P[t[0]]);T.append(t if g@c>0 else t[::-1])
    P=P@spin.T if spin is not None else P;N=N@spin.T if spin is not None else N;return P+np.array(at,float),N,np.array(T)
def soft(at,size,k=4,e=3.2,warp=None,spin=None):
    """A cushion: a ball pushed towards a box. warp moves its corners before it is lit."""
    P,T=[],[];t=np.tan(np.linspace(-1,1,k+1)*np.pi/4)
    for a in range(3):
        for s in(-1,1):
            i=len(P)
            for u in t:
                for v in t:c=[0,0,0];c[a]=s;c[(a+1)%3]=u;c[(a+2)%3]=v;P.append(c)
            w=weave(k+1,k+1)+i;T.append(w if s>0 else w[:,::-1])
    P=np.array(P,float);P/=((np.abs(P)**e).sum(1)**(1/e))[:,None];P=P*np.array(size,float)/2
    if warp:P=warp(P)
    P=P@spin.T if spin is not None else P;return outward(*auto(P+np.array(at,float),np.concatenate(T),70))
def slab(poly,depth,bevel=.002,place=None,back=True,crease=30):
    """A flat shape with thickness and a bevel. place maps (u,v,out) to the car."""
    out=[];g=poly.buffer(-bevel) if bevel else poly
    if g.geom_type!="Polygon":g=max(g.geoms,key=lambda k:k.area)
    def ring(h):
        q=[np.array(h.exterior.coords)[:-1],*[np.array(i.coords)[:-1] for i in h.interiors]];return q
    R=ring(g);q=np.concatenate(R);ends=np.cumsum([0]+[len(r) for r in R]);E=[(a+i,a+(i+1)%(b-a)) for a,b in zip(ends,ends[1:]) for i in range(b-a)]
    import shapely
    m=delaunay_2d_cdt([Vector(v) for v in q],E,[],0,1e-7,False);T=np.array(m[2]).reshape(-1,3);f=np.array([v[:] for v in m[0]]);c=f[T].mean(1);T=T[shapely.contains_xy(g,c[:,0],c[:,1])];P=[np.c_[f,np.full(len(f),depth)]];Ts=[T];n=len(f)
    if back:P.append(np.c_[f,np.zeros(len(f))]);Ts.append(T[:,::-1]+n);n*=2
    for r in R:
        k=len(r);t=unit(np.roll(r,-1,0)-r)+unit(r-np.roll(r,1,0));o=unit(np.stack([t[:,1],-t[:,0]],-1))*bevel;s=1 if Polygon_ccw(r) else -1;s=s if r is R[0] else -s;w=r+o*(s if r is R[0] else -s)
        rows=[np.c_[r,np.full(k,depth)],np.c_[w,np.full(k,depth-bevel)],np.c_[w,np.zeros(k)]] if bevel else [np.c_[r,np.full(k,depth)],np.c_[r,np.zeros(k)]]
        P.append(np.concatenate(rows));Ts.append(weave(len(rows),k,False,True)+n);n+=k*len(rows)
    P=np.concatenate(P);T=np.concatenate(Ts);P,N,T=outward(*auto(P,T,crease))
    if place:
        o=place(np.zeros((1,3)))[0];M=np.stack([place(np.eye(3)[k:k+1])[0]-o for k in range(3)]);P=P@M+o;N=N@M;
        if np.linalg.det(M)<0:T=T[:,::-1]
    return P,N,T
def Polygon_ccw(r):x,y=r.T;return (x*np.roll(y,-1)-np.roll(x,-1)*y).sum()>0
def spin(x=0,y=0,z=0):
    a,b,c=np.radians([x,y,z]);X=np.array([[1,0,0],[0,np.cos(a),-np.sin(a)],[0,np.sin(a),np.cos(a)]]);Y=np.array([[np.cos(b),0,np.sin(b)],[0,1,0],[-np.sin(b),0,np.cos(b)]]);Z=np.array([[np.cos(c),-np.sin(c),0],[np.sin(c),np.cos(c),0],[0,0,1]]);return Y@X@Z
def reach(g,at,to):
    """The side of a far mirror that faces the car, drawn in to where its arm begins."""
    P=g[0];s=np.sign(at[0]);k=P[:,0]*s<at[0]*s;P[k]=np.array(to)+(P[k]-np.array(at))*(0,.4,.5);return g
def moved(g,at=(0,0,0),turn=None,size=1):
    P,N,T,*r=g;P=P*size
    if turn is not None:P=P@turn.T;N=N@turn.T
    return P+np.array(at,float),N,T,*r

class Model:
    """Parts by joint and by what they are made of. Parts marked twin are drawn once and mirrored in the game."""
    def __init__(s,name):s.name=name;s.joints=[("Body",-1,(0,0,0))];s.parts=[];s.info={}
    def joint(s,name,at,parent=0):s.joints.append((name,parent,tuple(float(v) for v in at)));return len(s.joints)-1
    def add(s,g,stuff,joint="Body",twin=False,rim=None,uv=None):
        """uv gives a picture its place: a function from corners to 0..1 pairs. A part for several wheels names them all."""
        if g is None:return
        P,N,T,*r=g
        if not len(T):return
        if rim and r and r[0].any():# Edges and flanges may be another material than the face.
            f=r[0][T].any(1)
            for sel,m in((~f,stuff),(f,rim)):
                t=T[sel]
                if len(t):u,i=np.unique(t,return_inverse=True);s.parts.append([P[u],N[u],i.reshape(-1,3),m,joint,twin,None])
            return
        u,i=np.unique(T,return_inverse=True);s.parts.append([P[u],N[u],i.reshape(-1,3),stuff,joint,twin,None if uv is None else np.clip(uv(P[u]),0,1)])
    def tris(s):return sum(len(p[2])*(2 if p[5] else 1)*(len(p[4]) if type(p[4]) is tuple else 1) for p in s.parts)
    def whole(s):
        """Every part where it stands, both sides."""
        out=[];at={j[0]:np.array(j[2]) for j in s.joints}
        for P,N,T,m,j,twin,_ in s.parts:
            for k in j if type(j) is tuple else (None,):
                p=P+at[k] if k else P;out.append((p,N,T,m,k or j))
                if twin:out.append((p*(-1,1,1),N*(-1,1,1),T[:,::-1],m,other(k or j)))
        return out
    def shade(s,rays=48,reach=.7,floor=True,seed=5):
        """How much light reaches each corner, felt out with rays against the whole car."""
        P,T,n=[],[],0
        for p,_,t,m,j in s.whole():
            if m in("glass","lens"):continue
            P.append(p);T.append(t+n);n+=len(p)
        tree=s.tree=BVHTree.FromPolygons(np.concatenate(P).tolist(),np.concatenate(T).tolist(),epsilon=0);g=np.random.default_rng(seed);d=unit(g.normal(size=(rays,3)));s.ao=[]
        for p,nrm,t,m,j,*_ in s.parts:
            a=np.empty(len(p));p=p+np.array(next(k[2] for k in s.joints if k[0]==j[0])) if type(j) is tuple else p
            for i,(o,k) in enumerate(zip(p,nrm)):
                w=d+k*1.02;w=unit(w);o=Vector(o+k*.0025);open_=0
                for v in w:
                    h=tree.ray_cast(o,Vector(v),reach);open_+=1 if h[0] is None else min(1,(h[3]/reach)**.8)*.8
                a[i]=open_/rays
            s.ao.append(a)
other=lambda j:j[:-1]+{"L":"R","R":"L"}[j[-1]] if j[-1] in "LR" else j

def order(T):
    """Puts triangles next to their neighbours and numbers corners as they come up, which packs small and draws fast."""
    edge={}
    for i,t in enumerate(T):
        for k in range(3):edge.setdefault(frozenset((int(t[k]),int(t[(k+1)%3]))),[]).append(i)
    done=np.zeros(len(T),bool);out=[]
    for s in range(len(T)):
        if done[s]:continue
        stack=[s]
        while stack:
            i=stack.pop()
            if done[i]:continue
            done[i]=True;out.append(i);t=T[i]
            for k in range(3):stack+=[j for j in edge[frozenset((int(t[k]),int(t[(k+1)%3])))] if not done[j]]
    T=T[out];first={};new=np.empty_like(T)
    for a,t in enumerate(T):
        for b,v in enumerate(t):new[a,b]=first.setdefault(int(v),len(first))
    return new,np.array(list(first))
def oct(n):
    n=n/np.abs(n).sum(1,keepdims=True);q=n[:,:2].copy();low=n[:,2]<0;s=np.where(q>=0,1,-1);q[low]=((1-np.abs(n[:,1::-1]))*s)[low];return q
GRID=4000
FELT=np.array([(.78,.11,.11),(.11,.78,.11),(.11,.11,.78),(.45,.45,.1),(.1,.45,.45),(.45,.1,.45),(1/3,1/3,1/3)])
def spread(m,P,N,A,T,at,rays=20):
    """The dark of a narrow gap must not run out over a big triangle, nor the dark under a panel that covers one end of it. So a corner of one takes the light its open metal has near that corner, instead of its own."""
    d=unit(np.random.default_rng(7).normal(size=(rays,3)));out,w=np.zeros(len(P)),np.zeros(len(P));P=P+at
    for t in T:
        p,n=P[t],N[t];size=np.linalg.norm(np.cross(p[1]-p[0],p[2]-p[0]));near,a=np.eye(3),A[t]
        if size>.0012:
            felt=[]
            for b in FELT:
                up=unit((b@n)[None])[0];o=Vector(b@p+up*.012);h=[m.tree.ray_cast(o,Vector(r),.7)[3] for r in unit(d+up*1.02)]
                felt.append((sum(1 if k is None else min(1,(k/.7)**.8)*.8 for k in h)/rays,sum(k is not None and k<.05 for k in h)<rays*.7))
            felt,seen=np.array(felt).T
            if seen.any():near=FELT**2*seen[:,None];near/=near.sum(0);a=felt@near
        for k,v in enumerate(t):out[v]+=a[k]*size;w[v]+=size
    return np.where(w>0,out/np.maximum(w,1e-12),A)
def settle(P,N,T,middle):
    """The rounded lip of a seam must not bend the light over the whole panel once the narrow ring beside it is thinned away: a corner far off its own faces takes the side the big ones have."""
    key={};own=[key.setdefault(tuple(k),[]) for k in np.round(P*GRID).astype(int)]
    for t in T:
        p=P[t];n=np.cross(p[1]-p[0],p[2]-p[0])
        for v in t:own[v].append(n)
    out=N.copy()
    for i,(n,faces) in enumerate(zip(N,own)):
        if not faces:continue
        f=np.array(faces);size=np.linalg.norm(f,axis=1);to=(f*((f@n)>size*.5)[:,None]).sum(0)
        if middle is not None and abs(P[i,0]+middle)<.002:to[0]=0
        l=np.linalg.norm(to)
        if l<1e-9:continue
        to/=l;k=min(1,max(0,(np.degrees(np.arccos(min(1,to@n)))-7)/9));out[i]=n*(1-k)+to*k
    return unit(out)
def thin(m,pieces,most):
    """Hands every piece to thin.mjs and takes back the triangles that stay."""
    with tempfile.TemporaryDirectory() as d:
        a,b=os.path.join(d,"a"),os.path.join(d,"b")
        with open(a,"wb") as f:
            f.write(struct.pack("<2i",len(pieces),most))
            for P,N,A,U,T,n in pieces:f.write(struct.pack("<3i",len(P),len(T),n)+P.astype("<f4").tobytes()+np.c_[N,A,U[:,0]].astype("<f4").tobytes()+T.astype("<i4").tobytes())
        subprocess.run(["node",os.path.join(os.path.dirname(os.path.abspath(__file__)),"thin.mjs"),a,b],check=True);v=np.fromfile(b,"<i4")
    m.off,at,out=v[0]/1000,1,[]
    for p in pieces:n=v[at];out.append(v[at+1:at+1+n*3].reshape(-1,3));at+=1+n*3
    m.left=sum(len(t)*p[5] for t,p in zip(out,pieces));return out
def pack(m,most=0):
    """A model as bytes: a list of parts, then each kind of number on its own, as steps from the one before."""
    names=[j[0] for j in m.joints];group={}
    for i,(P,N,T,stuff,j,twin,uv) in enumerate(m.parts):group.setdefault((stuff,j if type(j) is tuple else (j,),bool(twin),type(j) is tuple),[]).append(i)
    clear=lambda g:STUFF[g[0]][0] in("glass","lens","red");used=sorted({g[0] for g in group});parts=[];pieces=[];pos,nor,ao,uvs,idx=[],[],[],[],[]
    for g in sorted(group,key=lambda g:(clear(g),g[0],g[1])):
        P,N,A,U,T,n=[],[],[],[],[],0
        for i in group[g]:
            p,q,t,_,j,_,uv=m.parts[i]
            if not g[3]:p=p-np.array(m.joints[names.index(j)][2])  # Everything on a joint is kept as seen from it.
            P.append(p);N.append(q);A.append(m.ao[i]);U.append(uv if uv is not None else np.zeros((len(p),2)));T.append(t+n);n+=len(p)
        P,N,A,U,T=[np.concatenate(k) for k in(P,N,A,U,T)];N[np.isnan(N).any(1)]=(0,1,0)
        # The same corner is kept once.
        key=np.c_[np.round(P*GRID),np.round(oct(N)*2047),np.round(A*63),np.round(U*255)].astype(int);_,f,inv=np.unique(key,axis=0,return_index=True,return_inverse=True);T=inv.reshape(-1)[T];T=T[(T[:,0]!=T[:,1])&(T[:,1]!=T[:,2])&(T[:,0]!=T[:,2])];pieces.append([P[f],N[f],A[f],U[f],T,(2 if g[2] else 1)*len(g[1]),key[f],g])
    for (P,N,A,*_,key,g),fit in zip(pieces,thin(m,[p[:6] for p in pieces],most) if most else [p[4] for p in pieces]):
        if not len(fit):continue
        T,keep=order(fit);key=key[keep]
        if 2000<most<20000:N=N.copy();N[keep]=settle(P[keep],N[keep],T,m.joints[names.index(g[1][0])][2][0] if g[2] else None);key[:,3:5]=np.round(oct(N[keep])*2047)
        if not clear(g):key[:,5]=np.round(spread(m,P[keep],N[keep],A[keep],T,np.array(m.joints[names.index(g[1][0])][2]))*63)
        parts.append([used.index(g[0]),[names.index(j) for j in g[1]],int(g[2]),len(key),len(T)*3]+([1] if key[:,6:].any() else []));pos.append(key[:,:3]);nor.append(key[:,3:5]);ao.append(key[:,5]);uvs.append(key[:,6:] if key[:,6:].any() else key[:0,6:])
        top=0;code=[]
        for v in T.ravel():
            code.append(top-v)
            if v==top:top+=1
        idx.append(np.array(code))
    head=dict(m.info,name=m.name,joints=[[n,p,[round(v,4) for v in a]] for n,p,a in m.joints],stuff=[[KINDS.index(STUFF[u][0]),*[round(float(v)**(1/2.2)*255) for v in STUFF[u][1]],round(STUFF[u][2]*255)] for u in used],parts=parts)
    head=json.dumps(head,separators=(",",":")).encode();walk=lambda v:(lambda d:((d<<1)^(d>>15))&65535)(np.diff(v,axis=0,prepend=v[:1]*0).astype(np.int16).astype(np.int32));cat=np.concatenate;P,N=cat(pos),cat(nor)
    if np.abs(P).max()>32000:raise ValueError(m.name+" is too big")
    s=[walk(P[:,0]),walk(P[:,1]),walk(P[:,2]),walk(N[:,0]),walk(N[:,1]),cat(idx)];b=b"".join((v&255).astype(np.uint8).tobytes()+(v>>8).astype(np.uint8).tobytes() for v in s)+walk(cat(ao)).astype(np.uint8).tobytes()+cat(uvs).T.astype(np.uint8).tobytes()
    head+=b" "*(-len(head)%4);return struct.pack("<I",len(head))+head+b

"""Shapes for what has no pressed body: hulls, fuselages, frames of tube, and things on two wheels."""
from road import *
from closed import round_lamp, trim

def spline(q,n):
    """More points along a drawn line, bent like a batten."""
    q=np.array(q,float);k=np.r_[0,np.cumsum(np.linalg.norm(np.diff(q,axis=0),axis=1))];return CubicSpline(k,q)(np.linspace(0,k[-1],n))
def sheet(rows,crease=40,out=None,shut=False):
    """Skin over rows of points. out: a point behind it, or one for every row, which it looks away from."""
    R=np.array(rows,float);m,n=R.shape[:2];P,N,T=auto(R.reshape(-1,3),weave(m,n,False,shut),crease);o=R.mean((0,1)) if out is None else np.array(out,float);o=o if o.ndim==1 else o[np.abs(P[:,None,2]-o[None,:,2]).argmin(1)]
    if ((P-o)*N).sum()<0:N=-N;T=T[:,::-1]
    return P,N,T
def half(rows,crease=40,out=None):
    """The left half of something: its middle has no slope to either side, so both halves meet without a mark."""
    P,N,T=sheet(rows,crease,out);on=np.abs(P[:,0])<1e-4;N=N.copy();N[on,0]=0;return P,unit(N),T
def ends(rows):
    """Closes both ends of a row of open sections."""
    c=lambda r:[(0,np.mean([p[1] for p in r]),r[0][2])]*len(r);return [c(rows[0]),*rows,c(rows[-1])]
def along(z0,z1,n,tight=1.6):
    """Places from one end to the other, closer together at both."""
    t=np.linspace(-1,1,n);return z0+(z1-z0)*(np.sign(t)*(1-(1-np.abs(t))**tight)+1)/2
def bikewheel(m,name,R,wide,rim,style,lod,face="dark",dish=.012,wall="tyre"):
    """A wheel in the middle: its face is there on both sides, and its tyre leans round like a bow."""
    i=len(m.parts);wheel(m,(name,),R,wide*.7,rim,style,lod,face,dish);m.parts[i:]=[p for p in m.parts[i:] if p[3]!="tyre"]
    n=[56,24,12][lod];w=wide/2;h=R-rim+.012;m.add(lathe([(w*np.sin(a)*(1-.28*(np.cos(a)<0)*-np.cos(a)),rim-.012+h*(.5+.5*np.cos(a))) for a in np.radians(np.linspace(-150,150,[17,9,5][lod]))],n,crease=60),"tyre",(name,))
    if wall!="tyre" and lod<2:
        for s in(-1,1):m.add(lathe([(s*w*.86,rim-.002),(s*w*1.0,rim+h*.34)],n),wall,(name,))
def wire(m,R,rim,joint,lod,count=28,hub=.022,wide=.03):
    """Spokes that cross, from a hub to a rim."""
    if lod>1:return
    k=count if lod==0 else count//2
    for i in range(k):
        a=2*np.pi*i/k;s=1 if i%2 else -1;b=a+(.42 if i%4<2 else -.42);m.add(tube([(s*wide,hub*np.cos(a),hub*np.sin(a)),(s*.004,rim*np.cos(b),rim*np.sin(b))],.0016 if lod==0 else .003,3),"chrome",(joint,))
def fins(m,at,size,count,stuff,spin_=None,lod=0,**k):
    """A finned block: thin plates round a core."""
    x,y,z=at;w,h,l=size;m.add(moved(box((0,0,0),(w*.82,h,l*.82),.01),at,spin_),stuff,**k)
    if lod==0:
        for i in range(count):m.add(moved(box((0,-h/2+(i+.5)*h/count,0),(w,h/count*.38,l),.003),at,spin_),stuff,**k)
def grips(m,p,q,r=.017,joint="Fork",lod=0):
    m.add(tube([p,q],r,[10,6,4][lod]),"grip",joint,True)

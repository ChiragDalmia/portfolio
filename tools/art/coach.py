"""Tall boxes on wheels: a bus, and the house on a camper."""
from closed import *

class Box(Car):
    """A box with round edges that leans in a little towards the roof. eye is a point it can all be seen from; over is a second box that hangs out in front."""
    def __init__(s,**k):s.__dict__.update(dict(over=None,eye=(0,.55,0),crease=None,ledge=None,power=None,belt=1,roof=None,skirt=0),**k);s.skin=Skin(s.f,6.4)
    def f(s,p):
        x,y,z=np.abs(p[:,0]),p[:,1],p[:,2];w=s.half-s.tumble*np.maximum(y-s.belt,0)**1.5;k=x/s.half
        def shell(front,low):
            g=most(x-w,y-(s.high-s.crown*k*k),s.rail);g=most(g,z-(front(y)-s.bow*k**4),s.edge[0]);g=most(g,-z-(s.tail(y)-s.stern*k**4),s.edge[1]);return most(g,low-y,.03)
        g=shell(s.nose,s.sill)
        if s.over:g=least(g,np.maximum(shell(lambda y:s.over[0]-s.over[2]*np.maximum(s.over[1]+.45-y,0)**1.6,s.over[1]),-z-.2),.05)
        for az in s.axles:
            r=np.hypot(z-az,y-s.R);g=g-s.flare*np.exp(-(np.maximum(r-s.arch,0)/.05)**2)*step(s.half-.2,s.half-.05,x)
        return g
    def start(s,m,L,level):
        super().start(m,L,level);t=np.linspace(0,2*np.pi,1300);p=s.reach(V(*s.eye),np.stack([0*t,np.sin(t),np.cos(t)],-1));p=np.roll(p,-np.argmin(p[:,1]),0);s.lines["middle"]=Line(np.r_[p,p[1:3]],s.skin,True)
def split(c,g,right,left,joint="Body"):
    """A panel that is not the same on both sides."""
    P,N,T,*r=g
    if left:c.m.add((P,N,T),left,joint)
    if right:c.m.add((P*(-1,1,1),N*(-1,1,1),T[:,::-1]),right,joint)
def window(c,name,way=SIDE,joint="Body",twin=True,wide=.016,at=None):
    """Glass in an opening, with the black edge round it."""
    q=c.lines[name].p;o=q.mean(0);names=name if twin else "middle "+name;at=o if twin else at
    c.panel(way,names,at,"glass" if c.level<2 else "pane",joint,gap=.001,lip=0,deep=0,r=0,twin=twin)
    if c.level==0:c.ring(way,names,at,wide,"black",joint,twin,lift=.0008)
def grab(m,p,r=.016,stuff="yellow",lod=0,**k):
    if lod<2:m.add(tube(p,r,[7,4][lod]),stuff,**k)

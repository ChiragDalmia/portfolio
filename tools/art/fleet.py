"""Draws the fleet: python tools/art/fleet.py [names] [near,mid,far]. Each vehicle goes to city/art/cars three times, then `node tools/city/build.ts` packs them."""
import gzip, importlib, os, sys, time
sys.dont_write_bytecode=True;here=os.path.dirname(os.path.abspath(__file__));sys.path.insert(0,here)
import bpy, parts
FLEET=["coupe","sedan","hatch","taxi","wagon","pickup","van","camper","convertible","comet","racer","bus","moto","buggy","cart","bmx","jetski","launch","tug","plane"]
MOST={"near":33000,"mid":7000,"far":1400};DEEP={"bus":1.2,"tug":1.2,"buggy":1.2,"taxi":1.1,"wagon":1.1}
if __name__=="__main__":
    names=sys.argv[1].split(",") if len(sys.argv)>1 else FLEET;wanted=sys.argv[2].split(",") if len(sys.argv)>2 else list(MOST);shed=os.path.join(here,"../../city/art/cars")
    os.makedirs(shed,exist_ok=True)
    for n in names:
        for l,how in enumerate(MOST):
            if how not in wanted:continue
            t=time.time();m=importlib.import_module(n).make(l);was=m.tris();m.shade(rays=[48,32,24][l]);b=parts.pack(m,int(MOST[how]*DEEP.get(n,1)),how!="near");open(f"{shed}/{n}.{how}.bin","wb").write(b)
            print(n,how,was,"to",m.left,"triangles, off by at most",m.off,"mm,",len(gzip.compress(b,9)),"bytes,",round(time.time()-t),"s",flush=True)

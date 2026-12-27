import * as T from "./engine";
import { line,type Bowl } from "../../../city/bowl";
import type { Game } from "../../../city/game";
import { nearestAlong } from "../../../city/land";
import { specs } from "../../../city/ride";
import { clamp,type Point } from "../../../city/spatial";
import { Trail } from "../../../city/trail";
import type { World } from "../../../city/world";
import type { Light } from "./rig";
import { common } from "./shading";

const count=75,m=new T.Matrix4(),q=new T.Quaternion(),e=new T.Euler(),v=new T.Vector3(),s=new T.Vector3(),up=new T.Vector3(0,1,0),side=new T.Vector3();
type Bend={x:number;z:number;ix:number;iz:number;turn:number;far:number};
// The first sharp corner on the way, so a fast driver sees it coming.
function bend(line:Point[]):Bend|undefined{
  const marks:Point[]=[];let left=0;
  for(let i=1;i<line.length&&marks.length<44;i++){const a=line[i-1],b=line[i],d=Math.hypot(b.x-a.x,b.z-a.z);let t=left;for(;t<d&&marks.length<44;t+=4)marks.push({x:a.x+(b.x-a.x)*t/d,z:a.z+(b.z-a.z)*t/d});left=t-d}
  let best:Bend|undefined;
  for(let i=3;i<marks.length-3;i++){
    const a=marks[i-3],b=marks[i],c=marks[i+3],ix=b.x-a.x,iz=b.z-a.z,ox=c.x-b.x,oz=c.z-b.z,turn=Math.atan2(iz*ox-ix*oz,ix*ox+iz*oz),l=Math.hypot(ix,iz)||1;
    if(best&&(i*4>best.far+14||Math.abs(turn)<=Math.abs(best.turn)))continue;
    if(Math.abs(turn)>.8)best={x:b.x,z:b.z,ix:ix/l,iz:iz/l,turn,far:i*4};
  }
  return best;
}
// The trail runs down the middle of the road. Whoever drives it keeps to the right-hand lane, and whoever walks it to the pavement.
export function keep(w:World,from:Point,path:Point[],walks:boolean):Point[]{
  return path.map((p,i)=>{
    const road=i<path.length-1?w.tracks.find(t=>t.way.kind!=="bridge"&&t.way.kind!=="hill"&&nearestAlong(t,p,2).d<1.5):undefined;if(!road)return p;const {width,walk}=road.way,off=walks?walk>1?width/2+walk/2:0:width>6?width/4:0;if(!off)return p;
    const a=i?path[i-1]:from,b=path[i+1],turn=(q:Point,r:Point)=>{const x=r.x-q.x,z=r.z-q.z,l=Math.hypot(x,z)||1;return [-z/l,x/l]},[ax,az]=turn(a,p),[bx,bz]=turn(p,b),k=off/Math.max(.45,1+ax*bx+az*bz);
    return {...p,x:p.x+(ax+bx)*k,z:p.z+(az+bz)*k};
  });
}
// The way there is painted on the road itself, and a flare burns where it ends.
export class Guide {
  marks:T.InstancedMesh<T.BufferGeometry,T.ShaderMaterial>;flare:T.Mesh<T.BufferGeometry,T.ShaderMaterial>;way?:Point[];kept:Point[]=[];corner?:Bend;pinned?:Trail;tint=new T.Color();
  constructor(light:Light){
    const g=new T.BufferGeometry();g.setAttribute("position",new T.Float32BufferAttribute([0,0,2,1.45,0,.1,1.45,0,-1.5, 0,0,.5,-1.45,0,-1.5,-1.45,0,.1],3));g.setIndex([0,1,2,0,2,3,0,3,4,0,4,5]);
    this.marks=new T.InstancedMesh(g,new T.ShaderMaterial({transparent:true,depthWrite:false,side:T.DoubleSide,polygonOffset:true,polygonOffsetFactor:-4,polygonOffsetUnits:-8,uniforms:{...light,tint:{value:this.tint},time:light.time},
      vertexShader:"varying vec3 spot;varying float s;void main(){vec4 w=instanceMatrix*vec4(position,1.);s=instanceMatrix[1].y;spot=w.xyz;gl_Position=projectionMatrix*viewMatrix*w;}",
      fragmentShader:`varying vec3 spot;varying float s;uniform vec3 tint;${common} void main(){float p=fract(s*.11-time*1.25),w=smoothstep(.55,1.,p)+.68;float a=smoothstep(2.5,7.,length(spot-cameraPosition));gl_FragColor=vec4(emit(tint*(.9+w*1.9),1.).rgb,a*min(1.,w)*.92);}`}),count);
    this.marks.frustumCulled=false;this.marks.renderOrder=3;
    const c=new T.CylinderGeometry(1,1,1,18,1,true);c.translate(0,.5,0);
    this.flare=new T.Mesh(c,new T.ShaderMaterial({transparent:true,depthWrite:false,side:T.DoubleSide,blending:T.AdditiveBlending,uniforms:{...light,tint:{value:this.tint}},
      vertexShader:"varying vec3 spot;varying float up;varying vec3 nn;void main(){up=position.y;nn=normalize(vec3(position.x,0.,position.z));spot=(modelMatrix*vec4(position,1.)).xyz;gl_Position=projectionMatrix*viewMatrix*vec4(spot,1.);}",
      fragmentShader:`varying vec3 spot;varying float up;varying vec3 nn;uniform vec3 tint;${common} void main(){vec3 v=normalize(spot-cameraPosition);float d=length(spot-cameraPosition),rim=abs(dot(normalize(v*vec3(1.,0.,1.)),nn)),band=.75+.25*sin(spot.y*.9-time*5.);float a=pow(max(0.,1.-up),2.2)*(.25+.75*rim)*band*smoothstep(6.,15.,d);gl_FragColor=vec4(tint*a*(direct>.5?.7:1.7),a);}`}));
    this.flare.frustumCulled=false;this.flare.renderOrder=4;
  }
  // Down the lane, the marks show where the ball is pointed.
  lane({phase,aim}:Bowl,y:number){
    const on=phase==="aim"||phase==="power";this.marks.visible=on;this.flare.visible=false;if(!on)return;this.tint.set("#35e0ff");
    for(let i=0;i<6;i++){const d=1.6+i*2.2,k=.15;this.marks.setMatrixAt(i,m.compose(v.set(line.x+Math.sin(aim)*d,y+.1,line.z-Math.cos(aim)*d),q.setFromEuler(e.set(0,Math.PI-aim,0,"YXZ")),s.set(k,1,k)));(this.marks.instanceMatrix.array as Float32Array)[i*16+5]=d}
    this.marks.count=6;this.marks.instanceMatrix.needsUpdate=true;
  }
  // `trail` leads to where a job wants him. His own pin has a trail of its own, which the city knows nothing about.
  update(game:Game,trail:Trail,indoors:boolean,to:Point&{y?:number}|undefined,own:boolean,eye:T.PerspectiveCamera){
    // From the air the flare and the arrow on the glass lead better than paint that has no road to lie on.
    const kind=game.riding?specs[game.riding.model].kind:"foot";this.flare.visible=!!to;this.marks.visible=!!to&&kind!=="plane";if(!own)this.pinned=undefined;if(!to)return;
    this.tint.set(own?"#35e0ff":"#ffc51a");
    // Indoors a small light over the spot is enough.
    if(indoors){this.marks.visible=false;this.flare.position.set(to.x,to.y??game.hero.y,to.z);this.flare.scale.set(.7,2.6,.7);return}
    const h=game.hero;
    if(own){trail=this.pinned??=new Trail(game.plan);trail.step(game.plan,h,to,kind,game.time,game.cars)}
    if(trail.path!==this.way){this.way=trail.path;this.kept=kind==="foot"||kind==="bike"||kind==="car"?keep(game.world,h,this.way,kind==="foot"):this.way;this.corner=kind==="bike"||kind==="car"?bend([{x:h.x,z:h.z},...this.way]):undefined}
    // Straight on where there is no road to follow.
    const way:Point[]=kind==="plane"?[]:[{x:h.x,z:h.z},...this.kept];
    // Counted back from where it ends, so the marks lie still on the road and he runs over them.
    let all=0;for(let i=1;i<way.length;i++)all+=Math.hypot(way[i].x-way[i-1].x,way[i].z-way[i-1].z);let n=0,carry=all%6,go=0;
    for(let i=1;i<way.length&&n<count-3;i++){
      const a=way[i-1],b=way[i],d=Math.hypot(b.x-a.x,b.z-a.z);if(d<.01)continue;const yaw=Math.atan2(b.x-a.x,b.z-a.z);
      let t=carry;for(;t<d&&n<count-3;t+=6){
        const x=a.x+(b.x-a.x)*t/d,z=a.z+(b.z-a.z)*t/d,dist=Math.hypot(x-h.x,z-h.z),floor=Math.max(kind==="boat"?0:-.4,game.world.floor(x,z,h.y+1.5+dist*.24,.8));
        const y=Math.max(floor,.02)+(kind==="boat"?.3:.09),at=(dx:number,dz:number)=>Math.max(.02,game.world.floor(x+dx,z+dz,floor+1,.8)),fx=Math.sin(yaw)*1.4,fz=Math.cos(yaw)*1.4,flat=kind==="boat",slope=flat?0:Math.atan2(at(-fx,-fz)-at(fx,fz),2.8),bank=flat?0:Math.atan2(at(fz,-fx)-at(-fz,fx),2.8);
        const size=(kind==="foot"?.62:kind==="boat"?1.5:1.12)*(.6+.4*clamp(dist/14))*clamp((dist-1.2)/1.8,.01);
        this.marks.setMatrixAt(n,m.compose(v.set(x,y,z),q.setFromEuler(e.set(clamp(slope,-.7,.7),yaw,clamp(bank,-.5,.5),"YXZ")),s.set(size,1,size)));
        // The second column carries the distance so the pulse can run ahead.
        const el=this.marks.instanceMatrix.array as Float32Array;el[n*16+5]=go+t;n++;
      }
      carry=t-d;go+=d;
    }
    const b=kind==="bike"||kind==="car"?this.corner:undefined;
    if(b)for(let i=0;i<3&&n<count;i++){
      const way=Math.sign(b.turn),lx=b.iz*way,lz=-b.ix*way,big=1.1+Math.min(1,Math.hypot(b.x-h.x,b.z-h.z)/110),along=(i-.5)*2.7*big,x=b.x+b.ix*10+lx*along,z=b.z+b.iz*10+lz*along;
      side.set(lx,0,lz);this.marks.setMatrixAt(n,m.makeBasis(up,v.crossVectors(side,up),side).scale(s.set(big,1,big)).setPosition(x,Math.max(0,game.world.floor(x,z,h.y+12))+1.2+big,z));
      (this.marks.instanceMatrix.array as Float32Array)[n++*16+5]=-i*3;
    }
    this.marks.count=n;this.marks.instanceMatrix.needsUpdate=true;
    const y=to.y??Math.max(0,game.world.floor(to.x,to.z,60)),d=Math.hypot(to.x-eye.position.x,to.z-eye.position.z),wide=clamp(d/60,.95,3.6);
    this.flare.position.set(to.x,y,to.z);this.flare.scale.set(wide,clamp(d*.42,7,120),wide);
  }
  dispose(){for(const o of [this.marks,this.flare]){o.removeFromParent();o.geometry.dispose();o.material.dispose()}}
}

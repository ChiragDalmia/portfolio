import type { Actor,Game,Vehicle } from "../../../city/game";
import { shore } from "../../../city/land";
import { specs,speed } from "../../../city/ride";
import { clamp } from "../../../city/spatial";
import * as T from "./engine";
import { ARM,FOOT,HAND,NECK,PELVIS,THIGH } from "./motion";
import type { Scene } from "./scene";
import { common } from "./shading";
import { fountain,jets } from "./jets";
import { froth,surf,tide } from "./ocean";

// What moves on the water: churned foam behind a hull, the crest that runs off to each side, the ring of a splash, and the ripples round whatever floats.
const marks={
  vertexShader:`attribute vec4 at;attribute vec4 how;attribute vec3 run;
varying vec2 q;varying vec2 aim;varying vec3 world;varying float age;varying float kind;varying float much;varying float size;varying float part;varying float off;
uniform float time;uniform sampler2D grain;uniform sampler2D coast;uniform vec4 coastBox;uniform float rolled;
${surf}
${tide}
void main(){
  kind=how.z;age=kind>2.5?0.:(time-at.w)/how.w;much=run.z;q=position.xz;aim=vec2(sin(at.z),cos(at.z));part=how.w;
  float t=max(0.,time-at.w),grow=kind<.5?1.+age*.9:kind<1.5?1.+age*1.4:kind<2.5?.25+.95*(1.-pow(1.-clamp(age,0.,1.),2.4)):1.;
  vec2 side=vec2(aim.y,-aim.x),p=at.xy+(kind<2.5?run.xy*(1.-exp(-t*.55))/.55:vec2(0.))+side*q.x*how.x*grow+aim*q.y*how.y*(kind>1.5?grow:1.+age*.25);size=how.x*grow;
  vec2 uv=(p-coastBox.xy)/coastBox.zw,e=abs(uv-.5);off=max(e.x,e.y)>.499?-60.:texture2D(coast,uv).r*128.-64.;
  float up=rolled>.5&&p.x>40.&&p.x<270.&&p.y>-558.&&p.y<328.?surf(p,off).x:0.;up+=lifted(p,off,.5);
  world=vec3(p.x,.04+up+(kind>1.5&&kind<2.5?size*.025:0.),p.y);gl_Position=age<0.||age>=1.||how.x<=0.?vec4(2.,2.,2.,1.):projectionMatrix*viewMatrix*vec4(world,1.);
}`,
  fragmentShader:`varying vec2 q;varying vec2 aim;varying vec3 world;varying float age;varying float kind;varying float much;varying float size;varying float part;varying float off;
${common}
${tide}
${froth}
void main(){
  vec2 p=world.xz,side=vec2(aim.y,-aim.x),lean=vec2(0.);float n=texture2D(grain,p*.19).r*.6+texture2D(grain,p.yx*.53).g*.4,foam=0.,milk=0.,left=1.-age;
  if(kind<.5){
    float across=1.-smoothstep(.3,1.,abs(q.x)+(n-.5)*.9),along=1.-abs(q.y),k=across*along*much;
    foam=froth(p*1.3,k*left*left*1.35);milk=k*left*.62;lean=side*q.x*across*along*(n-.35)*left*1.6;
  }else if(kind<1.5){
    float h=exp(-q.x*q.x*7.)*(1.-abs(q.y))*much*left,torn=smoothstep(.3,.62,n+left*.25);
    lean=side*q.x*h*3.4;foam=froth(p*1.1,h*(1.2-age*1.5)*torn);milk=h*.12*left;
  }else if(kind<2.5){
    float r=length(q)+(n-.5)*.16,d=(r-.8)*8.,band=exp(-d*d);vec2 o=(side*q.x+aim*q.y)/max(.05,length(q));
    lean=o*(-d*band*1.5+cos(r*24.-age*9.)*.35*smoothstep(1.,.3,r))*left*min(1.,much);foam=froth(p*1.2,min(1.3,much)*(band*left+smoothstep(.85,.1,r)*max(0.,1.-age*1.25)*1.1));milk=smoothstep(.95,.2,r)*left*left*min(.6,much*.6)*smoothstep(.55,1.3,size);
  }else{
    float r=length(q),gap=(r-part)*size,near=exp(-max(0.,gap)*(kind>3.5?2.6:1.35))*smoothstep(1.,.7,r);vec2 o=(side*q.x+aim*q.y)/max(.05,r);
    lean=o*cos(gap*9.-time*4.6+(n-.5)*2.)*near*(.62+much*.6)*step(-.12,gap);
    // Foam gathers round a post or a hull. Whoever swims has none, and is seen through the water.
    float hard=step(kind,3.5);foam=hard*froth(p*1.7+time*.03,smoothstep(.34+much*.3,0.,abs(gap)+(n-.5)*.24)*(.55+much*.6));milk=hard*smoothstep(.2,0.,abs(gap))*.22*max(0.,much);
  }
  // The same small ripples as on the sea round it.
  vec2 fine=(texture2D(grain,p*.73+vec2(-time*.09,time*.07)).rg+texture2D(grain,p.yx*1.61+vec2(time*.12,-time*.08)).gb-1.)*.21;
  float ends=smoothstep(.1,-1.6,off),bend=length(lean);vec2 big=tide(p,.5).yz*force(p,off);
  vec3 v=normalize(world-cameraPosition),m=normalize(vec3(lean.x*.42+fine.x-big.x,1.,lean.y*.42+fine.y-big.y)),sunny=key*max(0.,sunDir.y)*.8+skyTop*.9;
  if(dot(m,v)>-.02)m=normalize(m-v*(dot(m,v)+.02));
  vec3 r=reflect(v,m);r.y=abs(r.y);float f=.02+.75*pow(1.-clamp(-dot(v,m),0.,1.),4.6);
  vec3 c=mix(vec3(.006,.05,.075)*sunny,skyColor(normalize(r)),f);c+=key*pow(max(0.,dot(m,normalize(sunDir-v))),420.)*3.;
  float a=min(.62,bend*.9)*(kind>3.5?.4:1.);c=mix(c,vec3(.16,.42,.42)*sunny,milk/(milk+a+.001));a=max(a,milk*.8);
  float shade=shadowAt(world,vec3(0.,1.,0.));foam=clamp(foam,0.,1.)*(.62+.5*texture2D(grain,p*2.3).r);
  c=mix(c,(key*shade*.6+skyTop)*.74,clamp(foam/(foam+a*.6+.001),0.,1.));a=max(a,foam*.92)*ends;
  if(a<.012)discard;gl_FragColor=emit(fogged(c,world),a);
}`};
export const bodies=46;
const cap=(v:number,a:number)=>Math.min(a,v);
// The player under the water, bone by bone: from, to, how thick, and 0 for jeans, 1 for skin, 2 for the hoodie.
const limbs=[[NECK,PELVIS,.21,2],[THIGH[0],FOOT[0],.13,0],[THIGH[1],FOOT[1],.13,0],[ARM[0],HAND[0],.09,2],[ARM[1],HAND[1],.09,2]],V=new T.Vector3(),Q=new T.Quaternion();
export type Trace=[x:number,z:number,time:number];
export class Foam {
  mesh:T.Mesh<T.InstancedBufferGeometry,T.ShaderMaterial>;max:number;n=0;at:T.InstancedBufferAttribute;how:T.InstancedBufferAttribute;run:T.InstancedBufferAttribute;last:(Trace|undefined)[]=[];swam=new WeakMap<object,Trace>();due:{t:number;go:()=>void}[]=[];floats:{x:number;z:number;r:number;much:number}[];
  constructor(private view:Scene,game:Game){
    const n=this.max=view.small?110:260,g=new T.InstancedBufferGeometry(),flat=new T.PlaneGeometry(2,2,6,6);flat.rotateX(-Math.PI/2);g.setIndex(flat.getIndex());g.setAttribute("position",flat.getAttribute("position"));
    this.at=new T.InstancedBufferAttribute(new Float32Array((n+bodies)*4),4);this.how=new T.InstancedBufferAttribute(new Float32Array((n+bodies)*4),4);this.run=new T.InstancedBufferAttribute(new Float32Array((n+bodies)*3),3);
    g.setAttribute("at",this.at);g.setAttribute("how",this.how);g.setAttribute("run",this.run);g.instanceCount=n+bodies;
    this.mesh=new T.Mesh(g,new T.ShaderMaterial({...marks,uniforms:view.sky.uniforms,transparent:true,depthWrite:false,side:T.DoubleSide,polygonOffset:true,polygonOffsetFactor:-3,polygonOffsetUnits:-6}));
    this.mesh.frustumCulled=false;this.mesh.renderOrder=1;this.mesh.visible=false;
    this.floats=game.plan.props.filter(p=>p.y<.7&&shore(p.x,p.z)<-1.5&&p.kind==="buoy").map(p=>({x:p.x,z:p.z,r:.75,much:.1}));
    // The posts of the pier and the jetties, where the city sets them.
    for(const b of game.plan.blocks)if(b.kind==="deck"&&!b.plain&&(b.base>1||b.base<-.3)){const n=Math.floor(b.d/9),s=Math.sin(b.yaw),c=Math.cos(b.yaw);for(let i=0;i<=n;i++)for(const e of [-1,1]){const u=e*(b.w/2-.4),w=-b.d/2+.5+i*(b.d-1)/Math.max(1,n),x=b.x+c*u+s*w,z=b.z-s*u+c*w;if(shore(x,z)<-1)this.floats.push({x,z,r:.32,much:1})}}
    void view.ready(this.mesh).then(()=>{if(!view.gone){view.scene.add(this.mesh);this.mesh.visible=true}});
    const play=fountain(jets(game.plan),view.sky.uniforms);void view.ready(play).then(()=>{if(!view.gone)view.scene.add(play)});
  }
  private put(i:number,x:number,z:number,yaw:number,born:number,wide:number,long:number,kind:number,life:number,vx:number,vz:number,much:number){
    this.at.setXYZW(i,x,z,yaw,born);this.how.setXYZW(i,wide,long,kind,life);this.run.setXYZ(i,vx,vz,much);
  }
  private lay(...a:[number,number,number,number,number,number,number,number,number,number,number]){this.put(bodies+this.n++%this.max,...a);this.at.needsUpdate=this.how.needsUpdate=this.run.needsUpdate=true}
  // How far a hull is above the water under it, waves and all.
  private over(c:Vehicle){const {view}=this;return c.y-(view.scenery.better?.sea?.rise(view,c.x,c.z)??0)}
  // One piece of wake for every stretch the hull has gone. Nothing for a hull that lies still.
  wake(i:number,c:Vehicle,x:number,z:number){
    const {time}=this.view,f=speed(c),was=this.last[i],s=specs[c.model],big=(s.spots.at(-1)!+s.r)/2.2;if(f<1.5||this.over(c)>.6||shore(x,z)>-.4){this.last[i]=undefined;return 0}
    if(!was){this.last[i]=[x,z,time];return 0}
    const gone=Math.hypot(x-was[0],z-was[1]),gap=.7+Math.min(1.9,f*.055)*(this.view.small?1.5:1);if(gone<gap)return 0;this.last[i]=[x,z,time];if(gone>14)return 0;
    const yaw=Math.atan2(x-was[0],z-was[1]),mx=(x+was[0])/2,mz=(z+was[1])/2,sin=Math.sin(yaw),cos=Math.cos(yaw),k=clamp(Math.max((f-1.5)/13,f/s.top*.85)),wide=(.32+.2*k)*big;
    this.lay(mx,mz,yaw,time,wide*1.7,gone*1.12,0,(2.4+k*2.6)*Math.sqrt(big),c.vx*.05,c.vz*.05,.4+k*.9);
    for(const o of [-1,1]){const out=(1+f*.13)*o,turn=yaw-o*(.32+.12*k);this.lay(mx+cos*o*wide,mz-sin*o*wide,turn,time,.42*big+.25*k,gone*1.15,1,2+k*2.4,cos*out+c.vx*.04,-sin*out+c.vz*.04,.25+k*.85);
      // A heavy bow shoves a wave of its own aside.
      if(big>2){const fore=(s.spots.at(-1)!+s.r)*1.55,at=o*s.r*.8;this.lay(mx+sin*fore+cos*at,mz+cos*fore-sin*at,yaw-o*.5,time,.75+k*.5,gone*1.5,1,2.6+k*2,cos*out*.8,-sin*out*.8,.7+k*.9)}}
    return 1;
  }
  // Whoever swims leaves a soft streak of turned water, and a small ring where a hand goes in or a foot kicks.
  private stroke(a:Actor|Game["hero"],go:number){
    const {time}=this.view,s=Math.sin(a.yaw),c=Math.cos(a.yaw),x=a.x-s*.9,z=a.z-c*.9,was=this.swam.get(a);if(go<.7){this.swam.delete(a);return}
    const gone=was?Math.hypot(x-was[0],z-was[1]):0;if(was&&gone<.42)return;this.swam.set(a,[x,z,time]);if(!was||gone>3)return;
    const yaw=Math.atan2(x-was[0],z-was[1]),k=clamp(go/3);this.lay((x+was[0])/2,(z+was[1])/2,yaw,time,.34,gone*1.15,0,1.9+k,0,0,.17+.12*k);
    for(const o of [-1,1])this.lay(a.x+c*o*.3,a.z-s*o*.3,yaw-o*.42,time,.26,gone*1.1,1,1.6+k,c*o*.5,-s*o*.5,.16+.14*k);
  }
  ring(x:number,z:number,size:number,much:number,life:number,wait=0){this.lay(x,z,Math.random()*6.28,this.view.time+wait,size,size,2,life,0,0,much)}
  // A crown first, then the column that shoots up through it, and rings that run out. All of it by how hard the water was hit.
  splash(x:number,z:number,force:number,big=1){
    const {view}=this,{air,small}=view,f=Math.max(.15,Math.min(2.4,force*big)),r=()=>Math.random()-.5,n=(v:number)=>Math.ceil(v*(small?.45:1));
    this.ring(x,z,1.1+f*2.6,.45+f*.6,1.1+f*.9);this.ring(x,z,1.6+f*3.6,.25+f*.3,1.7+f*1.3,.22);if(f>.7)this.ring(x,z,2+f*4.6,.2+f*.2,2.4+f*1.4,.5);
    air.burst(n(24+f*90),()=>{const a=Math.random()*6.283,o=(.15+f*.3)*big**.5,v=(1.1+f*2.4)*(.6+Math.random()*.7);return {x:x+Math.cos(a)*o,y:.05,z:z+Math.sin(a)*o,vx:Math.cos(a)*v,vy:(1.8+f*3.4)*(.5+Math.random()*.7),vz:Math.sin(a)*v,life:.35+f*.28+Math.random()*.4,size:.006+Math.random()**3*(.022+f*.014),grow:.01,color:"#eefbff",alpha:.85,shape:1,gravity:12,drag:.5,floor:.01}});
    if(f>.3)this.due.push({t:view.time+.12,go:()=>{
      air.burst(n(10+f*58),()=>{const h=Math.random(),w=.1+f*.13;return {x:x+r()*w,y:.05,z:z+r()*w,vx:r()*(.5+f*.9),vy:(2.4+f*5.2)*(.25+h*.8),vz:r()*(.5+f*.9),life:.6+f*.4+Math.random()*.3,size:.007+Math.random()**3*(.024+f*.02),grow:.01,color:"#f3fcff",alpha:.75,shape:1,gravity:11,drag:.45,floor:.01}});
      // The body of the column is handfuls of drops that come apart as they fly.
      air.burst(n(12+f*22),()=>{const h=Math.random(),w=.16+f*.2,o=(1.5-h)*f*1.5;return {x:x+r()*w,y:.1,z:z+r()*w,vx:r()*o,vy:(1.4+f*4)*(.15+h*h*.85),vz:r()*o,life:.5+f*.35,size:.1+f*.1*(1.2-h),grow:.25+f*.4,color:"#f4fcff",alpha:.8,shape:4,gravity:10,drag:.5,floor:.02}});
    }});
  }
  // Whoever is in the water stands in a ring of ripples and a little foam. So does every hull and buoy.
  update(game:Game,wades:(a:Actor)=>boolean){
    const {view}=this,{lens,time}=view,h=game.hero,far=view.small?45:80;let n=0;const drowned=view.sky.uniforms as {swimmers?:{value:T.Vector4[]}},list=drowned.swimmers?.value;let under=0;const near=(x:number,z:number)=>Math.hypot(x-lens.x,z-lens.z)<far,body=(x:number,z:number,yaw:number,wide:number,long:number,part:number,much:number,kind=3)=>{if(n<bodies)this.put(n++,x,z,yaw,time,wide,long,kind,part,0,0,much)};
    // The sea shows whoever swims from the chest down: upright when he waits, stretched out behind when he goes.
    const show=(x:number,z:number,yaw:number,go:number)=>{if(!list||under*2+1>=list.length)return;const k=clamp(go/2.2),s=Math.sin(yaw),c=Math.cos(yaw);list[under*2].set(x,.06,z,.27);list[under++*2+1].set(x-s*k*1.15,-.95+.62*k,z-c*k*1.15,1)};
    for(let i=this.due.length;i--;)if(time>=this.due[i].t)this.due.splice(i,1)[0].go();
    if(h.state==="swim"){const go=Math.hypot(h.vx,h.vz);body(h.x,h.z,h.yaw,2.4,2.4,.11,cap(go*.22,.8),4);this.stroke(h,go);const o=view.people.souls.get("zip");if(list&&o&&!view.people.casts.get("max")?.wade){const at=(i:number)=>V.set(o.out.p[i*3],o.out.p[i*3+1],o.out.p[i*3+2]).multiplyScalar(o.size).applyQuaternion(Q.set(o.turn[0],o.turn[1],o.turn[2],o.turn[3]));for(const [from,to,r,tone] of limbs){let v=at(from);list[under*2].set(o.sx+v.x,o.sy+v.y,o.sz+v.z,r);v=at(to);list[under++*2+1].set(o.sx+v.x,o.sy+v.y,o.sz+v.z,tone)}}}
    for(const a of game.actors)if(n<bodies&&wades(a)&&near(a.x,a.z)){const go=Math.hypot(a.vx,a.vz);body(a.x,a.z,a.yaw,2.2,2.2,.12,cap(go*.22,.7),4);this.stroke(a,go);show(a.x,a.z,a.yaw,go)}
    for(const c of game.cars){const s=specs[c.model];if(s.kind!=="boat"&&!(s.kind==="plane"&&this.over(c)<.4&&shore(c.x,c.z)<-2)||this.over(c)>.6||c.sunk||!near(c.x,c.z))continue;const l=s.spots.at(-1)!+s.r;body(c.x,c.z,c.yaw,s.r*1.3+.45,l*1.04+.45,.72,cap(speed(c)*.05-.22,.4))}
    for(const f of this.floats)if(n<bodies&&near(f.x,f.z))body(f.x,f.z,0,f.r+1.5,f.r+1.5,f.r/(f.r+1.5),f.much);
    if(list&&under*2<list.length)list[under*2].w=0;for(let i=n;i<bodies;i++)this.how.setX(i,0);
    this.at.needsUpdate=this.how.needsUpdate=this.run.needsUpdate=true;
  }
  dispose(){this.mesh.removeFromParent();this.mesh.geometry.dispose();this.mesh.material.dispose()}
}

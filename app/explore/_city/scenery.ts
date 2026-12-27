import * as T from "./engine";
import { offset } from "../../../city/spatial";
import { coast,north,phase,southern,west,easternmost } from "../../../city/land";
import { finish,house,start } from "../../../city/games";
import type { Board } from "../../../city/games";
import type { Game } from "../../../city/game";
import type { Town } from "../../../city/town";
import { Mesh,stuff,type Geometry } from "../../../city/mesh";
import type { Plan,Prop,Sign } from "../../../city/plan";
import { props,tinted,type PropKind } from "../../../city/props";
import type { Chunk } from "../../../city/shape";
import { FAR,MOVING,STILL,color,type Caster,pare } from "./daylight";
import { font,picture,sheet,signage,wording } from "./lettering";
import { specs } from "../../../city/ride";
import { panes } from "../../../city/trades";
import { cityMaterial,sprig,type CityLight } from "./facade";
import { castMaterial,geometry } from "./rig";
import { common } from "./shading";
import type { Wares } from "./wares";

export type Field={kind:PropKind;list:Prop[];far:number;tall:number;base:Float32Array;deep?:Float32Array;ink:Float32Array;seen:T.InstancedMesh<T.BufferGeometry,T.ShaderMaterial>&{shade?:T.ShaderMaterial};cast:T.InstancedMesh;ware?:Ware;
  // Which of them came in late and close by. Those wait until nobody is looking.
  shy?:Uint8Array};
// The better shape that takes the place of a plain one once it is here, and how far it has got.
export type Ware={swap:number;sort:(to:Float32Array,tint:Float32Array|undefined,n:number,x:number,z:number)=>void};
const m=new T.Matrix4(),q=new T.Quaternion(),e=new T.Euler(),v=new T.Vector3(),s=new T.Vector3(),view=new T.Frustum(),ball=new T.Sphere(),ink=new T.Color();
const quarter=new T.Matrix4().makeRotationY(Math.PI/2);
const at=(x:number,y:number,z:number,rx=0,ry=0,rz=0,k=1)=>m.compose(v.set(x,y,z),q.setFromEuler(e.set(rx,ry,rz,"YXZ")),s.set(k,k,k));
const cm=.01,bulb=["#ff3b2f","#ffb52e","#3fe08a"];
// Room for the things a job or a game puts out: pins, the ball and cones.
const extra:Partial<Record<PropKind,number>>={pin:10,ball:1,cone:64};

// How far the waterline is, for a shader to look up.
export function coastMap(data:Uint8Array<ArrayBuffer>){
  const n=Math.sqrt(data.length),w=easternmost-west+160,d=southern-north+160,box=new T.Vector4(west-80,north-80,w,d);
  const map=new T.DataTexture(data,n,n,T.RedFormat);map.minFilter=map.magFilter=T.LinearFilter;map.needsUpdate=true;return {map,box};
}
// Every sign reads from behind as well, and an arrow still points the way the road goes.
const twice=(signs:Sign[])=>signs.flatMap(s=>[s,{...s,yaw:s.yaw+Math.PI,text:s.text.replace(/[<>]/g,c=>c==="<"?">":"<")}]);
const titles:Record<Exclude<Board,"cones">,string>={bowl:"BOWLING",box:"PAD WORK",air:"LONGEST JUMP",flat:"FLAT OUT",buoy:"BUOY RUN",sky:"SKY RINGS"},games=Object.keys(titles) as (keyof typeof titles)[];
const mark=(id:Board,n:number)=>id==="air"?n+" M":id==="flat"||id==="buoy"?n.toFixed(1)+" S":id==="sky"?n+" OF 9":String(n);
// One sheet, a row for each board: the game, and the name and number at the top of it.
class Tally {
  c=sheet(512,256*games.length);t=picture(this.c);mesh:T.Mesh;text:string[]=[];
  constructor(plan:Plan,light:CityLight){
    const pos:number[]=[],uv:number[]=[],index:number[]=[];
    games.forEach((id,i)=>{const p=plan.spots["score-"+id];for(const e of [0,Math.PI]){const n=pos.length/3,a=p.yaw+e;for(const [u,v] of [[0,0],[1,0],[1,1],[0,1]]){const q=offset(p,a,(u-.5)*3.6,.09);pos.push(q.x,p.y+2.65+(v-.5)*1.7,q.z);uv.push(u,1-(i+1-v)/games.length)}index.push(n,n+1,n+2,n,n+2,n+3)}});
    const g=new T.BufferGeometry();g.setAttribute("position",new T.Float32BufferAttribute(pos,3));g.setAttribute("uv",new T.Float32BufferAttribute(uv,2));g.setIndex(index);
    this.mesh=new T.Mesh(g,new T.ShaderMaterial({uniforms:{...light,map:{value:this.t}},vertexShader:"varying vec2 uv0;varying vec3 spot;void main(){uv0=uv;spot=position;gl_Position=projectionMatrix*viewMatrix*vec4(position,1.);}",
      fragmentShader:`varying vec2 uv0;varying vec3 spot;uniform sampler2D map;${common} void main(){vec3 c=pow(texture2D(map,uv0).rgb,vec3(2.2));gl_FragColor=emit(fogged(c*(1.1+sun*.5),spot),1.);}`}));this.mesh.frustumCulled=false;
  }
  update({games:now}:Town){
    // A row a frame, so the whole board is never lettered at once.
    const g=this.c.getContext("2d")!;let fresh=false;
    games.forEach((id,i)=>{
      const own=now.best[id],[who,n]=house[id],low=id==="flat"||id==="buoy",mine=own!==undefined&&(low?own<n:own>n),live=now.now===id&&!low&&now.text,text=live||(mine?"YOU ":who+" ")+mark(id,mine?own:n);if(fresh||this.text[i]===text)return;
      this.text[i]=text;fresh=true;const y=i*256,fit=(t:string,px:number)=>{g.font=font(px);const w=g.measureText(t).width;if(w>470)g.font=font(px*470/w)};g.fillStyle="#141c30";g.fillRect(0,y,512,256);g.textAlign="center";g.textBaseline="middle";
      g.fillStyle="#7fd6d8";fit(titles[id],62);g.fillText(titles[id],256,y+62);g.fillStyle=live?"#ffffff":mine?"#ffd34a":"#ff8a5c";fit(text,124);g.fillText(text,256,y+164);
    });
    if(fresh)this.t.needsUpdate=true;
  }
}
export class Scenery {
  light:CityLight;plan:Plan;group=new T.Group();loose=new T.Group();chunks:T.Object3D[]=[];trims:Caster[]=[];still:Caster[]=[];moving:Caster[]=[];fields:Field[]=[];small:boolean;
  wheel=new T.Group();cabins:T.InstancedMesh;rings:T.InstancedMesh;parcels:T.InstancedMesh;floats:T.InstancedMesh;aloft?:boolean[];gulls:T.InstancedMesh;
  boards:T.Group[]=[];sets:(Geometry&{x:number;y:number;z:number})[]=[];
  kite=new T.Group();banner:T.Mesh<T.PlaneGeometry,T.ShaderMaterial>;bulbs:T.InstancedMesh;lampAt:{at:T.Vector4;of?:Prop}[]=[];hung:Float32Array;hid=new Set<Prop>();paint:T.ShaderMaterial;plain:T.ShaderMaterial;earth:T.ShaderMaterial;cast:T.ShaderMaterial;reach={value:400};beat=-1;tally:Tally;
  // Shapes and ground from photographs, once they are here.
  wares?:Promise<Wares|undefined>;better?:Wares;
  constructor(scene:T.Scene,light:CityLight,plan:Plan,small:boolean,fine:boolean){
    this.light=light;this.plan=plan;this.small=small;this.reach.value=small?230:400;
    light.sprig.value=sprig();this.paint=cityMaterial(light,{GLASS:1},fine);this.plain=cityMaterial(light,{},fine);this.earth=cityMaterial(light,{EARTH:1},fine);this.cast=castMaterial(light);
    this.clutter(fine);
    const sets=[twice(plan.signs),[{text:"FLAT OUT",x:start.x,y:9.85,z:start.z-.45,yaw:Math.PI,h:1.9,color:"#ffe08a",glow:2},{text:"FLAT OUT",x:start.x,y:9.85,z:start.z+.45,yaw:0,h:1.9,color:"#ffe08a",glow:2}],[{text:"THE END (OF THE RACE)",x:finish.x,y:9.85,z:finish.z-.45,yaw:Math.PI,h:1.5,color:"#ffe08a",glow:2},{text:"YOU DROVE PAST IT",x:finish.x,y:9.85,z:finish.z+.45,yaw:0,h:1.7,color:"#ffe08a",glow:2},...[Math.PI,0].map(yaw=>({text:yaw?"ONE LAP. NO SHORTCUTS.":"WRONG WAY ROUND",x:-405,y:9.85,z:-200-Math.cos(yaw)*-.45,yaw,h:1.5,color:"#ffe08a",glow:2}))]],words=wording(sets.flat()),signs=sets.map(s=>signage(s,light,words));
    this.group.add(...signs);
    this.arch(start,"#ff7a4d");this.arch(finish,"#2fa6a0");this.arch({x:-405,z:-200},"#e2a336");
    // The big wheel turns on its own axle at the end of the pier.
    const w=plan.spots.wheel,hub=w.y+20.5;
    this.solid(this.stand(),w.x,w.y,w.z);
    const rim=this.solid(this.rim(),0,0,0,this.wheel);rim.layers.disable(STILL);rim.layers.enable(MOVING);this.still.pop();this.moving.push(rim);
    this.wheel.position.set(w.x,hub,w.z);this.group.add(this.wheel);
    this.cabins=this.many(this.cabin(),12,["#f0483e","#ffb52e","#2fa6a0","#ff7fa5","#3a6fd0","#f4efe2"]);
    this.rings=this.many(this.hoop(),9,["#ffb52e"]);this.parcels=this.many(this.parcel(),plan.parcels.length,["#ffffff"]);this.floats=this.many(this.balloon(),plan.parcels.length,["#f0483e"]);
    this.bulbs=this.lights();this.hung=(this.bulbs.instanceMatrix.array as Float32Array).slice();this.gulls=this.gull();this.group.add(this.gulls);
    for(let i=0;i<5;i++)this.boards.push(this.board(plan.spots["board"+i]));
    this.tally=new Tally(plan,light);this.group.add(this.tally.mesh);
    this.banner=this.ribbon();this.kite.add(this.banner);this.group.add(this.kite);
    for(const p of plan.props)if(p.kind==="lamp")this.lampAt.push({at:new T.Vector4(p.x+Math.sin(p.yaw)*2.1,p.y+5.7,p.z+Math.cos(p.yaw)*2.1,1),of:p});
    // The shops at the foot of a tower light the pavement on every side.
    for(const b of plan.buildings)if(b.style==="tower"||b.style==="crown")for(let j=0;j<4;j++)panes(b,j).forEach((p,i)=>{if(i%2)return;const yaw=b.yaw+j*Math.PI/2,s=Math.sin(yaw),c=Math.cos(yaw),out=(j%2?b.w:b.d)/2+1.6;this.lampAt.push({at:new T.Vector4(b.x+p.x*c+out*s,b.base+3,b.z-p.x*s+out*c,.76)})});
    for(const g of plan.glows)this.lampAt.push({at:new T.Vector4(g.x,g.y,g.z,g.r<8?.75:.8)});
    scene.add(this.group,this.loose);
  }
  lay(chunks:Chunk[]){
    for(const c of chunks){
      const mesh=new T.Mesh(geometry(c),c.layer==="ground"?this.earth:this.paint) as Caster;mesh.position.set(c.x,0,c.z);mesh.scale.setScalar(cm);mesh.shade=this.cast;if(c.parts)pare(mesh,c.parts);
      mesh.matrixAutoUpdate=false;mesh.updateMatrix();this.group.add(mesh);this.chunks.push(mesh);if(c.layer!=="ground"){mesh.layers.enable(STILL);this.still.push(mesh)}
      if(c.trim?.length){
        const g=new T.BufferGeometry(),{geometry:from}=mesh;for(const k in from.attributes)g.setAttribute(k,from.attributes[k]);g.setIndex(from.index);g.boundingSphere=from.boundingSphere;
        const o=new T.Mesh(g,mesh.material) as Caster;o.position.copy(mesh.position);o.scale.copy(mesh.scale);o.matrixAutoUpdate=false;o.updateMatrix();o.shade=this.cast;pare(o,c.trim);o.layers.enable(STILL);o.trim=true;this.group.add(o);this.chunks.push(o);this.still.push(o);this.trims.push(o);
      }
    }
  }
  solid(g:Geometry,x:number,y:number,z:number,parent:T.Object3D=this.group){
    const mesh=new T.Mesh(geometry(g),this.paint) as Caster;mesh.position.set(x,y,z);mesh.scale.setScalar(cm);mesh.shade=this.cast;mesh.layers.enable(STILL);this.still.push(mesh);parent.add(mesh);if(parent===this.group)this.sets.push({...g,x,y,z});return mesh;
  }
  many(g:Geometry,n:number,tints:string[]){
    const mesh=new T.InstancedMesh(geometry(g),this.plain,n) as T.InstancedMesh&{shade?:T.Material};mesh.shade=this.cast;mesh.frustumCulled=false;mesh.layers.enable(MOVING);
    for(let i=0;i<n;i++)mesh.setColorAt(i,color(tints[i%tints.length]));this.moving.push(mesh);this.group.add(mesh);return mesh;
  }
  clutter(fine:boolean){
    const {light,plan}=this,loose=cityMaterial(light,{PROP:1},fine);
    for(const kind of Object.keys(props) as PropKind[]){
      const list=plan.props.filter(p=>p.kind===kind),spare=extra[kind]??0;if(!list.length&&!spare)continue;
      const g=geometry(plan.stock!.things[kind]),leafy=kind==="palm"||kind==="tree"||kind==="bush",n=list.length,room=n+spare;
      const more={...light,reach:this.reach,leaf:{value:kind==="palm"?new T.Vector2(.8,790):new T.Vector2(.5,kind==="tree"?340:40)}},def={SWAY:1};
      const seen=new T.InstancedMesh(g,leafy?cityMaterial(more,def,fine):loose,room) as Field["seen"],cast=new T.InstancedMesh(g,leafy?castMaterial(more,{...def,CITY:1}):this.cast,Math.max(1,n));if(!n)cast.count=0;
      seen.shade=leafy?castMaterial(more,{...def,CITY:1}):this.cast;seen.frustumCulled=cast.frustumCulled=false;seen.layers.enable(MOVING);cast.layers.set(FAR);cast.visible=props[kind][1]>1.6;
      const base=new Float32Array(n*16),tint=new Float32Array(n*3).fill(1),dyed=tinted.has(kind);
      list.forEach((p,i)=>{at(p.x,p.y,p.z,0,p.yaw,0,cm*p.size).toArray(base,i*16);cast.setMatrixAt(i,m);if(dyed){const c=color(p.tint);ink.setRGB(c.r**2.2,c.g**2.2,c.b**2.2).toArray(tint,i*3)}});
      seen.instanceColor=new T.InstancedBufferAttribute(new Float32Array(room*3),3);
      this.fields.push({kind,list,far:leafy||kind==="lamp"||kind==="mast"||kind==="pin"||kind==="buoy"?this.reach.value:this.small?85:props[kind][1]<1.3?85:112,tall:props[kind][1],base,ink:tint,seen,cast});this.loose.add(seen);this.group.add(cast);
    }
  }
  // Whatever is knocked over takes its shadow, its bulbs and its pool of light with it until it stands again.
  fell(game:Game){
    const {hid}=this,turned=[...[...game.gone].filter(p=>!hid.has(p)),...[...hid].filter(p=>!game.gone.has(p))];
    for(const p of turned){
      const out=!hid.delete(p),f=this.fields.find(f=>f.kind===p.kind)!,i=f.list.indexOf(p),s=this.plan.signals.findIndex(o=>o===p);if(out)hid.add(p);
      const set=(mesh:T.InstancedMesh,from:Float32Array,i:number)=>{mesh.setMatrixAt(i,out?m.makeScale(0,0,0):m.fromArray(from,i*16));mesh.instanceMatrix.needsUpdate=true};
      set(f.cast,f.deep??f.base,i);if(s>=0)for(let j=0;j<6;j++)set(this.bulbs,this.hung,s*6+j);
    }
    return turned.some(p=>props[p.kind][1]>1.6);
  }
  // Every lamp that still stands.
  *lit(){for(const {at,of} of this.lampAt)if(!of||!this.hid.has(of))yield at}
  // Only what the lens can see, or could cast a shadow into it, is sent on.
  sift(game:Game,eye:T.Camera,spin:Map<Prop,number>,away=!!game.city){
    view.setFromProjectionMatrix(m.multiplyMatrices(eye.projectionMatrix,eye.matrixWorldInverse));const {x,z}=eye.position;
    for(const f of this.fields){
      const to=f.seen.instanceMatrix.array as Float32Array,tint=f.seen.instanceColor?.array as Float32Array|undefined,far=f.far*f.far;let n=0;
      for(let i=0;i<f.list.length&&!away;i++){
        const p=f.list[i],dx=p.x-x,dz=p.z-z,d=dx*dx+dz*dz;if(d>far)continue;
        if(d>1600){ball.center.set(p.x,p.y+f.tall*.5,p.z);ball.radius=f.tall*.6+1.2;if(!view.intersectsSphere(ball))continue}
        if(f.shy?.[i]){if(!f.ware?.swap)continue;ball.center.set(p.x,p.y+f.tall*.5,p.z);ball.radius=f.tall*.6+.6;if(d<2000&&view.intersectsSphere(ball))continue;f.shy[i]=0}
        if(game.gone.has(p))continue;
        to.set(f.base.subarray(i*16,i*16+16),n*16);tint?.set(f.ink.subarray(i*3,i*3+3),n*3);n++;
      }
      const most=f.seen.instanceMatrix.count;
      for(const o of game.items)if(o.kind===f.kind&&n<most){at(o.x,o.y,o.z,o.tilt,o.yaw,0,cm*o.size).toArray(to,n*16);const c=color(o.tint);if(tint)ink.setRGB(c.r**2.2,c.g**2.2,c.b**2.2).toArray(tint,n*3);n++}
      for(const l of game.loose){
        if(l.kind!==f.kind||n>=most)continue;const i=f.list.indexOf(l.at);if(i<0)continue;// A lamp comes to lie on its side with its arm flat on the road, and nothing hangs higher than it is thick.
        at(l.x,l.y+Math.min(f.tall*.12,props[l.kind][0])*Math.min(1,Math.abs(Math.sin(l.tilt))),l.z,l.tilt,l.yaw+(spin.get(l.at)??0),0,cm*l.size);if(l.kind==="lamp")m.multiply(quarter);m.toArray(to,n*16);tint?.set(f.ink.subarray(i*3,i*3+3),n*3);n++;
      }
      f.ware?.sort(to,tint,n,x,z);const left=2-(f.ware?.swap??0);if(left<=0)n=0;else if(left<1)for(let i=0;i<n;i++)to[i*16+3]=1-left;
      f.seen.count=n;f.seen.visible=n>0;
      if(n){const a=f.seen.instanceMatrix;a.clearUpdateRanges();a.addUpdateRange(0,n*16);a.needsUpdate=true;const c=f.seen.instanceColor;if(c&&tint){c.clearUpdateRanges();c.addUpdateRange(0,n*3);c.needsUpdate=true}}
    }
  }
  update(town:Town,time:number,dt:number,calm:boolean){
    const {game,missions,games}=town;this.better?.ease(dt,game.hero);
    const w=this.plan.spots.wheel,turn=time*.16;this.wheel.rotation.z=turn;
    for(let i=0;i<12;i++){const a=turn+i*Math.PI/6;this.cabins.setMatrixAt(i,at(w.x+Math.sin(a)*-17,w.y+20.5+Math.cos(a)*17,w.z,0,0,Math.sin(time*.9+i)*.04,cm))}this.cabins.instanceMatrix.needsUpdate=true;
    // The rings are there to be flown through. A job about something else puts them away.
    this.rings.visible=(!missions.busy||!!missions.uses?.includes("sky"))&&(!!game.riding&&!game.riding.ground&&specs[game.riding.model].kind==="plane"||game.hero.state==="chute");
    games.rings.forEach((r,i)=>{const fresh=game.time-r.taken>20;this.rings.setMatrixAt(i,at(r.x,r.y,r.z,0,r.yaw,calm?0:time*.5,(fresh?cm:cm*.35)*r.size));this.rings.setColorAt(i,ink.set(fresh?"#ffb52e":"#4fe3ff").multiplyScalar(fresh?2.1+Math.sin(time*3+i)*.4:.8))});
    this.rings.instanceMatrix.needsUpdate=true;this.rings.instanceColor!.needsUpdate=true;
    // One with nothing under it hangs from a balloon.
    this.aloft??=this.plan.parcels.map(p=>p.y-game.world.floor(p.x,p.z,p.y+.6)>.9);
    let near=0,up=0;const {x:ex,z:ez}=this.light.eye.value;this.plan.parcels.forEach((p,i)=>{if(!game.parcels.has(i)&&Math.hypot(p.x-ex,p.z-ez)<(this.small?120:260)){const y=p.y+.7+Math.sin(time*2.2+i)*.1;this.parcels.setMatrixAt(near++,at(p.x,y,p.z,0,time*1.4+i,0,cm*1.25));if(this.aloft![i])this.floats.setMatrixAt(up++,at(p.x,y+.35,p.z,Math.sin(time*.9+i)*.06,i,Math.cos(time*.7+i)*.06,cm))}});this.parcels.count=near;this.parcels.instanceMatrix.needsUpdate=true;this.floats.count=up;this.floats.instanceMatrix.needsUpdate=true;
    // Bolts, handles and thin edges are left out once they are smaller than a dot.
    for(const o of this.trims)o.visible=Math.hypot(Math.max(0,Math.abs(o.position.x-ex)-80),Math.max(0,Math.abs(o.position.z-ez)-80))<(this.small?45:150);
    this.tally.update(town);this.change(time,town.game.time);
    const eye=this.light.eye.value,h=game.hero;
    this.boards.forEach(b=>{
      // A board steps aside while the camera stands in it, or behind it.
      const {x,y,z}=b.position,s=Math.sin(b.rotation.y),c=Math.cos(b.rotation.y),far=(p:{x:number;z:number})=>(p.x-x)*s+(p.z-z)*c,a=far(eye),o=far(h),k=a/(a-o||1),side=(p:{x:number;z:number})=>(p.x-x)*c-(p.z-z)*s,at=Math.abs(a)<.7?0:a*o<0?k:2,u=side(eye)+(side(h)-side(eye))*at,up=eye.y+(h.y+1-eye.y)*at-y;
      const near=!!this.light.subject.value.w&&at<1&&Math.abs(u)<4.8&&up<7.6&&Math.hypot(eye.x-x,eye.z-z)<14;
      b.visible=!near&&(x-h.x)**2+(z-h.z)**2<1e5;
    });
    (this.gulls.material as T.ShaderMaterial).uniforms.flap.value=calm?.2:time;
  }
  // Red, amber and green for every signal, on the arm and on the post.
  lights(){
    const k=new Mesh();k.disc(0,0,0,.3,.3,"#ffffff",20,90);const mesh=new T.InstancedMesh(geometry(k.build()),cityMaterial(this.light,{PROP:1}),this.plan.signals.length*6) as T.InstancedMesh&{shade?:T.Material};mesh.shade=this.cast;mesh.frustumCulled=false;
    this.plan.signals.forEach((p,i)=>{for(let j=0;j<6;j++){const x=j<3?-4.6:-.02,y=(j<3?5.35:3.4)+(1-j%3)*.38;mesh.setMatrixAt(i*6+j,at(p.x+Math.cos(p.yaw)*x+Math.sin(p.yaw)*.34,p.y+y,p.z-Math.sin(p.yaw)*x+Math.cos(p.yaw)*.34,Math.PI/2,p.yaw,0,cm));mesh.setColorAt(i*6+j,ink.setRGB(0,0,0))}});
    this.group.add(mesh);return mesh;
  }
  change(time:number,now:number){
    const beat=Math.floor(time*2);if(beat===this.beat)return;this.beat=beat;
    this.plan.signals.forEach((p,i)=>{const on=phase(now,p.axis);for(let j=0;j<6;j++)this.bulbs.setColorAt(i*6+j,ink.set(bulb[j%3]).multiplyScalar(j%3===on?3.2:.1))});this.bulbs.instanceColor!.needsUpdate=true;
  }
  // Two uprights and a beam over the longest straight in town.
  arch(p:{x:number;z:number},c:string){
    const k=new Mesh();for(const x of [-1,1]){k.box(x*11.4,5,0,.7,10,.7,c);k.box(x*11.4,.5,0,1.3,1,1.3,"#24304a");k.cylinder(x*11.4,10.4,0,.5,.8,"#ffe08a",8,.1,200)}
    k.box(0,8.7,0,23.4,3.4,.9,"#24304a",0,0,true);for(let i=0;i<30;i++)k.box((i-14.5)*.77,i%2?7.17:10.23,0,.77,.4,.98,"#fff7e8");
    return this.solid(k.build(),p.x,1.2,p.z);
  }
  rim(){
    const k=new Mesh(),r=17,n=24,p=(i:number,q:number,z:number):[number,number,number]=>[Math.sin(i/n*Math.PI*2)*q,Math.cos(i/n*Math.PI*2)*q,z];
    for(const z of [-1.1,1.1]){for(let i=0;i<n;i++){k.rod(p(i,r,z),p(i+1,r,z),.17,"#ff7fa5",4);k.rod(p(i,r-2.6,z),p(i+1,r-2.6,z),.09,"#fff7e8",3)}for(let i=0;i<12;i++)k.rod([0,0,z],p(i*2,r,z),.1,"#fff7e8",3)}
    for(let i=0;i<12;i++){k.rod(p(i*2,r,-1.1),p(i*2,r,1.1),.12,"#fff7e8",3);const b=p(i*2+1,r+.1,1.3);k.box(...b,.34,.34,.2,["#ffe08a","#4fe3ff","#ff7fa5"][i%3],0,250);const c=p(i*2,r*.5,1.2);k.box(...c,.26,.26,.2,"#ffe08a",0,250)}
    for(let i=0;i<8;i++){const a=i/8*Math.PI*2,b=(i+1)/8*Math.PI*2;for(const z of [-1.4,1.4])k.face([[0,0,z*1.1],[Math.sin(a)*1.7,Math.cos(a)*1.7,z],[Math.sin(b)*1.7,Math.cos(b)*1.7,z]],i%2?"#ffb52e":"#f0483e",1,60)}
    return k.build();
  }
  stand(){
    const k=new Mesh();for(const z of [-2.4,2.4])for(const x of [-7,7]){k.rod([x,0,z*1.5],[0,20.5,z],.42,"#2fa6a0",6);k.box(x,.4,z*1.5,1.6,.8,1.6,"#24304a")}
    k.rod([0,20.5,-3],[0,20.5,3],.6,"#24304a",8);for(const z of [-3.1,3.1])k.rod([-3.4,10,z],[3.4,10,z],.16,"#2fa6a0",4);return k.build();
  }
  cabin(){const k=new Mesh();k.cylinder(0,-1.9,0,1.05,1.1,"#ffffff",8,1.2);k.box(0,-1.3,0,2.2,.12,1.9,"#fff7e8");for(const a of [-1,1])for(const b of [-1,1])k.rod([a*.85,-1.4,b*.6],[a*.7,-.1,b*.5],.05,"#fff7e8",3);k.cylinder(0,.15,0,1.35,.55,"#ffffff",8,.12);return k.build()}
  hoop(){const k=new Mesh(),n=22,p=(i:number,r:number,z:number):[number,number,number]=>[Math.sin(i/n*6.2832)*r,Math.cos(i/n*6.2832)*r,z];for(let i=0;i<n;i++){k.quad(p(i,6.4,.4),p(i+1,6.4,.4),p(i+1,7.2,0),p(i,7.2,0),"#ffffff",1,30);k.quad(p(i,6.4,-.4),p(i+1,6.4,-.4),p(i+1,7.2,0),p(i,7.2,0),"#ffffff",.9,30);k.quad(p(i,6.4,-.4),p(i+1,6.4,-.4),p(i+1,6.4,.4),p(i,6.4,.4),"#ffffff",.8,30)}return k.build()}
  // A courier's box: brown card, tape, an address nobody can read, and one bright band to find it by.
  parcel(){const k=new Mesh();k.of=stuff.paint;k.box(0,0,0,.8,.56,.6,"#a87f52",0,0,true);k.box(0,.004,0,.12,.57,.61,"#d8c39a",0,0,true);k.box(-.24,0,0,.05,.575,.615,"#4fe3ff",0,170,true);k.box(.2,.283,.06,.26,.006,.3,"#f4efe2");for(let i=0;i<3;i++)k.box(.2,.288,-.02+i*.07,.18-i*.03,.004,.018,"#24304a");k.box(.2,.02,.302,.22,.16,.006,"#f4efe2");return k.build()}
  balloon(){
    const k=new Mesh(),n=14,m=9,p=(i:number,j:number):[number,number,number]=>{const a=j/m*Math.PI,r=.66*Math.sin(a)*(1-.16*(1-Math.cos(a))),b=i/n*Math.PI*2;return [Math.sin(b)*r,2.1+Math.cos(a)*.8,Math.cos(b)*r]},out=(i:number,j:number):[number,number,number]=>{const [x,y,z]=p(i,j),l=Math.hypot(x,(y-2.1)*.75,z)||1;return [x/l,(y-2.1)*.75/l,z/l]};
    k.of=stuff.paint;for(let i=0;i<n;i++)for(let j=0;j<m;j++)k.face([p(i,j+1),p(i+1,j+1),p(i+1,j),p(i,j)],"#ffffff",1,0,0,[out(i,j+1),out(i+1,j+1),out(i+1,j),out(i,j)]);k.cylinder(0,1.22,0,.07,.1,"#ffffff",6,.02);k.rod([0,0,0],[0,1.24,0],.012,"#f4efe2",3);return k.build();
  }
  gull(){
    const g=new T.InstancedBufferGeometry(),n=this.small?10:18;g.setAttribute("position",new T.Float32BufferAttribute([0,0,.5,-.16,0,-.1,.16,0,-.1, -.1,0,.12,-1.25,0,-.18,-.12,0,-.16, .1,0,.12,.12,0,-.16,1.25,0,-.18, 0,0,-.05,-.14,0,-.5,.14,0,-.5],3));
    const mat=new T.ShaderMaterial({side:T.DoubleSide,uniforms:{...this.light,flap:{value:0}},vertexShader:`uniform float flap;varying vec3 spot;varying float tip;void main(){float s=instanceMatrix[3].y,t=flap*(.1+fract(s*7.7)*.06)+s*3.;vec3 p=position;tip=abs(p.x);p.y+=abs(p.x)*(.16+.34*sin(flap*(5.+fract(s*3.3)*3.)+s*9.)*step(.15,fract(flap*.07+s)));
      float r=26.+fract(s*5.1)*52.,c=cos(t),d=sin(t);vec3 o=vec3(instanceMatrix[3].x+c*r,s+sin(t*2.3)*2.4,instanceMatrix[3].z+d*r);spot=o+vec3(p.x*c-p.z*d,p.y,p.x*d+p.z*c)*vec3(1.,1.,1.);gl_Position=projectionMatrix*viewMatrix*vec4(spot,1.);}`,
      fragmentShader:`varying vec3 spot;varying float tip;${common} void main(){gl_FragColor=emit(fogged(mix(vec3(.92,.93,.9),vec3(.2,.22,.27),smoothstep(.95,1.1,tip))*(skyTop+key*.36),spot),1.);}`});
    const mesh=new T.InstancedMesh(g,mat,n);for(let i=0;i<n;i++){const z=-430+(i*137)%430;mesh.setMatrixAt(i,m.makeTranslation(coast(z)-20+(i*53)%60,13+(i*7.31)%20,z))}mesh.frustumCulled=false;return mesh;
  }
  board(p:{x:number;y:number;z:number;yaw:number}){
    const node=new T.Group(),k=new Mesh();for(const x of [-2.6,2.6])k.box(x,1.6,-.16,.26,3.2,.26,"#3c4058");k.box(0,4.6,-.1,8.2,4.9,.24,"#c98f2e");for(const x of [-2,0,2])k.box(x,7.2,.5,.4,.12,.9,"#fff7e8",0,240);
    const back=new T.Mesh(geometry(k.build()),this.paint) as Caster;back.scale.setScalar(cm);back.shade=this.cast;back.layers.enable(MOVING);this.moving.push(back);
    poster??=picture(portrait());
    const both=new T.BufferGeometry(),w=3.9,h=2.25;both.setAttribute("position",new T.Float32BufferAttribute([-w,h,0,w,h,0,-w,-h,0,w,-h,0,w,h,-.28,-w,h,-.28,w,-h,-.28,-w,-h,-.28],3));both.setAttribute("uv",new T.Float32BufferAttribute([0,1,1,1,0,0,1,0,0,1,1,1,0,0,1,0],2));both.setIndex([0,2,1,2,3,1,4,6,5,6,7,5]);
    const paste=(map:T.Texture)=>new T.Mesh(both,new T.ShaderMaterial({uniforms:{...this.light,map:{value:map}},vertexShader:"varying vec2 uv0;varying vec3 spot;void main(){uv0=uv;spot=(modelMatrix*vec4(position,1.)).xyz;gl_Position=projectionMatrix*viewMatrix*vec4(spot,1.);}",
      fragmentShader:`varying vec2 uv0;varying vec3 spot;uniform sampler2D map;${common} void main(){vec3 c=pow(texture2D(map,uv0).rgb,vec3(2.2));gl_FragColor=emit(fogged(c*(skyTop*1.2+key*.4+vec3(1.,.85,.6)*(1.-sun)*.9),spot),1.);}`}));
    const face=paste(poster);face.position.set(0,4.6,.04);node.add(back,face);node.position.set(p.x,p.y,p.z);node.rotation.set(0,p.yaw,0,"YXZ");this.group.add(node);return node;
  }
  ribbon(){
    const mesh=new T.Mesh(new T.PlaneGeometry(26,2.7,40,1),new T.ShaderMaterial({side:T.DoubleSide,uniforms:{...this.light,map:{value:null as T.Texture|null}},
      vertexShader:"uniform float time;varying vec2 uv0;varying vec3 spot;void main(){uv0=uv;vec3 p=position;float k=.5-uv.x;p.z+=sin(p.x*.55+time*7.)*.42*(1.-uv.x)*1.6;p.y+=sin(p.x*.3+time*4.)*.25*(1.-uv.x);spot=(modelMatrix*vec4(p,1.)).xyz;gl_Position=projectionMatrix*viewMatrix*vec4(spot,1.);}",
      fragmentShader:`varying vec2 uv0;varying vec3 spot;uniform sampler2D map;${common} void main(){vec2 u=gl_FrontFacing?uv0:vec2(1.-uv0.x,uv0.y);vec3 c=pow(texture2D(map,u).rgb,vec3(2.2));gl_FragColor=emit(fogged(c*(skyTop*1.2+key*.36),spot),1.);}`}));
    mesh.frustumCulled=false;return mesh;
  }
  shout(text:string){
    if(this.banner.userData.text===text)return;this.banner.userData.text=text;const c=sheet(1536,160),g=c.getContext("2d")!;g.fillStyle="#fff7e8";g.fillRect(0,0,1536,160);g.fillStyle="#f0483e";g.fillRect(0,0,1536,12);g.fillRect(0,148,1536,12);
    let px=124;g.font=font(px);const w=g.measureText(text).width;if(w>1470){px*=1470/w;g.font=font(px)}g.textAlign="center";g.textBaseline="middle";g.fillStyle="#24304a";g.fillText(text,768,88);
    const u=this.banner.material.uniforms.map;(u.value as T.Texture|null)?.dispose();u.value=picture(c);
  }
  dispose(){this.better?.dispose();this.group.add(this.loose);this.group.removeFromParent();this.group.traverse(o=>{if(o instanceof T.Mesh){o.geometry.dispose();for(const k of [o.material].flat() as T.ShaderMaterial[]){(k.uniforms?.map?.value as T.Texture|undefined)?.dispose?.();k.dispose()}}});poster=undefined}
}
let poster:T.Texture|undefined;
// Duke Palomar, as he would like to be seen.
function portrait(){
  const c=sheet(1024,590),g=c.getContext("2d")!,p=(color:string,...a:number[])=>{g.fillStyle=color;g.beginPath();for(let i=0;i<a.length;i+=2)g.lineTo(a[i],a[i+1]);g.closePath();g.fill()};
  g.fillStyle="#ff8a5c";g.fillRect(0,0,1024,590);for(let i=0;i<14;i++)if(i%2){const a=i/14*6.283,b=(i+1)/14*6.283;p("#ffb074",270,330,270+Math.cos(a)*1200,330+Math.sin(a)*1200,270+Math.cos(b)*1200,330+Math.sin(b)*1200)}
  p("#fff7e8",60,590,110,440,210,400,340,400,440,440,490,590);p("#24304a",240,400,275,470,310,400);p("#ffc22e",262,420,288,420,300,560,275,590,250,560);
  p("#f1bf94",185,190,365,190,372,320,330,392,220,392,178,320);p("#e8b04a",165,215,180,110,250,70,360,80,395,130,378,220,360,180,195,182);p("#f6cd6a",200,118,262,82,352,92,372,128,240,140);
  for(const x of [192,284])p("#141b2c",x,226,x+80,226,x+72,272,x+12,272);p("#5fd0ff",202,234,232,234,220,260,206,260);p("#5fd0ff",294,234,324,234,312,260,298,260);p("#141b2c",262,232,292,232,292,240,262,240);
  p("#fff",226,322,330,318,320,350,240,352);p("#7b2f33",222,318,334,313,331,322,226,327);p("#8a5230",320,340,392,352,390,364,318,352);p("#ff5a2e",392,350,404,352,402,368,390,366);
  g.fillStyle="#24304a";g.font=font(150);g.fillText("PALOMAR",486,250,500);g.font=font(66);g.fillStyle="#fff7e8";g.fillText("DOES HIS OWN STUNTS",490,346,496);g.font=font(34);g.fillText("Mostly.",490,404,496);return c;
}


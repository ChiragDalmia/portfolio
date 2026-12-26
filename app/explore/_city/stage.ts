import * as T from "three";
import type { Pose } from "../../../city/story";
import type { Town } from "../../../city/town";
import { offset,type Point } from "../../../city/spatial";
import { MIRROR,MOVING,STILL,type Caster } from "./daylight";
import type { Kit } from "./kit";
import { sheet } from "./lettering";
import { Pages } from "./pages";
import { starring } from "./print";
import { props,type Part,type Prop,type Screen } from "./props";
import { geometry } from "./rig";
import type { Scene } from "./scene";
import { common } from "./shading";

// What the film crew builds, as the camera sees it. Each set in city/sets.ts has its picture here, made once and shown while it stands.
type Solid={mesh:Caster;node:T.Object3D;kit:Kit;print?:T.Mesh<T.BufferGeometry,T.ShaderMaterial>};
type Shown={prop:Prop;group:T.Group;solids:Solid[];parts:{node:T.Group;part:Part}[];screens:{screen:Screen;mesh:T.Mesh<T.BufferGeometry,T.ShaderMaterial>;g:CanvasRenderingContext2D;map:T.CanvasTexture;key?:string|number}[];lamps:{at:T.Vector4}[];up:boolean;key:string;still:number};
export type Quad=[number[][],uv:number[],glow:number,warm:number];
export const flat=(list:Quad[])=>{
  const pos:number[]=[],uv:number[]=[],shine:number[]=[],index:number[]=[];
  for(const [at,[a,b,c,d],glow,warm] of list){const i=pos.length/3;at.forEach(p=>{pos.push(...p);shine.push(glow,warm)});uv.push(a,b,c,b,c,d,a,d);index.push(i,i+1,i+2,i,i+2,i+3)}
  const g=new T.BufferGeometry();g.setAttribute("position",new T.Float32BufferAttribute(pos,3));g.setAttribute("uv",new T.Float32BufferAttribute(uv,2));g.setAttribute("shine",new T.Float32BufferAttribute(shine,2));g.setIndex(index);return g;
};
export class Stage {
  scene:Scene;group=new T.Group();casters:Caster[]=[];shown=new Map<string,Shown>();time=0;pages:Pages;
  constructor(scene:Scene){
    this.scene=scene;scene.scene.add(this.group);
    // The one new shader is compiled before anybody needs it, and the shapes are cut one a frame while nothing is happening.
    void scene.ready(new T.Mesh(flat([[[[0,0,0],[1,0,0],[1,1,0],[0,1,0]],[0,0,1,1],0,0]]),this.paper(this.picture(sheet(4,4)))));
    for(const name of Object.keys(props))scene.jobs.push(()=>this.make(name));this.pages=new Pages(this);
  }
  picture(c:HTMLCanvasElement){const t=new T.CanvasTexture(c);t.colorSpace=T.NoColorSpace;t.premultiplyAlpha=true;t.generateMipmaps=true;t.minFilter=T.LinearMipmapLinearFilter;t.anisotropy=8;return t}
  // Print: paper and paint are lit like anything else, and a screen or a neon letter also shines by itself.
  paper(map:T.Texture){
    return new T.ShaderMaterial({transparent:true,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-1,polygonOffsetUnits:-1,uniforms:{...this.scene.light,map:{value:map}},
      vertexShader:"attribute vec2 shine;varying vec2 uv0;varying vec2 own;varying vec3 spot;void main(){uv0=uv;own=shine;spot=(modelMatrix*vec4(position,1.)).xyz;gl_Position=projectionMatrix*viewMatrix*vec4(spot,1.);}",
      fragmentShader:`varying vec2 uv0;varying vec2 own;varying vec3 spot;uniform sampler2D map;${common}
        void main(){vec4 t=texture2D(map,uv0);if(t.a<.02)discard;vec3 c=pow(t.rgb/t.a,vec3(2.2)),n=normalize(cross(dFdx(spot),dFdy(spot)));if(dot(n,cameraPosition-spot)<0.)n=-n;
        vec3 l=key*max(0.,dot(n,sunDir))*shadowAt(spot,n)+skyTop*(.8+.4*n.y)+vec3(1.,.85,.62)*(1.-sun)*own.y*.55;
        gl_FragColor=vec4(emit(fogged(c*(l*.9+own.x*(.5+.75*(1.-sun))),spot),1.).rgb,t.a);}`});
  }
  make(name:string){
    let s=this.shown.get(name);if(s)return s;const prop=props[name]?.();if(!prop)return;const {scenery}=this.scene,group=new T.Group();
    const solid=(kit:Kit,node:T.Object3D,thin=false):Solid=>{const mesh=new T.Mesh(geometry(kit.build()),scenery.paint) as Caster;mesh.scale.setScalar(.01);mesh.shade=scenery.cast;if(!thin)mesh.layers.enable(prop.moves||node!==group?MOVING:STILL);if(name==="ferry"||name.startsWith("light"))mesh.layers.enable(MIRROR);node.add(mesh);kit.positions=[];kit.colors=[];kit.facing=[];kit.indices=[];return {mesh,node,kit}};
    const solids=[solid(prop.kit,group)],parts=(prop.parts??[]).map(part=>{const node=new T.Group();node.rotation.order="YXZ";node.position.set(...part.at??[0,0,0]);group.add(node);solids.push(solid(part.kit,node,part.thin));return {node,part}});
    this.shown.set(name,s={prop,group,solids,parts,screens:[],lamps:[],up:false,key:"",still:0});return s;
  }
  // One sheet holds every word and picture on the set. It is painted when the set goes up and thrown away when it comes down.
  dress(s:Shown){
    const small=this.scene.small,W=small?1024:2048,k=small?.55:1,all=s.solids.flatMap(o=>o.kit.prints.map(p=>{const z=Math.min(p.px*k,W*.7/Math.max(p.w,p.h));return {o,p,w:Math.max(4,Math.round(p.w*z)),h:Math.max(4,Math.round(p.h*z)),x:0,y:0}}));
    let x=2,y=2,row=0;for(const e of [...all].sort((a,b)=>b.h-a.h)){if(x+e.w+4>W){x=2;y+=row+4;row=0}e.x=x;e.y=y;x+=e.w+4;row=Math.max(row,e.h)}
    if(all.length){
      const H=y+row+2,c=sheet(W,H),g=c.getContext("2d")!,mat=this.paper(this.picture(c));for(const {p,x,y,w,h} of all){g.save();g.translate(x,y);g.beginPath();g.rect(0,0,w,h);g.clip();p.draw(g,w,h);g.restore()}
      for(const o of s.solids){const list=all.filter(e=>e.o===o);if(!list.length)continue;o.print=new T.Mesh(flat(list.map(({p,x,y,w,h})=>[p.at,[x/W,1-(y+h)/H,(x+w)/W,1-y/H],p.glow,p.warm])),mat);o.print.renderOrder=o.node===s.group?2:3;o.node.add(o.print)}
    }
    for(const screen of s.prop.screens??[]){
      const f=small?.5:1,c=sheet(screen.px[0]*f,screen.px[1]*f),yaw=screen.yaw??0,quads:Quad[]=[];
      for(const at of screen.at)for(const turn of screen.twin?[0,Math.PI]:[0]){const a=yaw+turn,o=offset({x:at[0],z:at[2]},yaw,0,turn?-screen.twin!:0),u=screen.w/2,v=screen.h/2;quads.push([[[-u,-v],[u,-v],[u,v],[-u,v]].map(([p,q])=>{const tip=screen.pitch??0,e=offset(o,a,p,q*Math.sin(tip));return [e.x,at[1]+q*Math.cos(tip),e.z]}),[0,0,1,1],screen.glow,.4])}
      const map=this.picture(c),mesh=new T.Mesh(flat(quads),this.paper(map));mesh.renderOrder=2;s.group.add(mesh);s.screens.push({screen,mesh,g:c.getContext("2d")!,map});
    }
  }
  raise(s:Shown){
    const {scenery}=this.scene;s.up=true;s.key="";this.dress(s);this.group.add(s.group);for(const {mesh} of s.solids)if(mesh.layers.isEnabled(STILL))scenery.still.push(mesh);else if(mesh.layers.isEnabled(MOVING))this.casters.push(mesh);
  }
  lower(s:Shown){
    const {scenery}=this.scene;s.up=false;s.group.removeFromParent();for(const o of s.solids){const {mesh}=o,list=mesh.layers.isEnabled(STILL)?scenery.still:this.casters;const i=list.indexOf(mesh);if(i>=0)list.splice(i,1);mesh.geometry.dispose();if(o.print){o.print.removeFromParent();o.print.geometry.dispose();o.print.material.uniforms.map.value.dispose();o.print.material.dispose();o.print=undefined}}
    for(const {mesh,map} of s.screens){mesh.removeFromParent();mesh.geometry.dispose();mesh.material.dispose();map.dispose()}s.screens=[];this.scene.version++;this.light(s);
  }
  // Pools of light move with whatever carries the lamps, once it has come to rest.
  light(s:Shown,p?:Pose){
    const {scenery,bake}=this.scene;if(!s.lamps.length&&!s.prop.kit.lamps.length)return;scenery.lampAt=scenery.lampAt.filter(l=>!s.lamps.includes(l));s.lamps=p?s.prop.kit.lamps.map(([x,y,z,w])=>{const e=offset(p,p.yaw,x,z);return {at:new T.Vector4(e.x,p.y+y,e.z,w*.2)}}):[];scenery.lampAt.push(...s.lamps);if(bake?.ready)bake.lamps(scenery.lit());
  }
  update(town:Town,dt:number,time:number,calm:boolean){
    const {sets}=town.game,{scene}=this;this.time+=dt;const renamed=starring(town.name);for(const [name,s] of this.shown)if(s.up&&(renamed||!sets.has(name)))this.lower(s);this.pages.update(town);
    if(town.room){const {dress,open}=scene.indoors,own=open&&!sets.has("course");if(dress.visible!==own){dress.visible=own;scene.version++}}
    const eye=scene.eye.position,far=(p:Point)=>Math.hypot(p.x-eye.x,p.z-eye.z);
    for(const [name,p] of sets){
      const s=this.make(name);if(!s)continue;if(!s.up)this.raise(s);const {group}=s,floats=name.startsWith("light")&&!calm,d=far(p);
      // What stands in the street is not in the room, and what stands in the room is not in the street.
      group.visible=d<(scene.small?320:600)&&p.y>150===!!town.room;
      group.position.set(p.x,p.y+(floats?Math.sin(time*1.1+p.x)*.13:0),p.z);group.rotation.set(floats?Math.sin(time*.9+p.z)*.045:0,p.yaw,floats?Math.sin(time*.7+p.x)*.045:0,"YXZ");
      const key=p.x.toFixed(2)+p.y.toFixed(2)+p.z.toFixed(2)+p.yaw.toFixed(3);if(key!==s.key){s.key=key;s.still=0;if(!s.prop.moves)scene.version++}else s.still++;if(s.still===2)this.light(s,p);
      if(!group.visible)continue;
      for(const {node,part} of s.parts){const o=part.pose?.(p,calm?0:time)??{};node.visible=o.show!==false;if(o.y!==undefined)node.position.y=(part.at?.[1]??0)+o.y;node.rotation.set(o.pitch??0,(part.yaw??0)+(o.yaw??0),o.roll??0)}
      if(d<260)for(const v of s.screens){const now=v.screen.key(p,calm?0:time);if(now===v.key)continue;v.key=now;const {width:w,height:h}=v.g.canvas;v.g.save();v.g.clearRect(0,0,w,h);v.screen.draw(v.g,w,h,p,calm?0:time);v.g.restore();v.map.needsUpdate=true}
      if(p.on&&!town.menu)for(const f of s.prop.puffs??[]){
        if(d>(f.as?420:130))continue;
        for(let n=f.rate*dt*(scene.small?.4:1);n>0;n--){if(Math.random()>n)break;const a=offset(p,p.yaw,f.at[0],f.at[2]);
          scene.air.add({x:a.x,y:p.y+f.at[1],z:a.z,vx:.5+Math.random()*.4,vy:1.5+Math.random()*.6,vz:.3,life:3.4,size:.34,grow:.75,color:"#5d6068",alpha:.34,drag:.4,...f.as})}
      }
    }
  }
  dispose(){for(const s of this.shown.values())if(s.up)this.lower(s);this.pages.dispose();this.group.removeFromParent()}
}

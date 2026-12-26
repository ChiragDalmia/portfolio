import * as T from "./engine";
import type { Sign } from "../../../city/plan";
import { mix,offset } from "../../../city/spatial";
import type { World } from "../../../city/world";
import { color } from "./daylight";
import type { Light } from "./rig";
import { common } from "./shading";

export const face=()=>{const own=getComputedStyle(document.querySelector(".explore")??document.body).getPropertyValue("--display").trim();return "italic 800 @px "+(own||"Impact")+", 'Arial Narrow', sans-serif"};
export const font=(px:number,name=face())=>name.replace("@",String(px));
// A sheet is painted by the processor and handed over finished. Asking the graphics card instead makes it learn every new kind of brush while the picture waits, which only pays for what is painted all the time.
export function sheet(w:number,h:number,live=false){const c=document.createElement("canvas");c.width=w;c.height=h;c.getContext("2d",{willReadFrequently:!live});return c}
export function picture(c:HTMLCanvasElement){const t=new T.CanvasTexture(c);t.colorSpace=T.NoColorSpace;t.generateMipmaps=true;t.minFilter=T.LinearMipmapLinearFilter;t.anisotropy=4;return t}

const W=2048,row=64;
// Every painted or neon word in the city, on one sheet no taller than it has to be.
export function wording(signs:Sign[]){
  const c=sheet(1,1),g=c.getContext("2d")!,name=font(54),spots=new Map<string,[number,number,number]>();let x=4,y=0;g.font=name;
  for(const {text} of signs){if(spots.has(text))continue;const w=Math.ceil(g.measureText(text).width)+14;if(x+w>W){x=4;y+=row}spots.set(text,[x,y,w]);x+=w+6}
  c.width=W;c.height=y+row;g.font=name;g.textBaseline="middle";g.fillStyle="#fff";
  for(const [text,[a,b]] of spots)g.fillText(text,a+6,b+row/2+3);
  return {spots,H:y+row,map:picture(c)};
}
export function signage(signs:Sign[],light:Light,{spots,H,map}:ReturnType<typeof wording>){
  const pos:number[]=[],uv:number[]=[],ink:number[]=[],index:number[]=[];
  const quad=(s:Sign,w:number,h:number,out:number,u:[number,number,number,number],tint:T.Color,glow:number)=>{
    const i=pos.length/3;for(const [a,b,p,q] of [[-.5,-.5,u[0],u[3]],[.5,-.5,u[2],u[3]],[.5,.5,u[2],u[1]],[-.5,.5,u[0],u[1]]]){const e=offset(s,s.yaw,a*w,out);pos.push(e.x,s.y+b*h,e.z);uv.push(p,q);ink.push(tint.r,tint.g,tint.b,glow)}
    index.push(i,i+1,i+2,i,i+2,i+3);
  };
  for(const s of signs){
    const [a,b,w]=spots.get(s.text)!;let h=s.h,wide=h*w/row*1.18;if(s.wide&&wide>s.wide){h*=s.wide/wide;wide=s.wide}
    if(s.back)quad(s,(s.wide??wide)+h*.5,s.h*1.45,.02,[-1,-1,-1,-1],color(s.back),0);
    quad(s,wide,h*1.18,.07,[a/W,1-b/H,(a+w)/W,1-(b+row)/H],color(s.color),s.glow);
  }
  const geo=new T.BufferGeometry();geo.setAttribute("position",new T.Float32BufferAttribute(pos,3));geo.setAttribute("uv",new T.Float32BufferAttribute(uv,2));geo.setAttribute("ink",new T.Float32BufferAttribute(ink,4));geo.setIndex(index);
  const mat=new T.ShaderMaterial({transparent:true,uniforms:{...light,map:{value:map}},
    vertexShader:`attribute vec4 ink;varying vec4 tint;varying vec2 uv0;varying vec3 spot;void main(){uv0=uv;tint=vec4(pow(ink.rgb,vec3(2.2)),ink.a);spot=(modelMatrix*vec4(position,1.)).xyz;gl_Position=projectionMatrix*viewMatrix*vec4(spot,1.);}`,
    fragmentShader:`varying vec4 tint;varying vec2 uv0;varying vec3 spot;uniform sampler2D map;${common}
      void main(){float a=uv0.x<-.5?1.:texture2D(map,uv0).a;if(a<.03)discard;
      vec3 c=tint.rgb*(skyTop*1.1+key*.34)+tint.rgb*tint.a*(.35+1.5*(1.-sun));gl_FragColor=vec4(emit(fogged(c,spot),1.).rgb,a);}`});
  const mesh=new T.Mesh(geo,mat);mesh.renderOrder=2;return mesh;
}

// Speech and comic knocks hang in the air above whoever made them.
type Balloon={mesh:T.Mesh<T.PlaneGeometry,T.ShaderMaterial>;c:HTMLCanvasElement;t:T.CanvasTexture;born:number;until:number;w:number;who?:object;at:T.Vector3;big:number;tall:number;drift:number;hold:boolean;rank:number;dim:number;due:number;shut:boolean};
const right=new T.Vector3(),toward=new T.Vector3();
// Rank 2 is somebody he knows, 1 is anything the player caused, 0 is small talk.
export class Talk {
  // No words over anybody's head once captions are off.
  mute=false;last=0;slim=false;pool:Balloon[]=[];name=face();scene=new T.Scene();size=1;low=1;bold=false;
  constructor(count=9){
    for(let i=0;i<count;i++){
      const c=sheet(768,196),t=new T.CanvasTexture(c);t.colorSpace=T.NoColorSpace;t.generateMipmaps=false;t.minFilter=T.LinearFilter;
      const mesh=new T.Mesh(new T.PlaneGeometry(1,1),new T.ShaderMaterial({transparent:true,depthTest:false,depthWrite:false,uniforms:{map:{value:t},alpha:{value:1},wide:{value:1},high:{value:1}},
        vertexShader:"uniform float wide,high;varying vec2 uv0;void main(){uv0=vec2(.5+(uv.x-.5)*wide,1.-(1.-uv.y)*high);gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}",
        fragmentShader:"uniform sampler2D map;uniform float alpha;varying vec2 uv0;void main(){vec4 c=texture2D(map,uv0);if(c.a<.02)discard;gl_FragColor=vec4(c.rgb/max(c.a,.01),c.a*alpha);}"}));
      mesh.renderOrder=20;mesh.visible=false;mesh.frustumCulled=false;this.scene.add(mesh);this.pool.push({mesh,c,t,born:0,until:0,w:1,at:new T.Vector3(),big:1,tall:1,drift:0,hold:false,rank:0,dim:1,due:0,shut:false});
    }
  }
  say(text:string,tint:string,at:{x:number;y:number;z:number},now:number,seconds:number,o:{who?:object;big?:number;drift?:number;hold?:boolean;rank?:number}={}){
    const rank=o.rank??1;if(this.mute&&o.who)return;
    // Two of those at most: a new one hurries out the oldest.
    if(rank>1){const cast=this.pool.filter(p=>p.rank>1&&p.until>now&&p.who!==o.who).sort((p,q)=>p.born-q.born);if(cast.length>1)cast[0].until=Math.min(cast[0].until,now+.25)}
    // And two strangers: a crowd that all talks at once says nothing.
    if(rank===1&&o.who){const some=this.pool.filter(p=>p.rank===1&&p.who&&p.until>now&&p.who!==o.who).sort((p,q)=>p.born-q.born);if(some.length>1)some[0].until=Math.min(some[0].until,now+.2)}
    const b=(o.who&&this.pool.find(p=>p.who===o.who&&p.until>now))||this.pool.reduce((a,p)=>p.until<a.until?p:a),g=b.c.getContext("2d")!;
    // A long line breaks in two at the middle, so its letters stay as big as anyone's.
    const px=74,size=(s:string)=>g.measureText(s).width;g.letterSpacing="2px";g.font=font(px,this.name);let rows=[text];
    if(size(text)>(this.slim?430:720)){const gap=[...text.matchAll(/ /g)].map(m=>m.index).sort((p,q)=>Math.abs(p-text.length/2)-Math.abs(q-text.length/2))[0];if(gap)rows=[text.slice(0,gap),text.slice(gap+1)]}
    const full=Math.max(...rows.map(size));if(full>720)g.font=font(px*720/full,this.name);
    g.clearRect(0,0,768,196);g.textAlign="center";g.textBaseline="middle";g.lineJoin="round";
    g.strokeStyle=this.bold?"#000":"#10141ce0";g.lineWidth=this.bold?30:10;rows.forEach((s,i)=>g.strokeText(s,384,60+i*82));g.fillStyle=this.bold?"#fff":tint;rows.forEach((s,i)=>g.fillText(s,384,60+i*82));
    b.w=(Math.min(720,full)+40)/112;b.t.needsUpdate=true;Object.assign(b,{born:now,until:now+seconds,who:o.who,text,tall:rows.length>1?1.75:1,big:(o.big??1)*(this.bold?1:.74),drift:o.drift??0,hold:!!o.hold,rank,dim:rank?1:0,due:0,shut:false});b.at.set(at.x,at.y,at.z);
  }
  // Whether a wall stands between the lens and a point. Asked once in a while, and only about words that could be read.
  walled(world:World,a:T.Vector3,b:T.Vector3){
    const n=Math.ceil(a.distanceTo(b)/.35);for(let i=2;i<n-1;i++){const t=i/n,o=world.hit(mix(a.x,b.x,t),mix(a.z,b.z,t),.05,mix(a.y,b.y,t),.05,0)?.block;if(o&&o.kind!=="ramp"&&o.kind!=="rail"&&Math.min(o.w,o.d)>.1&&Math.max(o.w,o.d)>1.2)return true}return false;
  }
  update(now:number,eye:T.PerspectiveCamera,world:World){
    right.setFromMatrixColumn(eye.matrixWorld,0);const tall=Math.tan(eye.fov*Math.PI/360),rows:number[][]=[],ease=Math.min(1,Math.max(0,now-this.last)*9);this.last=now;this.slim=eye.aspect<1;
    const loud=this.pool.some(b=>b.rank>1&&now<b.until);let chat:Balloon|undefined,near=24;
    if(!loud)for(const b of this.pool)if(!b.rank&&now<b.until){const d=b.at.distanceTo(eye.position);if(d<near){near=d;chat=b}}
    for(const b of this.pool.sort((p,q)=>q.rank-p.rank)){
      const m=b.mesh;m.visible=now<b.until;if(!m.visible){b.who=undefined;continue}
      const w=b.who as {x:number;y:number;z:number;size?:number;lift?:number}|undefined;if(w)b.at.set(w.x,w.y+2.35*(w.size??1)+(w.lift??0),w.z);
      const age=now-b.born;toward.copy(b.at);toward.y+=b.drift*Math.sqrt(age);toward.project(eye);
      if(b.rank<2&&now>=b.due){b.due=now+.2;b.shut=this.walled(world,eye.position,b.at)}
      // Whoever has left the picture takes their words along.
      if(!b.hold&&b.who&&(Math.abs(toward.x)>1.04||toward.y<-1||this.mute))b.shut=true;b.dim+=(((b.rank||b===chat)&&!b.shut?1:0)-b.dim)*(age<.05&&b.shut?1:ease);if(b.dim<.02){m.visible=false;continue}
      const ahead=toward.z<1,d=Math.max(1.5,b.at.distanceTo(eye.position));
      // What he could not make out from there is not written at all.
      if(!b.hold&&(!ahead||d>(b.who&&b.rank<2?24:60))){m.visible=false;continue}
      // Words from someone out of shot wait at the edge of the picture, below the clock.
      let nx=toward.x,ny=toward.y;const h=(b.big*(d<9||b.who?.075:Math.max(.05,.075-.0006*(d-9)))*this.size*Math.max(b.who?1.27:1,this.low,1.35/Math.max(.78,eye.aspect)*.75))*2,half=b.w*h/eye.aspect/2;
      if(b.hold){if(!ahead){nx=-Math.sign(nx)*.9;ny=.25}ny=Math.max(-.55,ny)}
      const k=half>.94?.94/half:1,full=h*b.tall;ny+=(full-h)*k/4;if(b.hold)ny=Math.min(ny,(eye.aspect<1?.56:eye.aspect>1.9?.66:.8)-full*k/4);nx=Math.max(-.97+half*k,Math.min(.97-half*k,nx));
      for(const r of rows)if(Math.abs(r[0]-nx)<r[2]+half*k&&Math.abs(r[1]-ny)<(full+r[3])*.31)ny=r[1]+(full+r[3])*.33;
      if(b.rank<2&&ny+full*k/4>1){m.visible=false;continue}
      rows.push([nx,ny,half*k,full]);rows.sort((p,q)=>p[1]-q[1]);
      const z=2.2;m.position.set(nx*tall*eye.aspect*z,ny*tall*z,-z).applyMatrix4(eye.matrixWorld);m.quaternion.copy(eye.quaternion);
      const pop=age<.14?.6+age/.14*.52:age<.22?1.12-(age-.14)*1.5:1,s=h*tall*z*k/2*pop*2/2;
      m.scale.set(s*b.w,s*b.tall,1);m.material.uniforms.wide.value=b.w*112/768;m.material.uniforms.high.value=b.tall>1?1:112/196;m.material.uniforms.alpha.value=Math.min(1,(b.until-now)*5)*b.dim;
    }
  }
  dispose(){for(const b of this.pool){b.mesh.geometry.dispose();b.mesh.material.dispose();b.t.dispose()}}
}
// An amber dot display on whatever you are driving.
const dots:Record<string,string>=Object.fromEntries("0ehjlphe14c4444e2eh1248v3v2421he426aiv225vgu11he668guhhe7v1248888ehhehhe9ehhf12cAehhvhhhBuhhuhhuCehghgheDsihhhisEvgguggvFvggugggGehgnhhfHhhhvhhhIe44444eJ72222icKhikokihLggggggvMhrllhhhNhhpljhhOehhhhhePuhhugggQehhhlidRuhhukihSfgge11uTv444444UhhhhhheVhhhhha4WhhhlllaXhha4ahhYhhha444Zv1248gv$4fke5u4/01248g0:0cc0cc0.00000cc!4444004-000v000+044v440%op248j3?eh12404'c480000,0000c48 0000000".match(/.{8}/g)!.map(s=>[s[0],s.slice(1)]));
export class Plate {
  c=sheet(32,9);t:T.CanvasTexture;mesh:T.Mesh<T.PlaneGeometry,T.ShaderMaterial>;text="";
  constructor(scene:T.Scene,light:Light,tint="#ffb52e"){
    this.t=new T.CanvasTexture(this.c);this.t.colorSpace=T.NoColorSpace;this.t.generateMipmaps=false;this.t.minFilter=this.t.magFilter=T.NearestFilter;
    this.mesh=new T.Mesh(new T.PlaneGeometry(1,.28),new T.ShaderMaterial({uniforms:{map:{value:this.t},direct:light.direct,tint:{value:color(tint)},cells:{value:new T.Vector2(32,9)}},
      vertexShader:"varying vec2 uv0;void main(){uv0=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}",
      fragmentShader:"uniform sampler2D map;uniform vec3 tint;uniform vec2 cells;uniform float direct;varying vec2 uv0;void main(){vec2 g=uv0*cells,f=fract(g)-.5;float px=1./max(.001,fwidth(g.x)),on=texture2D(map,(floor(g)+.5)/cells).r,dot=mix(1.,smoothstep(.56,.36,length(f)),smoothstep(2.5,6.,px));vec3 c=vec3(.012,.014,.03)+tint*dot*(.02+on*1.35);gl_FragColor=vec4(direct>.5?pow(min(c,1.),vec3(.4545)):c,1.);}"}));
    this.mesh.visible=false;scene.add(this.mesh);
  }
  set(text:string){
    if(text===this.text)return;this.text=text;text=text.toUpperCase();const w=Math.max(32,text.length*6+3),h=Math.max(9,Math.round(w*.28));if(w!==this.c.width){this.c.width=w;this.c.height=h;this.t.dispose()}
    const g=this.c.getContext("2d")!,x0=Math.round((w-text.length*6+1)/2),y0=Math.round((h-7)/2);g.fillStyle="#000";g.fillRect(0,0,w,h);g.fillStyle="#fff";
    [...text].forEach((s,i)=>[...dots[s]??dots["?"]].forEach((r,y)=>{const n=parseInt(r,32);for(let x=0;x<5;x++)if(n>>4-x&1)g.fillRect(x0+i*6+x,y0+y,1,1)}));
    (this.mesh.material.uniforms.cells.value as T.Vector2).set(w,h);this.t.needsUpdate=true;
  }
  dispose(){this.mesh.removeFromParent();this.mesh.geometry.dispose();this.mesh.material.dispose();this.t.dispose()}
}

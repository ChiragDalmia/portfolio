import * as T from "three";
import type { Hand } from "./controls";
import { font,picture,sheet } from "./lettering";
import type { Light } from "./rig";
import { common } from "./shading";

// Somebody has drawn in the sand at your feet. It washes out once you are off.
export class Sand {
  mesh:T.Mesh<T.PlaneGeometry,T.ShaderMaterial>;hand?:Hand;left=1;
  constructor(scene:T.Scene,light:Light){
    this.mesh=new T.Mesh(new T.PlaneGeometry(3.6,2.4),new T.ShaderMaterial({transparent:true,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-2,polygonOffsetUnits:-4,uniforms:{...light,map:{value:null as T.Texture|null},alpha:{value:1}},
      vertexShader:"varying vec2 uv0;varying vec3 spot;void main(){uv0=uv;spot=(modelMatrix*vec4(position,1.)).xyz;gl_Position=projectionMatrix*viewMatrix*vec4(spot,1.);}",
      fragmentShader:`varying vec2 uv0;varying vec3 spot;uniform sampler2D map;uniform float alpha;${common} void main(){vec2 d=vec2(.006,.009);float a=texture2D(map,uv0).a,b=texture2D(map,uv0+d).a,g=texture2D(grain,spot.xz*.9).r;float cut=a*(.55+.45*g),lip=max(0.,b-a);if(cut+lip<.02)discard;vec3 c=mix(vec3(.42,.25,.12)*(skyTop+key*.18),vec3(1.,.84,.55)*(skyTop*.8+key*.75),step(cut,lip));gl_FragColor=vec4(emit(c,1.).rgb,max(cut*.72,lip*.6)*alpha);}`}));
    this.mesh.renderOrder=1;scene.add(this.mesh);
  }
  lay(x:number,y:number,z:number,yaw:number){this.mesh.position.set(x+Math.sin(yaw)*1.9,y+.03,z+Math.cos(yaw)*1.9);this.mesh.rotation.set(-Math.PI/2,0,yaw+Math.PI)}
  draw(hand:Hand,keys:Record<string,string>){
    if(hand===this.hand)return;this.hand=hand;const c=sheet(768,512),g=c.getContext("2d")!;g.strokeStyle=g.fillStyle="#fff";g.lineWidth=15;g.lineCap=g.lineJoin="round";g.textAlign="center";g.textBaseline="middle";
    const cap=(k:string,x:number,y:number)=>{g.beginPath();g.roundRect(x-66,y-62,132,124,26);g.stroke();g.font=font(84).replace("italic ","");g.fillText(k,x,y+6)},arrow=(a:number,x:number,y:number,r:number)=>{g.save();g.translate(x,y);g.rotate(a);g.beginPath();g.moveTo(0,-r);g.lineTo(0,-r-58);g.moveTo(-26,-r-32);g.lineTo(0,-r-60);g.lineTo(26,-r-32);g.stroke();g.restore()};
    if(hand==="keys"){const n=(k:string)=>(keys[k]??"").replace(/^Key|^Digit|^Arrow/,"").slice(0,1)||"?";cap(n("up"),384,150);cap(n("left"),226,302);cap(n("down"),384,302);cap(n("right"),542,302)}
    else{g.beginPath();g.arc(384,256,96,0,7);g.stroke();g.beginPath();g.arc(384,256,42,0,7);g.fill();for(let i=0;i<4;i++)arrow(i*Math.PI/2,384,256,118)}
    const u=this.mesh.material.uniforms.map;(u.value as T.Texture|null)?.dispose();u.value=picture(c);
  }
  update(dt:number,gone:boolean){if(gone)this.left=Math.max(0,this.left-dt*.5);this.mesh.visible=this.left>0;this.mesh.material.uniforms.alpha.value=this.left}
  dispose(){this.mesh.removeFromParent();this.mesh.geometry.dispose();(this.mesh.material.uniforms.map.value as T.Texture|null)?.dispose();this.mesh.material.dispose()}
}

import * as T from "./engine";
import type { Hand } from "./controls";
import { font,picture,sheet } from "./lettering";
import type { Light } from "./rig";
import { common } from "./shading";

// Somebody has drawn in the sand at your feet. It washes out once you are off.
export class Sand {
  mesh:T.Mesh<T.PlaneGeometry,T.ShaderMaterial>;drawn="";left=1;at={x:0,y:0,z:0,yaw:0};
  constructor(scene:T.Scene,light:Light){
    this.mesh=new T.Mesh(new T.PlaneGeometry(3.6,2.4),new T.ShaderMaterial({transparent:true,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-2,polygonOffsetUnits:-4,uniforms:{...light,map:{value:null as T.Texture|null},alpha:{value:1}},
      vertexShader:"varying vec2 uv0;varying vec3 spot;void main(){uv0=uv;spot=(modelMatrix*vec4(position,1.)).xyz;gl_Position=projectionMatrix*viewMatrix*vec4(spot,1.);}",
      fragmentShader:`varying vec2 uv0;varying vec3 spot;uniform sampler2D map;uniform float alpha;${common} void main(){vec2 d=vec2(.006,.009);float a=texture2D(map,uv0).a,b=texture2D(map,uv0+d).a,g=texture2D(grain,spot.xz*.9).r;float cut=a*(.55+.45*g),lip=max(0.,b-a);if(cut+lip<.02)discard;vec3 c=mix(vec3(.3,.15,.06)*(skyTop+key*.1),vec3(1.,.86,.6)*(skyTop*.8+key*.5),step(cut,lip));gl_FragColor=vec4(emit(c,1.).rgb,max(cut*.95,lip*.85)*alpha);}`}));
    this.mesh.renderOrder=1;scene.add(this.mesh);
  }
  lay(x:number,y:number,z:number,yaw:number){this.at={x,y,z,yaw}}
  // A stick is drawn under the thumb that will use it.
  place(thumb:number){const {x,y,z,yaw}=this.at,s=Math.sin(yaw),c=Math.cos(yaw),tall=innerHeight>innerWidth,ahead=tall?-1.1:1.5,side=thumb?thumb*(tall?.62:3.1):tall?.75:2.3;this.mesh.position.set(x+s*ahead-c*side,y+.03,z+c*ahead+s*side);this.mesh.scale.setScalar(tall?.62:1);this.mesh.rotation.set(-Math.PI/2,0,yaw+Math.PI)}
  draw(hand:Hand,keys:string[],left:boolean){
    const now=hand+keys+left+(innerHeight>innerWidth);if(now===this.drawn||!this.left)return;this.drawn=now;this.place(hand==="touch"?left?1:-1:0);const c=sheet(768,512),g=c.getContext("2d")!;g.strokeStyle=g.fillStyle="#fff";g.lineWidth=20;g.lineCap=g.lineJoin="round";g.textAlign="center";g.textBaseline="middle";
    const cap=(k:string,x:number,y:number)=>{g.beginPath();g.roundRect(x-66,y-62,132,124,26);g.stroke();g.font=font(84).replace("italic ","");g.fillText(k,x,y+6)},arrow=(a:number,x:number,y:number,r:number)=>{g.save();g.translate(x,y);g.rotate(a);g.beginPath();g.moveTo(0,-r);g.lineTo(0,-r-58);g.moveTo(-26,-r-32);g.lineTo(0,-r-60);g.lineTo(26,-r-32);g.stroke();g.restore()};
    if(hand==="keys"){const n=(i:number)=>keys[i].slice(0,1)||"?";cap(n(0),384,150);cap(n(1),226,302);cap(n(2),384,302);cap(n(3),542,302)}
    else{g.beginPath();g.arc(384,256,96,0,7);g.stroke();g.beginPath();g.arc(384,256,42,0,7);g.fill();for(let i=0;i<4;i++)arrow(i*Math.PI/2,384,256,118)}
    const u=this.mesh.material.uniforms.map;(u.value as T.Texture|null)?.dispose();u.value=picture(c);
  }
  update(dt:number,gone:boolean){if(gone)this.left=Math.max(0,this.left-dt*.5);this.mesh.visible=this.left>0;this.mesh.material.uniforms.alpha.value=this.left}
  dispose(){this.mesh.removeFromParent();this.mesh.geometry.dispose();(this.mesh.material.uniforms.map.value as T.Texture|null)?.dispose();this.mesh.material.dispose()}
}
type Drop={x:number;y:number;z:number;vy:number;spin:number;until:number};
// Money that has fallen out of somebody's pocket: a few loose notes on the ground, and the wind lifts a corner now and then.
export class Notes {
  mesh:T.InstancedMesh<T.PlaneGeometry,T.ShaderMaterial>;max=240;
  constructor(scene:T.Scene,light:Light){
    this.mesh=new T.InstancedMesh(new T.PlaneGeometry(.31,.14,4,1),new T.ShaderMaterial({side:T.DoubleSide,uniforms:{...light},
      vertexShader:"varying vec2 uv0;varying float lit;void main(){uv0=uv;vec3 p=position;p.z+=sin(uv.x*6.28)*.014;vec4 w=instanceMatrix*vec4(p,1.);vec3 n=normalize(mat3(instanceMatrix)*vec3(-cos(uv.x*6.28)*.5,0.,1.));lit=.62+.38*abs(n.y);gl_Position=projectionMatrix*viewMatrix*w;}",
      fragmentShader:`varying vec2 uv0;varying float lit;${common} void main(){vec2 d=abs(uv0-.5);float rim=step(.44,max(d.x,d.y)),disc=1.-step(.23,length((uv0-.5)*vec2(2.1,1.)));vec3 c=mix(mix(vec3(.2,.52,.27),vec3(.74,.9,.68),rim),vec3(.74,.9,.68),disc);gl_FragColor=emit(c*(skyTop+key*.34)*lit,1.);}`}),this.max);
    this.mesh.frustumCulled=false;this.mesh.count=0;scene.add(this.mesh);
  }
  update(list:readonly Drop[]|undefined,now:number,time:number){
    let n=0;for(const d of list??[]){const left=d.until-now;if(left<4&&left*6%1<.4)continue;
      for(let i=0;i<4&&n<this.max;i++){const a=i*2.4+d.x*9,r=d.vy?.1:.12+i*.09,lift=d.vy?d.spin+i:Math.max(0,Math.sin(time*2.1+a*3))**4*.6;at.setFromEuler(turn.set(lift-Math.PI/2,0,a*2));this.mesh.setMatrixAt(n++,pose.compose(spot.set(d.x+Math.sin(a)*r,d.y-.085+i*.004+(d.vy?i*.06:lift*.07),d.z+Math.cos(a)*r),at,unit))}}
    this.mesh.count=n;if(n)this.mesh.instanceMatrix.needsUpdate=true;
  }
  dispose(){this.mesh.removeFromParent();this.mesh.geometry.dispose();this.mesh.material.dispose();this.mesh.dispose()}
}
const pose=new T.Matrix4(),spot=new T.Vector3(),at=new T.Quaternion(),turn=new T.Euler(),unit=new T.Vector3(1,1,1);

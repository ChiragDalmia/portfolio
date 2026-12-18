import * as T from "three";
import { clamp,random,smooth } from "../../../city/spatial";
import type { Simulation } from "../../../city/sim";
import type { Light } from "./rig";
import { color } from "./rig";

function clouds(){
  const c=document.createElement("canvas");c.width=1024;c.height=256;
  const g=c.getContext("2d")!,rng=random(51027);
  for(let j=0;j<34;j++){
    const x=rng()*1024,y=247-rng()**1.65*182,w=19+rng()**2*137,h=w*(.21+rng()*.27);
    for(const side of [-1024,0,1024]){
      g.save();g.translate(x+side,y);
      g.fillStyle="#adc3dd";g.beginPath();g.ellipse(0,0,w,.109*w,0,0,Math.PI*2);g.fill();
      const shape=[[-.77,.5],[-.41,.8],[-.12,1],[.22,.71],[.51,.6],[.77,.38]];
      for(const [t,s] of shape){
        const r=h*s;
        g.fillStyle="#d7d9e5";g.beginPath();g.ellipse(t*w,-r*.5,Math.max(r,w*.213),r*.78,0,0,Math.PI*2);g.fill();
        g.fillStyle="#fff5d3";g.beginPath();g.ellipse(t*w+r*.16,-r*.76,Math.max(r*.86,w*.216),r*.61,0,0,Math.PI*2);g.fill();
      }
      g.fillStyle="#c8d4e7";g.beginPath();g.ellipse(.05*w,0,w*.76,h*.161,0,0,Math.PI*2);g.fill();
      g.restore();
    }
  }
  const texture=new T.CanvasTexture(c);texture.wrapS=T.RepeatWrapping;
  // atan wraps at the west meridian. Implicit mip selection there would
  // sample the entire panorama on the two pixels straddling the seam.
  texture.generateMipmaps=false;texture.minFilter=T.LinearFilter;return texture;
}

const v=`
varying vec3 world;
void main(){
  world=(modelMatrix*vec4(position,1.)).xyz;
  gl_Position=projectionMatrix*viewMatrix*vec4(world,1.);
}
`;
const sky=`
varying vec3 world;
uniform sampler2D clouds;
uniform vec3 mist;
uniform float time;
uniform float sun;
uniform float dusk;
uniform float cover;
uniform float aurora;
float star(vec2 p){
  vec2 g=floor(p);
  float n=fract(sin(dot(g,vec2(49.71,166.13)))*13841.25);
  return step(.977,n)*smoothstep(.125,0.,length(fract(p)-.5));
}
void main(){
  vec3 v=normalize(world-cameraPosition);
  vec2 uv=vec2(atan(v.z,v.x)/6.2831853+.5,max(0.,v.y));
  float h=smoothstep(.0,.58,uv.y);
  vec3 blue=mix(vec3(.048,.081,.205),vec3(.097,.534,.851),sun);
  blue=mix(blue,vec3(.48,.564,.69)*(.46+sun*.54),cover);
  vec3 outColor=mix(mist,blue,pow(h,.56));
  float disc=distance(v,normalize(vec3(-.58,.29,.82)));
  outColor+=vec3(.32,.21,.08)*pow(max(0.,1.-disc),4.)*(1.-cover);
  outColor=mix(outColor,vec3(1.,.951,.741),smoothstep(.089,.08,disc)*(1.-cover));
  vec4 cloud=texture2D(clouds,vec2(uv.x*2.+time*.0009,clamp(uv.y*1.34,0.,1.)));
  float mask=cloud.a*smoothstep(.0,.075,uv.y)*smoothstep(.79,.64,uv.y);
  vec3 cloudColor=cloud.rgb*mix(vec3(.18,.241,.39),vec3(1.,1.,.997),sun);
  outColor=mix(outColor,cloudColor+vec3(.1,.038,0.)*dusk,mask*(1.-cover*.46));
  outColor+=vec3(star(uv*vec2(870.,174.)))*(1.-sun)*(1.-cover)*smoothstep(.17,.48,uv.y);
  float k=uv.x*31.41592654+time*.091;
  float t=uv.y-.312-.092*sin(k)-.029*sin(k*4.);
  outColor+=aurora*vec3(.13,.85,.67)*smoothstep(.0,.035,t)*smoothstep(.26,.01,t)*(.69+.23*sin(k*21.));
  gl_FragColor=vec4(outColor,1.);
}
`;
const water=`
varying vec3 world;
uniform float sun;
uniform vec3 mist;
uniform float time;
uniform float haze;
void main(){
  vec2 p=world.xz;
  float d=length(world-cameraPosition);
  float a=sin(p.x*.47+p.y*2.77+time*1.395)+sin(p.x*.38-p.y*3.1+time*1.235)+sin(.31*p.x+.53*p.y+time*.42);
  float gleam=smoothstep(2.43,2.61,a)*(1.-smoothstep(41.,199.,d));
  vec3 c=mix(vec3(.038,.257,.55),vec3(.055,.618,.796),.4+.16*floor(a));
  c=mix(c,vec3(.95,.89,.68),gleam*.9);
  c*=mix(vec3(.34,.31,.52),vec3(1.),sun);
  gl_FragColor=vec4(mix(c,mist,1.-exp(-.000013*d*d*haze*haze)),1.);
}
`;
// Camera-centred particles are animated in one GPU pass. World-space
// wrapping keeps a shower fixed relative to the street as the camera turns.
function shower(){
  const g=new T.BufferGeometry(),rng=random(1225);
  const n=1750,points=new Float32Array(n*3);
  for(let i=0;i<points.length;i++)points[i]=rng();
  g.setAttribute("position",new T.BufferAttribute(points,3));
  const m=new T.ShaderMaterial({
    transparent:true,depthWrite:false,uniforms:{snow:{value:0},amount:{value:0},time:{value:0}},
    vertexShader:`
      uniform float time;
      uniform float snow;
      varying float haze;
      void main(){
        float phase=position.y*37.+time;
        vec3 wind=vec3(.54*time+snow*.65*sin(phase),
          -time*mix(13.,1.75,snow)*(1.+.2*position.x),.27*time);
        vec3 q=mod(position*26.+wind-cameraPosition,26.)-13.;
        vec4 eye=viewMatrix*vec4(cameraPosition+q,1.);
        gl_Position=projectionMatrix*eye;
        gl_PointSize=clamp(mix(88.,23.,snow)/max(.2,-eye.z),2.,mix(29.,9.,snow));
        haze=(1.-smoothstep(7.,13.,length(q)))*smoothstep(.66,2.,-eye.z);
      }`,
    fragmentShader:`
      uniform float snow;
      uniform float amount;
      varying float haze;
      void main(){
        vec2 p=gl_PointCoord-.5;
        float d=length(vec2((p.x-p.y*.171)*mix(10.,1.,snow),p.y));
        float opacity=(1.-smoothstep(.16,.5,d))*haze*amount*mix(.46,.87,snow);
        gl_FragColor=vec4(.85,.94,1.,opacity);
      }`,
  });
  const pointsMesh=new T.Points(g,m);
  pointsMesh.frustumCulled=false;pointsMesh.renderOrder=4;
  return pointsMesh;
}

export class Sky {
  drops=shower();
  clouds=clouds();
  dome:T.Mesh<T.SphereGeometry,T.ShaderMaterial>;
  water:T.Mesh<T.PlaneGeometry,T.ShaderMaterial>;
  uniforms:Light & {cover:{value:number};dusk:{value:number};aurora:{value:number};clouds:{value:T.Texture}};
  constructor(scene:T.Scene,light:Light){
    this.uniforms={...light,cover:{value:0},dusk:{value:0},aurora:{value:0},clouds:{value:this.clouds}};
    scene.add(this.drops);
    this.dome=new T.Mesh(new T.SphereGeometry(983,32,18),new T.ShaderMaterial({vertexShader:v,fragmentShader:sky,uniforms:this.uniforms,
      depthWrite:false,side:T.BackSide}));
    this.dome.renderOrder=-4;this.dome.frustumCulled=false;scene.add(this.dome);
    this.water=new T.Mesh(new T.PlaneGeometry(4600,3700),new T.ShaderMaterial({vertexShader:v,fragmentShader:water,uniforms:this.uniforms}));
    this.water.rotation.x=-Math.PI/2;this.water.position.y=.012;
    this.water.renderOrder=-3;scene.add(this.water);
  }
  draw(sim:Simulation,camera:T.Camera,effects:boolean,level:number,small:boolean) {
    const u=this.uniforms;
    const hour=sim.hour;
    this.dome.position.copy(camera.position);
    const dawn=smooth((hour-5.03)/2.05),dusk=1-smooth((hour-17.78)/2.66);
    const sun=dawn*dusk;
    const twilight=1-clamp(Math.min(Math.abs(hour-6.33),Math.abs(hour-18.85))/2.61);
    const rain=sim.intensity("rain"),snow=sim.intensity("snow"),fog=sim.intensity("fog");
    const amount=rain+snow,particles=this.drops;
    particles.visible=effects&&amount>.015&&!sim.settings.reduced&&level<4;
    if(particles.visible){
      particles.geometry.setDrawRange(0,Math.floor((small?840:1750)/(level+1)));
      const uniforms=particles.material.uniforms;
      uniforms.amount.value=amount;uniforms.snow.value=snow/amount;uniforms.time.value=sim.elapsed;
    }
    u.snow.value=snow;
    u.cover.value=rain*.95+sim.intensity("cloud")*.61+.78*(snow+fog);
    u.sun.value=sun;
    u.dusk.value=twilight;
    u.mist.value.copy(color("#243358")).lerp(color("#addbee"),sun).lerp(color("#ffbe8b"),twilight*.82);
    u.mist.value.lerp(color("#b3c3d0"),u.cover.value*.77*sun);
    u.haze.value=1+u.cover.value*.51+fog*2.06;
    if(sim.at.flying||sim.wheel)u.haze.value*=sim.wheel?.31:.44;
    u.tint.value.set(1.025-.073*u.cover.value,1-.096*twilight,1-.137*twilight);
    u.aurora.value=(1-sun)*(sim.region==="ridge"?1:.5)*(sim.profile.stories.includes("hackcanada")?1:.46);
    u.wet.value=effects?rain:0;
    u.time.value=sim.settings.reduced?0:sim.elapsed;
  }
  dispose(){
    for(const m of [this.dome,this.water,this.drops]){m.removeFromParent();m.geometry.dispose();m.material.dispose()}
    this.clouds.dispose();
  }
}

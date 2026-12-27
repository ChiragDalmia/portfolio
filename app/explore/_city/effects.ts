import * as T from "./engine";
import type { Actor,Event,Game } from "../../../city/game";
import { cellSize,north,nx,shore,west } from "../../../city/land";
import { axes,specs,speed } from "../../../city/ride";
import { residents } from "../../../city/missions";
import { clamp } from "../../../city/spatial";
import { FOOT,HAND } from "./motion";
import type { Scene } from "./scene";
import { soles } from "./soles";
export { Foam } from "./foam";
export { Canopy } from "./canopy";
export { Guide } from "./guide";
import "./props";

// Ribbons that remember where the tyres let go.
export class Skids {
  n=0;max=360;mesh:T.Mesh<T.BufferGeometry,T.ShaderMaterial>;pos:T.BufferAttribute;born:T.BufferAttribute;last:(number[]|undefined)[]=[];
  constructor(time:{value:number}){
    const g=new T.BufferGeometry(),i:number[]=[];this.pos=new T.BufferAttribute(new Float32Array(this.max*12),3);this.born=new T.BufferAttribute(new Float32Array(this.max*4).fill(-99),1);
    for(let k=0;k<this.max;k++)i.push(k*4,k*4+1,k*4+2,k*4,k*4+2,k*4+3);g.setAttribute("position",this.pos);g.setAttribute("born",this.born);g.setIndex(i);
    this.mesh=new T.Mesh(g,new T.ShaderMaterial({transparent:true,depthWrite:false,side:T.DoubleSide,polygonOffset:true,polygonOffsetFactor:-3,polygonOffsetUnits:-6,uniforms:{time},vertexShader:"attribute float born;uniform float time;varying float a;void main(){a=1.-smoothstep(5.,14.,time-born);gl_Position=projectionMatrix*viewMatrix*vec4(position,1.);}",fragmentShader:"varying float a;void main(){if(a<.01)discard;gl_FragColor=vec4(.012,.012,.02,a*.5);}"}));
    this.mesh.frustumCulled=false;this.mesh.renderOrder=1;
  }
  lay(k:number,x:number,y:number,z:number,yaw:number,w:number,time:number,on:boolean){
    const px=Math.cos(yaw)*w,pz=-Math.sin(yaw)*w,now=[x-px,y+.035,z-pz,x+px,y+.035,z+pz,time],old=this.last[k];if(!on){this.last[k]=undefined;return}
    if(old){const d=Math.hypot(old[0]-now[0],old[2]-now[2]);if(d<.5)return;if(d<5){const i=this.n++%this.max,p=this.pos.array as Float32Array;p.set([old[0],old[1],old[2],old[3],old[4],old[5],now[3],now[4],now[5],now[0],now[1],now[2]],i*12);(this.born.array as Float32Array).set([old[6],old[6],time,time],i*4);for(const a of [this.pos,this.born]){a.needsUpdate=true}}}
    this.last[k]=now;
  }
}
// Dust, sparks and smoke. Nothing of it is in the first picture, so it comes with the crew's gear.
const cast=new Set(["zip",...Object.keys(residents)]);
const dipped=[0,0,0,0],aloft=new WeakMap<object,number>();
const flame=["#ffb52e","#ff7a3c","#ffe08a"];
// Sand, grass and earth throw up dust. Squares, yards, car parks and anything built are as hard as the road.
const loose=new Set([0,3,5]),soft=({world,plan}:Game,x:number,y:number,z:number)=>!world.road(x,z)&&y-world.land(x,z)<.2&&loose.has(plan.zone[Math.floor((z-north)/cellSize)*nx+Math.floor((x-west)/cellSize)]);
// Water has no dust: what would raise some there throws white drops instead.
const awash=({world}:Game,x:number,y:number,z:number)=>world.land(x,z)<-.02&&y<.8;
// Fireworks go up where you are looking.
const show=(view:Scene,n:number,at:{x:number;y:number;z:number})=>{for(let i=0;i<n;i++){const a=view.lens.yaw+(Math.random()-.5)*1.3,d=48+Math.random()*55;view.booms.push({t:view.time+.2+i*.3,x:at.x+Math.sin(a)*d,y:at.y+15+Math.random()*24,z:at.z+Math.cos(a)*d,n:1})}};

// Every event in the simulation has a look.
export function play(view:Scene,e:Event,game:Game){
  const {air,calm}=view,h=game.hero,d=Math.hypot(e.x-h.x,e.z-h.z),own=d<4,r=()=>Math.random()-.5,sand=shore(e.x,e.z)<30&&e.y<2;
  if(d>150&&e.kind!=="blast"&&e.kind!=="say")return;
  // Sand and earth fly up. A road has only a little dirt on it.
  const sea=awash(game,e.x,e.y,e.z),boards=game.world.ground(e.x,e.z,e.y)==="wood",bare=!sand&&!soft(game,e.x,e.y,e.z),dust=(n:number,k:number,c=sand?"#e6cc98":bare?"#8f8a84":"#b9a98c",thick=bare?.13:.3)=>sea?spray(Math.ceil(n*.6),k*.7):boards?undefined:air.burst(Math.ceil(n*(view.small?.5:1)*(bare?.6:1)),()=>({x:e.x+r()*k,y:e.y+.08,z:e.z+r()*k,vx:r()*k*5,vy:.3+Math.random()*k*(bare?.7:1.5),vz:r()*k*5,life:.4+Math.random()*.5,size:.12*k+.06,grow:.5*k,color:c,alpha:thick,drag:3.4}));
  const sparks=(n:number,k:number)=>air.burst(view.small?Math.ceil(n*.5):n,()=>({x:e.x+r(),y:e.y+.7,z:e.z+r(),vx:r()*13*k,vy:2+Math.random()*6*k,vz:r()*13*k,life:.35+Math.random()*.5,size:.014+Math.random()*.022,color:flame[Math.floor(Math.random()*3)],alpha:1,gravity:14,drag:.7,shape:1,glow:1,floor:e.y}));
<<<<<<< HEAD
  // What it was made of, in small pieces.
  const bits=(n:number,colors:string[],k=1,up=5)=>air.burst(n,i=>({x:e.x+r()*k,y:e.y+.5,z:e.z+r()*k,vx:r()*7*k,vy:up*(.4+Math.random()*.6),vz:r()*7*k,life:1.4+Math.random()*1.2,size:.014+Math.random()**2*.045,color:colors[i%colors.length],alpha:1,gravity:12,drag:.6,shape:3,spin:9,floor:e.y+.02}));
  const spray=(n:number,k:number)=>air.burst(view.small?Math.ceil(n*.5):n,()=>({x:e.x+r()*k,y:.1,z:e.z+r()*k,vx:r()*7*k,vy:2.5+Math.random()*5*k,vz:r()*7*k,life:.5+Math.random()*.5,size:.02+Math.random()**3*.09,grow:.05+Math.random()*.1,color:"#e9fbff",alpha:.55,gravity:15,drag:.6,floor:.02}));
=======
  const paper=(n:number,colors:string[],k=1,up=5)=>air.burst(n,i=>({x:e.x+r()*k,y:e.y+.9,z:e.z+r()*k,vx:r()*7*k,vy:up*(.6+Math.random()*.6),vz:r()*7*k,life:1.1+Math.random()*1.1,size:.12,color:colors[i%colors.length],alpha:1,gravity:7,drag:1.5,shape:2,spin:9,floor:e.y+.05}));
  const spray=(n:number,k:number)=>air.burst(view.small?Math.ceil(n*.5):n,()=>({x:e.x+r()*k,y:.1,z:e.z+r()*k,vx:r()*7*k,vy:2.5+Math.random()*5*k,vz:r()*7*k,life:.5+Math.random()*.5,size:.08+Math.random()*.1,grow:.2+Math.random()*.2,color:"#f4fcff",alpha:.9,shape:4,gravity:15,drag:.6,floor:.02}));
>>>>>>> fr2-shops
  switch(e.kind){
    case "jump":dust(5,.5);break;
    case "land":if(e.what){dust(16,1.4);view.knock(.35*e.force+.15,.3,110,e.force*.7)}else{dust(6+e.force*10,.6+e.force*.5);if(own&&h.stun>3){view.loss=1.2+h.stun*.4;view.knock(1,.7,300,.9)}else if(own&&e.force>.6)view.knock(.4,.2,90,.35)}break;
    case "splash":view.foam!.splash(e.x,e.z,e.force,e.what?1.5:1);if(own)view.knock(.2+e.force*.3,.4,140,.15+e.force*.3);break;
    case "swing":if(own)view.knock(0,.12,30,0);break;
    case "punch":view.stop=e.force>.8?.085:.05;view.knock(.15+.65*e.force,.1+.6*e.force,60+80*e.force,.4);break;
    case "hit":dust(8,.8);if(own)view.knock(.25+.45*e.force,.5*e.force,160,.6);break;
    // The dust rolls away from the wreck so the hit itself stays in view.
    case "crash":{if(own&&e.force>.3)air.hush(h.x,h.z,8,.1);sparks(10+e.force*46,.7+e.force);
      // What comes off is glass and paint, thrown the way it was going. It lies there for a moment.
      const c=game.cars.reduce((a,o)=>Math.hypot(o.x-e.x,o.z-e.z)<Math.hypot(a.x-e.x,a.z-e.z)?o:a,game.cars[0]);
      if(e.force>.12&&c){const n=specs[c.model],long=n.spots.at(-1)!+n.r,{nx=0,nz=0}=c,back=c.touch?Math.sign(-(nx*Math.sin(c.yaw)+nz*Math.cos(c.yaw)))||1:1,x=c.x+Math.sin(c.yaw)*long*back,z=c.z+Math.cos(c.yaw)*long*back,bits=["#cfe6ea","#e9f4f4","#1b1d20",c.color,"#cfe6ea","#d9382a"];
        air.burst((view.small?10:26)*(.4+e.force),i=>({x:x+r()*1.7,y:c.y+.5+Math.random()*.4,z:z+r()*1.7,vx:c.vx*.25+nx*3+r()*7,vy:1.5+Math.random()*4.5*(.5+e.force),vz:c.vz*.25+nz*3+r()*7,life:1.6+Math.random()*1.6,size:.012+Math.random()**2*.036,color:bits[i%6],alpha:1,gravity:13,drag:.5,shape:3,spin:9+Math.random()*8,floor:c.y+.03}))}
      air.burst((view.small?.5:1)*(6+e.force*14),i=>{const a=i*2.4,k=1.2+e.force*1.2;return {x:e.x+Math.sin(a)*k,y:e.y+.12,z:e.z+Math.cos(a)*k,vx:Math.sin(a)*(3+e.force*4),vy:.5+Math.random(),vz:Math.cos(a)*(3+e.force*4),life:.4+Math.random()*.4,size:.13,grow:.5,color:"#a9a3a8",alpha:.28,drag:3}});if(own&&e.force>.12)view.bump=view.time;if(d<9){view.knock(e.force,e.force*.9,80+e.force*180,.25+e.force*.9);if(e.force>.35)view.stop=.04+e.force*.06}break}
    // A pane comes down like a curtain, most of it on the pavement.
    case "glass":{
      const s=Math.sin(e.yaw!),c=Math.cos(e.yaw!);view.scenery.better?.shatter(e,(x,z)=>game.world.floor(x,z,e.y));
      air.burst(view.small?26:80,i=>{const u=r()*3.4,o=.1+Math.random()*.3,v=1+Math.random()*(2+e.force*6);return {x:e.x+c*u+s*o,y:e.y-1+Math.random()*2.6,z:e.z-s*u+c*o,vx:s*v+r()*1.6,vy:r()*1.4,vz:c*v+r()*1.6,life:1.1+Math.random(),size:.015+Math.random()**2*.09,color:i%3?"#d6ebe8":"#f6ffff",alpha:.9,gravity:11,drag:.3,shape:3,spin:6+Math.random()*9,floor:e.y-1.42}});break}
    case "break":{if(e.what==="pin"){dust(4,.5);view.knock(.1+e.force*.4,.3,60,.1);break}const c=e.what==="melon"?["#e8343f","#2f8f4a"]:e.what==="castle"||e.what==="cactus"?["#f3d9a4"]:e.what==="parasol"||e.what==="flamingo"?["#ff7fa5","#fff7e8"]:e.what==="crate"||e.what==="bench"||e.what==="lounger"?["#c98f5a","#e8c08a"]:["#cfd6dc","#ffb52e"];bits(14,c,.8,4);dust(5,.6);if(e.what==="hydrant")view.booms.push({t:view.time,x:e.x,y:e.y,z:e.z,n:-1});if(d<7)view.knock(.25+e.force*.3,.4,70,.18+e.force*.25);break}
    case "coin":if(own)view.knock(0,.3,50,0);break;
    case "shut":view.knock(.1,.5,90,.06);break;
    case "parcel":view.talk.say("+$25","#7dffa0",{x:e.x,y:e.y+.6,z:e.z},view.time,1.1,{big:1.3,drift:1.6});view.knock(.2,.7,160,.15);break;
    case "door":if(e.what==="in"||e.what==="out"){view.behind(h.yaw);break}if(own){dust(6,.7);view.knock(.25,.4,80,.12)}break;
    case "bail":dust(14,1);view.knock(.5,.5,150,.4);break;
    case "chute":view.knock(.3,.5,160,.3);break;
    case "cheer":case "win":if(!e.force)break;if(e.kind==="win"&&!calm&&view.dark>.4)show(view,5,e);view.knock(.3,.8,260,.12);break;
    case "blast":sparks(60,1.8);dust(30,2.6,"#ffcaa0",.5);bits(30,["#ffb52e","#fff7e8","#24304a"],2.2,11);view.knock(1,1,320,.9);view.stop=.09;break;
    case "rescue":dust(12,1.4);if(own&&game.riding)view.behind(game.riding.yaw);break;
    case "honk":if(view.chart.stamps.captions&&d<45)view.talk.say(e.who??"HONK!","#ffe08a",{x:e.x,y:e.y+1.8,z:e.z},view.time,e.who?2:.8,{big:.8,drift:.6});break;
    // A name over a car, for as long as it takes to read, and the flash of a camera.
    case "cue":{if(e.what==="camera"&&!calm)air.burst(1,()=>({x:e.x,y:e.y,z:e.z,vx:0,vy:0,vz:0,life:.09,size:.5,color:"#f4f8ff",alpha:1,glow:1}));const c=e.what==="name"&&game.vehicle(e.who!);if(c)view.talk.say(c.driver.toUpperCase(),c.color,e,view.time,2.8,{who:c,big:1.1});break}
    case "say":{const a=game.actor(e.who!);if(a&&(d<70||cast.has(a.id)))speak(view,a,game);break}
    // Losing drains the colour out of the day until you are back on the line.
    case "fail":view.loss=1.7;dust(10,1.6,"#6d6a75");view.knock(.25,.7,420,.2);break;
    case "start":if(e.what==="retry"){view.loss=0;view.behind(h.yaw);dust(14,1.6);if(own)view.knock(.3,.5,120,.2)}
      else if(e.what==="go")view.knock(.35,.6,220,.2);
      else if(e.what==="siren"){if(view.chart.stamps.captions)view.talk.say("WEE-OO!","#5fb8ff",{x:e.x,y:e.y+2.4,z:e.z},view.time,1.4,{big:.9,hold:true})}else if(e.what!=="job"&&e.what!=="test"&&e.what!=="lift"&&e.what!=="slide"){sparks(16,.9);if(own)view.knock(.2,.6,120,.1)}break;
  }
}
function speak(view:Scene,a:Actor,game:Game){
  const own=cast.has(a.id),h=game.hero,d=Math.hypot(a.x-h.x,a.z-h.z);if(view.crowd?.held.has(a.id))return;const met=a.state!=="stroll"&&a.state!=="chat"&&d<9;
  // An upright phone has room for one of them at a time.
  const {talk}=view;if(!own&&talk.slim&&talk.pool.some(b=>b.rank&&b.who&&b.who!==a&&b.until>view.time))return;talk.say(a.say,own?"#fff3c4":"#ffffff",a,view.time,Math.max(1.5,a.said-game.time),{who:a,hold:own,big:own?1.35:d<5?1.1:met?1:.8,rank:own?2:met?1:0});
}
// Smoke, sand, foam, flame and wind that last as long as their cause.
export function trails(view:Scene,game:Game,dt:number){
  if(game.hero.ride)view.rode=game.hero.ride;const {air}=view,r=()=>Math.random()-.5,often=(rate:number)=>Math.random()<rate*dt*(view.small?.55:1);
  for(const [i,c] of game.cars.entries()){
    const x=c.x-view.lens.x,z=c.z-view.lens.z;if(x*x+z*z>(c.wing?.dead?90000:8100))continue;const s=specs[c.model],f=speed(c),own=c.id===game.hero.ride,half=s.spots[s.spots.length-1]||.8,sin=Math.sin(c.yaw),cos=Math.cos(c.yaw),bx=c.x-sin*half,bz=c.z-cos*half;
    const slip=Math.abs(c.vx*cos-c.vz*sin),wade=!!c.wet||awash(game,c.x,c.y,c.z),dirt=!wade&&c.ground&&s.kind!=="boat"&&s.kind!=="plane"&&c.y<4&&soft(game,c.x,c.y,c.z);
    if(c.sunk){
      const far=1.2+Math.min(1,c.sunk)*1.4;
      // Drops and small bubbles, never a cloud: a cloud over water looks like steam.
      if(often(c.sunk<1?200:26)){const a=Math.random()*6.283;air.add({x:c.x+Math.cos(a)*far*Math.random(),y:.06,z:c.z+Math.sin(a)*far*Math.random(),vx:Math.cos(a)*.7,vy:.7+Math.random()*(c.sunk<1?3.4:.6),vz:Math.sin(a)*.7,life:.5+Math.random()*.3,size:.06+Math.random()*.08,grow:.2,color:"#f4fcff",alpha:.85,shape:4,gravity:9,drag:1,floor:.02})}
      continue;
    }
    if(s.kind==="boat"){
      view.foam!.wake(i,c,bx,bz);
      // A hop throws water off the stern, and comes down with a splash.
      const rose=aloft.get(c);if(c.ground){if(rose!==undefined){aloft.delete(c);if(rose>.35)view.foam!.splash(c.x+sin*half*.4,c.z+cos*half*.4,clamp(rose*.5,.3,.9))}}
      else{const y=c.y-(view.scenery.better?.sea?.rise(view,c.x,c.z)??0);aloft.set(c,Math.max(rose??0,y));if(f>4&&(rose??0)<.8)for(let n=view.small?2:5;n--;)if(often(60))air.add({x:bx+r()*.7,y:Math.max(.1,c.y*.5*Math.random()),z:bz+r()*.7,vx:c.vx*.35+r()*2,vy:.6+Math.random()*1.7,vz:c.vz*.35+r()*2,life:.35+Math.random()*.3,size:.1,grow:.35,color:"#f4fcff",alpha:.7,shape:4,gravity:9,drag:.7})}
      if(f>3&&c.ground)for(const k of [-1,1])for(let n=view.small?2:6;n--;)if(often(f*1.6)){
        // Most of it is fine drops off the edge of the hull. Every sixth is a veil of mist that hangs behind.
        const t=Math.random()*dt*1.3,fore=Math.random()*half*1.3,w=k*(.5+Math.random()*.45),base=c.y+.08,mist=n%6===5,o={x:bx+sin*fore+cos*w-c.vx*t,y:base+Math.random()*.2,z:bz+cos*fore-sin*w-c.vz*t,color:"#f1fdff",floor:base-.1};
        if(mist){if(f>9)air.add({...o,vx:cos*k*(1+f*.05)+c.vx*.2+r(),vy:.7+f*.03,vz:-sin*k*(1+f*.05)+c.vz*.2+r(),life:.4+Math.random()*.35,size:.12,grow:.5+f*.012,alpha:.6,shape:4,gravity:5,drag:1.2})}
        else air.add({...o,vx:cos*k*Math.random()*(1.4+f*.12)+c.vx*.12+r()*1.2,vy:.6+Math.random()*(1+f*.07),vz:-sin*k*Math.random()*(1.4+f*.12)+c.vz*.12+r()*1.2,life:.25+Math.random()*.4,size:.006+Math.random()**3*.02,grow:.006,alpha:.4+Math.random()*.45,shape:1,gravity:9,drag:.7})}
      continue;
    }
    if(s.kind==="plane"){const [w]=axes(c);if(c.wing?.dead){if(often(20))air.add({x:c.x+sin*2+r()*.7,y:c.y+1.4,z:c.z+cos*2+r()*.7,vx:c.vx*.3+r()*.9,vy:2.2+Math.random()*1.4,vz:c.vz*.3+r()*.9,life:3+Math.random()*2.2,size:.25,grow:2.4+Math.random()*1.4,color:Math.random()<.5?"#4b4744":"#66615c",alpha:.26,drag:.3});if(often(12))air.add({x:c.x+sin*2+r()*.8,y:c.y+1.2,z:c.z+cos*2+r()*.8,vx:r()*.4,vy:1.6+Math.random(),vz:r()*.4,life:.3+Math.random()*.3,size:.2,grow:-.1,color:Math.random()<.5?"#ff8a2a":"#ffc04a",alpha:.7,glow:1,drag:.4})}if(!c.ground&&Math.abs(w[1])>.5)for(const k of [-1,1])if(often(55))air.add({x:c.x+w[0]*k*5-sin,y:c.y+1.5+w[1]*k*5,z:c.z+w[2]*k*5-cos,life:.5,size:.08,grow:.12,color:"#ffffff",alpha:.2,drag:0});continue}
    // A radiator that was hit steams. A wrecked engine smokes grey in puffs that fall behind, and at the worst it burns.
    if(c.harm>.7&&s.kind==="car"&&!c.wet&&(own||x*x+z*z<3600)){
      // Next to the lens it would be a white sheet over the picture, so there it is only a wisp.
      const nose=half+.35,px=c.x+sin*nose,pz=c.z+cos*nose,bad=clamp((c.harm-1.1)/1.2),room=own?1:clamp((Math.hypot(px-view.eye.position.x,pz-view.eye.position.z)-3)/7);
      if(often((own?11+bad*11:8)*(.15+.85*room)))air.add({x:px+r()*.8,y:c.y+.85,z:pz+r()*.8,vx:c.vx*.62+r()*.9,vy:1.7+bad*.9+Math.random()*.6,vz:c.vz*.62+r()*.9,life:1.3+bad*1.1+Math.random()*.9,size:.13,grow:.9+bad*.7+Math.random()*.5,color:bad>.3?["#35302d","#7d756e","#9c948c"][Math.floor(Math.random()*3)]:"#e4e4e6",alpha:(.34+bad*.08)*(.3+.7*room),drag:1.1});
      if(bad>.75&&often(22))air.add({x:px+r()*.5,y:c.y+.78,z:pz+r()*.5,vx:c.vx*.85+r()*.4,vy:1.8+Math.random(),vz:c.vz*.85+r()*.4,life:.3+Math.random()*.3,size:.3,grow:-.12,color:Math.random()<.5?"#ff8a2a":"#ffc04a",alpha:.8,shape:0,glow:1,drag:.4});
    }
    const sliding=!wade&&!(own&&f<8||c.id===view.rode&&view.time-view.bump<.7)&&c.ground&&(s.kind==="bike"?slip>5:slip>4.5||c.drift>.55&&f>8);
    if(own){const w=s.kind==="bike"?0:.72;for(const k of [0,1])view.skids?.lay(k,bx+cos*(k*2-1)*w,c.y,bz-sin*(k*2-1)*w,c.yaw,s.kind==="bike"?.07:.13,view.time,sliding&&!dirt&&(w>0||k===0))}
    // Tyre smoke stays where the rubber went, only as thick as the slide is hard and thin on a wet road.
    const hard=sliding?clamp(Math.max((slip-4.5)/8,(c.drift-.5)*1.5)*clamp((f-5)/13))*(dirt?1:1-.75*view.mood.wet):0;
    if(hard>.04)for(const k of [-1,1])for(let i=own&&!view.small?2:1;i--;)if(often(8+30*hard))air.add({x:bx+cos*k*.7+r()*.3-c.vx*dt*Math.random(),y:c.y+.12,z:bz-sin*k*.7+r()*.3-c.vz*dt*Math.random(),vx:c.vx*.14+r()*1.6,vy:.5+Math.random()*.6*(.5+hard),vz:c.vz*.14+r()*1.6,life:.7+Math.random()*.6+hard*.7,size:.14+.08*hard,grow:.5+1.5*hard+Math.random()*.4,color:dirt?"#e2c795":"#e9e4e8",alpha:dirt?.17:.05+.21*hard,drag:1.5,floor:c.y});
// Dust stays thin and near the wheels: more with speed, most when they slide.
    const stir=clamp((f-5)/30)+clamp((slip-2)/9);
    if(dirt&&view.mood.wet<.3&&stir>0)for(const k of s.kind==="bike"?[0]:[-1,1])if(often(stir*60))air.add({x:bx+cos*k*.7+r()*.3,y:c.y+.07,z:bz-sin*k*.7+r()*.3,vx:c.vx*.5+r()*2,vy:.35+stir*.5,vz:c.vz*.5+r()*2,life:.6+stir*.2,size:.14+stir*.06,grow:.7+stir*.3,color:"#f0dcb2",alpha:.22+stir*.12,gravity:.8,drag:1.6,floor:c.y});
<<<<<<< HEAD
    if(wade&&f>1.5)for(const k of [-1,1])for(let n=view.small?1:3;n--;)if(often(f*2.2))air.add({x:c.x+sin*half*k+cos*r()*1.4,y:.08,z:c.z+cos*half*k-sin*r()*1.4,vx:c.vx*.4+cos*r()*(2+f*.3),vy:.8+Math.random()*(1+f*.13),vz:c.vz*.4-sin*r()*(2+f*.3),life:.3+Math.random()*.4,size:.02+Math.random()*.06,grow:.08+Math.random()*.16,color:"#f1fdff",alpha:.3+Math.random()*.3,gravity:9,drag:.9,floor:.02});
=======
    if(wade&&f>1.5)for(const k of [-1,1])for(let n=view.small?1:3;n--;)if(often(f*2.2))air.add({x:c.x+sin*half*k+cos*r()*1.4,y:.08,z:c.z+cos*half*k-sin*r()*1.4,vx:c.vx*.4+cos*r()*(2+f*.3),vy:.8+Math.random()*(1+f*.13),vz:c.vz*.4-sin*r()*(2+f*.3),life:.3+Math.random()*.4,size:.06+Math.random()*.08,grow:.15+Math.random()*.25,color:"#f4fcff",alpha:.8,shape:4,gravity:9,drag:.9,floor:.02});
    if(own&&charge>=.35&&hard>.04)for(const k of [-1,1])if(often(70))air.add({x:bx+cos*k*.72,y:c.y+.1,z:bz-sin*k*.72,vx:c.vx*.35+r()*5,vy:1.5+Math.random()*3.5,vz:c.vz*.35+r()*5,life:.28+Math.random()*.2,size:.05+charge*.03,color:charge>=1?"#ff5fd0":charge>=.7?"#ffb02e":"#5fd4ff",alpha:1,gravity:9,shape:1,glow:1,drag:.4,floor:c.y});
    if(own&&(turbo>0||f>s.top*1.02)&&!calm)for(const k of s.kind==="bike"?[.4]:[-1,1])air.add({x:bx+cos*k*.62-sin*.25,y:c.y+.32+r()*.06,z:bz-sin*k*.62-cos*.25,vx:c.vx*.9-sin*3,vy:.2,vz:c.vz*.9-cos*3,life:.1+Math.random()*.09,size:.13,grow:-.1,color:Math.random()<.5?"#58c8ff":"#ffb55a",alpha:.95,shape:1,glow:1,drag:0});
>>>>>>> fr2-shops
  }
  const h=game.hero,p=Math.hypot(h.vx,h.vz);soles(view);view.foam!.update(game,a=>a.y<-.9&&a.state!=="down");
  if(h.state==="foot"&&h.ground&&p>3){view.steps+=p*dt;if(view.steps>(p>7?2.1:1.5)){view.steps=0;const beach=shore(h.x,h.z)<32&&h.y<1,sea=awash(game,h.x,h.y,h.z);game.emit("step",h,clamp(p/11),beach?"sand":"stone");if(beach||p>7)air.burst(beach?3:1,()=>({x:h.x+r()*.3,y:h.y+.06,z:h.z+r()*.3,vx:-h.vx*.12+r(),vy:.7+Math.random(),vz:-h.vz*.12+r(),life:.42,size:.07,grow:.28,color:sea?"#f1fdff":beach?"#f6dfae":"#ddd3c4",alpha:.4,gravity:3,drag:2}))}}
  // Drops fly up only where a hand has just gone into the water or a foot has kicked it.
  const swimmer=h.state==="swim"&&view.people.souls.get("zip");if(swimmer)for(const i of [0,1,2,3]){
    const foot=i>1,q=(foot?FOOT[i-2]:HAND[i])*3,[a,y,b]=swimmer.out.p.slice(q,q+3).map(v=>v*swimmer.size),s=Math.sin(h.yaw),c=Math.cos(h.yaw),up=h.y+y-(foot?-.12:.05),px=h.x+a*c+b*s,pz=h.z-a*s+b*c;
    if(up<0&&dipped[i]>=0&&(!foot||p>1)){
      view.foam!.ring(px,pz,foot?.34:.42,foot?.5:.6,.8);
      air.burst(view.small?6:14,n=>({x:px+r()*.12,y:.04,z:pz+r()*.12,vx:h.vx*.5+r()*1.7,vy:.6+Math.random()*(.8+p*.35),vz:h.vz*.5+r()*1.7,life:.3+Math.random()*.25,size:n%4?.005+Math.random()*.011:.06,grow:n%4?.004:.12,color:"#f4fcff",alpha:.9,shape:n%4?1:4,gravity:8,drag:.8,floor:.02}));
    }dipped[i]=up;
  }
  for(const a of game.actors)if((a.wet??0)>game.time&&often(16))air.add({x:a.x+r()*.7,y:a.y+.5+Math.random()*1.1,z:a.z+r()*.7,life:.6,size:.035,color:"#c9f3ff",alpha:.85,gravity:9,drag:.2,floor:a.y+.02});
  for(let i=view.booms.length;i--;){
    const b=view.booms[i],age=view.time-b.t;if(age<0)continue;
    if(b.n<0){if(age>9||Math.hypot(b.x-h.x,b.z-h.z)>70)view.booms.splice(i,1);else if(often(60))air.add({x:b.x+r()*.2,y:b.y+.3,z:b.z+r()*.2,vx:r()*2.4,vy:9+Math.random()*3,vz:r()*2.4,life:1.2,size:.16,grow:.55,color:"#e2f8ff",alpha:.6,gravity:11,drag:.3,floor:b.y});continue}
    view.booms.splice(i,1);const c=["#ff5a7d","#ffd23f","#5fe3ff","#9dff8a","#ff9a4d"][Math.floor(Math.random()*5)];
    air.burst(view.small?26:58,k=>{const a=k*2.399,y=1-2*((k+.5)/(view.small?26:58)),q=Math.sqrt(1-y*y),f=11+Math.random()*2.5;return {x:b.x,y:b.y,z:b.z,vx:Math.cos(a)*q*f,vy:y*f+2,vz:Math.sin(a)*q*f,life:1.4+Math.random()*.5,size:.3,color:k%5?c:"#ffffff",alpha:1,gravity:4.5,drag:1.1,shape:1,glow:1}});
    game.emit("start",{x:b.x,y:b.y,z:b.z},.6,"firework");
  }
}

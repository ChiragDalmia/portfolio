import type { Game } from "../game.ts";
import { clamp,type Point } from "../spatial.ts";
import { lead,type Pose,type Story } from "../story.ts";
import type { Spot } from "../town.ts";
import { gap } from "./kit.ts";
import { waiting } from "./sheet.ts";

// Five small things with no mark on the map, and nothing that depends on them. What has been found is known until the page is closed.
// The same tick keeps the shop open once the story is over: the sign stays crooked, and the clapperboard can be opened again.
type Found={seen:Set<string>;takes:number;open:number;swept:number};
const books=new WeakMap<Story,Found>(),book=(s:Story)=>{let b=books.get(s);if(!b)books.set(s,b={seen:new Set(),takes:0,open:0,swept:0});return b};
const shop={x:-27,z:-466},board={x:-27,z:-463.4,y:1.32};
const places:Record<string,Point&{y:number;yaw?:number}>={tenth:{x:190.1,z:137.4,y:2.9,yaw:-1.2},frames:{x:-105.06,z:257,y:1.2},view:{x:425.9,z:66,y:36.55,yaw:Math.PI/2},cross:{x:-117,z:97,y:2.3},notice:{x:-194,z:338,y:1.2}};
// Out here with nothing else to do: no chase, no job, nobody talking.
const idle=(s:Story,g:Game)=>{const t=s.town;return g.hero.state==="foot"&&!s.busy&&!s.chasers.length&&!t.games.cops.length&&!t.games.now&&!t.jobs.now&&!t.bowl&&!t.menu&&s.quiet};
const up=(s:Story,name:string)=>{const p=s.game.sets.get(name);s.stale.delete(name);return p??s.build(name)};

export function corners(s:Story):Spot[]{
  const g=s.game,b=book(s),h=g.hero,out:Spot[]=[],free=idle(s,g);if(!s.sets.frames||g.city)return out;waiting(s);
  for(const [name,p] of Object.entries(places)){
    // The last scene borrows the tenth cart, and the notice goes up after the first night.
    if(name==="tenth"&&s.started&&s.mission?.id==="wanted"||name==="notice"&&!s.done&&!s.index){if(name==="notice")s.strike(name);continue}
    // A floor on top of a lighthouse is seen from a long way off.
    const d=gap(p,h),is=g.sets.has(name),far=name==="view"?430:150;if(d<far){if(!is||s.stale.has(name)){up(s,name);s.move(name,{on:false,...p})}}else if(is&&d>far+60)s.strike(name);
  }
  const frames=g.sets.get("frames");if(frames)frames.t=s.done?1:0;
  const look=(id:string,name:string,at:Point,text:string,lines:string[],r=2.4)=>{if(!free||b.seen.has(id)||!g.sets.has(name))return;out.push({...at,y:places[name].y,r,text,go:()=>{b.seen.add(id);lines.forEach((l,i)=>s.say(l,i?.5:.15))}})};
  look("cart","tenth",places.tenth,"Look in the cart",["drive-secret-a"]);
  look("frames","frames",{x:-103.9,z:257},"Look at the photographs",["drive-secret-b"],3);if(s.done&&b.seen.has("frames"))look("son","frames",{x:-103.9,z:253.6},"Look at the new one",["drive-secret-b2"],2.2);
  look("view","view",{x:427.4,z:66},"Read the bill",["drive-secret-c"]);look("notice","notice",{x:-195.2,z:338},"Read the notices",["drive-secret-e"]);
  // Another go at the line. After the third, somebody in the empty seats has a view.
  if(free&&b.takes<3&&g.sets.has("cross"))out.push({x:-117,z:97,y:2.3,r:1.5,text:b.takes?"One more take":"Stand on the cross",go:()=>{b.takes++;h.yaw=0;s.say(["drive-secret-d1","drive-secret-d2","drive-secret-d3"][b.takes-1],.25);if(b.takes>2)s.say("drive-secret-d4",1.5)}});
  if(s.done)keep(s,g,b,out);return out;
}

// After the last scene.
function keep(s:Story,g:Game,b:Found,out:Spot[]){
  const h=g.hero;for(const n of ["garage","curb"])up(s,n);
  const set=(n:string,to:Partial<Pose>)=>{const p=g.sets.get(n);if(!p||s.stale.has(n)||Object.entries(to).some(([k,v])=>Math.abs((p[k as keyof Pose] as number)-(v as number))>.02)){up(s,n);s.move(n,to)}};
  set("shutter",{t:1});set("sign",{x:-28.6,y:5.2,t:.565});set("clapper",{y:1.32});
  // It opens before the page does, and closes by itself once he has gone.
  const c=g.sets.get("clapper")!,near=gap(h,shop)<9;if(b.open){b.open+=1/60;if(b.open>1.1){b.open=0;s.town.letter=true}}const want=b.open||c.t>.5&&near?1:0;c.t=clamp(c.t+(want-c.t>0?1/54:want-c.t<0?-1/80:0));
  if(h.state==="foot"&&!b.open&&s.quiet&&!s.town.games.cops.length)out.push({...board,r:3.2,text:"Open the clapperboard",go:()=>{b.open=.001;h.yaw=Math.PI;const at={x:-27,y:3,z:-465.8};g.emit("shut",at,1);g.emit("cue",at,1,"slate")}});
  // The director always wants another one.
  if(h.state==="foot"&&!b.open&&idle(s,g))out.push({x:-29.6,z:-463.6,y:1.2,r:1.8,text:"Shoot a scene again",go:()=>s.town.open({title:"Which scene?",text:"Pick one. You will be back here in the morning. The map takes you home sooner.",rows:[...s.missions.map((m,i)=>({text:m.title,value:"Scene "+(i+1),act:()=>{s.town.close();s.replay(i)}})),{text:"Not today",act:()=>s.town.close()}]})});
  // Khan does not stay in a car by himself, not since he learned to. He gets back in with the driver.
  const cab=g.vehicle("taxi"),khan=s.who("khan");if(cab?.mate==="khan"&&h.ride!=="taxi"){cab.mate="";s.put("khan",cab.x+Math.cos(cab.yaw)*1.9,cab.z-Math.sin(cab.yaw)*1.9,cab.yaw)}
  else if(cab&&h.ride==="taxi"&&!cab.mate&&khan.state==="still"&&gap(khan,cab)<4)cab.mate="khan";
  if(b.swept++%60)return;
  // Everybody goes home once nobody is looking, and the taxi with its driver.
  if(gap(h,shop)>95&&(s.extras.size||[...s.fleet].some(id=>id!==h.ride)||Object.entries(lead).some(([id,[,,x,z]])=>{const a=s.who(id);return a.state!=="drive"&&gap(a,{x,z})>9&&gap(a,h)>75&&gap({x,z},h)>75})))s.clean();
  if(!g.vehicle("taxi")&&gap(h,{x:-125,z:338})>90&&khan.state==="still"){const t=g.car("taxi","taxi",-124.4,339.2,1.35,"#f2c22b");t.loan=t.keep=true}
  s.sweep();
}

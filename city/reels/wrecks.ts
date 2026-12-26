import type { Look } from "../film.ts";
import type { Game,Vehicle } from "../game.ts";
import { aims,back as end,Bowl,frames,line as lane,single } from "../bowl.ts";
import { speed } from "../ride.ts";
import { angle,clamp,mix,smooth,wrap } from "../spatial.ts";
import type { Mission,Step,Story } from "../story.ts";
import { abreast,ahead,gap,near,spot,talk } from "./kit.ts";

// 3. FAKE WRECKS. Bowl for an address, follow a car that is officially dead, then get it under a door.
const lose=(s:Story,sheets:[string,string][])=>{s.now!.lost=sheets[(s.takes-1)%sheets.length];return "fail" as const};
// One of a family of lines, in turn, never on top of somebody, and no more than `most` of them in one take.
const chat=(s:Story,family:string,n:number,every=9,most=99)=>{const k="bark-"+family,i=s.n[k]??0;if(i>=most||s.game.time<(s.n["next-"+family]??0)||!s.quiet)return;s.say(pick(family,i%n+1),0);s.n[k]=i+1;s.n["next-"+family]=s.game.time+every};
// Which of them it is, by number.
const pick=(family:string,n:number)=>["wrecks",family,n].join("-");
// With the door down nobody can see the sky, so the garage is lit as if it were midday.
const noon=12.5;
// The late sun does not wait for anybody.
const sun=(hour:number)=>{mission.hour=hour};

// A face, from `turn` to one side of where it looks. Whoever it is talking to stays out of the way.
const face=(id:string,turn:number,far:number,fov:number,up=0)=>(s:Story):Look=>{const p=id==="max"?s.game.hero:s.who(id),y=p.y+(s.who(id)?.clip==="kneel"?1.1:1.52),a=p.yaw+turn;return [p.x+Math.sin(a)*far,y+up,p.z+Math.cos(a)*far,p.x,y-.13,p.z,fov]};

// Whoever is only passing by finds himself in another street while nobody is looking.
const empty=(s:Story,at:{x:number;z:number},r:number)=>{const g=s.game,free=g.actors.filter(a=>!a.fixed&&a.floor===undefined&&!s.extras.has(a.id)),far=free.filter(a=>gap(a,at)>90);let i=0;for(const a of free)if(near(a,at,r)&&far.length){const to=far[i++%far.length];Object.assign(a,{x:to.x+.8,y:to.y,z:to.z,home:{x:to.x,z:to.z},goal:undefined,axis:undefined})}};

// The lane.
const his={x:lane.x-1.75,z:lane.z+1.5},hers={x:lane.x+3.1,z:lane.z-.4};
const crew=(s:Story)=>{s.put("skeet",his.x,his.z,2.4);s.put("moxie",hers.x,hers.z,-1.2,undefined,"lean")};
// "That's strategy!" He never bowls better than he has to: just far enough ahead that the last ball decides it. How many pins that is
// gets less every time they start again, until it is none.
const edge=[7,5,0],lead=(s:Story)=>edge[Math.min(s.takes,edge.length)-1];
// The ball that puts him there. A strike or a spare still owed to the other card is worth as much again.
function ball(s:Story,b:Bowl){
  const his=b.foe!.rolls,was=b.rolls.at(-2),owed=!!was&&was.reduce((n,p)=>n+p,0)===10,to=b.live+lead(s)*(owed?2:1);let best=0,off=Infinity;
  for(const n of Object.keys(aims).map(Number)){const d=Math.abs(single([...his,n])-to);if(d<off){off=d;best=n}}return best;
}
// The first three frames stand, whatever happens in the last two.
const cards=new WeakMap<Story,number[][]>();
// A ball that is nobody's turn: the lane shows it, and keeps no score.
const first=new WeakMap<Story,Bowl>();
const roll=(s:Story,g:Game,dt:number)=>{const b=first.get(s)!,t=s.town;b.step(dt,{x:0,act:false});for(const f of b.hits)g.emit("break",{x:lane.x+b.x,y:1.7,z:lane.z-b.z},f,"pin");t.bowl=b;t.show();t.bowl=undefined};
const duel=(s:Story)=>{const b=s.town.bowl!,rolls=(b.against("Skeet",[]),b.foe!.rolls);for(const r of cards.get(s)??[]){rolls.push(ball(s,b));b.rolls.splice(-1,0,[...r])}s.n.threw=rolls.length;s.n.rolls=b.rolls.flat().length;if(s.takes<4)s.say(pick("one",s.takes),.3)};

// The blue car.
const blue="#3d92ec",wash=[[-3,-474],[-2.6,-466],[4,-460],[4.6,-452],[4.6,-432],[-4,-424],[-14,-423],[-80,-423],[-87,-430],[-87,-534],[-80,-546.5],[-26,-545],[4,-536],[17,-523],[22.4,-505],[20.2,-490],[20.2,-457]];
const long=abreast(wash,{x:0,z:0}).total,hatch=(s:Story,x:number,z:number,yaw:number)=>s.car("blue","hatch",x,z,yaw,blue,1.2);
const moto=(s:Story)=>{const c=s.go("first"),p=s.game.plan.parked.find(p=>p.id==="first")!;c.home={x:p.x,y:c.home.y,z:p.z,yaw:p.yaw};return c};
// He keeps to the road, and to the speed limit unless somebody frightens him.
function cruise(s:Story,c:Vehicle,v:number,dt:number){
  const at=abreast(wash,c,false,c.s||undefined),far=ahead(wash,at.s+6+speed(c)*.45),to=angle(c,far),turn=wrap(to-c.yaw),k=Math.min(1,dt*2.6);c.s=at.s;c.goal={...far,v};c.driver="mover";c.daze=0;
  if(c.ground&&at.d<9){c.yaw+=turn*Math.min(1,dt*5);if(Math.abs(turn)<1){c.vx+=(Math.sin(c.yaw)*v-c.vx)*k;c.vz+=(Math.cos(c.yaw)*v-c.vz)*k}}
  else if(at.d>14||c.sunk){const p=ahead(wash,at.s);s.game.put(c,p.x,p.z,angle(p,ahead(wash,at.s+4))).driver="mover";c.s=at.s}
  return at.s;
}
const kerb={x:20.2,z:-460};
const mover=(s:Story,x=16.7,z=-457.9,yaw=.3)=>{s.extra("mover","Driver","goon",x,z,yaw);s.pose("mover","read","clipboard")};

// The run. Down the strip, right at the harbour, and in under Nana's door. One clock for all of it, and nobody touches it on the way.
const mouth={x:-262,z:391},corner=300,clock=40,way=[[28,-440],[27,326],[14,346],[4,350],[-244,350],[-257,357],[-262,370],[-262,402]];
const seated=(s:Story)=>{const c=s.go("blue");c.mate="invoice";if(s.game.hero.ride==="blue")c.driver="hero";return c};
// The arrows and Nana say the same thing: down the strip and right at the bottom. Whoever has gone another way is shown the shortest one from there.
const aim=(s:Story)=>{const h=s.game.hero;return back(s)??(h.z<corner&&Math.abs(h.x-28)<40?{x:-10,z:350}:mouth)};
// Any street will do, if he is in time.
const home=(s:Story)=>{const h=s.game.hero,c=s.go("blue");if(!near(h,{x:-262,z:376},13)||h.z<366||s.game.riding!==c)return false;Object.assign(s.n,{x:c.x,z:c.z,yaw:c.yaw,v:Math.max(14,speed(c))});return true};
const pose=(s:Story)=>{const h=s.game.hero;return h.z<332&&h.x>10?{fx:0,fz:1,mid:28,wide:8.4}:{fx:-1,fz:0,mid:350,wide:5.4}};
// A sedan that means to be `fore` metres ahead of him and `side` metres to his left. After a lost take they hang back a little.
function shadow(s:Story,c:Vehicle,side:number,fore:number,dt:number,keen=1){
  fore-=Math.min(3,s.takes-1)*5;const g=s.game,h=g.hero,{fx,fz,mid,wide}=pose(s),lx=fz,lz=-fx,own=h.x*Math.abs(lx)+h.z*Math.abs(lz),sign=lx+lz,want=clamp(own+side*sign,mid-wide,mid+wide),off=(want-(c.x*Math.abs(lx)+c.z*Math.abs(lz)))*sign,f=(h.x-c.x)*fx+(h.z-c.z)*fz+fore,
    v=Math.max(0,h.vx*fx+h.vz*fz),go=clamp(v+clamp(f*1.1,-16,15)*keen,0,64),slip=clamp(off*2.4,-10,10)*Math.min(1,go/14);
  if(f>62&&!c.sunk&&g.flow.hidden(c.x,c.z,70,14)){const x=fz?clamp(c.x,mid-6,mid+6):h.x-fx*40,z=fz?h.z-40:clamp(c.z,mid-4,mid+4);if(!g.cars.some(o=>o!==c&&near(o,{x,z},6))){g.put(c,x,z,Math.atan2(fx,fz)).driver="goon";c.vx=fx*v;c.vz=fz*v}}
  c.goal={x:c.x+fx*20+lx*off,z:c.z+fz*20+lz*off,v:go};c.daze=Math.min(c.daze,.2);s.pack.push(c,fx*go+lx*slip,fz*go+lz*slip,4,dt);
}
// Already rolling when the slate claps: a car length short of the mark, and past it before anybody has blinked.
const start=(s:Story,v:number)=>{for(const o of [s.go("blue"),s.game.hero]){o.z-=1.8;o.vz=v}};
// Out of the chase, but not out of the picture. `way` is the side he spins off to.
const drop=(s:Story,c:Vehicle,way:number)=>{s.chasers=s.chasers.filter(o=>o!==c);s.fleet.add(c.id);Object.assign(c,{driver:"",goal:undefined,left:s.game.time,vx:way*9,spin:way*4.5,daze:2.4,harm:.5});s.game.emit("crash",c,.5,"sedan")};
const pack=(s:Story,at:number[][],yaw:number,v:number)=>{for(const [x,z] of at){const c=s.tail(x,z,yaw);c.vx=Math.sin(yaw)*v;c.vz=Math.cos(yaw)*v}};
// Whoever was about to drive out of a side street waits for him to go by. Nobody is ever hit by a car he could not see coming.
const waiting=new WeakMap<Story,Set<Vehicle>>();
function courtesy(s:Story,all=false){
  const g=s.game,h=g.hero,{fx,fz}=pose(s);let l=waiting.get(s);if(!l)waiting.set(s,l=new Set());
  for(const c of l){const f=(c.x-h.x)*fx+(c.z-h.z)*fz;if(all||f<-60||f>230||(f<-12&&fz)||c.driver!=="npc"){c.goal=undefined;l.delete(c)}}
  if(!all)for(const c of g.cars){
    if(c.driver!=="npc"||!c.track||c.keep||l.has(c))continue;const f=(c.x-h.x)*fx+(c.z-h.z)*fz,a=Math.abs((c.x-h.x)*fz-(c.z-h.z)*fx),side=fz?Math.abs(c.x-28):Math.abs(c.z-350),head=fz?(c.x-28)*Math.sin(c.yaw):(c.z-350)*Math.cos(c.yaw),cross=Math.abs(Math.sin(c.yaw)*fx+Math.cos(c.yaw)*fz)<.6;
    if(f>0&&f<210&&a<60&&cross&&head<0&&side>(fz?15:12)&&side<44||fx&&h.x<-40&&near(c,{x:-254,z:352},46)&&!near(c,{x:-254,z:352},17)&&c.x<-200){c.goal={x:c.x,z:c.z,v:0};l.add(c)}
  }
}
// The beach patrol does not drive through somebody's game.
function quiet(s:Story,at:{x:number;z:number},on:boolean){
  let l=waiting.get(s);if(!l)waiting.set(s,l=new Set());if(!on){courtesy(s,true);return}
  for(const c of s.game.cars)if(c.driver&&c.driver!=="goon"&&!c.keep&&!l.has(c)&&near(c,{x:at.x,z:at.z-8},42)&&!near(c,{x:at.x,z:at.z-8},14)){c.goal={x:c.x,z:c.z,v:0};l.add(c)}
}
// Nor does anybody else run into the back of the blue car while people are talking beside it.
const hold=(s:Story)=>quiet(s,kerb,true);
// Everybody else has pulled over to the kerb by the time the picture cuts, on both sides of the road and from `at` down the street.
function aside(s:Story,from:number,to:number,at=to){
  let l=waiting.get(s),i=0;if(!l)waiting.set(s,l=new Set());
  for(const c of s.game.cars)if(c!==s.game.riding&&c.id!=="blue"&&!c.keep&&c.x>-2&&c.x<60&&c.z>from&&c.z<to){const e=i%2?-1:1,own=c.driver;s.game.put(c,28+e*11.2,at+6+(i++>>1)*11,e>0?Math.PI:0).driver=own;c.goal={x:c.x,z:c.z,v:0};l.add(c)}
}
// Close enough to read the paint, and gone. It is worth a little speed.
function graze(s:Story,g:Game){
  const h=g.hero,c=g.riding;if(!c||speed(c)<26)return;const v=speed(c),fx=h.vx/v,fz=h.vz/v;
  for(const o of g.cars){
    if(o===c||Math.abs(o.x-h.x)>9||Math.abs(o.z-h.z)>9)continue;const f=(o.x-h.x)*fx+(o.z-h.z)*fz,a=Math.abs((o.x-h.x)*fz-(o.z-h.z)*fx),rush=v-(o.vx*fx+o.vz*fz);
    if(f<0&&f>-rush/60-.02&&rush>14&&a<3.4&&g.time>(s.n.graze??0)){s.n.graze=g.time+1;c.turbo=Math.max(c.turbo,.7);g.emit("boost",c,.5,c.model);g.emit("honk",o,1,o.model);if(h.z<120)chat(s,"fast",4,7,1)}
  }
}
// What goes wrong on the way. Most of the run belongs to the horns, so nobody says much about it, and nothing at all once the door is in sight.
function road(s:Story,g:Game,dt:number,still=false){
  const h=g.hero,v=Math.hypot(h.vx,h.vz),c=s.go("blue"),off=abreast(s.track!,h).d;s.n.left-=dt;courtesy(s);if(!still)graze(s,g);
  let best:Vehicle|undefined;for(const o of s.chasers)if(!best||gap(o,h)<gap(best,h))best=o;if(best)Object.assign(g.heavy,{x:best.x,y:best.y,z:best.z});
  if(!still&&g.riding===c){
    if(best&&gap(best,h)<13&&s.time>3)chat(s,"heavy",4,11,1);
    if(v<13&&s.time>4||g.events.some(e=>e.kind==="crash"&&e.force>.2&&gap(e,h)<4))chat(s,"slow",4,7,2);
    if(off>26)chat(s,"wrong",3,9);
  }
  // Stopped with a sedan on every side.
  const round=s.chasers.filter(o=>gap(o,h)<13).length;s.pack.boxed=clamp(s.pack.boxed+(round>1&&v<4?dt:-dt*2),0,5);
  if(c.sunk){hatch(s,28,h.z,0);s.ride("blue");seated(s)}
  // In any other street they simply follow.
  if(off>20)s.pack.step(s.chasers,1,dt);return off<=20;
}
const shut:[string,string][]=[["The door is shut","Nana does not open doors twice. She made an exception."],["Once more","Invoice would like it noted that he was facing backwards."]],boxed:[string,string]=["Boxed in","Three cars, one gap, and you were very polite about it."];
const back=(s:Story)=>s.game.hero.ride==="blue"?undefined:s.go("blue");
// The shutter hangs in the mouth of the garage. 7.4 is all the way up and 0 is the floor.
const door=(s:Story,up:number)=>{s.move("roller",{y:1.2+up,t:up})};
const hang=(s:Story)=>{if(!s.game.sets.has("roller"))s.build("roller")};
const inside=(s:Story)=>{s.put("nana",-271.4,398,1.9);s.pose("nana","reach")};

const steps:Step[]=[
  {film:[
    // It opens on ten pins and a ball that is coming for the camera.
    {from:()=>[lane.x+.9,3.5,lane.z-end-8.6,lane.x,1.7,lane.z-end+6,38],to:()=>[lane.x+.7,2.9,lane.z-end-7.6,lane.x,1.9,lane.z-end+8,34],tall:(s,k)=>[lane.x+.7,2.9-k*.3,lane.z-end-8.6+k*.8,lane.x,1.6,lane.z-end+4,40],for:2.5,hand:.5,fade:"in",begin:s=>{crew(s);empty(s,his,7);s.put("skeet",lane.x-.95,lane.z+1,Math.PI);s.who("skeet").swing=.32;s.place(91.4,-427.6,2.2);s.stroll(95.9,-431.5);const b=new Bowl(3);b.throw(.006,.72);first.set(s,b)},tick:(s,g,t,dt)=>{s.n.slow=t>1&&t<1.7?.4:1;roll(s,g,dt)}},
    {from:face("skeet",.62,3.7,34,.1),to:face("skeet",.5,3.2,32,.05),say:["wrecks-lane-1"],begin:s=>{s.n.slow=1;s.town.show();s.place(95.9,-432.5,-2.42);s.put("skeet",his.x,his.z,.72,undefined,"arms")}},
    {from:face("max",-.55,2.7,30),say:["wrecks-lane-2"]},
    {from:face("skeet",.42,2.6,30),to:face("skeet",.36,2.35,28),say:["wrecks-lane-3"],begin:s=>s.pose("skeet","shrug")},
    {from:face("moxie",.5,3,32),say:["wrecks-lane-4"],begin:s=>s.pose("moxie","lean","cup")},
    {from:face("skeet",.2,2.3,28),to:face("skeet",.12,1.9,28),for:1.9,say:["wrecks-lane-5"],begin:s=>{s.pose("skeet","argue");s.place(98.6,-430.5,-1.9)}},
  ],end:s=>{s.n.slow=1;s.town.show();crew(s);s.place(lane.x+.9,lane.z+1.6,Math.PI)}},

  {mark:[lane.x+.9,lane.z+1.6,Math.PI],todo:s=>s.town.bowl?"":"Finish the game with Skeet",goal:()=>lane,uses:["bowl"],busy:true,
    begin:s=>{sun(17.3);crew(s);if(s.takes===1)cards.delete(s);s.town.lane();duel(s)},
    tick:(s,g)=>{
      const t=s.town,b=t.bowl,last=t.games.last;
      if(!b){
        // The card is full, or he has wandered off and may come back.
        if(last.id==="bowl"&&last.at>s.n.began&&s.n.his>=0){const won=last.score>=s.n.his;quiet(s,lane,false);if(won){s.takes=1;return true}return lose(s,[["Skeet wins","He has asked for a statue. Moxie says the last two frames don't count."],["Again","The pins are still there. That was the problem."],["Best of three","He is telling Moxie about it. She was here."]])}
        s.n.his=-1;return;
      }
      quiet(s,lane,b.theirs||b.phase!=="over");if(!b.foe)duel(s);const f=b.foe!;s.n.his=b.his;s.n.began=g.time-.1;
      if(b.theirs)f.plan[f.rolls.length]??=ball(s,b);if(b.rolls.length===frames-1&&!cards.has(s))cards.set(s,b.rolls.slice(0,-1));
      const rolls=b.rolls.flat().length,a=s.who("skeet");
      if(b.theirs){const k=clamp(1-b.wait/1.15),up=b.wait>0?smooth(Math.min(1,k*1.6)):1;Object.assign(a,{x:mix(his.x,lane.x-.95,up),z:mix(his.z,lane.z+1,up),yaw:Math.PI,clip:undefined});if(b.wait>0&&b.wait<.06)a.swing=.32;s.n.idle=0}
      else{Object.assign(a,{x:a.x+(his.x-a.x)*.08,z:a.z+(his.z-a.z)*.08,yaw:2.4});a.clip??="arms";s.n.idle=b.phase==="aim"?(s.n.idle??0)+1/60:0;if(s.n.idle>7){s.n.idle=0;chat(s,"idle",4,14)}}
      if(f.rolls.length>s.n.threw){s.n.threw=f.rolls.length;if(s.n.threw===frames&&b.live<=b.his){const n=b.his-b.live,was=b.rolls.at(-2)!;t.tell("Last frame. Skeet has "+b.his+", you have "+b.live+"."+(n&&was.reduce((a,p)=>a+p,0)<10?" "+(n===1?"One pin wins it.":n+" pins win it."):""))}if(b.note==="STRIKE")g.emit("cheer",a,.5)}
      if(rolls>s.n.rolls){s.n.rolls=rolls;if(b.note==="STRIKE"||b.note==="SPARE"){s.pose("skeet","argue");s.pose("moxie","clap");chat(s,"strike",4,3)}else if(b.note==="GUTTER"||b.note==="0"){s.pose("skeet","shrug");if(b.note==="0")chat(s,"miss",2,6);else chat(s,"gutter",4,6)}else s.pose("moxie","lean")}
    },
    // He is still in the lane when the panel comes up over it.
    spots:spot({x:lane.x,z:lane.z+2},"Back to the game",s=>{s.town.lane()},3.4)},

  {film:[
    {from:face("skeet",.45,2.9,32),say:["wrecks-tip-1"],fade:"in",begin:s=>{s.town.note=undefined;crew(s);empty(s,{x:his.x-10,z:his.z-5},16);s.put("skeet",his.x,his.z,.72,undefined,"shrug");s.place(95.9,-432.5,-2.42)}},
    {from:face("moxie",.5,2.8,32),say:["wrecks-tip-2"]},
    {from:()=>[-155.8,1.9,480.4,-150,2,489,44],to:()=>[-154.6,1.9,480,-149,2,489,44],say:["wrecks-tip-3"],begin:s=>{s.build("tarps");s.put("moxie",hers.x,hers.z,-1.6,undefined,"point")}},
    {from:()=>[10.8,2.3,-446.2,-1.5,2.1,-463,40],to:()=>[11.4,2.1,-445.4,3.4,2,-456,40],say:["wrecks-tip-4"],begin:s=>{s.strike("tarps");const c=hatch(s,-3,-476,0);c.s=0},tick:(s,g,t,dt)=>{cruise(s,s.go("blue"),t<.3?4:6,dt)}},
  ],end:s=>{sun(17.45);s.strike("tarps");crew(s)}},

  {mark:[36,-437,-Math.PI/2,"first"],lost:["He got away","He was indicating. He gave you every chance."],busy:true,
    begin:s=>{
      s.song="hush";crew(s);const c=s.go("blue");if(!c||s.cold||c.s<1||c.s>90)Object.assign(hatch(s,-2.6,-465,.4),{s:9,vx:1,vz:3});if(!s.cold)s.place(36,-437,-Math.PI/2,"first");moto(s);s.n.close=s.n.far=s.n.seen=0;s.n.wait=2.4;s.track=undefined;s.say(s.takes>1?"wrecks-far-2":"wrecks-ride-1",.2)},
    goal:s=>s.game.riding?s.go("blue"):s.go("first"),
    todo:s=>!s.game.riding?"Get back on Moxie's bike":s.n.close>.4?"Too close. Drop back":s.n.far>.4?"Too far. Catch up":"Follow the blue car",
    tick:(s,g,dt)=>{
      const c=s.go("blue"),h=g.hero,d=gap(c,h),k=s.n,sees=d<11,lost=d>88;
      // He stops for a red light nobody else has ever stopped for.
      const pause=c.s>232&&k.wait>0;if(pause&&speed(c)<2)k.wait-=dt;
      k.seen=clamp(k.close/5);k.close=clamp(k.close+(sees?dt*(Math.hypot(h.vx,h.vz)>3||d<7?1:.35):-dt*.7),0,6);k.far=clamp(k.far+(lost?dt*(d>190?2.5:1):-dt*1.5),0,11);s.heat=clamp(Math.max(k.close/4,k.far/9,.25));
      if(s.time>1.5){if(k.close>.5)chat(s,"close",4,5.5);else if(k.far>.6)chat(s,"far",4,6)}
      // Nothing is as suspicious as a good driver.
      for(const [i,at] of [70,233,330].entries())if(c.s>at&&(k.talk??0)<=i&&!k.close&&!k.far){k.talk=i+1;s.say(pick("tail",i+1),0)}
      if(k.close>=5)return lose(s,[["Too close","He pulled over to let you past. It was very awkward."],["From the wash","Close enough to see. Far enough to look like traffic."]]);
      if(k.far>=10)return lose(s,[["He got away","He was indicating. He gave you every chance."],["Lost him","It was a small blue car in a town with three."],["From the wash","Close enough to see. Far enough to look like traffic."]]);
      const left=long-c.s,v=pause?0:left<34?Math.max(0,(left-2)*.42):k.close>1.2?17.5:k.far>1.5?8:s.takes>2?11:12.5;cruise(s,c,Math.min(v,c.s<40?7.5:99),dt);
      if(left<4||left<9&&speed(c)<1){s.takes=1;return true}
    },
    end:s=>{delete s.n.seen;const c=s.go("blue");c.goal=undefined;c.vx=c.vz=0;c.driver=""}},

  {mark:[22.4,-486,0,"first"],todo:"Talk to the driver",goal:s=>s.who("mover"),busy:true,
    begin:s=>{s.song="hush";s.heat=0;const c=s.go("blue");if(!c||s.cold||gap(c,kerb)>9)hatch(s,kerb.x,kerb.z,0);else{c.driver="";c.goal=undefined}moto(s);mover(s);s.pose("mover","wave","clipboard")},
    tick:s=>{if(s.n.met){s.n.met=0;return true}if(!s.go("blue")||s.go("blue").sunk)hatch(s,kerb.x,kerb.z,0)},
    spots:talk("mover","Talk to the driver",s=>{s.n.met=1})},

  {film:[
    {from:()=>[25.4,2.7,-452.2,18.2,2.2,-458.2,38],to:()=>[24.9,2.65,-452.9,18,2.25,-458,34],tall:(s,k)=>[24.8-k*.4,2.4,-451.2,17.3,1.9,-457.2,48-k*4],say:["wrecks-keys-1"],begin:(s,g)=>{mover(s);aside(s,-640,-380,-412);empty(s,{x:16,z:-455},14);const own=g.riding,bike=s.go("first");g.hero.ride="";if(own&&own!==bike&&own.id!=="blue"&&near(own,kerb,6))g.put(own,12.6,-479,.4);if(bike&&near(bike,kerb,60))g.put(bike,13.6,-474,.4);s.place(18.3,-452.9,-2.8);s.stroll(17.4,-455.6);g.put(s.go("blue"),kerb.x,kerb.z,0);s.pose("mover","reach","keys")},tick:hold},
    {from:face("max",-.5,2.5,30),say:["wrecks-keys-2"],begin:s=>s.act("reach","keys"),tick:hold},
    {from:face("mover",.5,3.2,32),say:["wrecks-keys-3"],begin:s=>s.pose("mover","reach","clipboard"),tick:hold},
    {from:face("max",-.4,2.2,28),say:["wrecks-keys-4"],begin:s=>s.act("shrug","keys"),tick:hold},
    {from:()=>[25.6,2.3,-451.4,18.4,2,-458,40],to:()=>[26.4,2.3,-450.6,16.8,2,-458,40],tall:(s,k)=>[14.4-k*.4,2.1,-449.4,15.6-k*1.6,1.9,-456.4,52],say:["wrecks-keys-5"],begin:s=>{s.pose("mover","pat");s.act(undefined,"keys")},tick:(s,g,t)=>{hold(s);if(t>1.7&&!s.n.off){s.n.off=1;s.walk("mover",9,-452,1.7)}}},
  ],end:s=>{sun(17.7);courtesy(s,true);if(!s.go("blue"))hatch(s,kerb.x,kerb.z,0);s.place(17.5,-456.6,2.4);s.act();s.walk("mover",9,-452,1.7)}},

  {mark:[17.5,-456.6,2.4],todo:"Get in the blue car",goal:s=>s.go("blue"),busy:true,
    begin:s=>{s.song="hush";s.heat=0;if(s.cold||!s.go("blue"))hatch(s,kerb.x,kerb.z,0);if(!s.extras.has("mover"))mover(s,9,-452,.4)},
    tick:(s,g)=>{if(!s.go("blue")||s.go("blue").sunk)hatch(s,kerb.x,kerb.z,0);return g.hero.ride==="blue"}},

  // Somebody has been asleep in it.
  {film:[
    // Max, his new keys and an empty seat. Then the seat says something.
    {from:s=>front(s,3.9,.9,1.5,.2,30),to:s=>front(s,3.5,.7,1.42,.2,27),say:["wrecks-strip-1"],fade:"in",begin:s=>{s.song="strip";const c=s.go("blue");s.game.put(c,kerb.x,-455,0);s.ride("blue");seated(s).mate="";aside(s,-640,-380,-412)},tick:hold},
    {from:s=>front(s,3.7,-.5,1.42,-.05,31),to:s=>front(s,3.3,-.35,1.36,-.1,29),say:["wrecks-strip-2","wrecks-strip-3"],begin:s=>{seated(s)},tick:hold},
    // Three of them at the top of the street, in no hurry, and then in one.
    {from:()=>[25.4,1.3,-474,27,2,-500,19],to:()=>[25.4,1.1,-474.6,27,1.9,-500,25],tall:(s,k)=>[25.4,1.3-k*.2,-474,27,2,-500,30+k*6],say:["wrecks-strip-4"],hand:.5,begin:(s,g)=>{s.release();aside(s,-640,-380,-412);pack(s,[[27.2,-514],[23,-518],[31.4,-519.5]],0,5);g.emit("honk",s.chasers[0],1,"sedan")},tick:(s,g,t,dt)=>{hold(s);s.chasers.forEach((c,i)=>{const v=s.film!.len-t>1?4.2:16;c.goal={x:c.x,z:c.z+20,v};s.pack.push(c,([27.2,23,31.4][i]-c.x)*1.2,v,5,dt)})}},
  ],end:s=>{courtesy(s,true);s.release();seated(s)}},

  {mark:[22.4,-436,0,"blue"],todo:s=>s.game.hero.ride==="blue"?"Get to Nana's garage before the door shuts":"Get back in the blue car",goal:aim,busy:true,
    begin:(s,g)=>{
      s.song="strip";s.heat=.7;sun(17.9);hang(s);door(s,7.2);inside(s);aside(s,-500,-390);if(!s.go("blue")||s.cold)hatch(s,22.4,-436,0);else s.place(22.4,-436,0,"blue");
      seated(s);s.release();s.heat=.7;s.track=way;s.fleet.delete("tail");pack(s,[[27.5,-452],[20,-458],[33,-463]],0,30);Object.assign(s.n,{left:clock+(s.takes-1)*10,slow:1,roll:0,check:0,cart:0,cut:0,bus:0,off:0});
      g.emit("start",g.hero,1,"strip");
    },
    tick:(s,g,dt)=>{
      const h=g.hero,k=s.n,c=s.go("blue"),z=h.z,to=(p:number)=>(p-z)/Math.max(12,h.vz);if(!k.roll){k.roll=1;start(s,27)}
      k.slow=1;if(road(s,g,dt)){chase(s,dt);cart(s,g,dt,to(0));cross(s,g,to(230),dt)}
      if(z>238&&!k.turn){k.turn=1;s.hush();s.say("wrecks-turn-1",0)}
      if(k.left<=0)return lose(s,shut);if(s.pack.boxed>=4)return lose(s,[boxed]);
      if(g.riding===c&&z>corner||home(s)){k.slow=1;k.spare=k.left;s.takes=1;return true}
    }},

  {mark:[24,304,0,"blue"],todo:s=>s.game.hero.ride==="blue"?"Right, and under Nana's door":"Get back in the blue car",goal:s=>back(s)??mouth,busy:true,
    begin:s=>{
      s.song="strip";s.heat=1;sun(17.9);hang(s);door(s,7.2);inside(s);if(!s.go("blue"))hatch(s,24,304,0);if(s.cold)aside(s,250,332,240);seated(s);s.track=way;
      if(s.cold){s.n.left=16+(s.takes-1)*8;pack(s,[[30,286],[20,280]],0,30)}else s.n.left=Math.max(6,s.n.spare??12);Object.assign(s.n,{roll:s.cold?0:1,ten:0});
    },
    tick:(s,g,dt)=>{
      const h=g.hero,k=s.n;if(!k.roll){k.roll=1;start(s,25)}
      if(road(s,g,dt,true))s.chasers.forEach((o,i)=>i?shadow(s,o,-1,-13-i*3,dt):shadow(s,o,h.x<0?-3.6:4,h.x<-190?-16:h.x<0?-1.5:-7,dt));
      if(k.bus)cross(s,g,-1,dt);if(!k.ten&&h.x<4){k.ten=1;s.hush();s.say("wrecks-strip-6",0)}
      // It comes down with the clock, and faster once he can see it. Nobody is parked across it when he gets there.
      if(h.x>-130)for(const o of g.cars)if(o.driver==="npc"&&near(o,{x:-245,z:352},42))g.respawn(o);
      const far=Math.max(0,gap(h,mouth)-6),fall=Math.min(k.left*.9,1.7+far*.052);door(s,clamp(fall,0,7.4));
      if(home(s))return true;if(k.left<=0)return lose(s,shut);if(s.pack.boxed>=4)return lose(s,[boxed]);
    }},

  {film:[
    // From the floor of the garage: the light, the door, and a small blue car going sideways between them.
    {from:()=>[-265.5,1.55,403.5,-262,2.1,386,56],to:()=>[-266.6,1.5,404.8,-262,1.9,394,48],tall:(s,k)=>[-265.5-k,1.5,403.5+k,-262,2.1-k*.2,388+k*5,58],for:2.3,hand:.5,begin:(s,g)=>{s.song="";s.hush();courtesy(s,true);for(const c of s.chasers)c.goal={x:c.x,z:c.z,v:0};inside(s);seated(s);g.emit("boost",s.go("blue"),1,"hatch")},tick:(s,g,t,dt)=>{s.n.slow=t>.5&&t<1.25?.42:1;slide(s,g,t,dt)}},
    // Down at the kerb behind them: two sedans, one shut door, and nothing left to do but slide.
    {from:()=>[-256,.8,361.5,-260.8,2.5,388,40],to:()=>[-256.6,.75,362.6,-261.2,2.2,388,33],tall:(s,k)=>[-257.6,.8,363-k,-259.4,3.2-k*.4,388,56-k*4],for:1.8,hand:.6,begin:(s,g)=>{s.n.slow=1;door(s,0);g.emit("crash",{x:-262,y:1.4,z:392},1,"door");g.emit("cue",{x:-262,y:2,z:391},1,"door");s.release();pack(s,[[-258.8,373],[-264.4,369.5]],0,19)},tick:(s,g,t,dt)=>{empty(s,{x:-256,z:382},24);s.chasers.forEach((c,i)=>{const w=Math.max(0,1-t/1.05)*19;c.goal={x:c.x,z:c.z,v:0};s.pack.push(c,i?-w*.1:w*.1,w,9,dt);c.yaw=(i?-1.15:1.3)*smooth(clamp((t-.25)/.8));c.drift=w>1?1:0})}},
    {from:()=>[-260.1,2.75,404,-259.3,2.35,399.6,38],to:()=>[-260.1,2.7,403.5,-259.2,2.45,399.6,34],tall:(s,k)=>[-260.2,2.6,403.4-k*.3,-259.2,2.25,399.6,50],for:4,hour:noon,say:["wrecks-proof-1"],begin:s=>{after(s);s.pose("nana","read","wrench")}},
    {from:face("invoice",.5,2.8,32),hour:noon,say:["wrecks-proof-2"],begin:s=>s.pose("invoice","salute")},
    {from:face("max",-.5,2.6,30),hour:noon,say:["wrecks-proof-3"],begin:s=>s.act("shrug")},
    {from:face("invoice",.45,2.8,32),to:face("invoice",.3,2.5,31,.3),hour:noon,say:["wrecks-proof-4","wrecks-proof-5"],begin:s=>s.pose("invoice","look","bolt")},
  ],end:(s,g)=>{
    after(s);s.release();for(const c of [...g.cars])if(c.id.startsWith("tail"))s.fleet.add(c.id);s.strike("cart");g.sets.delete("balloons");s.strike("roller");s.pose("invoice","look","bolt");s.pose("nana");s.place(-257.4,394.6,2.9);s.song="";delete s.n.left;delete s.n.slow;s.say("wrecks-bill-1",4);
  }},
];
// The windscreen, from the bonnet. `out` metres ahead, `side` to his left, and where on the glass to look.
function front(s:Story,out:number,side:number,up:number,look:number,fov:number):Look{const c=s.go("blue"),fx=Math.sin(c.yaw),fz=Math.cos(c.yaw);return [c.x+fx*out+fz*side,c.y+up,c.z+fz*out-fx*side,c.x+fz*look,c.y+1.05,c.z-fx*look,fov]}
// The sedans and what they are for. Two fill the mirror, one goes by on the sea side and meets the trolley, and a fourth swings out of Coral Street
// and stands on his brakes. Whoever holds his line loses his speed.
function chase(s:Story,dt:number){
  const g=s.game,h=g.hero,k=s.n,z=h.z,e=s.chasers.find(c=>c.id===plug.get(s)),l=s.chasers.filter(c=>c!==e);
  if(!k.check){plug.delete(s);if(z>-433){k.check=1;const c=s.tail(-10,-300,Math.PI/2);c.vx=9;plug.set(s,c.id);g.emit("honk",c,.7,"sedan")}}
  else if(e){
    const f=e.z-z,out=e.x<h.x-2.4&&e.z<-288;k.held??=Math.max(26,Math.hypot(h.vx,h.vz));
    if(k.check===1&&f<-3)k.check=2;
    // He closes the door in front, picks his lane, and then he stops being in a hurry.
    if(k.check===2)shadow(s,e,1,-22,dt);
    else if(out){e.goal={x:h.x,z:-286,v:17};s.pack.push(e,17,clamp((e.x+6)*.5,0,12),5,dt)}
    else{const v=f>34?clamp(k.held-19,10,34):Math.max(9,k.held-27);e.goal={x:e.x,z:e.z+20,v};s.pack.push(e,f>30?clamp((h.x-e.x)*3,-8,8):0,v,4,dt)}
  }
  if(k.cut){l.forEach((o,i)=>shadow(s,o,i>1?1:i?-1:z<196?-4.2:1,i>1?-20:z<196?i?-14:-2:-11-i*9,dt));return}
  const [a,b,d]=l;if(a)shadow(s,a,5.2,z<-150?4:16,dt);if(b)shadow(s,b,-4.8,z<-330?-11:-7,dt);if(d)shadow(s,d,.6,-15,dt);
}
const plug=new WeakMap<Story,string>();
// The tenth cart, in from the sea side with somebody's balloons and in no hurry at all. It is coming to exactly where he will be, unless he does something about it.
function cart(s:Story,g:Game,dt:number,eta:number){
  const k=s.n,h=g.hero;if(!k.cart){if(eta<4.4&&eta>0){k.cart=1;k.cx=45;k.cv=-3;g.sets.set("cart",{x:k.cx,y:1.2,z:0,yaw:-Math.PI/2,t:0,on:true,born:g.time});g.sets.set("balloons",{...g.sets.get("cart")!})}return}
  // The last second lasts three, and by then its mind is made up.
  const near=eta<.85&&eta>-.12&&h.vz>22&&!k.hit;if(near)k.slow=.3;
  if(eta>.85&&!k.hit)k.cv+=(clamp((h.x-k.cx)/eta,-9,-1.6)-k.cv)*Math.min(1,dt*4);
  k.cx+=k.cv*dt;const p={x:k.cx,z:Math.sin(k.cx*.5)*.4};const cart=g.sets.get("cart");const up=g.sets.get("balloons");if(cart)Object.assign(cart,p,{yaw:-Math.PI/2+Math.sin(k.cx*.8)*.12});
  // They stay with the trolley until somebody hits it.
  if(up){if(k.hit)up.y+=dt*4;else Object.assign(up,p,{yaw:cart?.yaw??0})}
  if(!k.trolley&&eta<1.9){k.trolley=1;g.emit("cue",{x:k.cx,y:1.6,z:0},1,"carts");g.emit("cue",h,1,"hush");s.hush();s.say("wrecks-cart-1",0)}
  if(k.trolley===1&&(eta<=-.12||k.hit)){k.trolley=2;g.emit("cue",h,1,"back");s.heat=1}
  if(k.cx<12||k.cx>50)k.cv=0;
  // The sedan in front has the same problem and less time.
  const o=s.chasers.find(c=>c.z>-26&&c.z<30&&c.z>h.z);if(!k.cut&&eta<.8&&o){k.cut=1;drop(s,o,1)}
  // A trolley is only a trolley. It loses, and he feels it.
  const c=g.riding;if(c&&!k.hit&&Math.abs(h.x-p.x)<1.5&&Math.abs(h.z-p.z)<2.6){k.hit=1;c.vx*=.72;c.vz*=.72;k.cv=k.cv*.4+h.vx*.5;g.emit("crash",{x:p.x,y:2,z:p.z},.5,"cart")}
}
// At Ledger Street a bus and a camper wave each other through. Between their noses there is one car's worth of road, and it is on the other side from his.
function cross(s:Story,g:Game,eta:number,dt:number){
  const k=s.n,h=g.hero;if(!k.bus){if(eta>5||eta<1)return;k.bus=1;k.mid=h.x<28?33.5:22.5;Object.assign(s.car("wr-bus","bus",k.mid-9-50,233.4,Math.PI/2,"#ffb52e"),{driver:"npc"});Object.assign(s.car("wr-camper","camper",k.mid+7.2+50,226.6,-Math.PI/2,"#2fa6a0"),{driver:"npc"})}
  const b=s.go("wr-bus"),c=s.go("wr-camper"),go=(o:Vehicle,x:number,z:number,e:number)=>{
    // Backwards, the way he came, because that road is empty. So nobody is ever wedged between the two of them.
    if(k.off){o.goal={x:o.x,z:o.z,v:0};o.daze=0;o.vx+=(-e*11-o.vx)*Math.min(1,dt*5);o.vz*=.9;if(o.x*e<k.mid*e-60){o.driver="";o.vx=0}return}
    const v=clamp((x-o.x)*e/Math.max(.5,eta-1.2),0,16);o.goal={x:o.x+e*24,z,v};s.pack.push(o,e*v,(z-o.z)*2,9,dt)};if(!b||!c)return;
  // Nobody waits any longer once he is through, or has stopped to look. They both back up, very politely.
  if(eta<0||h.z>210&&Math.hypot(h.vx,h.vz)<14)k.off=1;if(b.driver)go(b,k.mid-9,233.4,1);if(c.driver)go(c,k.mid+7.2,226.6,-1);
  if(eta>0&&eta<2.2&&!k.wave){k.wave=1;g.emit("honk",b,1,"bus");g.emit("honk",c,.8,"camper")}
}
// The last twenty metres are the picture. He gets there however he came in, sideways.
function slide(s:Story,g:Game,t:number,dt:number){
  const c=s.go("blue"),k=s.n;if(!k.v)Object.assign(k,{x:c.x,z:c.z,yaw:c.yaw,v:20});const u=clamp(t/1.75),e=1-(1-u)**1.9,m=1-e,far={x:-262,z:384},end={x:-262.2,z:399.2},x=m*m*k.x+2*m*e*far.x+e*e*end.x,z=m*m*k.z+2*m*e*far.z+e*e*end.z,yaw=k.yaw+wrap(0-k.yaw)*smooth(Math.min(1,u*2.2))+1.42*smooth(clamp((u-.28)/.6));
  Object.assign(c,{vx:(x-c.x)/dt,vz:(z-c.z)/dt,x,z,yaw,drift:u<.96?1:0,spin:0,y:g.world.floor(x,z,3)});if(u>=1)c.vx=c.vz=0;Object.assign(g.hero,{x,z,y:c.y,yaw,vx:c.vx,vz:c.vz});
  door(s,mix(2.5,0,clamp((t-.55)/1.55)**1.6));
}
// Everybody out, and the bonnet up.
function after(s:Story){
  const g=s.game,c=s.go("blue")??hatch(s,-262.2,399.2,1.42);g.put(c,-262.2,399.2,1.42);c.mate="";if(g.hero.ride==="blue"){g.hero.ride="";g.hero.state="foot"}door(s,0);
  s.place(-262.5,404.4,2.75);s.put("invoice",-261.6,401.6,-.32);s.put("nana",-258.9,399.7,-1.05,undefined,"reach");
}
export const mission:Mission={id:"wrecks",title:"Fake Wrecks",hour:17.2,pay:0,opens:"car recovery at Nana Bolt's",call:"Find Skeet at the bowling lane",at:[92,-428,0],steps};

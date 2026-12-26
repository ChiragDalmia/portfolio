import type { Look,Shot } from "../film.ts";
import type { Actor,Game,Vehicle } from "../game.ts";
import { specs,speed } from "../ride.ts";
import { clamp,mix,wrap } from "../spatial.ts";
import { lead,type Mission,type Place,type Step,type Story } from "../story.ts";
import { crowd,gap,near,spot as offer } from "./kit.ts";
import { enter,field,find,flag,gold,hold,line,me as him,pace,Race,ring,spot,wears,type Tyre } from "./race.ts";

// The night the whole city watches a race, and then something better. The race itself is in race.ts. This moves the cars, talks on the radio,
// brings the rain and shows the ending.
const laps=4,mine="nine",box={x:7.5,z:-454},red="#c4161c",south=0,night=21.5,rivals=field.map(w=>"r-"+w.id);
type Run={race:Race;state:"hold"|"lights"|"go";clock:number;rain:number;pit:number;pitted:number;place:number;seen:number;stood:number;off:number;still:number;back:number;foot:number;quick:number;told:Set<string>;turn:Record<string,number>;fresh:number;screen:string;over:boolean;best:number;wide:boolean;out:boolean;first:boolean;knot:number;wall:boolean;fans:Actor[][];flash:number};
const runs=new WeakMap<Story,Run>(),civil=new WeakMap<Game,Vehicle[]>();
const run=(s:Story)=>runs.get(s)!;
// Putting a car down empties it, so whoever is moved with it is put back behind the wheel. The boards carry his own name.
const wheel=(s:Story)=>{s.ride(mine).driver="hero"},star=(s:Story)=>s.town.name.toUpperCase();

// The circuit is closed. Everybody else's cars go home for the evening, and come back when it opens.
function clear(g:Game){const l=civil.get(g)??[];const now=g.cars.filter(c=>c.driver==="npc"&&specs[c.model].kind!=="boat");civil.set(g,[...l,...now]);g.cars=g.cars.filter(c=>!now.includes(c))}
function reopen(g:Game){for(const c of civil.get(g)??[]){g.cars.push(c);g.respawn(c)}civil.delete(g)}

// Where everybody stands. On the grid, or already rolling at the start of a lap, always in the same order.
const grid=[[-5,4],[-10,-4],[-15,4],[-35,-4],[-25,4],[-30,-4],[-40,4]],rolling=[[96,-3],[58,3],[30,-4],[-26,-5],[-14,4],[-48,3],[-70,-2]];
const mark=(lap:number):[number,number,number,string]=>lap===1?[24,flag-20,south,mine]:[26,flag+34,south,mine];
function field0(s:Story,g:Game,lap:number){
  const r=ring(g.plan),at=(lap-1)*r.total,me=enter(him,lap===1?-20:at+34,lap===1?-4:-2);
  const cars=field.map((w,i)=>{const [d,o]=(lap===1?grid:rolling)[i],c=enter(w,at+d,o);if(lap>2){c.stops=1;c.tyre="wet";c.wear=.02*i}if(lap===2)c.wear=.3;if(lap>3&&i<3){c.tyre="soft";c.wear=0;c.stops=2}return c});
  if(lap===2)me.wear=.3;if(lap===3)me.tyre="wet";if(lap===4)me.tyre="soft";
  const race=new Race(r,laps,me,cars,g.rng);race.ease=Math.min(.13,(s.takes-1)*.045);
  const o:Run={race,state:lap===1?"hold":"go",clock:0,rain:lap<3?0:99,pit:0,pitted:lap-2>0?lap-2:0,place:race.place,seen:race.place,stood:0,off:0,still:0,back:0,foot:0,quick:0,told:new Set(),turn:{},fresh:lap===1?0:46,screen:"",over:false,best:9,wide:false,out:false,first:true,knot:0,wall:false,fans:[],flash:0};
  // What has been said on the radio by then has been said.
  for(const [id,far] of radio)if(far<lap-1)o.told.add(id);if(lap>2)o.told.add("call");if(lap>3)o.told.add("form");
  if(lap>1){race.go=true;race.time=30;race.tempo=.84}
  runs.set(s,o);mission.hour=19.3;if(lap>1)weather(s,o,0,true);return o;
}
// Everything the race needs, from nothing.
function world(s:Story,g:Game,lap:number){
  clear(g);const r=ring(g.plan);s.track=r.x.map((x,i)=>[x,r.z[i]]);s.track.push(s.track[0]);
  const o=field0(s,g,lap),[x,z,yaw]=mark(lap);
  // Whatever he came in waits round the back.
  if(g.riding&&g.hero.ride!==mine){const c=g.riding;c.driver="";g.hero.ride="";g.hero.state="foot";g.put(c,-4,-494,1.57)}
  s.car(mine,"coupe",x,z,yaw,red);
  o.race.cars.forEach((c,i)=>{const p=spot(r,c.s,c.o),v=s.car(rivals[i],c.who.model,p.x,p.z,p.yaw,c.who.color);v.driver=c.who.id;if(lap>1){v.vx=Math.sin(p.yaw)*44;v.vz=Math.cos(p.yaw)*44}});
  pits(s,g);stands(s,g);return o;
}
function pits(s:Story,g:Game){
  const p=s.build("box");p.text=star(s)+"\nSTAY\nOUT";s.put("nana",9.6,-450.6,-2.2,undefined,"arms");
  // She is working. Nobody asks her about the garage tonight.
  Object.assign(s.who("nana"),{state:"cheer",until:1e9});
  s.extra("mechanic1","Bruno","mechanic",3.6,-456.6,1.6);s.extra("mechanic2","Tito","mechanic",3.6,-451.6,1.6);
  // The weather station.
  s.put("invoice",4,463,.6,g.world.floor(4,463,99,0));s.pose("invoice","look","umbrella");
}
const stand=(x:number,z0:number,z1:number,yaw:number)=>Array.from({length:Math.floor((z1-z0)/3)},(_,i)=>({x:x+(i%2)*.9,z:z0+i*3,yaw}));
// The rest of the way round there are fewer of them, in knots by the road: one he is about to pass, and one already waiting further on. Nobody
// sees them run. Somebody is always taking a picture.
function knots(s:Story,g:Game,o:Run,dt:number){
  const {ring:r,me}=o.race,gap=r.total/24,k=Math.floor((me.s-15)/gap)+2,at=k*gap%r.total;
  if((o.flash-=dt)<0){o.flash=.28;const l=s.fans.filter(a=>near(a,g.hero,110)),a=l[Math.floor(g.time*7.3)%l.length];if(a)cue(s,"camera",{x:a.x,y:a.y+1.5,z:a.z},.25)}
  if(o.knot===k)return;o.knot=k;const old=o.fans.length>1?o.fans.shift()!:[];for(const a of old)a.state="stroll";s.fans=s.fans.filter(a=>!old.includes(a));if(at<120||at>r.total-60){o.fans.push([]);return}
  const edge=r.half[Math.floor(at/r.step)%r.n]+2;
  o.fans.push(crowd(s,Array.from({length:g.small?10:18},(_,i)=>{const side=i%2?1:-1,p=spot(r,at+(i>>1)*2.4,side*(edge+(i%3)*.7));return {x:p.x,z:p.z,yaw:p.yaw-side*1.57}}),"cheer",60));
}
const stands=(s:Story,g:Game)=>crowd(s,[...stand(39.6,-448,-430,-1.57),...stand(15.4,-448,-436,1.57),...stand(40.6,-476,-463,-1.57),...stand(41,-420,-390,-1.57),...stand(40,-240,-222,-1.57)],"cheer",g.small?60:40);

// Rain is on its way when he is well into the second lap. It is there by the end of it, and going again on the last.
function weather(s:Story,o:Run,dt:number,now=false){
  const {race}=o,far=race.far;if(far>1.5&&!o.rain)o.rain=.01;if(o.rain&&o.rain<99)o.rain+=dt;
  const fall=far>=2.9?Math.max(0,1-(far-2.9)/.25):clamp((o.rain-21)/7),want=far>=2.95?clamp(1-(far-2.95)/.5,.08):clamp((o.rain-21)/11);
  race.wet=now?want:race.wet+clamp(want-race.wet,-dt*.05,dt*.12);race.drying=far>2.75;
  // The lights go green at dusk, and the night comes in with the rain. Until then the road is easy to see.
  mission.hour=Math.max(mission.hour,mix(19.3,19.6,clamp(far/2))+race.wet*1.2);
  s.air={wet:race.wet,rain:fall,fog:.06+race.wet*.16};s.n.rainIn=o.rain&&o.rain<21?21-o.rain:far<1.5?0:0;if(!o.rain||far>2.6)delete s.n.rainIn;
}

// Nana's voice. Somebody is always ready to say something, and nobody talks over anybody.
const say=(s:Story,o:Run,set:string,n:number,every=9)=>{const i=o.turn[set]??0;if((o.turn[set+"@"]??-99)>s.game.time-every||!s.quiet)return false;if(!s.bark(`take-${set}-${i%n+1}`,20))return false;o.turn[set]=i+1;o.turn[set+"@"]=s.game.time;return true};
// The other film. Each line waits for its place in the race, and for a quiet moment.
const radio:[string,number,number?][]=[["ferry-1",.3],["ferry-2",.5],["ferry-3",.72],["ferry-4",1.16],["ferry-5",1.34],["ferry-6",2.24],["ferry-7",2.42],["ferry-8",2.42],["ferry-9",2.42],["ferry-10",2.42],["ferry-11",3.2]];
function chatter(s:Story,o:Run){
  const far=o.race.far,next=radio.find(([id])=>!o.told.has(id));if(!next||far<next[1]||o.race.me.done||o.pit)return;
  // Nothing about a ferry while the rain is being decided.
  if(!s.quiet||s.game.time<s.free+(/-(8|9|10)$/.test(next[0])?.1:1.2)||o.rain>0&&o.rain<24&&far<2)return;
  o.told.add(next[0]);s.say(`take-${next[0]}`,0);
}
const once=(o:Run,id:string)=>!o.told.has(id)&&!!o.told.add(id);

// What tyres and rain do to his car. The wheels are his. This only decides how much the road holds on.
function feel(c:Vehicle,o:Run,dt:number){
  const {me,wet}=o.race,v=speed(c);if(!c.ground||c.sunk||v<3)return;
  const grip=hold(me.tyre,me.wear,wet),was=c.yaw-c.spin*dt,fx=Math.sin(was),fz=Math.cos(was),f=c.vx*fx+c.vz*fz,l=(c.vx*fz-c.vz*fx)*Math.exp(mix(7,1.5,c.drift)*clamp(1-grip**1.6,-.3,.88)*dt);
  // With no grip the nose goes on going straight.
  c.yaw-=c.spin*dt*clamp((1-grip)*.75,0,.42)*clamp((v-14)/26);
  const tow=o.race.tow(me),push=((pace(me.tyre,me.wear,wet)-1)*44+tow*3.4)*clamp((v-22)/20),q=f+push*dt;c.vx=fx*q+fz*l;c.vz=fz*q-fx*l;
}
const fit=(o:Run):Tyre=>o.race.drying?"soft":"wet";
// Steer into the box and stop. The crew does the rest, and for a moment nothing else makes a sound.
function stop(s:Story,g:Game,o:Run,c:Vehicle,dt:number){
  const inside=near(c,box,5.2),{me,wet}=o.race,p=g.sets.get("box");
  if(!o.pit){if(inside&&speed(c)<3.6&&!o.out&&g.hero.ride===mine){o.pit=.001;cue(s,"hush");s.heat=0;s.hush();for(const [id,z] of [["mechanic1",-1.35],["mechanic2",1.35]] as const){s.walk(id,c.x-2.1,c.z+z,5)}}else if(!inside&&!near(c,box,9))o.out=false;return}
  for(const [at,what] of [[.3,"jack"],[.62,"gun"],[.95,"tyre"],[1.35,"gun"],[1.95,"jack"]] as const)if(o.pit<at&&o.pit+dt>=at)cue(s,what,c);
  o.pit+=dt;c.vx=c.vz=0;c.spin=0;
  for(const id of ["mechanic1","mechanic2"]){const a=s.who(id);if(o.pit>.45&&a.clip!=="kneel"&&o.pit<2.1)Object.assign(a,{state:"still",goal:undefined,clip:"kneel",hold:"wrench",yaw:1.57})}
  if(p)p.text=star(s)+(o.pit<.7?"\nSTOP\nHERE":o.pit<2.1?"\n"+o.pit.toFixed(1)+"\nBREATHE":"\nGO\nGO GO");
  if(o.pit<2.1)return;
  // Early, in time, or a lap late.
  const late=me.tyre!=="wet"&&wet>.4,dry=o.race.drying;me.tyre=fit(o);me.wear=0;o.pitted++;o.fresh=g.time;o.pit=0;o.out=true;o.told.add(dry?"form":"call");cue(s,"back");
  s.say(dry?"take-box-4":late||wet>.12?"take-box-1":"take-box-2",0);for(const [id,z] of [["mechanic1",-456.6],["mechanic2",-451.6]] as const){s.walk(id,3.6,z,3);s.pose(id)}
}
// The other cars. The brains say where and how fast, and the wheels do it.
function field1(s:Story,g:Game,o:Run,dt:number){
  const {race}=o,r=race.ring;race.step(dt);
  race.cars.forEach((q,i)=>{
    const c=g.vehicle(rivals[i]);if(!c)return;const p=find(r,c,((q.s%r.total)+r.total)%r.total),lapse=Math.round((q.s-p.s)/r.total)*r.total;q.s=p.s+lapse;q.o=p.o;q.v=speed(c);
    if(!race.go){c.goal={x:c.x,z:c.z,v:0};return}
    const w=q.halt>0?0:q.want,far=q.gate||q.halt>0?7:9+q.v*.42,to=spot(r,q.s+far,q.aim);c.goal={x:to.x,z:to.z,v:w};c.daze=Math.min(c.daze,.35);
    if(c.ground&&!c.daze&&!c.sunk){
      const a=Math.atan2(to.x-c.x,to.z-c.z),turn=wrap(a-c.yaw),k=Math.min(1,dt*2.6),up=Math.min(w,q.v+(q.v<30?26:15)*dt*(q.who.ham&&race.me.s-q.s>60?20:6));
      if(Math.abs(turn)<1.1&&w>1){c.yaw+=turn*Math.min(1,dt*5);c.vx+=(Math.sin(c.yaw)*up-c.vx)*k;c.vz+=(Math.cos(c.yaw)*up-c.vz)*k}else if(w<=1){c.vx*=1-k*2;c.vz*=1-k*2}
      if(q.halt>0){c.vx=c.vz=0;const n=spot(r,q.s,8.2);c.yaw+=wrap(n.yaw-c.yaw)*k}
    }
    // Stuck somewhere, or in the sea, he is put back as soon as nobody is looking.
    const lost=p.d>18||c.sunk||q.want>12&&q.v<3;q.until=q.until||0;c.fuse=0;c.honk=lost?c.honk+dt:0;
    if(c.honk>1.2&&(g.flow.hidden(c.x,c.z,60,12)||c.honk>6)){const n=spot(r,q.s,line(r,q.s));g.put(c,n.x,n.z,n.yaw,g.world.floor(n.x,n.z,4)).driver=q.who.id;c.vx=Math.sin(n.yaw)*24;c.vz=Math.cos(n.yaw)*24}
    // His final form: new tires, and flames all the way down the strip.
    if(q.who.ham&&q.stops>1&&q.v>12&&once(o,"flames")){c.turbo=3;g.emit("boost",c,1,c.model)}
  });
}
const post=(s:Story,o:Run)=>{const {race}=o,g=s.game,p=g.sets.get("grid"),l=race.order,t=["LAP "+race.lap+" OF "+laps,...l.slice(0,5).map((q,i)=>i+1+" "+(q===race.me?star(s):q.who.name))].join("\n");if(p&&p.text!==t)p.text=t};
// The one place that knows whether he should stop, and why. Nana, the text, the arrow and her board all ask here. A choice is offered, not ordered,
// and on the last lap the next time past the box is the flag. Only whoever is already in the pit lane can still use it then.
const orders=(o:Run)=>{const {me,wet,drying,far,track}=o.race;if(far>laps-1&&(me.o>-12||me.s>track*(laps-1)+40))return "";const how=me.s%track>track-900?"Pit now: ":"Pit this lap: ";
  if(me.tyre!=="wet"&&!drying&&(o.rain>21||wet>.2))return how+"rain tires";if(me.wear>=.9)return how+"tires are gone";
  if(me.tyre!=="wet"&&!drying&&o.rain>4)return "Pit before the rain";return far>2.7&&(me.tyre==="wet"||me.wear>.5)?"Pit for new tires, or nurse these":""};
// Where the road goes next, or the way into the pits when it is time to decide.
function goal(s:Story):Place|undefined{
  const o=run(s),g=s.game,c=s.go(mine);if(!o||!c)return;if(g.hero.ride!==mine)return c;const {me,ring:r}=o.race,left=r.total-((me.s%r.total)+r.total)%r.total;
  if(orders(o)&&(left<340||left>r.total-12&&gap(c,box)<14))return box;
  // Off the road the arrow points at the nearest piece of it, not at a bend he cannot get to.
  const p=spot(r,o.off>1?find(r,c,me.s,true).s:Math.ceil((me.s+130)/60)*60);return {x:p.x,z:p.z};
}
const todo=(s:Story)=>{const o=run(s),g=s.game;if(!o)return "";if(g.hero.ride!==mine)return "Get back in";if(o.state==="hold")return "Wait for green";if(o.off>1.5)return o.off>5?"Get back on the circuit, or Reset":"Get back on the circuit";if(o.pit)return "Hold it there";
  return orders(o)||(o.race.far<1?"Finish in the top three":"Top three")};
// Back on the road where he last was, and rolling. He asked for it, or he has been lost long enough.
function rejoin(s:Story,g:Game,o:Run,c:Vehicle){
  const {me,ring:r}=o.race,p=spot(r,me.s,line(r,me.s));g.put(c,p.x,p.z,p.yaw,g.world.floor(p.x,p.z,4)).driver="hero";c.vx=Math.sin(p.yaw)*22;c.vz=Math.cos(p.yaw)*22;Object.assign(g.hero,{x:c.x,y:c.y,z:c.z,yaw:c.yaw});o.off=0;
}
// How far round he is, by the road. Whoever leaves it and comes back further on is racing again at once, and the others get the time he saved.
function follow(s:Story,g:Game,o:Run,c:Vehicle,dt:number){
  const {race}=o,{me,ring:r}=race,base=((me.s%r.total)+r.total)%r.total,v=speed(c);let p=find(r,c,base),on=p.d<25;
  if(!on&&c.ground&&v>6){const q=find(r,c,base,true);on=q.d<r.half[0]&&Math.cos(Math.atan2(c.vx,c.vz)-spot(r,q.s).yaw)>.5;if(on)p=q}
  if(on){
    const s1=p.s+Math.round((me.s-p.s)/r.total)*r.total,saved=(s1-me.s)/58-o.off;if(s1-me.s>40&&saved>.3){race.owed=Math.min(3,race.owed+saved);s.bark("take-down-2",4)}
    me.s=s1;me.o=p.o;o.off=0;
  }else o.off+=dt;
  if(g.hero.ride===mine&&!o.pit&&(o.off>12||g.events.some(e=>e.kind==="rescue"))){if(o.off>12)g.emit("start",g.hero,1,"retry");rejoin(s,g,o,c)}
  me.v=on?v:0;return r.half[Math.floor(base/r.step)%r.n];
}

function drive(s:Story,g:Game,dt:number,lap:number):boolean|"fail"|void{
  const o=run(s),{race}=o,{me}=race,c=s.go(mine),r=race.ring;
  if(c.crash>.25)o.wall=true;if(o.first){o.first=false;if(lap>1&&s.time<.1&&speed(c)<5){c.vx=Math.sin(c.yaw)*42;c.vz=Math.cos(c.yaw)*42}}
  // Five red lights, and then none.
  const gate=g.sets.get("grid")!;
  if(o.state==="hold"){
    // Holding the car on the clutch. Going early only spins the wheels.
    const gas=speed(c)>.05;c.vx=c.vz=0;c.spin=0;if(g.hero.ride===mine)o.clock+=dt;if(!gas)o.quick=o.clock;gate.on=true;s.move("grid",{t:clamp((o.clock-.8)/3.4)});if(s.time<dt*1.5){s.hush();s.say("take-start-1",.4);cue(s,"hush")}
    if(o.clock>4.9){o.state="go";race.go=true;o.clock=0;gate.on=false;g.emit("start",c,1,"race");cue(s,"crowd");cue(s,"back");if(!gas)o.quick=-1;else if(o.quick>4.6)o.quick=-1;else o.quick=9}
  }else if(o.clock<3){o.clock+=dt;if(o.quick<0&&o.clock<.45&&speed(c)>.4){o.quick=0;c.turbo=.9;g.emit("boost",c,.8,c.model)}}
  weather(s,o,dt);stop(s,g,o,c,dt);field1(s,g,o,dt);
  if(g.hero.ride===mine&&o.state==="go"&&!o.pit)feel(c,o,dt);
  const half=follow(s,g,o,c,dt),v=speed(c),slide=c.ground?Math.abs(c.vx*Math.cos(c.yaw)-c.vz*Math.sin(c.yaw)):0;
  if(race.go&&!me.done)me.wear=Math.min(1,me.wear+wears(me.tyre,race.wet)*(v+slide*1.6)*dt/r.total);
  // Left somewhere he cannot get back to, the car is brought to him.
  if(g.hero.ride!==mine){o.foot+=dt;if(o.foot>4&&gap(g.hero,c)>30||c.sunk>2.4||o.foot>3&&c.y<-.5){const at=g.world.street(g.hero.x,g.hero.z)??spot(r,me.s);g.put(c,at.x,at.z,c.yaw,g.world.floor(at.x,at.z,9));o.foot=0}}else o.foot=0;
  if(race.go)knots(s,g,o,dt);
  // The board.
  const n=s.n,l=race.place;Object.assign(n,{place:l,lap:race.lap,laps,gap:race.gap,wear:me.wear});post(s,o);s.heat=o.pit?0:clamp(.35+race.lap*.13+(l<=3?.12:0));
  if(me.done){const done=race.cars.filter(q=>q.done&&q.done<=me.done).length+1;n.place=done;if(done>3)return fail(s,o,lap);s.town.games.best.final=done;return true}
  // The other two steps on the podium are gone and he is nowhere near.
  if(race.cars.filter(q=>q.done).length>2&&(race.time-race.order[2].done>9||me.s<race.track*(laps-.2)))return fail(s,o,lap);
  talk(s,g,o,c,dt,{slide,half,v,off:Math.abs(me.o)>half+1.1});
  if(lap<laps&&me.s>=race.track*lap&&!o.pit)return true;
}
// The joke, then where he came and the one thing to do about it. The wall only hears about it if he hit one,
// and the tires only if Nana will call him in on the lap he starts again from: the third starts on rain tires, and the last has no stop left.
const sheets:[string,string][]=[["Fourth","Close. They do not interview close."],["Once more","Everybody was very brave. Three of them were faster."],["Cut!","The car would like the wall to know it is sorry."]];
function fail(s:Story,o:Run,lap:number):"fail"{
  const {me,wet,place:p}=o.race,[title,joke]=sheets[p===4?0:o.wall?2:1],why=lap<3&&me.tyre!=="wet"&&wet>.4?" Dry tires, wet road: stop when Nana calls.":lap<laps&&me.wear>.95?" The tires were gone: stop when Nana calls.":"";
  s.now!.lost=[title,`${joke} P${p}. Top three needed.${why}`];return "fail"}

function talk(s:Story,g:Game,o:Run,c:Vehicle,dt:number,at:{slide:number;half:number;v:number;off:boolean}){
  const {race}=o,{me}=race,far=race.far,p=race.place;if(!race.go||o.pit)return;
  // The rain, and who has to decide about it.
  if(far>1.5&&far<2.6&&me.tyre!=="wet"){
    if(once(o,"call")){s.hush();s.say("take-call-1",0);s.say("take-call-2",.3)}
    if(o.rain>21&&once(o,"rain"))s.say("take-call-3",0);if(race.wet>.55&&me.s%race.track>race.track-900&&s.quiet&&once(o,"skate"))s.say("take-box-3",0);
  }
  if(far>2.72&&far<3&&once(o,"form")){s.hush();s.say("take-form-1",0);if(me.tyre==="wet")s.say("take-form-2",.2)}
  if(race.lap===laps&&far>3.02&&far<3.3&&!o.told.has("lead")&&race.cars[0].s>me.s&&s.quiet){o.told.add("lead");s.say("take-form-3",0)}
  // He pulls level, twice, and both of them have something to say about it.
  const duke=race.cars[0],level=Math.abs(duke.s-me.s)<6&&at.v>20;if(level&&far>3.5&&far<3.66&&once(o,"level"))s.say("take-level-1",0);if(level&&far>3.86&&s.quiet&&once(o,"door"))s.say("take-level-2",0);
  if(far>3.68&&once(o,"last")){s.hush();for(const k of [p<5?1:5,2,3,4])s.say(`take-last-${k}`,k===1||k===5?.1:0)}
  const pit=g.sets.get("box");if(pit&&(!o.pitted||g.time>o.fresh+2))pit.text=star(s)+"\nP "+p+"\n"+(orders(o)?"BOX":p<4?"BREATHE":"PUSH");
  if(far>3.66)return;
  // Who is who: over the gold car, and over whoever is next in front.
  if(at.v>15){const next=race.cars.filter(q=>q.s>me.s+3&&q.s<me.s+40).sort((a,b)=>a.s-b.s)[0];for(const q of [duke,next])if(q&&Math.abs(q.s-me.s)<40&&(o.turn["name-"+q.who.id]??-99)<g.time-(q===duke?9:20)){o.turn["name-"+q.who.id]=g.time;const v=g.vehicle("r-"+q.who.id);if(v)g.emit("cue",v,1,"name",v.id)}}
  // Places. Only once it has settled who is in front.
  if(p!==o.seen){o.stood+=dt;if(o.stood>1.1){const up=p<o.seen;o.seen=p;o.stood=0;if(race.time>7&&!race.cars.some(q=>q.halt>0||q.gate>0))say(s,o,up?"up":"down",4,7)}}else o.stood=0;
  if(o.fresh+4<g.time)for(const [k,w] of [.7,.8,.9,.995].entries())if(me.wear>=w&&me.wear<w+.09&&(k<3||orders(o))&&once(o,"worn"+k+"-"+o.pitted))s.bark(`take-worn-${k+1}`,5);
  // Duke has two things to say in the dry, two in the rain and two once it is over, and none of them twice.
  if(Math.abs(duke.s-me.s)<11&&at.v>20&&duke.v>20&&g.time-(o.turn.duke??-99)>16){const k=race.wet>.3?3:race.drying?5:1,id=[k,k+1].map(n=>"take-duke-"+n).find(id=>!o.told.has(id));if(id&&s.bark(id,20)){o.told.add(id);o.turn.duke=g.time}}
  // The way into the pits is not a mistake, and neither is the way out.
  const lane=near(c,box,150)&&(orders(o)||c.x<18||g.time<o.fresh+6);if(!lane&&(at.off||c.crash>.25)){if(!o.wide&&at.v>8)say(s,o,"wide",4,14);o.wide=true}else o.wide=false;
  const here=((me.s%race.track)+race.track)%race.track,b=race.ring.bends.find(q=>here-q>30&&here-q<34);if(b!==undefined&&!at.off&&at.v>40)say(s,o,"fast",4,26);
  const away=wrap(Math.atan2(c.vx,c.vz)-spot(race.ring,me.s).yaw);
  if(at.v<4){o.still+=dt;if(o.still>5&&g.hero.ride===mine&&!near(c,box,14))say(s,o,"idle",4,11)}else o.still=0;
  if(at.v>7&&Math.abs(away)>2&&!o.off){o.back+=dt;if(o.back>1.6&&s.bark("take-idle-2",12))o.back=0}else o.back=0;
  chatter(s,o);
}
const lap=(n:number):Step=>({...n>1?{mark:mark(n)}:{},busy:true,todo,goal,lost:sheets[0],begin:(s,g)=>{if(s.cold||!runs.has(s)){world(s,g,n);if(n===4)s.say("take-form-3",1)}if(n===4)cue(s,"bell",{x:28,y:4,z:flag});if(n>1&&!s.cold)cue(s,"lap")},tick:(s,g,dt)=>drive(s,g,dt,n)});

// Tyres. One word, and she would like it now.
const choose=(s:Story,t:Tyre)=>{const o=run(s);o.race.me.tyre=t;o.told.add("tyre");s.town.close();s.say(`take-${t}-1`,0)};
const wall=(s:Story)=>s.town.open({title:"Pit wall",text:"Nana wants a word. One word.",rows:([["soft","Soft","Quick for two laps. Then it is ice."],["medium","Medium","Does what it says."],["hard","Hard","Slow now. Still there later."]] as [Tyre,string,string][]).map(([t,text,note])=>({text,note,act:()=>choose(s,t)}))});

// THE ENDING. Everything below here is five short films, and one short walk to get to them.
type Seven=[id:string,model:string,color:string,driver:string,who:string,kind:string,z:number,x:number];
// In the order they come off the ferry. Nico never got on it. The last one is a surprise.
const convoy:Seven[]=[["taxi","taxi","#f2b632","khan","","",-447.6,29.4],["cream","sedan","#efe4c8","gupta","","",-436,28.4],["pickup","pickup","#b3121d","otis","Otis","foodie",-426,27.4],["pink","convertible","#ff8fb0","rosa","Rosa","dancer",-416,28.6],["teal","camper","#1f9c93","hank","Hank","retiree",-405,27.4],["green","van","#3f8f4e","lulu","Lulu","surfer",-394,28.6],["blue","hatch","#2f63c8","nico","Nico","skater",-384,27.4],["prize","gold",gold,"skeet","","",-374,28.6]];
const eleven=4.92,north=Math.PI,cue=(s:Story,what:string,at:{x:number;y:number;z:number}=s.game.hero,force=1)=>s.game.emit("cue",at,force,what);
const gone=(s:Story,ids:string[])=>{const g=s.game;for(const id of ids){if(g.hero.ride===id){g.hero.ride="";g.hero.state="foot"}s.fleet.delete(id)}g.cars=g.cars.filter(c=>!ids.includes(c.id))};
const screens=(s:Story,text:string)=>{const p=s.game.sets.get("grid");if(p&&p.text!==text)p.text=text};
// Everybody rolling up the strip, nose to tail, from wherever the taxi is.
function rolling7(s:Story,z:number,n=convoy.length){
  for(const [i,[id,model,color,driver]] of convoy.entries()){if(i>=n)break;const c=s.car(id,model,28.6-(i%2)*1.5,z+i*13.5,north,color);c.driver=driver;c.vz=-eleven;c.goal={x:c.x,z:-900,v:eleven}}s.n.turn=1;
}
// And everybody stopped, each beside a car with the lights still on.
function parked7(s:Story,out=true){
  for(const [i,[id,model,color,driver,name,kind,z,x]] of convoy.entries()){
    const c=s.car(id,model,x,z,north+(i?i%2?.05:-.04:.24),color);c.driver=out?"":driver;c.mate="";if(!out||!i)continue;const side=x+1.75,at=z-1.1;
    if(name)s.extra(driver,name,kind,side,at,2.5);else if(driver==="gupta")s.put("gupta",side,at,2.5);else s.put(driver,x-.2,z-3.1,3,undefined,"lean");
  }
  if(out)s.extra("della","Della","retiree",31.3,-404.7,2.6,undefined);s.n.turn=1;
}
// The interview wall and whoever is in front of it. Two good cars are left standing where they were parked, and one of them keeps its lights on.
function floor(s:Story){
  const g=s.game;gone(s,rivals.slice(2));const [duke,vera]=rivals;const a=s.car(duke,"gold",21.4,-471,.12,gold),b=s.car(vera,"comet",21.2,-481,-.05,"#1f9c93"),m=s.car(mine,"coupe",32.6,-463.6,1.07,red);a.driver=b.driver=m.driver="";
  g.sets.get("grid")!.on=false;s.extra("host","Host","suit",39.5,-460.2,-.5);s.pose("host","reach","mic");s.extra("pip","Pip","crew",37,-458,1.9);s.pose("pip",undefined,"camera");
  s.put("nana",9.6,-450.6,1.4,undefined,"arms");s.put("invoice",36.4,-449.4,3,undefined,"write");s.pose("invoice","write","clipboard");
  s.put("vale",35.2,-446.4,-2.6);s.extra("aide","Vale's man","goon",36.2,-445.6,-2.6);s.pose("aide",undefined,"umbrella");s.put("duke",25.4,-466,1.2,undefined,"arms");
  screens(s,star(s)+"\nWHO IS THIS\nWHERE FROM\nHOW\nWHY");
}
// The crowd behind the fences: cheering, or standing very still.
const phones=(s:Story,on:Actor["state"]="still")=>{for(const a of s.fans){a.state=on;a.until=1e9}};
const calm={wet:.9,rain:.12,fog:.16};
function late(s:Story){const g=s.game;clear(g);delete s.n.blur;s.track=undefined;mission.hour=night;s.air={...calm};s.song="";s.heat=0;for(const k of ["place","lap","laps","gap","wear","rainIn"])delete s.n[k];floor(s);if(!s.fans.length)stands(s,g);phones(s);
  const p=g.sets.get("box");if(p)p.text=star(s)+"\nP "+rank(s)+"\nBREATHE";
  // Nobody else has any business on the grid tonight.
  for(const a of g.actors)if(!a.fixed&&!s.fans.includes(a)&&a.x>12&&a.x<44&&a.z>-486&&a.z<-366&&a.y<4){const [x,z]=[-30-(a.id.length%3)*2,a.z];Object.assign(a,{x,z,y:g.world.floor(x,z,3),home:{x,z}})}}
const max=(s:Story,x:number,z:number,yaw:number)=>{s.to=undefined;s.place(x,z,yaw);s.act();const h=s.game.hero;h.vx=h.vz=0};
const look=(id:string,at:string)=>(s:Story)=>{const a=s.who(id),b=at==="max"?s.game.hero:s.who(at);a.yaw+=wrap(Math.atan2(b.x-a.x,b.z-a.z)-a.yaw)*.12};
const L=(...n:number[])=>()=>n as unknown as Look;
// The same for a phone held upright, where stepping back would put the lens inside a car or a sign.
const T=(...n:number[])=>(_:Story,k:number)=>n.slice(0,7).map((v,i)=>mix(v,n[i+7],k)) as unknown as Look;
const seen=(s:Story,t:number,ids:[number,string][],now:Set<string>)=>{for(const [at,id] of ids)if(t>=at&&!now.has(id)){now.add(id);s.say(id,0)}};
// Whoever is within four metres of the player turns to him, so he waits further off when a scene is not about him.
// One face, eyes a third of the way down the picture, from `turn` round the compass and `far` metres off. `side` puts them left of the middle, or
// right, to leave room for whoever they are talking to.
const eyes:Record<string,number>={khan:1.67,vale:1.6,duke:1.63,gupta:1.24,nana:1.14,otis:1.34,lulu:1.39,rosa:1.45};
const face=(id:string,turn:number,far:number,fov:number,{side=0,push=.25,up=.05,tall=1.3}={})=>{
  const at=(s:Story,k:number,fov:number,side:number)=>{const a=id==="max"?s.game.hero:s.who(id),d=far-push*k,y=a.y+(eyes[id]??1.5),x=Math.sin(turn),z=Math.cos(turn);return [a.x+x*d,y+up,a.z+z*d,a.x+z*side,y-.25*Math.tan(fov*Math.PI/360)*d,a.z-x*side,fov] as unknown as Look};
  return {from:(s:Story)=>at(s,0,fov,side),to:(s:Story)=>at(s,1,fov,side),tall:(s:Story,k:number)=>at(s,k,fov*tall,side*.3)};
};
// Lines that come part of the way through a shot.
const later=(...ids:[number,string][]):NonNullable<Shot["tick"]>=>{let now=new Set<string>();return (s,_,t,dt)=>{if(t<=dt*1.5)now=new Set();seen(s,t,ids,now)}};

// Where he came is kept with the save, so a page that was closed after the flag opens on the same podium.
const rank=(s:Story)=>clamp(s.n.place||s.town.games.best.final||3,1,3),lanes=[30.6,27,23.4];
const finish:Shot[]=[
  // The line, from behind the fence, in slow motion, in the order they really crossed it. The lens stays with him.
  {from:s=>{const c=s.go(mine);return [38.6,2.95,-446,c.x,1.9,c.z,36]},to:s=>{const c=s.go(mine);return [38.6,2.95,-446,c.x,1.9,c.z,24]},tall:(s,k)=>{const c=s.go(mine);return [37,2.9,-448,c.x,1.9,c.z,mix(62,46,k)]},for:1.3,hand:.5,begin:(s,g)=>{
    // Whatever was on the radio, nobody is listening.
    s.hush();s.line=undefined;s.free=0;
    const first=run(s).race.order.map(q=>q.who.id).filter(id=>id!=="max"),p=rank(s);first.splice(p-1,0,"max");gone(s,first.slice(3).map(id=>"r-"+id));s.car(mine,"coupe",0,0,0,red);
    let k=0;for(const [i,id] of first.slice(0,3).entries()){const o=s.go(id==="max"?mine:"r-"+id),x=lanes[id==="max"?0:++k];g.put(o,x,-478-(i-p+1)*8.5,0);o.vz=58-i;if(id!=="max"){o.driver=id;o.goal={x,z:900,v:58-i}}}
    wheel(s);s.drive(lanes[0],-300,60);s.n.slow=.32;g.sets.get("grid")!.on=false;cue(s,"crowd");cue(s,"bell");cue(s,"hit");screens(s,"RESULT\n"+first.slice(0,3).map((id,i)=>i+1+" "+(id==="max"?s.town.name:id).toUpperCase()).join("\n"))},
    tick:(s,g,t,dt)=>{if(Math.floor(t*5)!==Math.floor((t-dt)*5))cue(s,"camera",{x:36,y:3,z:-450},.5)}},
  // His face, and where he came, in letters anybody can read.
  {...face("max",-.3,3,32,{side:-.35,push:.35,up:-.3}),for:2.8,hand:.3,lamp:mine,begin:s=>{delete s.n.slow;gone(s,rivals);s.film!.shot!.over="P"+rank(s);s.car(mine,"coupe",27.4,-440.6,-2.78,red);max(s,25,-448,-.12);phones(s,"cheer");cue(s,"crowd")},tick:(s,_,t)=>{if(t>1.5)s.act("cheer")}},
  {...face("nana",.75,3.3,28,{side:.2}),lamp:mine,begin:s=>{s.act();s.car(mine,"coupe",17.6,-445.4,-2.14,red);s.put("nana",9.6,-450.6,.75);s.say(`take-flag-${rank(s)}`)}},
  // It is over, and it is raining a little, and there is an invoice.
  {...face("invoice",-2.25,3.4,30,{side:-.5}),say:["take-bill-1"],lamp:mine,begin:s=>{s.film!.shot!.over="";late(s);s.car(mine,"coupe",30.4,-459.2,.45,red);max(s,33,-456,.3);s.put("invoice",34.2,-451.4,-2.5);s.pose("invoice",undefined,"clipboard")},
    tick:(s,_,t)=>{if(t>3.2)s.film!.shot!.over="510"}},
];
const interview=(s:Story)=>{late(s);max(s,39.2,-457.9,3)};
const live:Shot[]=[
  {from:L(35.1,2.9,-460.4,39.4,2.72,-459,36),to:L(35.7,2.85,-460.1,39.4,2.72,-459,33),tall:T(35.1,2.9,-460.4,39.3,2.4,-458.8,60,35.4,2.85,-460.3,39.3,2.4,-458.8,57),lamp:mine,hand:.25,say:["take-live-1","take-live-2"],begin:s=>{interview(s);s.put("host",39.4,-459.7,-.5);s.pose("host","reach","mic");cue(s,"crowd",undefined,.7);rolling7(s,-222)},tick:s=>{look("host","max")(s);const h=s.game.hero;h.yaw=2.75}},
  // By the elbow, gently.
  {from:L(34,2.85,-461.2,37.5,2.5,-458.7,34),to:L(34.2,2.85,-461,37.4,2.52,-458.7,31),tall:T(34,2.85,-461.2,37.4,2.45,-458.7,46,34.2,2.85,-461,37.4,2.45,-458.7,43),for:3,lamp:mine,begin:s=>{s.put("pip",36.8,-458.5,1.7);s.put("host",40.9,-458,-2.2);s.pose("host",undefined,"mic");s.stroll(37.75,-458.9);s.pose("pip",undefined,"camera")},
    tick:(s,g,t)=>{const h=g.hero,p=s.who("pip");if(t>.9){h.yaw+=wrap(-1.2-h.yaw)*.1;s.act("reach")}if(t>1.3)p.yaw+=wrap(-.12-p.yaw)*.055;if(t>2.6)s.act()}},
  // The biggest live shot in the city, and the road it is a picture of.
  {from:L(27.2,3.1,-481,27.6,5.9,-452,42),to:L(27.4,3.3,-468.5,27.8,6.5,-452,46),tall:T(25.5,3,-479,22.2,5.4,-452,46,25,3.2,-474,21.9,5.7,-452,42),for:7.2,begin:s=>{rolling7(s,-268);s.put("duke",18.6,-481,0);max(s,37.4,-457.2,-.12);s.put("pip",36.8,-456.8,-.12);s.pose("pip",undefined,"camera");phones(s,"still")},
    tick:(s,g,t,dt)=>{if(t<=dt*1.5)cue(s,"meter",s.go("taxi"));const k=clamp((t+.5)/7)**.6;screens(s,"ROAD\n"+(Math.round(k*60)/60).toFixed(3)+"\n"+(t>1.6&&g.time*1.5%1<.5?1:0));later1(s,g,t,dt)}},
  // A long way off, and in no hurry.
  {from:s=>[30.6,2.2,s.go("taxi").z-47,28.4,2,s.go("taxi").z,13],to:s=>[30.2,2.2,s.go("taxi").z-39,28.3,2.05,s.go("taxi").z,12],tall:(s,k)=>[30.4,2.2,s.go("taxi").z-46+k*8,28.6,2.1,s.go("taxi").z,17-k*2],for:5,begin:s=>rolling7(s,-300),tick:later([1.1,"take-live-4"])},
  {...face("nana",.75,3.1,26),for:2.3,lamp:mine,begin:s=>{s.put("nana",9.6,-450.6,.55);s.car(mine,"coupe",15,-446.6,-2.21,red).driver=""}},
  {...face("vale",-2.6,3.4,30,{side:-.3}),say:["take-live-5"],lamp:mine,begin:s=>{max(s,42,-462,-.8);s.car(mine,"coupe",28.8,-458.6,.91,red).driver="";s.put("vale",34.2,-454.4,-2.9);s.put("aide",35.3,-453.6,-2.9);s.pose("aide",undefined,"umbrella")}},
  // She has waited all her life for somebody to ask her that.
  {...face("pip",-2.3,2.7,30,{side:.15}),say:["take-live-6"],lamp:mine,begin:s=>{s.car(mine,"coupe",30.2,-461.8,1.14,red).driver="";s.put("pip",36.4,-459,-2,undefined,"arms")}},
];
const later1=later([3.6,"take-live-3"]);
// Where the reading is done: in his own headlights.
const K={x:31.6,z:-453.4},reading=(s:Story)=>{late(s);parked7(s);s.go("taxi").driver="";s.put("khan",K.x,K.z,.75);s.put("vale",33.4,-452,-2.3);s.put("aide",34.5,-451.3,-2.3);s.pose("aide",undefined,"umbrella");s.put("invoice",35.9,-453.6,-.8);s.pose("invoice",undefined,"clipboard");s.put("gupta",30.9,-450.6,2.6);
  s.put("host",33.7,-455.6,-.75);s.pose("host","reach","mic");s.put("pip",29.4,-457.6,.45);s.pose("pip",undefined,"camera");max(s,41,-460.6,-.9);screens(s,"ROAD\n1.000\n0")};
// Through his own eyes, at the page Vale is holding out. `blur` is how much of it he can make out without glasses. See pages.ts.
const sight=(s:Story,fov:number)=>{const a=s.who("khan"),b=s.who("vale");return [a.x+Math.sin(a.yaw)*.2,a.y+1.66,a.z+Math.cos(a.yaw)*.2,b.x+Math.sin(b.yaw)*.38,b.y+1.29,b.z+Math.cos(b.yaw)*.38,fov] as unknown as Look};
const page:Shot={from:s=>sight(s,15),to:s=>sight(s,13.5),tall:(s,k)=>sight(s,21-k*1.5),lamp:"taxi"};
const read:Shot[]=[
  // It stops across the grid, a little crooked.
  {from:L(35.6,1.95,-459.4,28.6,2,-440,40),to:L(35.2,1.95,-458.6,29.6,2.1,-448,40),for:4.9,begin:s=>{late(s);rolling7(s,-432);max(s,37.6,-457.6,-.6);s.put("host",38.6,-458.6,-.6);s.put("pip",36.6,-457,-.6);s.pose("pip",undefined,"camera");screens(s,"ROAD\n0.800\n1")},
    tick:s=>{const [id,,,,,,z,x]=convoy[0],c=s.go(id),d=c.z-z;c.goal={x:d<11?x+2.4:x,z:c.z-9,v:d<.4?0:Math.min(eleven,.7+d*.55)};if(d<.4)c.vz*=.8;for(const [i,o] of convoy.entries())if(i){const q=s.go(o[0]),l=q.z-o[6]-6;q.goal={x:o[7],z:q.z-9,v:l<.4?0:Math.min(eleven,.6+l*.5)}}}},
  {from:L(34.7,2.75,-455.6,32.5,2.5,-452.7,40),to:L(34.5,2.75,-455.3,32.5,2.52,-452.7,37),tall:T(35.6,2.8,-456.7,32.5,2.3,-452.7,66,35.5,2.8,-456.6,32.5,2.3,-452.7,64),for:2.4,lamp:"taxi",begin:s=>{reading(s);s.put("host",37,-458.4,-.8);s.put("invoice",37.4,-453.4,-1.2);s.pose("vale","reach","pen")}},
  // Over the old man's shoulder: the page, with the line for his name on it.
  {...face("vale",-2.3,2.3,34,{side:-.1,push:.2}),say:["take-read-1"],lamp:mine,begin:s=>{s.car(mine,"coupe",28.6,-458.4,.6,red);s.put("pip",28,-452,1.2);s.pose("vale",undefined,"statement")}},
  // He looks at it for a long time.
  {...face("khan",.74,3.2,24,{push:.4}),for:2.4,lamp:mine,begin:s=>{s.car(mine,"coupe",33.4,-446.8,-2.87,red);s.pose("khan");s.who("khan").yaw=.95;s.put("vale",34.1,-451.6,-2.3)},tick:look("khan","vale")},
  // What he sees: a page, and no words on it.
  {...page,for:1.9,begin:s=>{s.n.blur=3;s.put("vale",33.4,-452,-2.3);s.pose("vale",undefined,"statement")}},
  // Two hands and a pair of glasses.
  {from:L(34.7,2.7,-452.3,31.35,2.46,-452.9,37),to:L(34.5,2.72,-452.4,31.4,2.46,-452.95,33),tall:T(34.7,2.7,-452.3,31.35,2.45,-452.85,66,34.5,2.75,-452.4,31.4,2.5,-452.95,60),for:2.6,say:["take-read-2"],lamp:mine,begin:s=>{s.pose("vale");s.car(mine,"coupe",36.8,-449.9,-2.08,red);s.put("vale",35.2,-451,-2);s.put("aide",36.3,-450.4,-2);s.pose("aide",undefined,"umbrella");s.put("host",35.4,-456.6,-.8);s.pose("host",undefined,"mic");s.put("khan",K.x,K.z,-.4);s.put("pip",27.6,-455.4,.9);s.put("gupta",31.15,-452.35,2.74);s.pose("gupta","reach","glasses")},
    tick:(s,_,t,dt)=>{if(t>=1.7&&t-dt<1.7)s.pose("khan","reach")}},
  // The smallest thing in the whole story, as big as the screen.
  {from:L(32.02,2.36,-453.22,31.43,2.14,-452.92,27),to:L(31.95,2.33,-453.2,31.43,2.15,-452.92,23),tall:T(32.02,2.32,-453.24,31.4,2.15,-452.94,40,31.95,2.3,-453.2,31.4,2.16,-452.94,35),for:1.9,lamp:mine,begin:s=>s.pose("khan")},
  // From her hand to his, and up.
  {from:L(33.9,2.8,-452.3,31.35,2.62,-452.95,38),to:L(33.7,2.8,-452.35,31.4,2.66,-452.98,34),tall:T(34.4,2.75,-452.35,31.35,2.4,-452.95,60,34.2,2.75,-452.4,31.35,2.45,-452.95,56),for:2.3,lamp:mine,begin:s=>s.pose("khan","reach"),tick:(s,_,t,dt)=>{if(t>=.6&&t-dt<.6){s.pose("gupta");s.pose("khan","reach","glasses")}if(t>=1.1&&t-dt<1.1)s.pose("khan",undefined,"glasses")}},
  // And there they are, on his nose, with the lights of the taxi in them. A man reading in a language he was too proud to say he did not have.
  {...face("khan",2.5,2.3,17,{push:.3}),for:2.2,lamp:"nine",begin:s=>{s.car(mine,"coupe",34.8,-459.6,-.5,red);s.put("khan",K.x,K.z,2.35);s.pose("khan","reach","statement");s.put("gupta",30.5,-452.3,1.9);s.pose("gupta")}},
  // The same page. This time there are words on it.
  {...page,for:2.8,begin:s=>{s.put("khan",K.x,K.z,.95);s.put("vale",33.4,-452,-2.3);s.pose("vale",undefined,"statement");s.put("aide",34.5,-451.3,-2.3);s.pose("aide",undefined,"umbrella");s.put("gupta",30.2,-453.6,1)},tick:(s,_,t)=>{s.n.blur=Math.max(0,3-Math.floor(clamp((t-.8)*8,0,3)))}},
  // Everybody can read along.
  {...face("khan",2.2,2.7,29,{push:.3}),say:["take-read-3"],lamp:"nine",begin:s=>{delete s.n.blur;s.put("vale",35.2,-451,-2);s.put("aide",36.3,-450.4,-2);s.pose("aide",undefined,"umbrella");s.put("khan",K.x,K.z,2.35);s.pose("khan","read","statement");s.put("gupta",30.5,-452.3,1.9)}},
  // And there they are.
  {from:L(36,3.3,-456.6,29.4,2.3,-437,42),to:L(35.6,3.3,-455.7,29.2,2.35,-437,37),tall:T(35.8,3.3,-457,28.6,2.2,-440,58,35.6,3.3,-456.6,28.5,2.25,-440,54),for:3.9,begin:s=>{s.put("khan",33,-452.4,-.2);s.put("gupta",31.6,-451.6,.1);s.put("vale",39,-451,-1);s.put("aide",40,-450.3,-1.3);s.pose("aide",undefined,"umbrella");s.put("host",39.6,-456.4,-.5);s.pose("host","reach","mic")},tick:later([.7,"take-read-4"])},
  {...face("khan",2.5,2.7,26,{push:.4}),say:["take-read-5"],lamp:"nine",begin:s=>{s.car(mine,"coupe",34.8,-459.6,-.5,red);s.put("khan",K.x,K.z,2.5);s.pose("khan",undefined,"statement")}},
  {...face("invoice",-1.35,2.9,30,{side:-.35,tall:1.65}),say:["take-read-6"],lamp:mine,begin:s=>{s.car(mine,"coupe",30.6,-449.3,2.2,red);s.put("vale",34.4,-451.9,2.6);s.put("aide",35.5,-451,2.6);s.pose("aide",undefined,"umbrella");s.put("invoice",35.9,-453.8,-.8);s.pose("invoice",undefined,"clipboard")},tick:look("vale","invoice")},
];
const W={x:31.05,z:-448.6},leaning=(s:Story)=>{reading(s);s.put("vale",37.4,-455.8,-1);s.put("aide",38.5,-455.3,-1);s.pose("aide",undefined,"umbrella");s.put("khan",W.x,W.z,-1.35);s.pose("khan","reach");s.put("gupta",30.2,-452.6,-.2);s.put("pip",34.8,-451.4,-1);s.pose("pip",undefined,"camera");screens(s,fare)};
// The hero's headlights, on the man at the taxi.
const at7=(s:Story)=>{s.car(mine,"coupe",32.2,-459.4,-.106,red).driver=""};
// What it has cost so far. It has been running since the first film, and it is a little more than it was under the sheet.
const fare="METER\n48219.60";
const meter:Shot[]=[
  // The paper goes back to its owner, as empty as it came.
  {from:L(34.7,2.75,-455.5,32.5,2.55,-452.7,35),to:L(34.6,2.75,-455.4,32.5,2.55,-452.7,33),tall:T(35.6,2.8,-456.7,32.5,2.3,-452.7,64,35.5,2.8,-456.6,32.5,2.3,-452.7,62),for:2.2,lamp:mine,begin:s=>{reading(s);s.car(mine,"coupe",37.6,-461.4,-.53,red).driver="";s.put("host",41,-458,-.8);s.pose("khan","reach","statement");s.pose("vale")},tick:(s,_,t)=>{if(t>1.1){s.pose("khan");s.pose("vale",undefined,"statement")}}},
  // Past every camera.
  {from:L(34.6,2.6,-445.6,31.6,2.5,-452.6,40),to:L(34.4,2.6,-445.9,31.2,2.5,-449,36),tall:(s,k)=>{const a=s.who("khan");return [35,2.7,-444.6,a.x,2.35,a.z,mix(44,58,k)]},for:4,begin:s=>{s.put("khan",32.2,-454.2,0);s.walk("khan",W.x+.5,W.z,1.45);s.put("vale",34.9,-453.6,-.6);s.put("aide",36,-452.9,-.6);s.pose("aide",undefined,"umbrella")},tick:s=>{const p=s.who("pip"),k=s.who("khan");p.yaw+=wrap(Math.atan2(k.x-p.x,k.z-p.z)-p.yaw)*.1;}},
  // What the clicking was.
  {from:L(33.1,2.8,-452.6,30.9,2.5,-448.4,30),to:L(32.9,2.78,-452.4,30.92,2.55,-448.45,26),for:2.6,lamp:mine,begin:s=>{leaning(s);at7(s)}},
  // On every screen in the city, and then on none of them. Click.
  {from:L(29.4,2.9,-465.5,33.4,8,-452,38),to:L(29.6,2.9,-464.9,33.5,8.1,-452,37),for:4,begin:s=>{leaning(s);s.car(mine,"coupe",22,-478,.1,red).driver=""},tick:(s,_,t,dt)=>{if(t>=1.8&&t-dt<1.8){cue(s,"switch",s.go("taxi"));cue(s,"meter:off");cue(s,"hush");screens(s,"MUTE\n0")}if(t>=2)s.n.silent=1}},
  // It is the first real silence there has been: no music, and hardly any street. A while before he speaks, and three seconds after.
  {from:L(32.7,2.78,-452.4,30.9,2.6,-448.5,26),to:L(32.4,2.76,-452,30.95,2.64,-448.5,20),for:7.4,lamp:mine,begin:s=>{leaning(s);at7(s);screens(s,"MUTE\n0")},tick:(s,_,t,dt)=>{
    if(t>.4&&t<.5)s.pose("khan","listen");if(t>.5)s.who("khan").yaw+=wrap(-2.75-s.who("khan").yaw)*.03;if(t>=2.4&&t-dt<2.4)s.say("take-meter-1",0)}},
];
const portrait=(id:string,text:string,i:number,extra:Partial<Shot>={}):Shot=>{const [,,,,,,z,x]=convoy[i];return {...face(id,i%2?2.35:2.75,i%2?3.1:3.5,28,{side:-.3}),say:[text],lamp:"nine",begin:s=>{owners0(s);const c=s.car(mine,"coupe",x+4.4,z-8.6,-.38,red);c.driver="";const a=s.who(id);a.yaw=2.62},...extra}};
const owners0=(s:Story)=>{late(s);delete s.n.silent;parked7(s);s.song="home";s.go("taxi").driver="";s.put("khan",31.4,-449,2.4);s.put("vale",38.4,-456.6,-1);s.put("aide",39.4,-455.8,-1);s.pose("aide",undefined,"umbrella");s.put("invoice",36.4,-452.4,-.6);s.pose("invoice","write","clipboard");s.put("duke",31,-380,.4);screens(s,"THEM\nOTIS\nROSA\nLULU\nNICO\nHANK, DELLA");max(s,37.4,-457.6,-.5)};
const owners:Shot[]=[
  // The camera swings back to him, of course.
  {...face("khan",2.55,3.3,28),say:["take-owners-1"],lamp:mine,hand:.6,begin:s=>{owners0(s);s.car(mine,"coupe",36.6,-456.6,-.62,red).driver=""},tick:(s,_,t)=>{if(t>.5)s.pose("khan","reach")}},
  {from:L(33.1,2.85,-451.5,31.4,2.6,-449,28),to:L(33.4,2.9,-450,28.4,2.2,-424,40),tall:T(33.1,2.85,-451.5,31.4,2.6,-449,40,33.4,2.9,-450,29,2,-424,52),for:1.7,hand:.6},
  portrait("otis","take-owners-2",2),portrait("rosa","take-owners-3",3),portrait("lulu","take-owners-4",5),portrait("nico","take-owners-5",6),
  portrait("hank","take-owners-6",4,face("hank",2.5,4.1,30,{side:.55})),
  portrait("gupta","take-owners-7",1),
  // Twice round it, in his helmet.
  {from:L(33.6,2.75,-383.6,27.4,2.1,-375,38),to:L(31.6,2.75,-381.8,26.4,2.35,-375,30),tall:T(33.2,2.75,-383.2,27.2,2.1,-375,62,31.2,2.75,-381.6,26.2,2.2,-375,50),say:["take-owners-8"],lamp:mine,begin:s=>{owners0(s);s.car(rivals[0],"gold",23.2,-374.6,north+.1,gold).driver="";s.car(mine,"coupe",33.6,-385.5,-.42,red).driver="";s.put("skeet",32.4,-372.6,-2.6,undefined,"arms");s.put("duke",25.4,-372,2.6)},tick:(s,_,t)=>{const a=Math.max(.35,3.1-t*.9),p={x:28.6-Math.cos(a)*3.1,z:-374.2-Math.sin(a)*3.9};if(t<3)s.walk("duke",p.x,p.z,2.9);else if(s.who("duke").state!=="still"){const d=s.who("duke");s.put("duke",d.x,d.z,d.yaw,undefined,"shrug")}else s.who("duke").yaw+=wrap(2.5-s.who("duke").yaw)*.08}},
];
const home0=(s:Story)=>{owners0(s);s.put("vale",34.2,-453,-2.6);s.put("aide",35.3,-452.5,-2.4);s.pose("aide",undefined,"umbrella");s.extra("sandy","Officer Sandy","cop",32.6,-454.6,.9);s.pose("sandy","write","pen");s.put("gupta",31.2,-451.2,2.2);s.put("khan",31.9,-449.9,2.5);s.put("invoice",36.4,-455.4,-1);s.pose("invoice",undefined,"clipboard");screens(s,"PORT 510\nTAXI\nTAXI\nTAXI")};
const cab=(s:Story)=>{home0(s);for(const id of ["vale","aide"])s.put(id,id==="vale"?33:34,-360,0);s.put("sandy",32.4,-366,0);const c=s.go("taxi");c.driver="khan";c.mate="max";max(s,60,-505,0);s.put("gupta",30.15,-437.1,2.6);s.act()};
const off=(s:Story,t:number)=>{for(const [i,o] of convoy.entries()){const c=s.go(o[0]);c.goal={x:28,z:c.z-12,v:i<7&&t>.3+i*.45?eleven:0}}};
// The camera follows it for a while, and then lets it go. The taxi keeps a little out of the line, so it is in sight to the last.
const lane=25.8,tail=(k:number)=>-389+(1-(1-k)**2)*11;
const home:Shot[]=[
  {from:L(35.9,2.9,-457.4,33.1,2.6,-453.3,38),to:L(35.6,2.9,-457,33.1,2.6,-453.3,35),say:["take-home-1","take-home-2","take-home-3"],lamp:"taxi",begin:home0,tick:s=>{const l=s.line?.id;look("sandy","vale")(s);if(l==="take-home-3")look("vale","gupta")(s);else look("vale","sandy")(s)}},
  // Nobody moves. He gets smaller.
  {from:L(34.6,3.3,-459,32.6,2.2,-425,38),to:L(34.4,3.9,-459.6,32.2,2.4,-425,34),tall:T(34,3.1,-457.2,32.6,2.3,-425,56,33.8,3.4,-457.8,32.4,2.3,-425,40),for:7.4,begin:s=>{s.pose("aide");s.put("aide",36.2,-452,0);s.put("vale",33.6,-451.6,0);s.pose("vale",undefined,"umbrella");s.walk("vale",33.4,-380,1.55);s.put("gupta",30.6,-451.4,.4);s.put("khan",29.6,-452.4,.3);s.put("sandy",32.8,-455,.1)},
    tick:(s,_,t,dt)=>{if(t>2.6&&t-dt<=2.6)s.walk("sandy",33,-383,1.55)}},
  {from:L(28.55,2.72,-452,29.3,2.36,-447.9,32),to:L(28.6,2.7,-451.7,29.3,2.36,-447.9,28),lamp:mine,say:["take-home-4","take-home-5","take-home-6","take-home-7"],begin:s=>{cab(s);s.car(mine,"coupe",31.8,-458.6,-.2,red).driver=""}},
  // Eleven miles an hour, indicator on, and six cars waiting politely behind.
  {from:L(31.6,2.3,-463,28.6,2.2,-450,42),to:L(32.4,2.5,-464,28.4,2.2,-452,38),tall:T(31.6,2.3,-463,28.6,2.6,-450,62,32.4,2.5,-464,28.4,2.4,-452,60),for:3.2,begin:s=>{cab(s);s.car(mine,"coupe",20.8,-461,.1,red).driver="";for(const [id,,,driver] of convoy)s.go(id).driver=driver;s.go("taxi").mate="max";for(const id of ["otis","rosa","lulu","nico","hank","della"])s.put(id,60,-500,0);s.put("gupta",61,-500,0);s.put("khan",62,-500,0);s.put("skeet",63,-500,0);phones(s,"cheer");cue(s,"crowd",undefined,.8)},
    tick:(s,_,t)=>off(s,t)},
  // Low down the wet strip, all the way home. They go by the lens one at a time and fall in behind him, until there is nothing left but tail lights.
  {from:s=>[28.6,1.75,tail(0),25.6,1.95,s.go("taxi").z,40],to:s=>[28.4,2.15,tail(1),25.2,2.1,s.go("taxi").z,24],tall:(s,k)=>[28.2,1.9,tail(k),mix(25.3,21.8,k),1.9,s.go("taxi").z,mix(54,36,k)],for:11,fade:"out",begin:s=>{s.put("duke",64,-500,0);s.put("aide",65,-500,0);
    for(const [i,[id,model,color,driver]] of convoy.entries()){const c=s.car(id,model,i?23:lane,-382-i*8,0,color);c.driver=driver;c.vz=eleven}s.go("taxi").mate="max";
    // And somebody who has to walk.
    s.put("vale",34,-361,0);s.pose("vale",undefined,"umbrella");s.walk("vale",34,-280,1.5);s.put("sandy",35.2,-363,0);s.walk("sandy",35.2,-280,1.5)},
    tick:s=>{for(const [i,[id]] of convoy.entries()){const c=s.go(id);c.goal={x:id==="taxi"?lane:23,z:c.z+12,v:eleven*(1+i*.028)}}}},
];
// Whatever is left of the night goes home, and the road opens again.
function after(s:Story,g:Game){gone(s,[mine,...rivals,...convoy.map(c=>c[0])]);delete s.n.turn;delete s.n.slow;cue(s,"meter:off");s.song="";max(s,31,-452,-1.9);for(const id of [...s.extras]){g.actors=g.actors.filter(a=>a.id!==id);s.extras.delete(id)}reopen(g);runs.delete(s);for(const [id,[,,x,z,yaw]] of Object.entries(lead))s.put(id,x,z,yaw)}
// Before the lights. The villain wishes everybody well, and the favourite is being photographed.
const paddock=(s:Story)=>{s.go(mine).driver="";s.game.hero.ride="";s.game.hero.state="foot";s.game.put(s.go(mine),39,-448.5,-2.8);s.go(rivals[0]).driver="";s.put("duke",34.2,-460.2,.72,undefined,"lean")};
const opening:Shot[]=[
  // Down the strip and under the city's own arch, so nothing stands in front of the name.
  {from:L(28,33,-560,28,3,-452,46),to:L(28,3.6,-475,28,6.2,-452,56),for:4.6,say:["take-grid-1"],begin:(s,g)=>{world(s,g,1);wheel(s);cue(s,"crowd");screens(s,"PORT 510\nGRAND PRIX\nTONIGHT")}},
  // This is what the photographer sees.
  {...face("duke",1.65,3.6,36,{side:.35}),say:["take-grid-2"],lamp:mine,hand:.5,begin:s=>{paddock(s);max(s,37.2,-464.4,-.6);s.act(undefined,"form");s.stroll(35.1,-461.7)},tick:(s,g,t,dt)=>{if(Math.floor(t*1.6)!==Math.floor((t-dt)*1.6))cue(s,"camera",{x:36.6,y:3,z:-457},.7);if(t>1.2)look("duke","max")(s)}},
  // The front of the page, over the shoulder of somebody who will not look at it.
  {...face("max",-.3,2.8,32,{side:.1}),say:["take-grid-3"],lamp:mine,begin:s=>{paddock(s);max(s,35.7,-462,-.72);s.act(undefined,"form");s.who("duke").yaw=2.4;s.pose("duke")}},
  {...face("duke",1.95,2.9,28),say:["take-grid-4"],lamp:mine,begin:s=>{paddock(s);max(s,35.7,-462.2,-.72);s.act(undefined,"form");s.who("duke").yaw=2.2;s.pose("duke","arms")},tick:s=>{const d=s.who("duke");d.yaw+=wrap(1.6-d.yaw)*.05}},
  {from:L(28,2.6,-479,28,5.9,-455,40),to:L(28,2.7,-476,28,6.1,-455,36),say:["take-grid-5"],begin:(s,g)=>{world(s,g,1);wheel(s);screens(s,"DESK\n0")}},
];
// Nobody who has won it is asked to win it again, or to walk there again: every film of the ending can start from nothing.
const stage:[number,number,number]=[39.2,-457.9,3];
export const mission:Mission={id:"take",title:"One More Take",hour:19.3,pay:0,call:"Get to the starting grid",at:[24,flag-20,0],song:"final",end:"quiet",air:{wet:0,fog:.06},leave:reopen,
  dress:s=>{s.build("grid");s.build("box")},
  steps:[
    {film:opening,end:(s,g)=>{s.put("duke",0,-520,0);world(s,g,1);wheel(s)}},
    {mark:mark(1),busy:true,todo:"Choose your tires",begin:(s,g)=>{if(s.cold||!runs.has(s))world(s,g,1);const o=run(s);o.told.delete("tyre")},
      tick:(s,g,dt)=>{const o=run(s),c=s.go(mine);c.vx=c.vz=0;post(s,o);field1(s,g,o,dt);Object.assign(s.n,{place:o.race.place,lap:1,laps,gap:0,wear:0});if(o.told.has("tyre"))return s.quiet;if(!s.town.menu&&s.time>.2)wall(s)}},
    lap(1),lap(2),lap(3),lap(4),
    {film:finish,end:s=>{delete s.n.slow;late(s)}},
    // Nothing can be lost from here on. Somewhere up the road there is a small, patient click.
    {mark:[31,-450.5,2.5],busy:true,todo:"Walk to the microphone",begin:s=>{late(s);s.go(mine).yaw=.42;max(s,31,-450.5,2.5);rolling7(s,-150)},
      goal:()=>({x:38.3,z:-458}),tick:(s,g)=>{const c=s.go("taxi");if(c.z<-205)rolling7(s,-150);if(s.time<.1)cue(s,"meter",c);look("host","max")(s);return !g.riding&&near(g.hero,{x:38.6,z:-458.2},2.4)},spots:offer({x:39.5,z:-460.2},"Take the microphone",()=>{},3)},
    ...[live,read,meter,owners].map(film=>({mark:stage,film})),{mark:stage,film:home,end:after},
  ]};

import type { Shot } from "../film.ts";
import type { Game,Vehicle } from "../game.ts";
import { specs,speed } from "../ride.ts";
import { clamp,mix,wrap } from "../spatial.ts";
import type { Mission,Place,Step,Story } from "../story.ts";
import type { Spot } from "../town.ts";
import { crowd,gap,near } from "./kit.ts";
import { enter,field,find,flag,hold,line,me as him,pace,Race,ring,spot,wears,type Racer,type Tyre } from "./race.ts";

// The night the whole city watches a race, and then something better. The race itself is in race.ts. This moves the cars, talks on the radio,
// brings the rain and shows the ending.
const laps=4,mine="nine",box={x:7.5,z:-454},red="#c4161c",south=0,rivals=field.map(w=>"r-"+w.id);
type Run={race:Race;state:"hold"|"lights"|"go";clock:number;rain:number;pit:number;pitted:number;place:number;seen:number;stood:number;off:number;still:number;back:number;foot:number;quick:number;told:Set<string>;turn:Record<string,number>;fresh:number;screen:string;over:boolean;best:number;wide:boolean;out:boolean;first:boolean};
const runs=new WeakMap<Story,Run>(),civil=new WeakMap<Game,Vehicle[]>();
const run=(s:Story)=>runs.get(s)!;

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
  const race=new Race(r,laps,me,cars,g.rng);race.ease=Math.min(.06,(s.takes-1)*.018);
  const o:Run={race,state:lap===1?"hold":"go",clock:0,rain:lap<3?0:99,pit:0,pitted:lap-2>0?lap-2:0,place:race.place,seen:race.place,stood:0,off:0,still:0,back:0,foot:0,quick:0,told:new Set(),turn:{},fresh:lap===1?0:46,screen:"",over:false,best:9,wide:false,out:false,first:true};
  // What has been said on the radio by then has been said.
  for(const [id,far] of radio)if(far<lap-1)o.told.add(id);if(lap>2)o.told.add("call");if(lap>3)o.told.add("form");
  if(lap>1){race.go=true;race.time=30;race.tempo=.84}
  runs.set(s,o);if(lap>1)weather(s,o,0,true);return o;
}
// Everything the race needs, from nothing.
function world(s:Story,g:Game,lap:number){
  clear(g);const r=ring(g.plan);s.track=r.x.map((x,i)=>[x,r.z[i]]);s.track.push(s.track[0]);
  const o=field0(s,g,lap),[x,z,yaw]=mark(lap);
  // Whatever he came in waits round the back.
  if(g.riding&&g.hero.ride!==mine){const c=g.riding;c.driver="";g.hero.ride="";g.hero.state="foot";g.put(c,-4,-494,1.57)}
  s.car(mine,"coupe",x,z,yaw,red);
  o.race.cars.forEach((c,i)=>{const p=spot(r,c.s,c.o),v=s.car(rivals[i],c.who.model,p.x,p.z,p.yaw,c.who.color);v.driver=c.who.id;if(lap>3&&!i)shine(v);if(lap>1){v.vx=Math.sin(p.yaw)*44;v.vz=Math.cos(p.yaw)*44}});
  pits(s,g);stands(s,g);return o;
}
const shine=(c:Vehicle)=>{c.model="racer";c.color="#ff3d8b"};
function pits(s:Story,g:Game){
  const p=s.build("box");p.text="MAX\nSTAY\nOUT";s.put("nana",9.6,-450.6,-2.2,undefined,"arms");
  s.extra("mechanic1","Bruno","surfer",3.6,-456.6,1.6);s.extra("mechanic2","Tito","skater",3.6,-451.6,1.6);
  // The weather station.
  s.put("invoice",4,463,.6,g.world.floor(4,463,99,0));s.pose("invoice","look","umbrella");
}
const stand=(x:number,z0:number,z1:number,yaw:number)=>Array.from({length:Math.floor((z1-z0)/3)},(_,i)=>({x:x+(i%2)*.9,z:z0+i*3,yaw}));
const stands=(s:Story,g:Game)=>crowd(s,[...stand(39.6,-448,-430,-1.57),...stand(15.4,-448,-436,1.57),...stand(40.6,-476,-463,-1.57),...stand(41,-420,-390,-1.57),...stand(40,-240,-222,-1.57)],"cheer",g.small?60:40);

// Rain is on its way when he is well into the second lap. It is there by the end of it, and going again on the last.
function weather(s:Story,o:Run,dt:number,now=false){
  const {race}=o,far=race.far;if(far>1.5&&!o.rain)o.rain=.01;if(o.rain&&o.rain<99)o.rain+=dt;
  const fall=far>=2.9?Math.max(0,1-(far-2.9)/.25):clamp((o.rain-21)/7),want=far>=2.95?clamp(1-(far-2.95)/.5,.08):clamp((o.rain-21)/11);
  race.wet=now?want:race.wet+clamp(want-race.wet,-dt*.05,dt*.12);race.drying=far>2.75;
  s.air={wet:Math.max(.06,race.wet),rain:fall,fog:.06+race.wet*.16};s.n.rainIn=o.rain&&o.rain<21?21-o.rain:far<1.5?0:0;if(!o.rain||far>2.6)delete s.n.rainIn;
}

// Nana's voice. Somebody is always ready to say something, and nobody talks over anybody.
const say=(s:Story,o:Run,set:string,n:number,every=9)=>{const i=o.turn[set]??0;if((o.turn[set+"@"]??-99)>s.game.time-every||!s.quiet)return false;if(!s.bark("take-"+set+"-"+(i%n+1),20))return false;o.turn[set]=i+1;o.turn[set+"@"]=s.game.time;return true};
// The other film. Each line waits for its place in the race, and for a quiet moment.
const radio:[string,number,number?][]=[["ferry-1",.3],["ferry-2",.5],["ferry-3",.72],["ferry-4",1.16],["ferry-5",1.34],["ferry-6",2.24],["ferry-7",2.42],["ferry-8",2.42],["ferry-9",2.42],["ferry-10",3.2]];
function chatter(s:Story,o:Run){
  const far=o.race.far,next=radio.find(([id])=>!o.told.has(id));if(!next||far<next[1]||o.race.me.done||o.pit)return;
  // Nothing about a ferry while the rain is being decided.
  if(!s.quiet||s.game.time<s.free+(next[0]==="ferry-8"||next[0]==="ferry-9"?.1:1.2)||o.rain>0&&o.rain<24&&far<2)return;
  o.told.add(next[0]);s.say("take-"+next[0],0);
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
  if(!o.pit){if(inside&&speed(c)<3.6&&!o.out&&g.hero.ride===mine){o.pit=.001;s.song="";s.heat=0;s.hush();g.emit("shut",c,1,"pit");for(const [id,z] of [["mechanic1",-1.35],["mechanic2",1.35]] as const){s.walk(id,c.x-2.1,c.z+z,5)}}else if(!inside&&!near(c,box,9))o.out=false;return}
  o.pit+=dt;c.vx=c.vz=0;c.spin=0;
  for(const id of ["mechanic1","mechanic2"]){const a=s.who(id);if(o.pit>.45&&a.clip!=="kneel"&&o.pit<2.1)Object.assign(a,{state:"still",goal:undefined,clip:"kneel",hold:"wrench",yaw:1.57})}
  if(p)p.text=o.pit<.7?"MAX\nSTOP\nHERE":o.pit<2.1?"MAX\n"+o.pit.toFixed(1)+"\nBREATHE":"MAX\nGO\nGO GO";
  if(o.pit<2.1)return;
  // Early, in time, or a lap late.
  const late=me.tyre!=="wet"&&wet>.4,dry=o.race.drying;me.tyre=fit(o);me.wear=0;o.pitted++;o.fresh=g.time;o.pit=0;o.out=true;o.told.add(dry?"form":"call");s.song="final";g.emit("door",c,1,"pit");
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
      const a=Math.atan2(to.x-c.x,to.z-c.z),turn=wrap(a-c.yaw),k=Math.min(1,dt*2.6),up=Math.min(w,q.v+(q.v<30?26:15)*dt*6);
      if(Math.abs(turn)<1.1&&w>1){c.yaw+=turn*Math.min(1,dt*5);c.vx+=(Math.sin(c.yaw)*up-c.vx)*k;c.vz+=(Math.cos(c.yaw)*up-c.vz)*k}else if(w<=1){c.vx*=1-k*2;c.vz*=1-k*2}
      if(q.halt>0){c.vx=c.vz=0;const n=spot(r,q.s,8.2);c.yaw+=wrap(n.yaw-c.yaw)*k}
    }
    // Stuck somewhere, or in the sea, he is put back as soon as nobody is looking.
    const lost=p.d>18||c.sunk||q.want>12&&q.v<3;q.until=q.until||0;c.fuse=0;c.honk=lost?c.honk+dt:0;
    if(c.honk>1.2&&(g.flow.hidden(c.x,c.z,60,12)||c.honk>6)){const n=spot(r,q.s,line(r,q.s));g.put(c,n.x,n.z,n.yaw,g.world.floor(n.x,n.z,4)).driver=q.who.id;c.vx=Math.sin(n.yaw)*24;c.vz=Math.cos(n.yaw)*24}
    // His final form.
    if(q.who.ham&&q.stops>1&&c.model!=="racer"){shine(c);g.emit("boost",c,1,"racer")}
  });
}
const post=(s:Story,o:Run)=>{const {race}=o,g=s.game,p=g.sets.get("grid"),l=race.order,t=["LAP "+race.lap+" OF "+laps,...l.slice(0,5).map((q,i)=>i+1+" "+(q===race.me?s.town.name.toUpperCase():q.who.name))].join("\n");if(p&&p.text!==t)p.text=t};
const boxed=(o:Run)=>{const {me,wet}=o.race,far=o.race.far;return me.tyre!=="wet"&&!o.race.drying&&(o.rain>4||wet>.2)||far>2.7&&far<3.03&&me.tyre==="wet"};
// Where the road goes next, or the way into the pits when it is time to decide.
function goal(s:Story):Place|undefined{
  const o=run(s),g=s.game,c=s.go(mine);if(!o||!c)return;if(g.hero.ride!==mine)return {x:c.x,z:c.z};const {me,ring:r}=o.race,left=r.total-((me.s%r.total)+r.total)%r.total;
  if(boxed(o)&&(left<340||left>r.total-12&&gap(c,box)<14))return box;
  const p=spot(r,Math.ceil((me.s+130)/60)*60);return {x:p.x,z:p.z};
}
const todo=(s:Story)=>{const o=run(s),g=s.game;if(!o)return "";if(g.hero.ride!==mine)return "Get back in";if(o.state==="hold")return "Wait for green";if(o.off>1.5)return "Get back on the circuit";if(o.pit)return "Hold it there";
  if(boxed(o))return o.race.far>2.7?"New tires, or nurse these":"Pit before the rain";return "Finish in the top three"};

function drive(s:Story,g:Game,dt:number,lap:number):boolean|"fail"|void{
  const o=run(s),{race}=o,{me}=race,c=s.go(mine),r=race.ring;s.time;
  if(o.first){o.first=false;if(lap>1&&s.time<.1&&speed(c)<5){c.vx=Math.sin(c.yaw)*42;c.vz=Math.cos(c.yaw)*42}}
  // Five red lights, and then none.
  const gate=g.sets.get("grid")!;
  if(o.state==="hold"){
    // Holding the car on the clutch. Going early only spins the wheels.
    const gas=speed(c)>.05;c.vx=c.vz=0;c.spin=0;if(g.hero.ride===mine)o.clock+=dt;if(!gas)o.quick=o.clock;gate.on=true;s.move("grid",{t:clamp((o.clock-.8)/3.4)});if(s.time<dt*1.5){s.hush();s.say("take-start-1",.4)}
    if(o.clock>4.9){o.state="go";race.go=true;o.clock=0;gate.on=false;g.emit("start",c,1,"race");if(!gas)o.quick=-1;else if(o.quick>4.6)o.quick=-1;else o.quick=9}
  }else if(o.clock<3){o.clock+=dt;if(o.quick<0&&o.clock<.45&&speed(c)>.4){o.quick=0;c.turbo=.9;g.emit("boost",c,.8,c.model)}}
  weather(s,o,dt);stop(s,g,o,c,dt);field1(s,g,o,dt);
  if(g.hero.ride===mine&&o.state==="go"&&!o.pit)feel(c,o,dt);
  // Where he is, by the road and not by a short cut.
  const base=((me.s%r.total)+r.total)%r.total,p=find(r,c,base),v=speed(c),ok=p.d<25;if(ok){me.s=p.s+Math.round((me.s-p.s)/r.total)*r.total;me.o=p.o;o.off=0}else o.off+=dt;
  me.v=ok?v:0;const slide=c.ground?Math.abs(c.vx*Math.cos(c.yaw)-c.vz*Math.sin(c.yaw)):0,half=r.half[Math.floor(base/r.step)%r.n];
  if(race.go&&!me.done)me.wear=Math.min(1,me.wear+wears(me.tyre,race.wet)*(v+slide*1.6)*dt/r.total);
  // Left somewhere he cannot get back to, the car is brought to him.
  if(g.hero.ride!==mine){o.foot+=dt;if(o.foot>4&&gap(g.hero,c)>30||c.sunk>2.4||o.foot>3&&c.y<-.5){const at=g.world.road(g.hero.x,g.hero.z)??spot(r,me.s);g.put(c,at.x,at.z,c.yaw,g.world.floor(at.x,at.z,9));o.foot=0}}else o.foot=0;
  // The board.
  const n=s.n,l=race.place;Object.assign(n,{place:l,lap:race.lap,laps,gap:race.gap,wear:me.wear});post(s,o);s.heat=o.pit?0:clamp(.35+race.lap*.13+(l<=3?.12:0));
  if(me.done){const done=race.cars.filter(q=>q.done&&q.done<=me.done).length+1;n.place=done;if(done<=3)return true;return fail(s,o)}
  // The other two steps on the podium are gone and he is nowhere near.
  if(race.cars.filter(q=>q.done).length>2&&(race.time-race.order[2].done>9||me.s<race.track*(laps-.2)))return fail(s,o);
  talk(s,g,o,c,dt,{slide,half,v,off:Math.abs(me.o)>half+1.1});
  if(lap<laps&&me.s>=race.track*lap&&!o.pit)return true;
}
const sheets:[string,string][]=[["Fourth","Close. They do not interview close."],["Once more","Everybody was very brave. Three of them were faster."],["Cut!","The car would like the wall to know it is sorry."]];
function fail(s:Story,o:Run):"fail"{const p=o.race.place;s.now!.lost=p===4?sheets[0]:sheets[1+s.takes%2];return "fail"}

function talk(s:Story,g:Game,o:Run,c:Vehicle,dt:number,at:{slide:number;half:number;v:number;off:boolean}){
  const {race}=o,{me}=race,far=race.far,p=race.place;if(!race.go||o.pit)return;
  // The rain, and who has to decide about it.
  if(far>1.5&&far<2.6&&me.tyre!=="wet"){
    if(once(o,"call")){s.hush();s.say("take-call-1",0);s.say("take-call-2",.3)}
    if(o.rain>21&&once(o,"rain"))s.say("take-call-3",0);if(race.wet>.55&&far>2.08&&s.quiet&&once(o,"skate"))s.say("take-box-3",0);
  }
  if(far>2.72&&far<3&&once(o,"form")){s.hush();s.say("take-form-1",0);if(me.tyre==="wet")s.say("take-form-2",.2)}
  if(race.lap===laps&&far>3.02&&far<3.3&&!o.told.has("lead")&&race.cars[0].s>me.s&&s.quiet){o.told.add("lead");s.say("take-form-3",0)}
  if(far>3.68&&once(o,"last")){s.hush();for(const k of [1,2,3,4])s.say("take-last-"+k,k===1?.1:0)}
  const box=g.sets.get("box");if(box&&(!o.pitted||g.time>o.fresh+2))box.text="MAX\nP "+p+"\n"+(boxed(o)?"BOX":p<4?"BREATHE":"PUSH");
  if(far>3.66)return;
  // Places. Only once it has settled who is in front.
  if(p!==o.seen){o.stood+=dt;if(o.stood>1.1){const up=p<o.seen;o.seen=p;o.stood=0;if(race.time>7&&!race.cars.some(q=>q.halt>0||q.gate>0))say(s,o,up?"up":"down",4,7)}}else o.stood=0;
  if(o.fresh+4<g.time)for(const [k,w] of [.7,.8,.9,.995].entries())if(me.wear>=w&&me.wear<w+.09&&once(o,"worn"+k+"-"+o.pitted))s.bark("take-worn-"+(k+1),5);
  const duke=race.cars[0];if(Math.abs(duke.s-me.s)<11&&at.v>20&&duke.v>20)say(s,o,"duke",race.wet>.3?4:2,16);
  if(at.off||c.crash>.25){if(!o.wide&&at.v>8)say(s,o,"wide",4,14);o.wide=true}else o.wide=false;
  const here=((me.s%race.track)+race.track)%race.track,b=race.ring.bends.find(q=>here-q>30&&here-q<34);if(b!==undefined&&!at.off&&at.v>40)say(s,o,"fast",4,26);
  const away=wrap(Math.atan2(c.vx,c.vz)-spot(race.ring,me.s).yaw);
  if(at.v<4){o.still+=dt;if(o.still>5&&g.hero.ride===mine&&!near(c,{x:7.5,z:-454},14))say(s,o,"idle",4,11)}else o.still=0;
  if(at.v>7&&Math.abs(away)>2){o.back+=dt;if(o.back>1.6&&s.bark("take-idle-2",12))o.back=0}else o.back=0;
  chatter(s,o);
}
const lap=(n:number):Step=>({...n>1?{mark:mark(n)}:{},busy:true,todo,goal,lost:sheets[0],begin:(s,g)=>{if(s.cold||!runs.has(s)){world(s,g,n);if(n===4)s.say("take-form-3",1)}},tick:(s,g,dt)=>drive(s,g,dt,n)});

// Tyres. One word, and she would like it now.
const choose=(s:Story,t:Tyre)=>{const o=run(s);o.race.me.tyre=t;o.told.add("tyre");s.town.close();s.say("take-"+t+"-1",0)};
const wall=(s:Story)=>s.town.open({title:"Pit wall",text:"Nana wants a word. One word.",rows:([["soft","Soft","Quick for two laps. Then it is ice."],["medium","Medium","Does what it says."],["hard","Hard","Slow now. Still there later."]] as [Tyre,string,string][]).map(([t,text,note])=>({text,note,act:()=>choose(s,t)}))});

const eye=(...n:number[])=>()=>n as [number,number,number,number,number,number,number];
const opening:Shot[]=[
  {from:eye(28,34,-560,28,2,-440,52),to:eye(28,7,-500,28,2,-440,46),say:["take-grid-1"],begin:(s,g)=>{world(s,g,1);s.ride(mine)}},
];
export const mission:Mission={id:"take",title:"One More Take",hour:21.5,pay:510,call:"Get to the starting grid",at:[24,flag-20,0],song:"final",air:{wet:.06,fog:.06},
  dress:s=>{s.build("grid");s.build("box")},
  steps:[
    {film:opening},
    {mark:mark(1),busy:true,todo:"Choose your tires",begin:(s,g)=>{if(s.cold||!runs.has(s))world(s,g,1);const o=run(s);o.told.delete("tyre")},
      tick:(s,g,dt)=>{const o=run(s),c=s.go(mine);c.vx=c.vz=0;post(s,o);field1(s,g,o,dt);Object.assign(s.n,{place:o.race.place,lap:1,laps,gap:0,wear:0});if(o.told.has("tyre"))return s.quiet;if(!s.town.menu&&s.time>.2)wall(s)}},
    lap(1),lap(2),lap(3),lap(4),
    {todo:"",tick:(s,g)=>{reopen(g);return true}},
  ]};
export { mix,type Racer,type Spot };

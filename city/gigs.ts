import type { Game } from "./game.ts";
import { finish,start } from "./games.ts";
import { beside } from "./jobs.ts";
import { along,nearestAlong } from "./land.ts";
import { gigs,residents,type Mission,type Missions,type Place } from "./missions.ts";
import { abreast,ahead,drive,lap,length,lift,type Line } from "./race.ts";
import { specs,speed } from "./ride.ts";
import { angle,clamp,mix,wrap,type Point } from "./spatial.ts";
import type { Spot } from "./town.ts";
import { roads } from "./trail.ts";

// The eight jobs. Rules live in missions.ts.
const gap=(a:Point,b:Point)=>Math.hypot(a.x-b.x,a.z-b.z);
const wheels=(g:Game)=>g.riding&&/car|bike/.test(specs[g.riding.model].kind)?g.riding:undefined;
const four=(g:Game)=>g.riding&&specs[g.riding.model].kind==="car"?g.riding:undefined;
// The way along the roads as a line.
const way=(g:Game,from:Point,to:Point):Line=>[[from.x,from.z],...roads(g.plan,{...from,ride:"hatch"},to,true).map(p=>[p.x,p.z])];
// Three, two, one, and only from behind the line. Answers true on the word go.
const count=(m:Missions,who:string,ready:boolean,dt:number)=>{
  const n=m.n;if(!ready){if(n.count!==undefined){delete n.count;n.early=m.game.time;m.queue=[];m.free=0;m.say(who,"Too early! Back behind the line.",0)}return false}
  const was=n.count??3.2,now=n.count=was-dt;for(const k of [3,2,1])if(was>k&&now<=k){m.queue=[];m.free=0;m.say(who,String(k),0)}if(now>0)return false;n.go=m.game.time;m.queue=[];m.free=0;m.say(who,"Go!",0);m.game.emit("start",m.game.hero,1,"go");return true;
};
// Nobody is hurried to a car he can see. Only whoever has gone somewhere else altogether loses the job.
const gone=(m:Missions,why:string)=>{const to=m.goal;return m.time>60&&to&&gap(to,m.game.hero)>260?why:undefined};
// Whoever has been at the line and drives away from it has changed his mind.
const quit=(m:Missions,line:Point,why:string,dt:number)=>{const n=m.n,d=gap(m.game.hero,line);if(d<45)n.came=1;n.away=n.came&&d>120?(n.away??0)+dt:0;return n.away>3?why:gone(m,why)};
const pier:Place={x:62,z:-250},strip:Line=[[28,start.z],[28,470]],long=finish.z-start.z,grid={x:24,z:-453},pole={x:-404,z:-212},landing={x:92,z:-300};
const rivals=["duke-car","rival-a","rival-b"];
export const buoys=8,aim=6,clears=28;

const getaway:Mission={id:"getaway",title:"The getaway",who:"khan",icon:"chase",ask:"Talk to Khan",won:"No scratches. Well. Fewer than last time.",pay:300,at:[-118,337.4,0],
  text:"Khan owes Duke Palomar a rematch and would rather not. Drive him to the pier before Duke's drivers box you in.",
  steps:[
    {todo:"Get a car and pick up Khan",goal:m=>four(m.game)?m.who("khan"):m.go("khan-car"),
      begin(m){m.lend("khan-car");m.say("khan","Duke wants a rematch. I want a sandwich on the pier.");m.say("khan","Take my car. I only sit in the front.")},
      tick(m,g,dt){const c=four(g),a=m.who("khan");if(c?.mate==="khan")return !c.board;if(c&&gap(c,a)<13&&speed(c)<6){m.n.walk=(m.n.walk??0)+dt;if(g.usher(a,c,"mate",beside(c,-1,.3,.4),2.6,m.n.walk>9))m.n.car=0;return false}m.n.walk=0;if(a.state==="follow"){a.state="still";a.goal=undefined}return gone(m,"Khan got tired of waiting.")}},
    {todo:m=>gap(m.game.hero,pier)<45&&m.game.riding?"Stop here and let Khan out":"Drive Khan to the pier. Do not let them box you in",goal:()=>pier,
      begin(m){m.tail(3);m.say("khan","Ah. Those are his drivers. They will not hurt you. They only park around you.");m.say("khan","So do not stop!",1)},
      tick(m,g,dt){
        const c=g.riding,close=m.chasers.some(o=>gap(o,g.hero)<26);if(!c||c.mate!=="khan"){if(m.n.out===undefined)m.bark("khan","Are we walking now?");m.n.out=(m.n.out??0)+dt;if(m.n.out>14)return "Khan got a lift from somebody else."}else m.n.out=0;
        if(gap(g.hero,pier)<16&&c?.mate==="khan")return speed(c)<2;if(m.pack.boxed>1)m.bark("khan","They are parking! Go! GO!",6);if(m.pack.step(m.chasers,.8,dt))return "They boxed you in.";
        if(close&&m.bark("khan",["They are very polite. Drive faster.","Left! Or right! Not here!","He is waving a clipboard at me.","My sandwich is getting cold."][(m.n.word??0)%4],1e3))m.n.word=(m.n.word??0)+1;
      }},
  ],
  leave(m,g){let rides=false;for(const c of g.cars)if(c.mate==="khan"){rides=true;m.alight(c,"khan")}else if(c.id==="khan-car")c.loan=false;if(!rides&&m.who("khan").state==="drive")m.put("khan",-118,340,1.6)}};

// Skeet walks to his car, gets in, pulls out from the kerb and stops straight in the lane, a car's length in front of the grid and short of the crossing.
const pull=(m:Missions,g:Game,dt:number)=>{
  const c=m.go("skeet-car"),a=m.who("skeet"),n=m.n;
  if(c.driver!=="skeet"){n.walk=(n.walk??0)+dt;if(a.state!=="down")g.usher(a,c,"driver",beside(c,1,.3,.4),2.4,n.walk>12);return false}
  const way=[{x:33,z:-465},{x:25.2,z:-452},{x:24,z:-440}],i=n.pull??0,to=way[i],d=gap(c,to),there=i>1&&(d<2.6||c.z>to.z);if(i<2&&d<4)n.pull=i+1;n.roll=(n.roll??0)+dt;c.goal=c.board||there?{x:c.x+Math.sin(c.yaw)*4,z:c.z+Math.cos(c.yaw)*4,v:0}:{...to,v:6};return there&&speed(c)<.6||n.roll>16;
};
const sprint:Mission={id:"sprint",title:"Flat out",who:"skeet",icon:"flag",ask:"Race Skeet down the strip",won:"There was a pebble. A big one. Write that down.",timed:true,pay:250,at:[40.6,-471.4,-1.2],
  text:"Skeet says nobody beats him up Flamingo Drive. First under the far arch wins, and there is road left to stop on.",
  steps:[
    {todo:m=>m.n.count!==undefined?"Wait for go. Then flat out":wheels(m.game)?"Line up behind Skeet, nose first":"Take the fast orange car, or anything quick",goal:m=>wheels(m.game)?grid:m.go("sprint-loan"),
      begin(m,g){const sits=m.who("skeet").state==="drive";m.lend("sprint-loan");const c=m.lend("skeet-car",sits?0:26);if(g.hero.ride===c.id)g.leave();if(sits)c.driver="skeet";m.say("skeet","End to end. I start in front. I always start in front.")},
      tick(m,g,dt){const h=g.hero,c=wheels(g),near=Math.abs(h.x-grid.x)<3.4&&Math.abs(h.z-grid.z)<7,behind=near&&Math.cos(h.yaw)>.8;const ready=pull(m,g,dt);
        // While nobody looks, the road behind the line is cleared.
        if(g.tick%20===0)for(const o of g.cars)if(o.driver==="npc"&&!o.keep&&Math.abs(o.x-28)<12&&o.z<grid.z+240&&g.flow.hidden(o.x,o.z,60))g.respawn(o);
        if(!c)return gone(m,"Skeet went to lunch.");if(m.n.count!==undefined||behind&&speed(c)<3&&ready)return count(m,"skeet",behind,dt);return quit(m,grid,"You drove off. Skeet says that counts as his win.",dt)}},
    {todo:"Beat Skeet to the arch up Flamingo Drive",goal:()=>finish,part:m=>(m.game.hero.z-start.z)/long,
      begin(m){m.n.s=0},
      tick(m,g,dt){
        const c=wheels(g),s=m.go("skeet-car"),h=g.hero,n=m.n;if(!c&&(n.out=(n.out??0)+dt)>3)return "You got out. Skeet did not.";const top=specs["comet"].top,mine=h.z,k=clamp((s.z-start.z)/long);n.out=c&&Math.abs(h.x-28)>60?(n.out??0)+dt:c?0:n.out;if(n.out>4)return "You left Flamingo Drive.";
        // He leads off the line, looks in the mirror once too often, and is there to be caught near the end.
        drive(g,s,strip,clamp(speed(c??s)*.55+top*.27+Math.sin(g.time*.9)*1.6+(mix(16,-16,k)-(s.z-mine))*.5,top*.42,top*.8),dt,false,3.6);n.place=s.z>mine?2:1;n.of=2;
        // Nobody else is at the far end, where he needs the road to stop.
        if(g.tick%20===0)for(const o of g.cars)if(o.driver==="npc"&&!o.keep&&Math.abs(o.x-28)<12&&o.z>finish.z-20&&g.flow.hidden(o.x,o.z,170))g.respawn(o);
        if(h.z>finish.z)return true;if(s.z>finish.z)return "Skeet got there first.";
        if(k>.45)m.bark("skeet",s.z>mine?"Nice car. Does it come in fast?":"I am letting you! I am LETTING you!",30);
      }},
  ],
  leave(m){const c=m.go("skeet-car");c.goal={x:c.x+Math.sin(c.yaw)*30,z:c.z+Math.cos(c.yaw)*30,v:0};m.go("sprint-loan").loan=false}};

// Where Mrs. Gupta waits for her car: on the drive, outside the school.
const kerb:Place={x:37.2,z:-187},kerbside={x:41.4,z:-187},parks={x:-252,z:350};
const valet:Mission={id:"valet",title:"Wrong keys",who:"gupta",icon:"eye",ask:"Talk to Mrs. Gupta",won:"Oh, you are a treasure. Nobody tell Gerald.",pay:280,at:[72,-187.6,1.2],
  text:"A valet has driven off in Mrs. Gupta's purple car by mistake. Follow him without scaring him, and bring it home in one piece.",
  steps:[
    {todo:m=>{const d=gap(m.go("purple"),m.game.hero);return !m.game.riding?"Take something and follow the purple car":d<20?"Hang back. He is nervous":d>110?"Do not lose him":"Follow the purple car"},goal:m=>m.go("purple"),part:m=>m.n.s/m.n.total,
      begin(m,g){
        const [,,x,z,yaw]=residents.gupta;m.put("gupta",x,z,yaw);
        // He comes round from the back of the hotel and drives past the door, so that both of them see him go.
        const line=m.road=way(g,{x:28,z:-262},parks),total=length(line);let s=20;for(let k=0;k<230;k+=8){const p=ahead(line,k+10);if(g.flow.hidden(p.x,p.z,150)){s=k+10;break}}
        const c=m.car("purple","sedan",28,-262,0,"#9a6be0");c.driver="valet";lift(g,c,line,s);m.n.s=s;m.n.total=total;m.n.kerb=-Math.min(...g.plan.tracks.filter(t=>t.way.traffic).map(t=>({d:nearestAlong(t,parks).d,w:t.way.width})).sort((a,b)=>a.d-b.d).slice(0,1).map(t=>t.w/2-1.5));m.n.seen=m.n.eye=m.n.far=0;
        // Nobody can follow a car on foot, so her grandson's bike stands near. It is put where he is not looking.
        if(!g.riding&&!g.cars.some(o=>!o.driver&&!o.sunk&&/car|bike/.test(specs[o.model].kind)&&specs[o.model].top>20&&gap(o,g.hero)<18)){const p=[[-5,3],[-5,-4],[4,5],[4,-5],[-8,0],[-9,6],[-9,-7],[2,9],[2,-9],[-3,13],[-3,-13]].map(([a,b])=>({x:x+a,z:z+b})).sort((a,b)=>+g.flow.hidden(b.x,b.z,60,2)-+g.flow.hidden(a.x,a.z,60,2)).find(p=>!g.world.hit(p.x,p.z,1.3,g.world.floor(p.x,p.z,4)+.1,1.4,.3)&&!g.cars.some(o=>gap(o,p)<4));if(p)m.car("grandson","moto",p.x,p.z,-1.2,"#ffb52e")}
        m.say("gupta","That young man has my car! The purple one. He thinks it is a guest's.");m.say("gupta","Do not chase him, dear. He panics. See where he parks.");
      },
      tick(m,g,dt){
        const c=m.go("purple"),h=g.hero,d=gap(c,h),n=m.n,left=n.total-n.s-3;// Near the end he pulls in to the kerb and stops there.
        n.s=drive(g,c,m.road,Math.min(d>90?9:15,Math.sqrt(Math.max(0,left)*5)),dt,false,n.kerb*clamp((44-left)/24)).s;
        // Somebody still looking for a car gets longer.
        // The bar fills as he comes near, and runs out of room while he stays there.
        n.eye=clamp(n.eye+(d<12?dt:-dt*.5),0,3);n.seen=Math.max(n.eye/3,clamp((28-d)/16)*.7);n.far=d>170?n.far+dt*(g.riding?1:.5):0;if(n.eye>=3)return "He saw you and drove off.";if(n.far>16)return "You lost him.";
        if(d<17)m.bark("gupta","Not so close, dear. He keeps looking in the mirror.",12);return left<9&&speed(c)<1.2;
      }},
    {todo:"Take the purple car",goal:m=>m.go("purple"),
      begin(m,g){delete m.n.seen;const c=m.go("purple");c.goal=undefined;c.vx=c.vz=0;c.left=g.time;const p=beside(c,1,-.1,.75),to=beside(c,-1,specs.sedan.spots.at(-1)!+2.2,1.4),a=m.extra("valet","The valet","valet",p.x,p.z,c.yaw);c.driver="";c.board={...g.door(c,a,true),who:""};g.emit("door",c,.6,c.model);m.walk("valet",to,1.7);m.say("valet","This is not the Hendersons' car, is it? The keys are in it. I am so sorry.")},
      tick(m,g){
        // Round the front of the car to the pavement, where he waits to say sorry.
        const a=g.actor("valet"),c=m.go("purple");if(a?.state==="follow"&&a.goal&&(gap(a,a.goal)<1.5||m.time>7))Object.assign(a,{state:"still",goal:undefined,clip:"shrug",yaw:angle(a,g.hero),look:angle(a,g.hero)});
        if(g.hero.ride==="purple")return true;return c.sunk?"The car is in the sea.":gone(m,"Somebody else drove it home.")}},
    {todo:m=>"Stop beside Mrs. Gupta on Flamingo Drive. Paint: "+Math.round((m.n.care??1)*100)+"%",goal:()=>kerb,
      begin(m){m.n.care=1;m.put("gupta",kerbside.x,kerbside.z,-Math.PI/2,"wave");m.say("gupta","Mind the paint. I will be counting.")},
      tick(m,g,dt){
        const c=m.go("purple");for(const e of g.events)if(e.kind==="crash"&&gap(e,c)<4&&e.force>.12){m.n.care=Math.max(0,m.n.care-e.force*.4);m.bark("gupta","I heard that, dear.",9)}
        if(c.sunk)return "The car is in the sea.";if(m.n.care<=.2)return "That was not one piece.";m.n.out=g.hero.ride==="purple"?0:(m.n.out??0)+dt;if(m.n.out>25)return "You left it in the street.";
        // She comes to the window for her keys. If he drives off again she goes back to waiting.
        const a=m.who("gupta"),near=g.hero.ride==="purple"&&gap(c,kerb)<8&&speed(c)<1.5;if(!near){if(m.n.wait){m.n.wait=0;m.walk("gupta",kerbside,1.6)}else if(a.state==="follow"&&gap(a,kerbside)<1.4)m.put("gupta",a.x,a.z,-Math.PI/2,"wave",a.y);return}
        const at=[1,-1].map(k=>beside(c,k,.3,.1)).sort((p,q)=>gap(p,a)-gap(q,a))[0];m.n.wait=(m.n.wait??0)+dt;if(gap(a,at)<1.5||m.n.wait>9){Object.assign(a,{state:"still",goal:undefined,look:angle(a,c),yaw:angle(a,c)});return true}m.walk("gupta",at,2);
      }},
  ],
  leave(m,g){const c=g.vehicle("purple");if(c){c.loan=false;c.goal=undefined;if(c.driver==="valet"){const t=g.plan.tracks.filter(t=>t.way.traffic).sort((a,b)=>nearestAlong(a,c).d-nearestAlong(b,c).d)[0],n=nearestAlong(t,c);c.driver="npc";c.track=t;c.s=n.s;c.dir=Math.cos(along(t,n.s).yaw-c.yaw)<0?-1:1}}}};

// Up the long ramp and along the roof. From the street the way in is the foot of it.
const back:Place={x:-129,z:304,y:12},lip:Place={x:-166,z:284,y:12};
const up=(g:Game):Place=>g.hero.y<2?{x:-188,z:268.6}:g.hero.z<276&&g.hero.x<-124?{x:-121,z:268.6,y:12}:back;
const leap:Mission={id:"leap",title:"Off the roof",who:"moxie",icon:"jump",ask:"Try the roof jump",won:"DUDE. You flew. I am telling everyone it was me.",pay:260,at:[-191.4,262,0],
  text:"Moxie has painted a ramp on the roof of the car park. Ride up, hit it flat out and clear "+clears+" metres to the empty lot.",
  steps:[
    {todo:m=>wheels(m.game)?"Ride up the long ramp to the roof":"Take the pink bike",goal:m=>wheels(m.game)?up(m.game):m.go("leap-bike"),
      begin(m){m.lend("leap-bike");m.say("moxie","You found it! Bike's yours. Ramp's on the roof. It points at an empty lot.")},
      tick:(m,g)=>g.riding&&g.hero.y>11&&g.hero.z>278||gone(m,"The light has gone.")},
    {todo:"Hit the ramp flat out. Clear "+clears+" metres",goal:m=>m.game.hero.y<10?up(m.game):m.n.back?lip:back,uses:["air"],
      begin(m,g){m.n.from=g.time;m.n.best=0;m.say("moxie","All the way back. Then all the way open. Do NOT look down.")},
      tick(m,g){
        const {last}=m.town.games,h=g.hero;m.n.back=h.y>10&&(m.n.back||gap(h,back)<9)?1:0;if(last.id==="air"&&last.at>m.n.from){m.n.from=last.at;if(last.score>=clears)return true;m.n.best=Math.max(m.n.best,last.score);m.bark("moxie",last.score+" metres. I have dropped sandwiches further. Again!",1)}
        if(!g.riding&&m.time>40&&h.y<8&&(m.n.out=(m.n.out??0)+1/60)>30)return "Moxie went for a swim.";
      }},
  ],leave(m){m.go("leap-bike").loan=false}};

const buoy:Mission={id:"buoys",title:"Eight buoys",who:"ferro",icon:"boat",ask:"Try the buoy run",won:"Eight! The gulls will never forgive you.",timed:true,pay:320,at:[108,396,0,.75],
  text:"Cap Ferro wants all eight buoys knocked over in two minutes. The clock starts with the first one.",
  steps:[
    {todo:m=>m.game.riding&&specs[m.game.riding.model].kind==="boat"?"Knock over the first buoy":"Take Cap Ferro's boat",uses:["buoy"],
      goal:m=>m.game.riding&&specs[m.game.riding.model].kind==="boat"?floats(m):m.go("boat"),
      begin(m,g){const c=m.lend("boat",10);c.loan=true;m.n.from=g.time;m.say("ferro","Barnacles. Eight buoys full of them. Give each one a good knock.")},
      tick:m=>m.town.games.now==="buoy"||gone(m,"The tide has turned.")},
    {todo:m=>"Buoys "+m.town.games.score+" of "+buoys,goal:m=>floats(m),part:m=>m.town.games.score/buoys,uses:["buoy"],
      begin(m){m.say("ferro","That's one! Clock's running.")},
      tick(m,g){const {games}=m.town;for(const e of g.events)if(e.kind==="crash"&&e.force>.28)m.n.hit=g.time;if(games.last.id==="buoy"&&games.last.at>m.n.from)return true;if(games.now!=="buoy")return games.last.id==="late"&&games.last.at>m.n.from?"Out of time. "+games.last.score+" of "+buoys+" down.":g.time-m.n.hit<.2?"That threw you out of the boat. The buoys are back up.":"You left the boat, and the buoys popped back up.";if(games.score===5)m.bark("ferro","Five! My kettle has not even boiled.",60)}},
  ],leave(m){m.town.games.halt();m.go("boat").loan=false}};
// The nearest buoy still standing.
const floats=(m:Missions)=>{const g=m.game,h=g.hero;return m.town.games.buoys.filter(p=>!g.gone.has(p)).sort((a,b)=>gap(a,h)-gap(b,h))[0]};

const rings:Mission={id:"rings",title:"Six rings and a beach",who:"ferro",icon:"plane",ask:"Fly the rings",won:"Not one bone broken? Show-off.",pay:380,at:[471.4,-100,1.6],hour:18.2,
  text:"Take the trainer plane through six rings, then jump out and land on the beach beside the boardwalk.",
  steps:[
    {todo:"Take the trainer plane",goal:m=>m.go("trainer-plane"),begin(m,g){const c=m.lend("trainer-plane",8);if(g.hero.ride!==c.id){const p=g.plan.parked.find(p=>p.id===c.id)!;g.put(c,p.x,p.z,p.yaw)}m.say("ferro","Stick moves the plane. Throttle moves the bill. Off you go.")},
      tick:(m,g)=>g.hero.ride==="trainer-plane"||gone(m,"Somebody booked the plane.")},
    {todo:m=>"Fly through the rings: "+m.n.i+" of "+aim,goal:m=>m.town.games.rings[m.n.i],part:m=>m.n.i/aim,uses:["sky"],
      begin(m,g){m.n.i=0;m.n.from=g.time;for(const r of m.town.games.rings)r.taken=-99},
      tick(m,g){
        const r=m.town.games.rings[m.n.i];if(r.taken>m.n.from){m.n.i++;if(m.n.i===3)m.say("ferro","Three. She likes you.")}
        if(m.n.i>=aim)return true;if(g.hero.ride!=="trainer-plane"||g.riding!.sunk)return "That was a short flight.";if(m.time>240)return "Out of fuel.";
      }},
    {todo:m=>m.game.riding?m.game.hero.y<45?"Climb, and head for the beach":"Over the beach, press {hop} and jump":m.game.hero.state==="chute"?"Steer for the flag on the sand":"Press {hop} for the parachute",goal:()=>landing,
      again(m,g){const c=m.go("trainer-plane"),x=330,z=-180,yaw=angle({x,z},landing),y=110;g.put(c,x,z,yaw,y);c.ground=false;c.vx=Math.sin(yaw)*46;c.vz=Math.cos(yaw)*46;m.ride(c.id);c.wing=undefined;Object.assign(g.hero,{state:"ride",vx:c.vx,vz:c.vz})},
      begin(m){m.say("ferro","Now the fun part. Get some height, and hop out over the beach.")},
      tick(m,g){
        const h=g.hero,d=gap(h,landing);if(g.riding){m.n.high=Math.max(m.n.high??0,h.y);return g.riding.sunk||g.riding.ground&&m.time>6?"The plane was meant to stay up there.":undefined}
        if(h.state==="chute"||!h.ground)return;return d<18||(h.state==="swim"?"Close. Wet, but close.":"You missed the beach by "+Math.round(d-18)+" metres.");
      }},
  ],leave(m){m.go("trainer-plane").loan=false}};

// His two drivers pull out first, one after the other, and Duke once he has walked to his car. Each takes his own place, nose down the road, and stops for whoever is in front of him.
const form=(m:Missions,g:Game,dt:number)=>{
  const n=m.n,line=lap(g.plan);n.roll=(n.roll??0)+dt;let all=true;
  rivals.forEach((id,i)=>{
    const c=m.go(id),a=m.who("duke"),s=n.flag+[6,15,24][i],p=ahead(line,s,true),yaw=angle(p,ahead(line,s+5,true)),sin=Math.sin(yaw),cos=Math.cos(yaw),side=[.4,3.4,-3.4][i],x=p.x+cos*side,z=p.z-sin*side,slow={x:c.x+Math.sin(c.yaw)*4,z:c.z+Math.cos(c.yaw)*4,v:0};
    if(!i&&c.driver!=="duke"){all=false;c.goal=undefined;if(a.state!=="down")g.usher(a,c,"driver",beside(c,1,.3,.4),2.6,n.roll>16);return}
    const left=(x-c.x)*sin+(z-c.z)*cos,off=(c.x-x)*cos-(c.z-z)*sin;if(left<.6&&Math.abs(off)<2.2){c.goal=slow;c.s=s;if(speed(c)>.5)all=false;return}
    if(n.roll>30){g.put(c,x,z,yaw).driver=i?"goon":"duke";return}all=false;
    // Along the verge past the start, then across to his own place.
    const key=`way${i}`,fx=Math.sin(c.yaw),fz=Math.cos(c.yaw),near=(o:Point)=>{const f=(o.x-c.x)*fx+(o.z-c.z)*fz,l=(o.x-c.x)*fz-(o.z-c.z)*fx;return f>1&&f<7.5&&Math.abs(l)<1.9},car=g.cars.some(o=>o!==c&&!rivals.slice(0,i).includes(o.id)&&near(o)),late=`late${i}`;
    // Behind a car that is going nowhere he waits a moment and then edges past it. He never does that to somebody on foot.
    n[late]=clamp((n[late]??0)+(car?dt:-dt),0,3.5);const man=near(g.hero)&&!g.riding||car&&n[late]<2.5;
    if(c.board||man||n.roll<[0,2.2,.4][i]){c.goal=slow;return}
    if(!n[key]&&left<16)n[key]=1;if(left<7&&speed(c)>.4)c.yaw+=wrap(yaw-c.yaw)*Math.min(1,dt*1.8);c.goal=n[key]?{x:x+sin*Math.max(0,8-left),z:z+cos*Math.max(0,8-left),v:clamp(Math.sqrt(Math.max(0,left)*4),1.2,car?2.5:7)}:{x:-396.6,z:c.z+9,v:car?2.5:7};
  });
  // The road is closed for the start. Whoever is out of sight goes another way.
  if(g.tick%20===0)for(const o of g.cars)if(o.driver==="npc"&&!o.keep&&gap(o,pole)<70&&g.flow.hidden(o.x,o.z,60))g.respawn(o);
  return all;
};
const race:Mission={id:"race",title:"Once round the Kink",who:"duke",icon:"cup",ask:"Race Duke and his drivers",won:"I let you win. I let you win ALL of it.",timed:true,pay:450,at:[-389,-202.6,-1.4],hour:19,
  text:"One lap of the whole town against Duke Palomar and two of his drivers. The trophy already has his name on it.",
  steps:[
    {todo:m=>wheels(m.game)?"Line up behind the others":"Take the blue racer, or bring your own",goal:m=>wheels(m.game)?pole:m.go("race-loan"),
      begin(m,g){
        m.lend("race-loan");const line=lap(g.plan),at=abreast(line,{x:-405,z:-200},true).s;m.n.flag=at;
        rivals.forEach((id,i)=>{if(g.hero.ride===id)g.leave();m.lend(id,0).driver=i?"goon":""});
        m.say("duke","One lap. You will be seeing a lot of my tail lights. They are lovely.");
      },
      tick(m,g,dt){
        const line=lap(g.plan),h=g.hero,q=abreast(line,h,true,m.n.flag),c=wheels(g),ready=form(m,g,dt);
        const behind=q.d<13&&q.s<m.n.flag-2&&q.s>m.n.flag-45;if(!c)return gone(m,"They started without you.");if(m.n.count!==undefined||behind&&speed(c)<3&&ready)return count(m,"duke",behind,dt);return quit(m,pole,"You drove off. Duke is already telling people.",dt);
      }},
    {todo:m=>m.n.place===1?"First. Stay there":"Pass everybody. You are "+["","first","second","third","last"][m.n.place??4],goal:m=>{const line=lap(m.game.plan),far=length(line,true)-m.n.run;return {...ahead(line,far<70?m.n.flag:m.n.s+70,true),far:Math.max(8,far)}},part:m=>m.n.run/length(lap(m.game.plan),true),
      // Everybody counts from where he really stands, and is home the second time he crosses the line.
      begin(m,g){const n=m.n,line=lap(g.plan);n.s=abreast(line,g.hero,true,n.flag).s;n.run=n.s-n.flag;n.place=4;n.of=4;for(const [i,id] of rivals.entries())n["r"+i]=(m.go(id).s=abreast(line,m.go(id),true,n.flag).s)-n.flag},
      tick(m,g,dt){
        const line=lap(g.plan),h=g.hero,n=m.n,total=length(line,true),q=abreast(line,h,true,n.s),c=wheels(g),step=(to:number,from:number)=>{let d=to-from;if(d>total/2)d-=total;if(d<-total/2)d+=total;return Math.abs(d)<60?d:0};
        // Only distance along the road counts, so there is no way round but round.
        n.run+=step(q.s,n.s);n.s=q.s;n.out=c&&q.d<34?0:(n.out??0)+dt;if(n.out>9)return c?"You left the race.":"You got out.";if(n.out>2)m.bark("duke","The road is over HERE, my friend.",10);
        const v=speed(c??m.go(rivals[0])),k=clamp(n.run/total);let place=1;
        rivals.forEach((id,i)=>{
          const r=m.go(id),was=r.s,top=specs[r.model].top,mine=n["r"+i]-n.run,want=[mix(34,-14,k),mix(20,-34,k),mix(12,-46,k)][i];
          drive(g,r,line,clamp(v+(want-mine)*.7,top*[.3,.27,.25][i],top*.86),dt,true,[2.6,-3,0][i]);n["r"+i]+=step(r.s,was);
          // Out of sight behind you they do not give up.
          if(n["r"+i]-n.run<-90&&g.flow.hidden(r.x,r.z,60,14)){const s=(n.s-70+total)%total;lift(g,r,line,s,true,24);n["r"+i]=n.run-70}
          if(n["r"+i]>n.run)place++;if(n["r"+i]>=total)n.beat=1;
        });
        if(place!==n.place&&n.run>30){if(place<n.place)m.bark("duke",place===1?"Enjoy it! It is temporary!":"You passed one of MY drivers?",6);n.place=place}else n.place=place;
        if(n.run>=total)return true;if(n.beat)return "Duke took the flag. He is waving at people.";
      }},
  ],
  leave(m){for(const id of rivals){const c=m.go(id);c.goal={x:c.x+Math.sin(c.yaw)*30,z:c.z+Math.cos(c.yaw)*30,v:0}}m.go("race-loan").loan=false}};

// Round the middle of town, wide enough for a van in the wet.
const block:Line=[[-84,350],[8,350],[23,343],[28,328],[28,-284],[22,-297],[10,-300],[-74,-300],[-86,-296],[-90,-284],[-90,334],[-89,345]];
const rain:Mission={id:"rain",title:"Catch that van",who:"nana",icon:"rain",ask:"Catch Nana's van",won:"My engine! And half my van. Lovely.",pay:420,at:[-263,378.5,.6],hour:22.4,air:{wet:1,rain:.85,fog:.22},
  text:"A van has left Nana's garage with her best engine in the back. The driver cannot hear a thing. Get beside him.",
  steps:[
    {todo:m=>!m.game.riding?"Take Nana's truck and catch the yellow van":m.n.by>0?"Stay beside him":"Catch the yellow van",goal:m=>m.game.riding?m.go("van"):m.go("nana-truck"),part:m=>m.n.by/3.6,
      begin(m,g){
        m.lend("nana-truck");const h=g.hero,total=length(block,true);let s=0;for(let k=0,far=Infinity;k<total;k+=20){const p=ahead(block,k,true),d=Math.abs(gap(p,h)-190);if(d<far&&g.flow.hidden(p.x,p.z,150)){far=d;s=k}}
        const c=m.car("van","van",0,0,0,"#ffdc1f");c.driver="courier";lift(g,c,block,s,true);m.n.by=m.n.far=0;m.say("nana","Yellow van. My engine's in it. The good one. He thinks it is laundry.");m.say("nana","He's got his music on. Get beside him and wave.");
      },
      tick(m,g,dt){
        const c=m.go("van"),h=g.hero,d=gap(c,h),v=h.state==="ride"?speed(g.riding!):0,n=m.n;
        // He thinks it is a race. He always thinks it is a race.
        drive(g,c,block,d<60?clamp(v-2,16,30):16.5,dt,true,2.4);const beside=d<11&&h.state==="ride";n.by=clamp(n.by+(beside?dt:-dt*.6),0,4);n.far=d>330?n.far+dt:0;
        if(d<46&&!beside)m.bark("courier","Ha! You want to race? In THIS weather?",16);if(beside)m.bark("courier","What? I can't hear you! What engine?",12);
        if(m.time>210)return "The van has left town.";return n.by>=3.6;
      }},
    {todo:"Tell him about the engine",goal:m=>m.go("van"),spots:(m):Spot[]=>{const c=m.go("van");return [{x:c.x,z:c.z,r:15,ride:true,text:"Shout about the engine",go:()=>{m.n.told=1}}]},
      begin(m){m.say("courier","Oh! OH! An engine! I thought it was very heavy laundry.",0)},
      tick(m){const c=m.go("van");c.goal={x:c.x,z:c.z,v:0};if(m.n.told)return true;return gone(m,"He drove on with the engine.")}},
  ],leave(m,g){const c=g.vehicle("van");if(c){c.goal=undefined;c.driver="npc"}m.go("nana-truck").loan=false}};
gigs.push(getaway,sprint,valet,leap,buoy,rings,race,rain);

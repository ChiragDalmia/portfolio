import type { Clip,Hold,Look,Shot } from "../film.ts";
import type { Game } from "../game.ts";
import { speed } from "../ride.ts";
import { rule,type Dress,type Loss } from "../school.ts";
import { angle,clamp,mix,offset,wrap,type Point } from "../spatial.ts";
import { lead,type Mission,type Pose,type Step,type Story } from "../story.ts";
import { gap,near } from "./kit.ts";

// Scene 2. One car twice, a quiet drive, somebody off a roof, two safety tests, and one drum too many.
const east=Math.PI/2,red="#b3121d",cream="#f3e3b8",walk=1.44,door={x:52.4,z:-196},kerb:Point={x:49,z:-183};
// The label test stands on the boardwalk: drums by the windows of Safe Enough, bays with their backs to the sea.
const bays={x:63.4,z:-203},homes:Point[]=[0,1].flatMap(r=>[-3.3,-1.1,1.1,3.3].map(z=>({x:56.4+r*1.35,z:bays.z+z})));
// What went wrong is what it says. Every little cloud took five seconds off the clock.
const late:Record<"labels"|"clouds"|"cones",[title:string,text:string][]>={
  labels:[["Out of time","The drums are still sitting there, judging you."],["Out of time","Read, then carry. In that order it is a very easy job."]],
  clouds:[["Out of time","Every cloud costs five seconds. It was quite a good colour, though."],["Out of time","Two of those drums must never meet. You introduced them."]],
  cones:[["Out of time","Slow in, quick out. Not slow in, slow out, lunch."],["Out of time","The cones waited as long as they could."]],
};
const knocked:[string,string][]=[["Too many cones down","They are in a cone hospital. It is a shed. Brake before the gate."],["Too many cones down","You went through the gate. So did the gate. Slow in, quick out."]];
const lost=(s:Story,test:"labels"|"cones")=>(why:Loss,n:number)=>why==="out"?["Back in the car","It is a driving test. The driving is most of it."] as [string,string]:(why==="hit"?knocked:late[test==="labels"&&s.town.school.wrong>1?"clouds":test])[n%2];
// One of four, in turn, and only when nobody is talking.
const one=(s:Story,base:string,every=0,of=4)=>{
  // Counted under a name of its own, because `slow` by itself is the speed of the whole picture.
  const t=s.game.time,id="nag-"+base;if(!s.quiet||t-(s.told[base]??-99)<every)return false;s.told[base]=t;s.n[id]=(s.n[id]??0)+1;s.say(`sheet-${base}-${(s.n[id]-1)%of+1}`,0);return true;
};
const face=(s:Story,id:string,to:Point)=>{const a=s.who(id);a.yaw=angle(a,to)};
const turn=(s:Story,id:string,to:Point,dt:number)=>{const a=s.who(id);a.yaw+=wrap(angle(a,to)-a.yaw)*Math.min(1,dt*4)};

// Nobody else came. Whoever happens to be passing is further down the street before the picture starts.
function empty(s:Story,p:Point,r:number,dx=-r*1.8,dz=0){
  const g=s.game;for(const a of g.actors)if(!a.fixed&&near(a,p,r)){const x=a.x+dx,z=a.z+dz;if(!g.world.hit(x,z,.45,g.world.floor(x,z,2),1.7))Object.assign(a,{x,z,state:"stroll",look:undefined,home:{x,z}})}
}
const clear=(s:Story)=>empty(s,{x:61,z:-194},9,0,26);
// The set on a Wednesday: an empty street, the car it left behind, two people being paid to wait, and Khan.
const seat={x:-118,z:340},hands:[id:string,x:number,z:number,yaw:number,clip:"phone"|"lean"][]=[["hand1",-140.6,340.8,2,"phone"],["hand2",-146.2,335.8,.6,"lean"]];
const sit=(s:Story)=>{s.put("khan",seat.x,seat.z,east,undefined,"sit");s.pose("khan","sit","cup")};
function street(s:Story){
  s.build("lot").on=false;s.build("photos");for(const [id,x,z,yaw,clip] of hands)s.extra(id,"Crew","crew",x,z,yaw,undefined,clip);
  if(s.game.hero.ride!=="stunt"||s.started)s.car("stunt","coupe",-128,337,east,red);
}
// He can see it from the road, so it is all there before he is, and Khan is in the chair before anybody has to look for him.
export function waiting(s:Story){
  const h=s.game.hero,khan=s.who("khan");if(s.started||s.from||s.mission?.id!=="sheet"||!near(h,seat,150))return;
  if(!s.extras.has("hand1"))street(s);if(!near(khan,seat,1)&&!near(khan,h,30)&&!near(h,seat,12))sit(s);
}
function morning(s:Story){
  street(s);s.put("moxie",54.8,-195.4,east);s.put("invoice",58.5,-192.4,-2.2,walk,undefined);s.pose("invoice",undefined,"clipboard");for(const id of ["khan","moxie","invoice"])s.who(id).hush=s.game.time+90;
}
// Everything at Safe Enough, as far as the scene has got. It is the same whether he drove here or woke up here.
type Stage="door"|"labels"|"plates"|"cones"|"card";
const cast:Record<Stage,Record<"max"|"khan"|"moxie"|"invoice",[x:number,z:number,yaw:number]>>={
  door:{max:[57.6,-192.8,-1.0],khan:[59.6,-189.6,-1.9],moxie:[55.9,-191.6,2.2],invoice:[59.6,-194.2,-.9]},
  labels:{max:[60.3,-192.4,Math.PI],khan:[56.3,-193.9,3],moxie:[57.6,-193.1,-2.9],invoice:[55.2,-195.6,2.6]},
  plates:{max:[59.1,-192.9,Math.PI],khan:[63.2,-193.4,-1.7],moxie:[57.8,-195,1.35],invoice:[57.6,-191.6,2.5]},
  cones:{max:[57,-193.4,-2],khan:[63.2,-193.4,-1.7],moxie:[55.3,-194.4,1],invoice:[58.7,-192.2,-2.4]},
  card:{max:[57,-193.4,-2],khan:[58.9,-195,-.9],moxie:[55.3,-194.4,1],invoice:[57,-197,.7]},
};
function pavement(s:Story,at:Stage){
  const g=s.game,c=s.go("stunt"),later=at==="cones"||at==="card";
  if(g.hero.ride!=="stunt"||at==="door"){if(g.hero.ride==="stunt"){g.hero.ride="";g.hero.state="foot"}c.driver="";c.mate="";g.put(c,kerb.x,kerb.z,.35)}
  // They have lines of their own today.
  for(const [id,[x,z,yaw]] of Object.entries(cast[at]))if(id==="max")s.place(x,z,yaw,"",walk);else s.put(id,x,z,yaw,walk).hush=g.time+90;
  s.pose("invoice","write","clipboard");s.pose("moxie",at==="labels"?"arms":undefined);s.build("bays");s.build("mat").t=9;s.move("cart",Object.assign(s.build("cart"),at==="door"||at==="labels"?{x:57.4,z:-209.4,yaw:1.2}:{x:62.6,z:-184.2,yaw:.7},{y:walk}));for(const n of ["course","dolly","crane"])s.strike(n);
  if(at!=="labels")for(let i=0;i<8;i++){const d=s.build(`drum${i}`),b=bay(i%4);if(at==="door")Object.assign(d,homes[i],{on:false,yaw:-east});else Object.assign(d,offset(b,-east,(i>3?.5:-.5)*.95,0),{on:true,yaw:-east})}
  const n=s.build("ninth");Object.assign(n,{x:at==="plates"?59:62.8,z:at==="plates"?-191.6:-188,yaw:Math.PI,t:at==="plates"?-1:0,on:true,y:walk});if(later){spill(s,99);tipped(s)}else for(let i=0;i<7;i++)s.strike(`plate${i}`);
}
const bay=(i:number)=>offset(bays,-east,[-6.6,-2.2,2.2,6.6][i],0);

// Tin. Each plate leaves the drum in its own time, lands twice, and lies where it was always going to lie.
const mouth={x:59.62,z:-194,y:walk+.42},lands:[x:number,z:number,yaw:number,at:number][]=[[60.5,-194.5,.6,.2],[60.9,-193.9,-1.9,.42],[60.35,-193.2,2.7,.54],[61.3,-194.9,1.2,.85],[60.8,-195.3,-.4,1.3],[60.1,-195.2,2.2,1.95]];
const path:[number,number][]=[[59.7,-194],[60.8,-193.95],[61.8,-194.05],[62.45,-193.5],[62.3,-192.75],[61.6,-192.45],[61.2,-192.95],[61.5,-193.45],[62.15,-193.4]],starts=2.3,rolls=2.7,settles=.8;
const pours=starts+rolls+settles;
function spill(s:Story,t:number){
  const g=s.game;
  for(let i=0;i<7;i++){
    const id="plate"+i,p:Pose=g.sets.get(id)??s.build(id),mine=i<6;const [x,z,yaw,at]=mine?lands[i]:[0,0,0,starts],a=t-at;p.on=a>=0;if(a<0){Object.assign(p,{...mouth});continue}
    if(mine){
      // Out, down, up again a little, and flat.
      const f=.42,b=.24,k=clamp(a/(f+b)),h=a<f?mix(mouth.y,walk,(a/f)**2)+Math.sin(a/f*Math.PI)*.16:a<f+b?walk+Math.sin((a-f)/b*Math.PI)*.13:walk;Object.assign(p,{x:mix(mouth.x,x,k),z:mix(mouth.z,z,k),y:h+.015+i*.003,yaw:yaw+(1-k)*(3+i),t:k<1?(1-k)*9:-1});
    }else{
      // The yellow one stays on its edge. It goes round once, slower and slower, and gives up in front of his shoes, the right way up for anybody looking at his face.
      const k=clamp(a/rolls),e=1-(1-k)**1.7,u=e*(path.length-1),j=Math.min(path.length-2,Math.floor(u)),q=(n:number)=>path[clamp(n,0,path.length-1)],f=u-j,at=(c:0|1)=>{const [o,m,n,w]=[q(j-1)[c],q(j)[c],q(j+1)[c],q(j+2)[c]];return .5*(2*m+(n-o)*f+(2*o-5*m+4*n-w)*f*f+(3*m-o-3*n+w)*f*f*f)},nx=at(0),nz=at(1);
      const roll=e*15.7,c=clamp((a-rolls)/settles),stand=Math.abs(Math.cos(roll))*.13+Math.abs(Math.sin(roll))*.37;
      if(!c)Object.assign(p,{yaw:k<.02?0:Math.atan2(nx-p.x,nz-p.z)-east,x:nx,z:nz,y:walk+stand+Math.max(0,.3-a)*.6,t:roll});
      else Object.assign(p,{x:nx,z:nz,yaw:yellow+(1-c)**2*22,t:-Math.max(.001,c**.6),y:walk+.02+(1-c**.6)*.13});
    }
  }
}
const yellow=-east;
const tipped=(s:Story)=>s.move("ninth",{x:59,z:-194,yaw:Math.PI,on:false,y:walk+.16,t:0});

// A small cloud, in the colour of the bay that made it, and everybody's opinion of it.
function cloud(s:Story,i:number){
  const g=s.game,h=g.hero,b=bay(i),p=s.build(`cloud${i}`);Object.assign(p,{...b,y:walk+.2,yaw:i,t:0,on:true});s.n.boom=g.time;s.n.bay=i;
  if(near(h,b,3)&&h.state==="foot"){const a=angle(b,h);g.knock(Math.sin(a)*4,Math.cos(a)*4,.1)}
}
function air(s:Story,g:Game,dt:number){
  for(let i=0;i<4;i++){const p=g.sets.get(`cloud${i}`);if(!p)continue;p.t+=dt;p.y+=dt*.9;if(p.t>.9)s.strike(`cloud${i}`)}
  const since=g.time-(s.n.boom??-99),hot=since<2.4,to=hot?bay(s.n.bay):g.hero;for(const id of ["khan","moxie","invoice"])turn(s,id,to,dt);
  s.pose("khan",hot?undefined:"arms",hot?"umbrella":undefined);s.pose("moxie",hot?"kneel":s.quiet?"arms":undefined);s.pose("invoice","write","clipboard");
}
const labels=(s:Story):Dress=>({lost:lost(s,"labels"),field:{y:walk,yaw:-east,drums:homes,bays:[0,1,2,3].map(bay)},hear(news,n){
  if(news==="right"){if(!s.town.school.drums.every(d=>d.on))one(s,"right",5)}else if(news==="wrong"){cloud(s,n);s.cut();one(s,"bad")}else if(news==="slow")one(s,"slow",8);
}});

// Behind Safe Enough is somebody's idea of a street, and the people who work there are put there with it.
const behind:Point={x:-28.1,z:.7},marks=["984","874","997","654","998"];
function yard(s:Story,g:Game){
  const r=s.town.room!,add=(id:string,name:string,kind:string,x:number,z:number,to:[number,number],clip?:Clip,hold?:Hold)=>{const p=r.at(x,z),q=r.at(...to);g.actors.push(Object.assign(g.person(id,name,kind,p.x,p.z,angle(p,q),0,r.world.floor(p.x,p.z,r.y)),{fixed:true,state:"still",floor:undefined,clip,hold,cash:0}))};
  g.actors=[];s.move("course",Object.assign(s.build("course"),{x:r.door.x,z:r.door.z,y:r.y,yaw:r.yaw,text:"2--"}));s.move("dolly",Object.assign(s.build("dolly"),{...r.at(-20,-1.5),y:r.y,yaw:r.yaw}));
  s.move("crane",Object.assign(s.build("crane"),{...r.at(12,15.2),y:r.y,yaw:r.yaw,t:0}));
  // Moxie's tires, the crane and the lamp tower are as solid as they look, and beyond the rail there is ground for the people who watch, with a step for the examiners.
  if(!s.n.wall){s.n.wall=1;r.world.add(([[behind.x,1.65,2.6,.8,1.1],[12,15.2,2.2,2.2,3],[-19,17.5,3.2,2.4,7],[0,54,66,16,0],[4.6,49,5.6,1.2,.3]] as const).map(([x,z,w,d,h])=>({kind:h?"wall" as const:"deck" as const,...r.at(x,z),w,d,yaw:r.yaw,base:h?r.y:r.y-2,top:r.y+h,rise:0})))}
  add("moxie","Moxie","surfer",behind.x,behind.z,[-27,6.5]);add("invoice","Invoice","invoice",7,14.6,[8,14.6],"kneel");add("khan","Khan","khan",9.6,49.1,[4,30],"sit","cup");add("grip","Crew","crew",-21.2,-1.5,[0,-1.5],"push");g.actor("grip")!.state="drive";add("painter","Crew","crew",18.9,55.3,[20,58],"reach");
  ["retiree","suit","tourist"].forEach((kind,i)=>add("judge"+i,"Examiner",kind,6.3-i*1.7,48.7,[5-i,30],(["write","arms","read"] as const)[i],i?undefined:"clipboard"));
}
// The camera on the rails keeps up with him for as long as it has rails, and so does the man who pushes it.
function chase(s:Story,g:Game,dt:number){
  const r=s.town.room!,p=g.sets.get("dolly"),a=g.actor("grip");if(!p||!a)return;const {x}=r.local(g.hero),to=clamp(x,-24,24),n=s.n,was=n.dolly??-20,at=was+clamp((to-was)*dt*2.4,-dt*7,dt*7),q=r.at(at-1.2,-1.5);n.dolly=at;Object.assign(p,r.at(at,-1.5));Object.assign(a,q,{y:r.y+.03,vx:(q.x-a.x)/dt,vz:(q.z-a.z)/dt});
  // And the one on the crane swings round after him.
  const c=g.sets.get("crane");if(c)c.t+=wrap(angle(c,g.hero)-c.yaw-c.t)*Math.min(1,dt*1.6);
}
const cones=(s:Story):Dress=>({lost:lost(s,"cones"),hear(news,n){
  const g=s.game,score=(text:string)=>s.move("course",{text});if(news==="cone")score(["321","22-","1--"][Math.min(2,s.town.school.hits-1)]);else if(news==="gate"&&!s.town.school.hits)score(marks[n%5]);else if(news==="again"){score("---");if(n===3||n===6)s.town.tell("You may hit "+(n>3?"five":"three")+" cones now, and there is more time. Brake before the gate.")}
  if(news==="cone"){s.cut();if(n>4&&n<8&&!s.n.bent){s.n.bent=1;s.say("sheet-cone-4",0)}else if(s.town.school.tries<3)one(s,"cone",0,3)}
  else if(news==="gate"&&(n===3||n===6||n===8)&&!s.town.school.hits)one(s,"gate",3);
  else if(news==="pass"){g.actors=[];for(const name of ["course","dolly","crane"])s.strike(name);
    // The film has the picture from this very tick, so nobody sees the classroom he comes back through.
    s.song="";s.heat=0;s.advance()}
}});

// Films.
// What he says is what we see: Vale, the car that was wrecked, and the car that was not.
const quay={x:151,z:386.2},ramp=(s:Story,t:number)=>{const x=mix(156,180,t);Object.assign(s.go("real"),{x,z:389,yaw:east,y:x>166?1.31:1.2+.11*clamp((x-160)/6),vx:7,ground:true})};
const scrap=(s:Story,id:string)=>{s.game.cars=s.game.cars.filter(c=>c.id!==id);s.fleet.delete(id)};
// Vale, from the ground up: a good pair of shoes, two folded hands, and at last a face, with the sun going down at its shoulder. The camera never gets higher than his waist. He says nothing at all.
const ease=(t:number)=>{const k=clamp(t);return k*k*(3-2*k)},rise=(s:Story)=>ease((s.film!.t-.7)/1.6);
const vale=(k:number,far:number,fov:number):Look=>[quay.x-far*.94+.08,mix(1.42,2.12,k),quay.z-far*.341-.21,quay.x+.03,mix(1.42,2.64,k**.75),quay.z-.08,fov];
const chair:Shot[]=[
  {for:2.05,say:["sheet-chair-1"],tall:(_,k)=>[-108.6-k*.4,2.5,342.2,-117.4,2.3,338.9,50],from:()=>[-111.9,2.35,341.9,-118.6,2.2,339.2,40],to:()=>[-112.7,2.25,341.7,-117.6,2.15,338.8,40],fade:"in",begin(s){empty(s,{x:-114,z:338},24);sit(s);s.place(-122,337.4,east);s.stroll(-116.4,337.9)}},
  {for:2.6,say:["sheet-chair-2"],tall:(_,k)=>[-115.1-k*.12,2.6,339.2,-118,2.2,340,50],from:()=>[-114.2,2.7,341.4,-117.6,2.3,338.9,38],to:()=>[-114.5,2.65,341.2,-117.6,2.3,338.9,35],begin(s){s.place(-116.4,338,-.7)}},
  {for:3.7,hour:17.6,say:["sheet-chair-3"],tall:s=>vale(rise(s),3.1-rise(s)*.5,42),from:s=>vale(rise(s),3.1,32),to:s=>vale(rise(s),2.6,25),begin(s){s.move("ferry",Object.assign(s.build("ferry"),{t:1}));s.car("real","sedan",156,389,east,cream);s.put("vale",quay.x,quay.z,-.8)},tick(s,_,t){s.who("vale").yaw=mix(-.8,-1.85,ease((t-1.5)/1.7))}},
  {for:1.6,hour:19,tall:()=>[-120.6,1.75,340,-126.9,2.3,337,78],from:()=>[-120.3,1.65,340,-126.9,2.4,336.9,42],hand:.4,begin(s,g){s.say("sheet-chair-4",0);s.build("lot");g.put(s.go("stunt"),-109,337,east);s.car("double","sedan",-127,337,2.2,cream);s.build("twin").on=false},tick(s,g,t){
    // Nose first, onto its roof, and one wheel has somewhere else to be.
    const p=s.go("double"),w=g.sets.get("twin")!,f=clamp((t-.1)/.5),b=clamp((t-.6)/.4);Object.assign(p,{x:-127,z:337,vx:0,vy:0,vz:0,y:mix(12,2.62,f*f)+Math.sin(b*Math.PI)*.3,yaw:2.2+b*.2,pitch:mix(.9,Math.PI,f)+Math.sin(b*Math.PI)*.14,ground:false});
    if(f===1&&!s.n.flat){s.n.flat=1;w.on=true;g.emit("crash",{x:p.x,y:1.4,z:p.z},1);g.emit("break",{x:p.x,y:1.4,z:p.z},1,"crate")}const r=Math.max(0,t-.6);Object.assign(w,{x:-126.4+r*2.2,z:338.4+r*.5,yaw:1.35,t:r*7,y:1.54+Math.abs(Math.sin(r*5))*.7*Math.exp(-r*2)})}},
  {for:2,hour:17.9,tall:(s,k)=>[151.6+k*2,2.6,387,s.go("real").x+3,2.5,389,52],from:s=>[151.6,2.1,386.6,s.go("real").x+3,2.3,389.1,42],to:s=>[154.6,2.9,386.4,s.go("real").x+3,2.6,389,36],begin(s){s.move("lot",{on:false});s.strike("twin");scrap(s,"double")},tick:(s,_,t)=>ramp(s,t/2.2)},
  {for:3.7,hour:7.7,say:["sheet-chair-5"],tall:(_,k)=>[-115.2-k*.2,2.42,339.25+k*.05,-118.02,2.24,340,38],from:()=>[-115.75,2.42,339.35,-118.02,2.42,340.02,27],to:()=>[-116.05,2.44,339.45,-118.02,2.44,340.02,24],begin(s,g){g.put(s.go("stunt"),-128,337,east);s.pose("khan","sit")}},
  {for:2.7,say:["sheet-chair-6"],tall:(_,k)=>[-115.2,2.75+k*.06,339.1,-117.8,2.4,338.75,50],from:()=>[-113.4,2.75,342,-118.1,2.15,337.8,36],to:()=>[-113.8,2.8,341.8,-118.1,2.15,337.8,33],begin(s){s.put("khan",-117.8,338.75,2.2);s.place(-116.4,337.2,-.75)}},
];
// Off the roof of Safe Enough, past its own sign, and into something soft.
const top=1.15,fall=(s:Story,t:number)=>{const a=s.who("moxie"),k=clamp(t/top);Object.assign(a,{state:"down",until:s.game.time+1,spin:4.6,x:mix(52.9,55.6,k),z:mix(-190.6,-189.2,k),y:8.5+2.5*t-7*t*t,vy:t<top?-3:0,yaw:east})};
const arrive:Shot[]=[
  {for:1.95,tall:()=>[62.4,1.9,-186.3,55,5.1,-189.7,74],from:()=>[62.2,1.9,-186.3,54.7,5.5,-190.3,57],to:()=>[62,1.9,-186.4,54.8,4.4,-190.2,57],begin(s){clear(s);pavement(s,"door");s.place(60.4,-185.2,-2.4,"",walk);s.stroll(58.8,-187);s.put("khan",60.8,-190,-2.4,walk);s.walk("khan",58.3,-191.1,1.9);s.put("moxie",52.9,-190.6,east,8.5);s.n.mat=0},
    tick(s,g,t){const a=s.who("moxie"),q=t-.35;if(q<0)return;if(q<top){fall(s,q);return}if(!s.n.mat){s.n.mat=1;g.emit("land",{x:55.6,y:walk+.6,z:-189.2},1,"mat");s.pose("khan","clap")}g.sets.get("mat")!.t=q-top;Object.assign(a,{y:walk+.3,vy:0,until:g.time+1})}},
  // And there she is.
  {for:3.45,hand:.15,say:["sheet-door-1"],tall:(_,k)=>[59.3-k*.3,2.4,-192.1,55.6,3.05,-189.2,48],from:()=>[59.5,2.3,-192.3,55.6,3.15,-189.2,44],to:()=>[59,2.4,-191.9,55.6,3.2,-189.2,32],begin(s){pavement(s,"door");s.put("moxie",55.6,-189.2,2.15,walk+.75,"cheer")},tick(s,_,t){const a=s.who("moxie");a.y=walk+.75+Math.max(0,Math.sin(clamp(t/.5)*Math.PI))*.7;if(t>1.1)s.pose("moxie","point");if(t>2.4)s.pose("moxie","wave")}},
  {for:3.6,hand:.2,say:["sheet-door-2"],tall:(_,k)=>[58-k*.1,3.08,-194.8,56.05,2.72,-191.8,46],from:()=>[58.3,3.08,-194.7,56,2.8,-191.7,34],to:()=>[58.15,3.08,-194.5,55.95,2.82,-191.7,31],begin(s){pavement(s,"door");s.pose("moxie","listen")},tick(s,_,t){if(t>1.6)s.pose("moxie","arms")}},
  {for:1.8,hand:.2,say:["sheet-door-3"],tall:(_,k)=>[56.1,2.98,-189.9-k*.1,58.1,2.7,-193,52],from:()=>[56.3,3,-190.5,58.05,2.75,-193,44],to:()=>[56.4,2.98,-190.6,58.05,2.76,-193,42]},
  {for:2.4,hand:.2,say:["sheet-door-4"],tall:()=>[57.7,2.95,-193.6,55.95,2.72,-191.7,40],from:()=>[57.65,2.95,-193.6,55.8,2.82,-191.6,33],to:()=>[57.55,2.95,-193.5,55.8,2.84,-191.6,31],begin(s){s.pose("moxie","shrug")}},
  // Whoever was behind him a moment ago is at his elbow now, with the sun full on the red mask. He lets it go on for exactly as long as it is worth, and then he writes it down.
  {for:5.08,tall:(_,k)=>[59-k*.35,2.95,-193-k*.65,56.3,2.76+k*.1,-195,50-k*17],from:()=>[59.1,2.95,-192.8,56.5,2.72,-194.85,36],to:()=>[58.55,2.85,-193.55,56.3,2.94,-195,22],begin(s){s.say("sheet-door-5",0);s.put("invoice",56.3,-195,.66,walk,"bow");s.place(57.7,-193.2,angle({x:57.7,z:-193.2},s.who("invoice")),"",walk)},tick(s,_,t){if(t>1.1&&!s.n.beat){s.n.beat=1;s.pose("invoice","look","clipboard");s.hush();s.say("sheet-door-6",.45)}if(t>3.6)s.pose("invoice","write","clipboard")}},
];
const tin:Shot[]=[
  // He walks it in the way anybody walks a full drum: hands on the rim, one edge and then the other. Then it stands still, and something in it does not.
  {from:()=>[61.2,1.85,-196,58.7,2.3,-192.7,42],to:()=>[60.9,1.9,-195.9,58.75,2.3,-193.1,38],tall:(_,k)=>[60.3,1.9,-197,58.9-k*.1,2.25,-192.5-k*.5,48],say:["sheet-plates-1"],for:2.6,begin(s){s.cut();clear(s);pavement(s,"plates");s.place(59,-191.3,Math.PI,"",walk);s.stroll(59,-193.25);s.act("push");s.pose("moxie","arms")},tick(s,g,t){
    const z=Math.max(-194,g.hero.z-.74),go=Math.hypot(g.hero.vx,g.hero.vz)>.2,tip=go?Math.sin(t*9)*.15:Math.sin(t*41)*.035*clamp(t-1.2);s.move("ninth",{x:59,z,yaw:Math.PI*1.25,t:-1+tip,y:walk+Math.abs(Math.sin(tip))*.34});if(g.tick%(go?21:9)===0)g.emit("step",{x:59,y:walk,z},go?.6:.35,"tin")}},
  {from:()=>[60,2.8,-194.85,57.75,2.76,-195,36],to:()=>[59.85,2.8,-194.85,57.75,2.78,-195,33],for:3.8,say:["sheet-plates-2"],begin(s){s.act();s.pose("moxie","listen")}},
  {for:pours+.35,tall:s=>{const k=ease((s.film!.t-starts)/1.1);return [59.9+k,2.3,-199.2,59.5+k*2.3,2.1,-193.6,60]},from:()=>[60.3,1.9,-199.8,60.35,2.2,-193.6,43],to:()=>[60.25,1.85,-199.5,60.3,2.15,-193.6,42],begin(s){clear(s);tipped(s);s.act("push");s.pose("moxie","read");for(const id of ["moxie","invoice"])face(s,id,mouth);s.n.pour=0;s.game.emit("cue",mouth,1,"hush")},tick(s,g,t,dt){spill(s,t);for(const [,,,at] of [...lands,[0,0,0,starts]])if(t>=at+.42&&t-1/60<at+.42)g.emit("step",{x:60.6,y:walk,z:-194},1,"tin");
    // Everybody follows the yellow one.
    if(t>starts){const p=g.sets.get("plate6")!;s.pose("khan","read");for(const id of ["khan","moxie","invoice"])turn(s,id,p,dt)}}},
  // His face, what he is looking at, the right way up in front of him, and his face again.
  {for:2,tall:()=>[61.5,2.7,-193.8,63.2,2.98,-193.4,34],from:()=>[61.5,2.6,-194,63.2,2.98,-193.4,32],to:()=>[61.7,2.62,-193.9,63.2,3.04,-193.4,30],begin(s){s.pose("khan");s.who("khan").yaw=cast.plates.khan[2];s.say("sheet-plates-3",.4)}},
  {for:1.4,tall:(_,k)=>[60.1+k*.1,2.6,-193.45,62.3,2.2-k*.1,-193.4,64],from:()=>[59.95,2.5,-193.55,62.4,2.15,-193.42,50],to:()=>[60.05,2.5,-193.52,62.4,2.02,-193.4,48],begin(s){s.pose("khan","kneel")}},
  {for:2.6,say:["sheet-plates-4"],tall:(_,k)=>[62.75,2.55,-191.4-k*.1,63.2,2.45,-193.4,36],from:()=>[62.7,2.55,-191.3,63.1,2.52,-193.4,30],to:()=>[62.75,2.55,-191.4,63.1,2.52,-193.4,27],tick(s){s.who("khan").yaw=.1}},
];
// A street, if you stand in the right place. Then up, and it is all sticks and sandbags, and three people with score cards.
const inYard=(a:[x:number,y:number,z:number],b:[x:number,y:number,z:number],fov:number)=>(s:Story):Look=>{const r=s.town.room;if(!r)return [door.x,3,door.z,door.x+1,3,door.z,fov];const p=r.at(a[0],a[2]),q=r.at(b[0],b[2]);return [p.x,r.y+a[1],p.z,q.x,r.y+b[1],q.z,fov]};
const between=(a:(s:Story)=>Look,b:(s:Story)=>Look)=>(s:Story,k:number)=>{const u=a(s),v=b(s);return u.map((n,i)=>mix(n!,v[i]!,k)) as Look};
const reveal=[inYard([25,1.7,9],[31,3.4,46],54),inYard([25,5.2,-1.6],[-1,1.4,26],60)] as const;
const set:Shot[]=[
  {for:2.7,begin(s,g){s.cut();s.town.school.drive(cones(s));yard(s,g);s.say("sheet-cones-1",1.2)},from:reveal[0],to:reveal[1],tall:between(inYard([25,1.7,9],[31,4,46],70),inYard([25,6.4,-1.6],[-2,1.6,28],78))},
  // One of them has made up his mind already.
  {for:1.5,hand:.2,from:inYard([4.4,1.9,43.3],[4.7,1.35,48.6],40),to:inYard([4.4,1.9,43.6],[4.7,1.35,48.6],38),tall:between(inYard([3.3,2,44.4],[3.1,1.4,48.6],44),inYard([5.8,2,44.4],[6.1,1.4,48.6],44))},
  {for:2.2,hand:.2,from:inYard([-24.2,1.45,4],[-28.1,1.3,.9],36),to:inYard([-24.6,1.45,3.7],[-28.1,1.3,.9],32),tall:inYard([-24.6,1.6,4],[-28,1.2,1.1],50),begin:s=>s.pose("moxie","point"),tick(s,_,t){if(t>1.3)s.pose("moxie","kneel")}},
];
// The card in his hand, close enough to read, with his thumb on the edge of it. He shifts his weight, so there is a hand of room on either side.
const photo=(far:number,fov:number,y=2.61):Look=>[57.24+far*.765,y+.07,-193.67-far*.644,57.24,y,-193.67,fov];
const card:Shot[]=[
  {for:1.35,fade:"in",tall:()=>[58.4,3.05,-193.2,55.9,2.72,-193.9,54],from:()=>[58.5,2.95,-195.9,56,2.75,-193.9,36],to:()=>[58.3,2.95,-195.7,56,2.8,-193.9,34],begin(s,g){s.cut();clear(s);pavement(s,"card");s.say("sheet-card-1",.3);s.pose("moxie","reach","card");g.emit("punch",{x:56.2,y:walk+1.1,z:-193.9},.1)},tick(s,_,t){if(t>.8){s.pose("moxie","arms");s.act("read","card")}}},
  // The photograph.
  {for:2.05,from:()=>photo(.8,23),to:()=>photo(.7,23),tall:(_,k)=>photo(1.08-k*.05,29,2.56),begin(s,g){s.act("read","card");g.hero.yaw=angle(g.hero,s.who("khan"))}},
  {from:()=>[58.7,2.95,-194.4,57,2.76,-193.4,33],for:2.9,say:["sheet-card-2"],tick(s,_,t){if(t>.5)s.act(undefined,"card")}},
  // He opens his mouth, and nothing comes.
  {for:2.5,from:()=>[57.4,3.05,-194,58.9,3.02,-195,29],to:()=>[57.6,3.05,-194.13,58.9,3.06,-195,27],begin(s){s.pose("khan");s.pose("invoice","write","clipboard")}},
  {tall:()=>[58.6,2.95,-195.4,57,2.72,-197,46],from:()=>[58.6,2.95,-195.4,57,2.84,-197,34],for:3.1,say:["sheet-card-3"],begin(s){s.pose("invoice","write","clipboard")},tick(s,_,t){if(t>.7)s.pose("invoice","pat")}},
  {for:3.9,tall:(_,k)=>[56.8+k*.1,2.72,-195.15,58.9,2.86,-195.05,46],from:()=>[56.9,2.72,-195.15,58.95,3,-195.05,34],to:()=>[57,2.72,-195.15,58.95,3.02,-195.05,32],say:["sheet-card-4"],begin(s,g){s.act(undefined,"card");face(s,"khan",g.hero)}},
  {for:3.6,hand:.2,from:()=>[57.3,2.95,-194.75,55.25,2.8,-194.4,36],to:()=>[57.1,2.95,-194.7,55.25,2.82,-194.4,33],say:["sheet-card-5"],fade:"out",begin(s,g){s.pose("moxie","shrug");face(s,"moxie",g.hero)},tick(s,_,t){if(t>1.4)s.pose("moxie","point")}},
];

// Khan talks when the road is quiet, and stops talking when it matters. The gaps are his.
const talk:[id:number,after:number][]=[[0,1.2],[1,1],[2,.35],[3,.7],[4,2],[5,.3],[6,.5],[7,4],[8,.4],[9,.25]];
function drive(s:Story,g:Game,dt:number){
  const n=s.n,h=g.hero,c=s.go("stunt"),v=speed(c);c.mate="khan";
  if(h.ride!=="stunt"){
    n.out=(n.out??0)+dt;if(n.out>9&&s.quiet&&one(s,"wait",14))n.out=0;
    if((c.sunk||gap(c,h)>140)&&h.ground&&h.state==="foot"&&g.time>(n.tow??0)){n.tow=g.time+15;g.tow(c,h);g.emit("rescue",c)}return false;
  }
  // Whoever gets there early waits in the car with him until he has said it.
  n.here=near(h,kerb,12)&&v<5?1:0;if(n.here&&(n.said??0)>6&&s.quiet&&(n.rest??0)>1)return true;
  // The conversation comes first. Anything about his driving waits for the end of a sentence.
  const next=talk[n.said??0];if(s.quiet){n.rest=(n.rest??0)+dt;if(next&&n.rest>next[1]&&(v>4||next[0])&&!(n.here&&next[0]>6)){s.say(`sheet-ride-${next[0]}`,0);n.said=(n.said??0)+1;n.rest=0;return false}
    // There is no turning. That is the joke, so he waits for the straight.
    if(!next&&!n.turning&&n.rest>.9&&v>9&&Math.abs(h.x-28)<9&&h.z<290&&h.z>-165){n.turning=1;n.rest=0;s.say("sheet-ride-10",0);return false}}else n.rest=0;
  if(n.here||next&&(n.said??0)>0&&n.rest<next[1]&&next[0]!==7)return false;
  for(const e of g.events)if(e.kind==="crash"&&e.force>(next?.5:.28)&&near(e,h,3.2))one(s,"hit",next?30:11);
  n.idle=v<1.5?(n.idle??0)+dt:0;if(n.idle>7&&one(s,"wait",14))n.idle=0;
  const d=gap(h,kerb);n.best=Math.min(n.best??9999,d);if(d>n.best+90&&one(s,"wrong",16))n.best=d;
  return false;
}
const inside=(s:Story)=>s.game.hero.ride==="stunt";
const steps:Step[]=[
  {film:chair,end(s){for(const name of ["twin","ferry"])s.strike(name);s.move("lot",{on:false});scrap(s,"real");scrap(s,"double");const [,,x,z,yaw]=lead.vale;s.put("vale",x,z,yaw)}},
  {mark:[-128,337,east,"stunt"],todo:s=>s.n.here?"Hear him out":!inside(s)?"Get back in the car":near(s.game.hero,kerb,32)?"Stop at Safe Enough":"Drive Khan to Safe Enough",goal:s=>inside(s)?kerb:s.go("stunt"),
    begin(s,g){s.go("stunt").mate="khan";g.put(s.go("stunt"),-128,337,east);s.ride("stunt")},tick:drive},
  // Each film here dresses its own first shot, so a save made in the middle of one opens on it again.
  {mark:[60.4,-185.2,-2.4],film:arrive,end:s=>pavement(s,"door")},
  // With a drum in his arms the arrow is for the sea behind the row of bays. Which bay is the test.
  {mark:[60.3,-192.4,Math.PI],todo:"Take the label test",goal:s=>s.town.school.now==="labels"?s.town.school.goal??{x:67,z:bays.z}:{x:59.6,z:-199},
    begin(s){clear(s);pavement(s,"labels");s.n.on=0;for(let i=0;i<8;i++)s.strike(`drum${i}`)},
    tick(s,g,dt){
      const c=s.town.school,h=g.hero,on=c.now==="labels"&&!!c.by.field;air(s,g,dt);if(c.last.ok&&c.last.id==="labels"&&c.last.at>g.time-s.time)return true;
      // He may wander off. The drums will not.
      if(on&&!near(h,bays,46)){c.clear();return}
      if(!on&&!c.now&&near(h,bays,s.n.on?16:46)){const first=!s.n.on;c.labels(labels(s));s.n.on=1;if(first){s.town.tell("Read a drum by the windows, then carry it to its bay. The four bays are by the sea.",8);s.say("sheet-labels-1",.4)}}
      // It stands past the drums it came with, and he says so when he sees it.
      const cart=g.sets.get("cart");if(s.n.on&&!s.n.cart&&cart&&s.quiet&&near(h,cart,16)&&Math.abs(wrap(angle(h,cart)-g.view))<.4){s.n.cart=1;for(const i of [2,3])s.say(`sheet-labels-${i}`,.2)}
    },spots:s=>s.town.school.spots()},
  {mark:[59,-191.3,Math.PI],film:tin,end:(s,g)=>{pavement(s,"cones");g.emit("cue",g.hero,1,"back")}},
  {mark:[57,-193.4,-2],film:set,begin(s){if(s.cold)pavement(s,"cones")}},
  {mark:[57,-193.4,-2],todo:"Drive the cone course",indoors:true,goal:()=>door,
    // Straight from the film he is already at the wheel. From a save he walks in from the pavement.
    begin(s){if(s.town.room&&s.town.school.now==="cones"){s.n.on=1;s.town.tell(rule,8);if(!s.n.wall)yard(s,s.game)}else{pavement(s,"cones");s.n.on=0}},
    tick(s,g,dt){
      const t=s.town,c=t.school,on=t.room?.kind==="yard"&&c.now==="cones";
      // The first song since the wreck, and it opens with the tune. It gets worried when the clock does.
      if(on&&!s.song)g.emit("cue",g.hero,1,"hit");
      s.song=on?"strip":"";s.heat=on?c.left<10?.9:.5:0;
      if(!s.n.on&&!t.room&&!g.riding&&g.hero.state==="foot"&&s.time>.3){s.n.on=1;c.drive(cones(s))}
      if(on){if(!g.actors.some(a=>a.id==="moxie")){yard(s,g);if(!s.n.told){s.n.told=1;s.say("sheet-cones-1",.3)}}
        // He bills for a cone either way, but never for one that did not happen.
        if(!s.n.eight&&s.quiet&&(c.hits||c.gate>6)){s.n.eight=1;s.say(c.hits?"sheet-cones-2":"sheet-cones-3",0)}chase(s,g,dt)}
    },spots:s=>s.n.on?[{...door,y:walk,r:9,text:"Back to the cone course",go:()=>s.town.school.drive(cones(s))}]:[]},
  {mark:[57,-193.4,-2],film:card,end(s,g){if(s.town.room)pavement(s,"card");s.act();s.pose("invoice",undefined,"clipboard");const [x,z,yaw]=cast.card.max;if(!near(g.hero,{x,z},3))s.place(x,z,yaw,"",walk);s.walk("khan",53.6,-190.4,1.4);s.say("sheet-bill-1",3.5);
    // The rest is packed up once nobody can see it.
    for(const name of g.sets.keys())s.stale.add(name)}},
];
export const mission:Mission={id:"sheet",title:"Call Sheet",hour:7.7,pay:0,call:"Find Khan on the film set",at:[-118,336,1.57],air:{wet:.5},dress:morning,steps};

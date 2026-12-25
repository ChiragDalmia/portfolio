import type { Shot } from "../film.ts";
import type { Game } from "../game.ts";
import { speed } from "../ride.ts";
import type { Dress } from "../school.ts";
import { angle,clamp,mix,offset,wrap,type Point } from "../spatial.ts";
import type { Mission,Pose,Step,Story } from "../story.ts";
import { gap,near } from "./kit.ts";

// Scene 2. Two photographs, a quiet drive, two safety tests, and one drum too many.
const east=Math.PI/2,red="#b3121d",walk=1.44,door={x:52.4,z:-196},kerb:Point={x:49,z:-183};
// The label test stands on the boardwalk: drums by the windows of Safe Enough, bays with their backs to the sea.
const bays={x:63.4,z:-203},homes:Point[]=[0,1].flatMap(r=>[-3.3,-1.1,1.1,3.3].map(z=>({x:56.4+r*1.35,z:bays.z+z})));
const lost={
  labels:[["Not today","Two of those drums must never meet. You introduced them."],["Everybody out","It is only a small cloud. It is quite a good colour."],["Try again","Read, then carry. In that order it is a very easy job."]],
  cones:[["Three cones down","They are in a cone hospital. It is a shed."],["Again","You went through the gate. So did the gate."],["Out of time","Slow in, quick out. Not slow in, slow out, lunch."]],
} satisfies Record<string,[string,string][]>;
// One of four, in turn, and only when nobody is talking.
const one=(s:Story,base:string,every=0,of=4)=>{
  const t=s.game.time;if(!s.quiet||t-(s.told[base]??-99)<every)return false;s.told[base]=t;s.n[base]=(s.n[base]??0)+1;s.say(`sheet-${base}-${(s.n[base]-1)%of+1}`,0);return true;
};
// Some things cannot wait for the end of a sentence.
const cutin=(s:Story)=>{s.hush();s.free=0};
const face=(s:Story,id:string,to:Point)=>{const a=s.who(id);a.yaw=angle(a,to)};
const turn=(s:Story,id:string,to:Point,dt:number)=>{const a=s.who(id);a.yaw+=wrap(angle(a,to)-a.yaw)*Math.min(1,dt*4)};

// Nobody else came. Whoever happens to be passing is further down the street before the picture starts.
function empty(s:Story,p:Point,r:number,dx=-r*1.8,dz=0){
  const g=s.game;for(const a of g.actors)if(!a.fixed&&near(a,p,r)){const x=a.x+dx,z=a.z+dz;if(!g.world.hit(x,z,.45,g.world.floor(x,z,2),1.7))Object.assign(a,{x,z,state:"stroll",look:undefined,home:{x,z}})}
}
const clear=(s:Story)=>empty(s,{x:61,z:-194},9,0,26);
// The set on a Wednesday, and the car it left behind.
function morning(s:Story){
  s.build("lot").on=false;s.build("photos");s.car("stunt","coupe",-128,337,east,red);
  s.put("moxie",54.8,-195.4,east);s.put("invoice",58.5,-192.4,-2.2,walk,undefined);s.pose("invoice",undefined,"clipboard");for(const id of ["khan","moxie","invoice"])s.who(id).hush=s.game.time+90;
}
// Everything at Safe Enough, as far as the scene has got. It is the same whether he drove here or woke up here.
type Stage="door"|"labels"|"plates"|"cones"|"card";
const cast:Record<Stage,Record<"max"|"khan"|"moxie"|"invoice",[x:number,z:number,yaw:number]>>={
  door:{max:[57.1,-193.6,-2.2],khan:[56.3,-191.3,-2.6],moxie:[55,-195.3,.9],invoice:[58.4,-192.4,-2.3]},
  labels:{max:[59.6,-198.4,-2.8],khan:[58.4,-194.6,3],moxie:[60.4,-195.8,-2.7],invoice:[57,-194.4,3]},
  plates:{max:[59.1,-192.9,Math.PI],khan:[63.2,-193.4,-1.7],moxie:[57.9,-194,east],invoice:[57.6,-191.6,2.5]},
  cones:{max:[57,-193.4,-2],khan:[63.2,-193.4,-1.7],moxie:[55.3,-194.4,1],invoice:[58.7,-192.2,-2.4]},
  card:{max:[57,-193.4,-2],khan:[58.9,-195,-.9],moxie:[55.3,-194.4,1],invoice:[58.7,-192.2,-2.4]},
};
function pavement(s:Story,at:Stage){
  const g=s.game,c=s.go("stunt"),later=at==="cones"||at==="card";
  if(g.hero.ride!=="stunt"||at==="door"){if(g.hero.ride==="stunt"){g.hero.ride="";g.hero.state="foot"}c.driver="";c.mate="";g.put(c,kerb.x,kerb.z,.35)}
  // They have lines of their own today.
  for(const [id,[x,z,yaw]] of Object.entries(cast[at]))if(id==="max")s.place(x,z,yaw,"",walk);else s.put(id,x,z,yaw,walk).hush=g.time+90;
  s.pose("invoice","write","clipboard");s.pose("moxie",at==="labels"?"arms":undefined);s.build("bays");s.move("cart",Object.assign(s.build("cart"),at==="door"||at==="labels"?{x:61.4,z:-187.2,y:walk,yaw:.7}:{x:57.4,z:-189.6,y:walk,yaw:.7}));
  if(at!=="labels")for(let i=0;i<8;i++){const d=s.build(`drum${i}`),b=bay(i%4);if(at==="door")Object.assign(d,homes[i],{on:false,yaw:-east});else Object.assign(d,offset(b,-east,(i>3?.5:-.5)*.95,0),{on:true,yaw:-east})}
  const n=s.build("ninth");Object.assign(n,{x:at==="plates"?59:62.8,z:at==="plates"?-191.6:-188,yaw:Math.PI,t:0,on:true,y:walk});if(later){spill(s,99);tipped(s)}else for(let i=0;i<7;i++)s.strike(`plate${i}`);
}
const bay=(i:number)=>offset(bays,-east,[-6.6,-2.2,2.2,6.6][i],0);

// Tin. Each plate leaves the drum in its own time, lands twice, and lies where it was always going to lie.
const mouth={x:59.62,z:-194,y:walk+.42},lands:[x:number,z:number,yaw:number,at:number][]=[[60.5,-194.5,.6,.25],[60.9,-193.7,-1.9,.5],[60.35,-193.5,2.7,.62],[61.4,-194.6,1.2,.95],[61.1,-195.2,-.4,1.5],[61.75,-193.95,2.2,2.5]];
const path:[number,number][]=[[59.7,-194],[60.8,-193.95],[61.8,-194.05],[62.45,-193.5],[62.3,-192.75],[61.6,-192.55],[61.25,-193.05],[61.75,-193.5],[62.5,-193.3]],starts=3,rolls=2.9,settles=1;
export const pours=starts+rolls+settles;
function spill(s:Story,t:number){
  const g=s.game;
  for(let i=0;i<7;i++){
    const id="plate"+i,p:Pose=g.sets.get(id)??s.build(id),mine=i<6;const [x,z,yaw,at]=mine?lands[i]:[0,0,0,starts],a=t-at;p.on=a>=0;if(a<0){Object.assign(p,{...mouth});continue}
    if(mine){
      // Out, down, up again a little, and flat.
      const f=.42,b=.24,k=clamp(a/(f+b)),h=a<f?mix(mouth.y,walk,(a/f)**2)+Math.sin(a/f*Math.PI)*.16:a<f+b?walk+Math.sin((a-f)/b*Math.PI)*.13:walk;Object.assign(p,{x:mix(mouth.x,x,k),z:mix(mouth.z,z,k),y:h+.015+i*.003,yaw:yaw+(1-k)*(3+i),t:k<1?(1-k)*9:-1});
    }else{
      // The yellow one stays on its edge. It goes round once, slower and slower, and gives up against his shoe.
      const k=clamp(a/rolls),e=1-(1-k)**1.7,u=e*(path.length-1),j=Math.min(path.length-2,Math.floor(u)),q=(n:number)=>path[clamp(n,0,path.length-1)],f=u-j,at=(c:0|1)=>{const [o,m,n,w]=[q(j-1)[c],q(j)[c],q(j+1)[c],q(j+2)[c]];return .5*(2*m+(n-o)*f+(2*o-5*m+4*n-w)*f*f+(3*m-o-3*n+w)*f*f*f)},nx=at(0),nz=at(1);
      const roll=e*15.7,c=clamp((a-rolls)/settles),stand=Math.abs(Math.cos(roll))*.13+Math.abs(Math.sin(roll))*.37;
      if(!c)Object.assign(p,{yaw:k<.02?0:Math.atan2(nx-p.x,nz-p.z)-east,x:nx,z:nz,y:walk+stand+Math.max(0,.3-a)*.6,t:roll});
      else Object.assign(p,{x:nx,z:nz,yaw:yellow+(1-c)**2*22,t:-Math.max(.001,c**.6),y:walk+.02+(1-c**.6)*.13});
    }
  }
}
const yellow=1.2;
const tipped=(s:Story)=>s.move("ninth",{x:59,z:-194,on:false,y:walk+.16,t:0});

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
const labels=(s:Story):Dress=>({lost:lost.labels,field:{y:walk,yaw:-east,drums:homes,bays:[0,1,2,3].map(bay)},hear(news,n){
  if(news==="right"){if(!s.town.school.drums.every(d=>d.on))one(s,"right",5)}else if(news==="wrong"){cloud(s,n);cutin(s);one(s,"bad")}else if(news==="slow")one(s,"slow",8);
}});

// Behind Safe Enough the yard belongs to other people, so the two who came along are put there with it.
function yard(s:Story,g:Game){
  const r=s.town.room!,add=(id:string,name:string,x:number,z:number,to:[number,number],clip?:"kneel"|"cheer"|"arms")=>{const p=r.at(x,z),q=r.at(...to),a=g.person(id,name,id==="moxie"?"surfer":id,p.x,p.z,angle(p,q),0,200);Object.assign(a,{fixed:true,state:"still",floor:undefined,clip,cash:0});g.actors.push(a)};
  g.actors=[];add("moxie","Moxie",-19,1.6,[-27,6.5]);add("invoice","Invoice",7,14.6,[8,14.6],"kneel");s.say("sheet-cones-1",.3);s.say("sheet-cones-2",1.4);
}
const cones=(s:Story):Dress=>({lost:lost.cones,hear(news,n){
  const g=s.game;if(news==="cone"){cutin(s);if(n>4&&n<8&&!s.n.bent){s.n.bent=1;s.say("sheet-cone-4",0)}else one(s,"cone",0,3)}
  else if(news==="gate"&&(n===3||n===6||n===8)&&!s.town.school.hits)one(s,"gate",3);
  else if(news==="pass")g.actors=g.actors.filter(a=>a.id!=="moxie"&&a.id!=="invoice");
}});

// Films.
const chair:Shot[]=[
  {for:2.3,tall:(_,k)=>[-111.8-k*.5,2.55,341.6,-117.4,2.1,339.35,52],from:()=>[-111.9,2.35,341.9,-118.6,2.2,339.2,40],to:()=>[-112.9,2.25,341.6,-118.4,2.15,339.4,38],fade:"in",begin(s){empty(s,{x:-114,z:338},24);s.place(-122,337.4,east);s.stroll(-116.4,337.9);s.put("khan",-118,340,east,undefined,"sit");s.pose("khan","sit","cup")}},
  {from:()=>[-114.2,2.7,341.4,-117.6,2.3,338.9,40],for:5.3,say:["sheet-chair-1","sheet-chair-2"],begin(s){s.place(-116.4,338,-.7);s.pose("khan","sit","cup")}},
  {tall:(_,k)=>[-117.3,3.5-k*.1,340.02,-116.98,1.7,340,64],from:()=>[-118.05,2.85,340.02,-116.98,1.7,340,30],to:()=>[-117.85,2.6,340.02,-116.95,1.7,340,27],for:4.7,say:["sheet-chair-3"]},
  {from:()=>[-115.75,2.42,339.35,-118.02,2.42,340.02,27],to:()=>[-116.05,2.44,339.45,-118.02,2.44,340.02,24],for:7.1,say:["sheet-chair-4","sheet-chair-5"],begin(s){s.pose("khan","sit")}},
];
const arrive:Shot[]=[
  {tall:(_,k)=>[60.6-k*.5,2.55,-196.3,57,2.45,-192.6,54],from:()=>[60.9,2.35,-197.9,56.4,2.4,-193,42],to:()=>[60,2.4,-197.5,56,2.45,-193.6,38],for:3.7,say:[],begin(s){clear(s);s.say("sheet-door-1",0);pavement(s,"door");const [x,z]=cast.door.max;s.place(58.9,-189.6,-2.6,"",walk);s.stroll(x,z);s.put("khan",57.6,-188.4,-2.7,walk);s.walk("khan",56.3,-191.3,1.9);s.put("moxie",53.2,-196,1.2,walk);s.walk("moxie",55,-195.3,1.7)},tick(s,g,t,dt){if(t>1.3)turn(s,"moxie",g.hero,dt);if(t>1.6)turn(s,"khan",s.who("moxie"),dt)}},
  {hand:.2,from:()=>[56.9,2.95,-194.7,54.95,2.82,-195.3,34],to:()=>[56.6,2.95,-194.8,54.95,2.85,-195.3,32],for:3.2,say:["sheet-door-2"],begin(s){pavement(s,"door");s.pose("moxie","point")}},
  {hand:.2,from:()=>[55.2,2.92,-194.1,57.4,2.68,-193.4,38],for:4.9,say:[],begin(s){s.say("sheet-door-3",0);s.say("sheet-door-4",0);s.pose("moxie","shrug")}},
  {from:()=>[56.4,2.95,-193.4,58.4,2.78,-192.4,34],for:3.2,say:[],begin(s,g){s.say("sheet-door-5",0);s.pose("invoice","bow","clipboard");g.hero.yaw=angle(g.hero,s.who("invoice"))},tick(s,_,t){if(t>.9)s.pose("invoice",undefined,"clipboard")}},
  {for:3.3,from:()=>[56.8,3.05,-193.1,58.4,3,-192.4,27],to:()=>[57,3.05,-193,58.4,3,-192.4,25],begin(s){s.pose("invoice","read","clipboard");s.say("sheet-door-6",1.05)},tick(s,_,t){if(t>1)s.pose("invoice","write","clipboard")}},
];
const tin:Shot[]=[
  // Low, on the planks, with the drum coming.
  {from:()=>[60.8,1.72,-195.9,58.9,2.3,-192.4,42],to:()=>[60.7,1.76,-196.1,58.9,2.3,-193.2,42],say:["sheet-plates-1"],for:2.7,begin(s){cutin(s);clear(s);pavement(s,"plates");s.place(59.1,-190.8,Math.PI,"",walk);s.stroll(59.1,-192.9);s.act("push")},tick(s,g,t){const k=clamp(t/2.1),d=2.4*(1-(1-k)**1.5);s.move("ninth",{z:-191.6-d,t:d/.37,yaw:Math.PI+Math.sin(t*31)*.03*(1-k)});if(g.tick%11===0&&k<1)g.emit("step",{x:59,y:walk,z:-191.6-d},.6,"tin")}},
  {from:()=>[59.6,2.7,-195.2,57.9,2.75,-194,36],to:()=>[59.4,2.7,-195,57.9,2.75,-194,33],for:3.8,say:["sheet-plates-2"],begin(s){s.act();s.pose("moxie","listen")}},
  {for:pours+.7,from:()=>[64.2,2.15,-191.7,60.7,1.75,-194.2,42],to:()=>[64.35,1.85,-192.5,61.9,1.6,-194,38],begin(s){clear(s);tipped(s);s.pose("moxie","reach");s.n.pour=0},tick(s,g,t){spill(s,t);for(const [,,,at] of [...lands,[0,0,0,starts]])if(t>=at+.42&&t-1/60<at+.42)g.emit("step",{x:60.6,y:walk,z:-194},1,"tin");if(t>4.4)s.pose("moxie")}},
  {for:2.4,from:()=>[61.7,2.25,-194.1,63.2,2.95,-193.4,34],to:()=>[61.9,2.3,-194,63.2,2.98,-193.4,29],begin(s){s.say("sheet-plates-3",.7)}},
  {from:()=>[60.35,2.55,-195.1,62.7,2.17,-193.4,45],to:()=>[60.6,2.5,-194.95,62.7,2.2,-193.4,43],for:3.2,say:["sheet-plates-4"],begin(s){s.pose("khan","kneel")}},
];
const card:Shot[]=[
  {from:()=>[58.5,2.95,-195.9,56,2.75,-193.9,36],to:()=>[58.3,2.95,-195.7,56,2.8,-193.9,34],for:3.2,say:["sheet-card-1"],fade:"in",begin(s,g){cutin(s);clear(s);pavement(s,"card");s.pose("moxie","reach","envelope");g.emit("punch",{x:56.2,y:walk+1.1,z:-193.9},.1)},tick(s,_,t){if(t>.7){s.pose("moxie","arms");s.act("read","envelope")}}},
  {from:()=>[58.7,2.95,-194.4,57,2.76,-193.4,33],for:3.1,say:["sheet-card-2"],begin(s,g){g.hero.yaw=angle(g.hero,s.who("khan"));s.act("read","envelope")},tick(s,_,t){if(t>.5)s.act(undefined,"envelope")}},
  // He opens his mouth, and nothing comes.
  {for:2.7,from:()=>[57.4,3.05,-194,58.9,3.02,-195,29],to:()=>[57.7,3.05,-194.2,58.9,3.04,-195,23],begin(s){s.pose("khan");s.pose("invoice","write","clipboard")}},
  {tall:(_,k)=>[57.8,3.02,-193.05,58.7,2.8,-192.2,60],from:()=>[57.2,3.05,-193.3,58.7,2.95,-192.2,31],for:3.1,say:["sheet-card-3"],begin(s){s.pose("invoice","write","clipboard")},tick(s,_,t){if(t>.7)s.pose("invoice","pat")}},
  {for:3.9,from:()=>[55.55,3.1,-193.05,58.6,2.8,-194.95,36],to:()=>[55.7,3.08,-193.15,58.6,2.8,-194.95,33],say:["sheet-card-4"],begin(s,g){s.act(undefined,"envelope");face(s,"khan",g.hero)}},
  {for:3.6,hand:.2,from:()=>[57.3,2.95,-194.75,55.25,2.8,-194.4,36],to:()=>[57.1,2.95,-194.7,55.25,2.82,-194.4,33],say:["sheet-card-5"],fade:"out",begin(s,g){s.pose("moxie","shrug");face(s,"moxie",g.hero)},tick(s,_,t){if(t>1.4)s.pose("moxie","point")}},
];

// Khan talks when the road is quiet, and stops talking when it matters. The gaps are his.
const talk:[id:number,after:number][]=[[1,1.4],[2,.35],[3,.7],[4,2],[5,.3],[6,.5],[7,4],[8,.4],[9,.25]];
function drive(s:Story,g:Game,dt:number){
  const n=s.n,h=g.hero,c=s.go("stunt"),v=speed(c);c.mate="khan";
  if(h.ride!=="stunt"){
    n.out=(n.out??0)+dt;if(n.out>9&&s.quiet&&one(s,"wait",14))n.out=0;
    if((c.sunk||gap(c,h)>140)&&h.ground&&h.state==="foot"&&g.time>(n.tow??0)){n.tow=g.time+15;g.tow(c,h);g.emit("rescue",c)}return false;
  }
  // Whoever gets there early waits in the car with him until he has said it.
  n.here=near(h,kerb,9)&&v<5?1:0;if(n.here&&(n.said??0)>5&&s.quiet&&(n.rest??0)>1)return true;
  // The conversation comes first. Anything about his driving waits for the end of a sentence.
  const next=talk[n.said??0];if(s.quiet){n.rest=(n.rest??0)+dt;if(next&&n.rest>next[1]&&(v>4||next[0]!==1)&&!(n.here&&next[0]>6)){s.say(`sheet-ride-${next[0]}`,0);n.said=(n.said??0)+1;n.rest=0;return false}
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
  {film:chair,end(s){s.put("khan",-118,340,east)}},
  {mark:[-128,337,east,"stunt"],todo:s=>s.n.here?"Hear him out":inside(s)?"Drive Khan to Safe Enough":"Get back in the car",goal:s=>inside(s)?kerb:s.go("stunt"),
    begin(s,g){s.go("stunt").mate="khan";g.put(s.go("stunt"),-128,337,east);s.ride("stunt")},tick:drive},
  {film:arrive,end:s=>pavement(s,"door")},
  {mark:[59.6,-198.4,-2.8],todo:"Take the label test",goal:s=>near(s.game.hero,bays,30)?s.town.school.goal:{x:59.6,z:-199},
    begin(s){pavement(s,"labels");s.n.on=0;for(let i=0;i<8;i++)s.strike(`drum${i}`)},
    tick(s,g,dt){
      const c=s.town.school,h=g.hero,on=c.now==="labels"&&!!c.by.field;air(s,g,dt);if(c.last.ok&&c.last.id==="labels"&&c.last.at>g.time-s.time)return true;
      // He may wander off. The drums will not.
      if(on&&!near(h,bays,46)){c.clear();return}
      if(!on&&!c.now&&near(h,bays,s.n.on?16:46)){const first=!s.n.on;c.labels(labels(s));s.n.on=1;if(first)for(const i of [1,2,3])s.say(`sheet-labels-${i}`,.4)}
    },spots:s=>s.town.school.spots()},
  {film:tin,end:s=>pavement(s,"cones")},
  {mark:[57,-193.4,-2],todo:"Drive the cone course",indoors:true,goal:()=>door,
    begin(s){pavement(s,"cones");s.n.on=s.n.there=0},
    tick(s,g){
      const t=s.town,c=t.school;if(c.last.ok&&c.last.id==="cones"&&c.last.at>g.time-s.time)return true;
      if(!s.n.on&&!t.room&&!g.riding&&g.hero.state==="foot"&&s.time>.3){s.n.on=1;c.drive(cones(s))}
      if(t.room?.kind==="yard"&&c.now==="cones"){if(!g.actors.some(a=>a.id==="moxie"))yard(s,g)}
    },spots:s=>s.n.on?[{...door,y:walk,r:9,text:"Back to the cone course",go:()=>s.town.school.drive(cones(s))}]:[]},
  {film:card,end(s,g){if(s.town.room)pavement(s,"card");s.act();s.pose("invoice",undefined,"clipboard");const [x,z,yaw]=cast.card.max;if(!near(g.hero,{x,z},3))s.place(x,z,yaw,"",walk);s.walk("khan",53.6,-190.4,1.4);s.say("sheet-bill-1",3.5);
    // The rest is packed up once nobody can see it.
    for(const name of g.sets.keys())s.stale.add(name)}},
];
export const mission:Mission={id:"sheet",title:"Call Sheet",hour:9.5,pay:0,call:"Find Khan on the film set",at:[-118,336,1.57],air:{wet:.5},dress:morning,steps};

import type { Look,Shot } from "../film.ts";
import type { Actor,Vehicle } from "../game.ts";
import { speed } from "../ride.ts";
import { angle,clamp,mix,offset,smooth,wrap,type Point } from "../spatial.ts";
import type { Mission,Step,Story } from "../story.ts";
import { roads } from "../trail.ts";
import { abreast,ahead,gap,near } from "./kit.ts";

// 8. SECOND UNIT. The town turns its back, five posters go up, a convoy learns to queue, and the back row of the drive-in has keys.
const lose=(s:Story,sheets:[string,string][])=>{s.now!.lost=sheets[(s.takes-1)%sheets.length];return "fail" as const};
const n=(s:Story,k:string)=>s.n[k]??0;
// One of a family of lines, in turn, and never on top of somebody.
const chat=(s:Story,family:string,of:number,every=9)=>{if(s.game.time<n(s,"next-"+family)||!s.quiet)return false;s.say(`unit-${family}-${n(s,"bark-"+family)%of+1}`,0);s.n["bark-"+family]=n(s,"bark-"+family)+1;s.n["next-"+family]=s.game.time+every;return true};
// The light goes while they work.
const sun=(hour:number)=>{mission.hour=hour};
// Two of them are a head shorter than the rest, two are taller by a head of hair, and a lens that forgets it cuts somebody.
const brow:Record<string,number>={nana:1.17,gupta:1.24,rosa:1.38,khan:1.6,skeet:1.6};
// Whoever drives into the lens has gone round by the next street.
const bypass=(s:Story,at:Point,r=13)=>{for(const c of s.game.cars)if(c.driver==="npc"&&c.track&&!c.keep&&near(c,at,r)){const l=c.track.length;s.game.place(c,c.track,(c.s+c.dir*44+l)%l,c.dir)}};
// A close shot: so far in front of a face, a little to one side, looking at it.
const face=(s:Story,id:string,d=1.7,side=.5,fov=30):Look=>{const a=id==="max"?s.game.zip:s.who(id),yaw=id==="max"?s.game.hero.yaw:a.yaw,p=offset(a,yaw,side,d),e=a.y+(brow[id]??1.5);return [p.x,e+.08,p.z,a.x,e-.05,a.z,fov]};
// The same, seen from just beside whoever they are talking to, or from beside a place.
const talk=(s:Story,id:string,to:string|Point,d=1.6,side=.45,fov=29):Look=>{const g=s.game,a=id==="max"?g.zip:s.who(id),p=offset(a,angle(a,typeof to==="object"?to:to==="max"?g.hero:s.who(to)),side,d),e=a.y+(brow[id]??1.5);return [p.x,e+.1,p.z,a.x,e-.05,a.z,fov]};
// A face on a phone: the same place, and only as much wider as shoulders need.
const upon=(f:(s:Story)=>Look,to=f)=>(s:Story,k:number):Look=>{const l=mixed(f(s),to(s),k);l[6]=l[6]!*1.4;return l};

// The town is told to be afraid of him, politely, and it does as it is asked. Whoever is near stops, and turns away, or lifts a phone.
const wary=new WeakMap<Story,Set<Actor>>();
export const thaw=(s:Story,all=true)=>{const l=wary.get(s),h=s.game.hero;for(const a of l??[])if(all||gap(a,h)>52){if(a.state==="still"&&!a.fixed)a.state="stroll";a.clip=a.hold=undefined;l!.delete(a)}};
export function chill(s:Story,dt:number,share=1){
  const g=s.game,h=g.hero;let l=wary.get(s);if(!l)wary.set(s,l=new Set());
  if(g.tick%10===0){
    thaw(s,false);
    for(const a of g.actors)if(!a.fixed&&!l.has(a)&&a.kind!=="goon"&&a.kind!=="cop"&&a.roll<share&&(a.state==="stroll"||a.state==="greet"||a.state==="chat"||a.state==="cheer"||a.state==="film")&&near(a,h,38)){a.state="still";a.goal=undefined;l.add(a)}
  }
  for(const a of l){
    if(a.state!=="still"||a.fixed){a.clip=a.hold=undefined;l.delete(a);continue}
    const d=gap(a,h),kind=Math.floor(a.roll*97)%3,to=angle(a,h);a.hush=g.time+4;
    // A third of them simply show him their backs.
    a.clip=kind===0?"arms":kind===1?"phone":d<17?"point":undefined;a.hold=kind===1?"phone":undefined;a.yaw+=wrap(to+(kind?0:Math.PI)-a.yaw)*Math.min(1,dt*4.5);
  }
}

// The poster run.
const blue="#2f7fd6",sides:[number,number,number][]=[[44,112,-Math.PI/2],[-14,238.6,0],[-99.6,206,Math.PI/2],[-206,262,-Math.PI/2],[60,360,Math.PI]],order=[3,2,1,0,4],boards=sides.map(([x,z,yaw])=>({x,z,yaw,stand:offset({x,z},yaw,0,6)}));
const hatch=(s:Story,x:number,z:number,yaw:number)=>s.car("blue","hatch",x,z,yaw,blue);
const owners=[["otis","Otis","foodie"],["rosa","Rosa","dancer"],["lulu","Lulu","surfer"],["hank","Hank","retiree"],["della","Della","retiree"]] as const;
const owner=(s:Story,i:number,x:number,z:number,yaw:number)=>s.extra(owners[i][0],owners[i][1],owners[i][2],x,z,yaw);
const pasted=(s:Story)=>{for(const i of order)s.posters.add(i)};
const left=(s:Story)=>order.filter(i=>!s.posters.has(i));
const aboard=(s:Story)=>{const c=s.go("blue");c.mate="nico";s.game.named.add("nico");s.who("nico").hold="bill";return c};
// The paste goes along behind, in a shopping cart, on a piece of string.
const lines=new WeakMap<Story,number[][]>();
const free=(s:Story)=>{const w=s.game.world,old=s.solid.get("cart");if(old){w.remove(old);s.solid.delete("cart")}};
function tow(s:Story,c:Vehicle){
  const p=s.game.sets.get("cart")!,h=offset(c,c.yaw,0,-2.5),to=angle(p,h),d=gap(p,h);if(d>9){Object.assign(p,offset(c,c.yaw,0,-4.2),{yaw:c.yaw})}else{p.yaw+=wrap(to-p.yaw)*.5;p.x=h.x-Math.sin(to)*1.7;p.z=h.z-Math.cos(to)*1.7}
  p.y=s.game.world.floor(p.x,p.z,c.y+1);
}
// Loose, it has its own idea of the way, and it is the right one.
function roll(s:Story,dt:number){
  const g=s.game,h=g.hero,p=g.sets.get("cart")!,l=lines.get(s)!,v=Math.hypot(h.vx,h.vz),mine=abreast(l,h).s,k=s.n,total=abreast(l,h).total||1e9;
  const fore=k.cart-mine,shy=!k.passed||g.time<k.passed+4.4,want=fore<15?Math.max(12,v+11):fore<24&&shy?Math.max(7,v):shy?v*.7:Math.min(13,v*.8+4);k.pace=mix(n(s,"pace"),want,Math.min(1,dt*2));k.cart+=k.pace*dt;
  const a=ahead(l,k.cart),b=ahead(l,k.cart+4),yaw=angle(a,b),o=offset(a,yaw,-3.1+Math.sin(g.time*3)*.5,0);p.x+=(o.x-p.x)*Math.min(1,dt*5);p.z+=(o.z-p.z)*Math.min(1,dt*5);p.y=g.world.floor(p.x,p.z,p.y+1.2);p.yaw=yaw+Math.sin(g.time*9)*.12;
  // It stays in front of the hood until both of them have had their say, and only then can it be caught.
  if(!k.passed&&fore>7&&s.quiet){k.passed=g.time;s.say("unit-cart-1",0);s.say("unit-cart-2",.2)}
  if(k.cart>total-4){k.loose=2;const b=boards[k.for];s.move("cart",{...offset(b,b.yaw,4.6,3.4),yaw:b.yaw+2.2})}
  else if(!shy&&g.riding&&near(p,h,4.8)){k.loose=3;s.n.left+=8;s.say("unit-cart-3",0);g.emit("coin",p,.8);g.emit("shut",p,.4)}
}
// Somebody is always just reading it as he comes round the corner.
function cast(s:Story){
  const h=s.game.hero,b=left(s).sort((p,q)=>gap(boards[p].stand,h)-gap(boards[q].stand,h))[0];if(b===undefined||n(s,"cast")===b+1||gap(boards[b],h)<34)return;
  s.n.cast=b+1;const o=boards[b],i=s.posters.size,at=(r:number,f:number)=>{const p=offset(o,o.yaw,r,f);return [p.x,p.z] as const};
  if(i<4){const [x,z]=at(-5.2,3.2);owner(s,i,x,z,o.yaw+.5);if(i===3){const [u,v]=at(-6.6,3);owner(s,4,u,v,o.yaw+.9)}}
  const [x,z]=at(6.4,5);s.extra("local","Neighbour","tourist",x,z,o.yaw);
}
// Up it goes, and the one person it was for has something in her pocket.
function stick(s:Story,i:number){
  const g=s.game,h=g.hero,k=s.n,b=boards[i],up=s.posters.size,at=(r:number,f:number)=>offset(b,b.yaw,r,f);if(s.posters.has(i))return;
  cast(s);s.posters.add(i);k.last=i;k.stuck=g.time;k.slow=.35;if(k.left!==undefined&&up<4)k.left+=9;g.emit("parcel",h,1);g.emit("punch",{x:h.x,y:h.y+1.2,z:h.z},.5,"pads");s.pose("nico","reach");
  if(up===4)s.town.tell("All five are up");const due=s.queue.filter(q=>/cart-2|paste|load-3/.test(q.id));s.hush();s.queue.push(...due);if(k.loose===2&&k.for===i){s.say("unit-cart-4",.1);s.say("unit-cart-5");k.loose=4}
  if(up<4){s.say(`unit-key-${up+1}`,k.loose===4?.1:.35);const a=s.who(owners[up][0]),to=at(-1.6,2.4);if(a&&gap(a,b)<30){a.hush=g.time+9;s.walk(a.id,to.x,to.z,2.6);k.reads=up+1}}
  if(up===0)s.say("unit-load-3",.4);
}
// What each of them does about it. Small, and seen out of the side window.
function read(s:Story){
  const i=n(s,"reads")-1;if(i<0)return;const a=s.who(owners[i][0]),b=boards[n(s,"last")],t=s.game.time-n(s,"stuck");if(!a)return;
  if(t<1.6)return;if(a.state==="follow"&&i!==2)s.put(a.id,a.x,a.z,b.yaw+Math.PI);
  if(i===0)s.pose("otis",t<3.4?"look":"read",t<3.4?undefined:"keys");
  if(i===1){if(t<3.6)s.pose("rosa","read","envelope");else{s.pose("rosa","arms");a.yaw=b.yaw}}
  // She does not wait for the answer.
  if(i===2&&t>2.6&&a.state!=="follow"){const to=offset(b,b.yaw,-30,3);s.walk("lulu",to.x,to.z,7)}
  if(i===2&&t<=2.6)s.put("lulu",a.x,a.z,angle(a,s.game.hero),undefined,"point");
  if(i===3){s.pose("hank",t<3?"point":"look");const d=s.who("della");if(d&&t>2.4&&d.state!=="follow"){const to=offset(b,b.yaw,-26,4);s.walk("della",to.x,to.z,3.4)}}
}

// The yard. A ring for a convoy to go round, anticlockwise, and a line for it to wait in.
const mid={x:-268,z:369.6},ring=Array.from({length:44},(_,i)=>{const a=-i/44*Math.PI*2;return [mid.x+15*Math.sin(a),mid.z-4.9*Math.cos(a)]}),slots=[-284.4,-278.6,-272.8,-267,-261.2,-255.4];
const crew=["ferro","skeet","gupta","rosa","moxie","khan"],fleet:[string,string][]=[["van","#2b4a7c"],["buggy","#ff7a2a"],["cart","#f1e8d2"],["convertible","#f2789f"],["pickup","#3fb7a5"],["hatch",blue]];
const own=(s:Story,i:number)=>s.go(i===5?"blue":"class"+i);
const set=(c:Vehicle,x:number,z:number,yaw:number,v=0)=>{Object.assign(c,{x,z,yaw,vx:Math.sin(yaw)*v,vz:Math.cos(yaw)*v,vy:0,spin:0,pitch:0,roll:0,daze:0})};
// Six drivers beside six cars, or shoulder to shoulder in front of him, where a camera can see what they think of it.
const max={x:-270,z:366.2},row=(i:number)=>({x:-272.7+i*1.06,z:372-Math.abs(i-2.5)*.16});
function line(s:Story,close=false){
  for(let i=0;i<6;i++){const c=own(s,i),p=close?row(i):{x:slots[i]+(i===5?-1.9:.2),z:i===5?374.6:372.6};c.driver=c.mate="";c.goal=undefined;set(c,slots[i],376.6,Math.PI);c.y=1.2;s.put(crew[i],p.x,p.z,close?angle(p,max):Math.PI,1.2);s.who(crew[i]).hush=s.game.time+9}
  if(close)s.put("nana",-274.1,369.9,1.9,1.2,"arms");else s.put("nana",-270.4,367.2,.35,1.2,"arms");s.who("nana").hush=s.game.time+9;
}
// Passers-by watch from the doors. Nobody is ever stood where six cars are learning.
const clear=(s:Story)=>{for(const a of s.game.actors)if((!a.fixed||cold.some(([id])=>id===a.id))&&a.x>-296&&a.x<-242&&a.z>356&&a.z<383.4)Object.assign(a,{z:385.6+a.roll*3,goal:undefined,home:{x:a.x,z:388}})};
function yard(s:Story){
  const g=s.game;clear(s);s.extra("rosa","Rosa","dancer",slots[3],372.6,Math.PI);g.named.add("rosa");for(let i=0;i<5;i++)s.car("class"+i,fleet[i][0],slots[i],376.6,Math.PI,fleet[i][1]);hatch(s,slots[5],376.6,Math.PI);line(s);
}
// After the sum everybody is looking at him.
function settle(s:Story){yard(s);for(const id of [...crew,"nana"])if(id!=="khan"){const o=s.who(id);o.yaw=angle(o,s.who("khan"))}s.put("moxie",-266,373.4,1.4)}
const steps=["enrol","ident","train","attend","assess","issue","check"],rows:[string,string][]=[["Sign everybody up","Enrolment"],["Check who they are","Identity"],["Show them how","Training"],["Call the register","Attendance"],["Test them","Assessment"],["Hand out the passes","Certificates"],["Check the passes at the gate","Verification"]],
  offers=[[4,0,5],[3,5,1],[2,6,5],[5,3,4],[6,4,5],[6,5]],
  // What is wrong with an answer that comes too soon. It is said once, and stays beside it.
  soon:Record<number,string>={3:"You can't call a name nobody has checked.",4:"Nobody has shown them how yet.",5:"That comes after the test.",6:"Nobody has a pass to check."};
function ask(s:Story){
  const r=n(s,"round");line(s,true);s.put("nana",-277.6,369,1.4,1.2,"arms");s.pose("skeet",r%2?"look":"wave");s.pose("moxie",r%2?"shrug":"read",r%2?undefined:"clipboard");s.pose("khan","arms");s.cuts++;s.n.act=-1;
  s.town.open({title:"One safe convoy",text:r?"Step "+(r+1)+" of 7. What comes next?":"Seven steps, in the right order. What comes first?",rows:offers[r].map(i=>({text:rows[i][0],note:n(s,"no"+r+i)?i===4&&r===3?"The register comes first.":soon[i]:rows[i][1],off:!!n(s,"no"+r+i),act:()=>{s.town.close();perform(s,i)}}))});
}
// Whatever he says next, they do. That is the trouble with them.
function perform(s:Story,i:number){
  const k=s.n,r=n(s,"round"),right=i===r;k.act=i;k.wrong=right?0:1;k.from=s.game.time;s.hush();s.cuts++;line(s,i===3||!right&&i<2);
  if(right){k.round=r+1;s.say(`unit-${steps[i]}-1`,.25);s.game.emit("coin",s.game.hero,.5);return}
  k.errors=n(s,"errors")+1;k["no"+r+i]=1;s.game.emit("shut",s.game.hero,.8);s.say(`unit-order-${i===3?1:i===4?2:i===6?3:n(s,"framed")?5:4}`,trouble[i]);if(i===5)k.framed=1;
}
// How long the trouble is worth watching before somebody says what it was. Then the picture is theirs.
const trouble:Record<number,number>={3:1.2,4:2.1,5:2.9,6:1.6};
// Each step, done properly.
const good:((s:Story,t:number,dt:number)=>void)[]=[
  s=>{const a=s.who("gupta");Object.assign(a,{x:-270.6,z:368.9,yaw:2.7});s.pose("gupta","write","pen");s.pose("nana","read","clipboard")},
  (s,t)=>{s.pose("skeet",t<1.1?"look":"reach",t<1.1?undefined:"card");s.pose("nana","read","clipboard");s.pose("moxie",t>1.6?"shrug":undefined)},
  // He leads. Nobody can say he does not lead.
  (s,t)=>{const c=own(s,0),d=own(s,1);c.driver="ferro";d.driver="skeet";const v=clamp((t-.3)*3,0,5),z=376.6-Math.min(9.5,Math.max(0,t-.3)**2*1.6);set(c,slots[0],z,Math.PI-smooth((t-1.5)/1.6)*.0,z>367.2?v:0);const q=376.6-Math.min(9.5,Math.max(0,t-1.4)**2*1.4);set(d,slots[1]-smooth((t-1.8)/1.4)*3.2,Math.max(q,369.8),Math.PI-smooth((t-1.8)/1.4)*.5,q>369.8?v:0);if(once(s,"bump",t>3.35)){s.game.emit("crash",d,.25,"buggy");s.game.emit("honk",c,.7,"van")}s.pose("nana","point")},
  (s,t)=>{crew.forEach((id,i)=>s.pose(id,t>.35+i*.28?"wave":undefined));if(once(s,"twice",t>1.9))s.who("skeet").vy=3.4;s.pose("nana","read","clipboard")},
  (s,t)=>{drill(s,t,5);s.who("nana").yaw=angle(mid,own(s,0));Object.assign(s.who("nana"),{x:mid.x,z:mid.z});s.pose("nana","point")},
  (s,t)=>{crew.forEach((id,i)=>s.pose(id,i===3?t<.8?"bow":"reach":"clap",i===3?"card":undefined));s.pose("nana","arms")},
  (s,t)=>{const a=s.who("khan"),b=s.who("nana");Object.assign(b,{x:a.x-.2,z:a.z-1.6,yaw:0});s.pose("nana","read","clipboard");s.pose("khan",t<2.4?"reach":"bow","card")},
];
// Five cars, nine metres apart, at thirty an hour.
function drill(s:Story,t:number,count:number){for(let i=0;i<count;i++){const c=own(s,i),at=12+t*7.2-i*9.4+(count-1)*9.4,p=ahead(ring,at,true),q=ahead(ring,at+2.4,true);c.driver=crew[i];set(c,p.x,p.z,angle(p,q),7.2)}}
const once=(s:Story,k:string,when:boolean)=>{const key=k+n(s,"from");if(!when||s.n[key])return false;s.n[key]=1;return true};
// And each of them done now, instead of when it was their turn.
function bad(s:Story,i:number,t:number){
  const g=s.game;
  if(i===2||i===4){
    // Everybody leads at once.
    const turns=[-.9,.8,1.35,-1.2,.5];for(let j=0;j<5;j++){const c=own(s,j);c.driver=crew[j];const k=Math.max(0,t-.15-j*.12),d=Math.min(8+j%2,k*k*4.4),yaw=Math.PI+turns[j]*smooth(k/.9),x=slots[j]+Math.sin(yaw)*d*.8,z=376.6-d*(.55+.45*Math.cos(turns[j]));set(c,x,z,yaw+(k>1.35?Math.sin(j*3)*.5:0),k<1.35?7:0)}
    if(once(s,"a",t>1.2)){g.emit("crash",own(s,1),.5,"buggy");g.emit("honk",own(s,0),1,"van")}if(once(s,"b",t>1.55)){g.emit("crash",own(s,3),.6,"convertible");g.emit("honk",own(s,4),1,"pickup")}s.pose("nana","shrug");s.who("nana").yaw=angle(s.who("nana"),max);s.pose("khan","look");return;
  }
  if(i===5){
    // A certified driver.
    const c=own(s,1);if(t<1.3){s.pose("skeet","bow","card");crew.forEach((id,j)=>j!==1&&s.pose(id,"clap"));return}
    c.driver="skeet";const k=t-1.3,d=Math.min(6.6,k*k*5);set(c,slots[1]+Math.sin(k*2.2)*1.2*Math.min(1,k),376.6+Math.min(3.4,d*.5),Math.PI+smooth(k/1.1)*2.6,k<1.15?-6:0);if(once(s,"a",k>1.1)){g.emit("crash",c,.8,"buggy");g.emit("break",{x:c.x,y:1.6,z:c.z+1.5},.8,"box")}crew.forEach((id,j)=>j!==1&&s.pose(id,k>1.1?"shrug":"look"));return;
  }
  if(i===6){s.pose("khan",t<.6?"pat":t<1.7?"pat":"shrug");s.pose("nana","point");s.who("nana").yaw=angle(s.who("nana"),s.who("khan"));return}
  // Nobody has been told that they are here.
  crew.forEach((id,j)=>{const a=s.who(id);a.yaw=Math.PI+Math.sin(t*3+j*2.1)*.7;s.pose(id,t>1&&j%2?"shrug":"look")});s.pose("nana","arms");
}
// Everybody looks at whoever is late with the answer.
const wide:Look=[-271.8,2.72,366,-271.9,2.3,372,60],pan=(a:number,b:number,t:number)=>{const x=mix(row(a).x,row(b).x,smooth(t));return [x+.35,2.72,369.7,x,2.6,372,40] as Look};
const flunked=new WeakSet<Story>();
const shot=(s:Story):Look=>{
  const i=n(s,"act"),t=s.game.time-n(s,"from");if(s.n.act===undefined)return face(s,"moxie",2.5,-.6,36);if(i<0||s.n.wrong)return i<0?wide:t>trouble[i]?i===5&&s.line?.who!=="nana"?face(s,"moxie",2.3,-.5,34):face(s,"nana",2.3,.7,34):i===6?face(s,"khan",3.4,.9,38):i===5?t<1.3?face(s,"skeet",3.2,.8,40):[-282.4,2.8,368.2,-278,2.1,378.5,50]:i===2||i===4?[-270.8,4.1,363.4,-270.4,1.3,372.4,58]:pan(5,0,t/2.6);
  if(i===0){return [-269.1,2.95,366.1,-270.6,2.55,368.6,40]}if(i===1)return face(s,"skeet",2.3,.6,36);if(i===2)return [-289.4,2.7,363.6,-281.6,2,370.6,46];if(i===3)return pan(0,4.5,t/3);
  if(i===4&&t<3.4)return [mid.x+1.3,2.6,mid.z-2.9,mid.x,2.22,mid.z,40];if(i===4){const a=.5+t*.09;return [mid.x+Math.sin(a+2.6)*21,8.6,mid.z+Math.cos(a+2.6)*15.5,mid.x,1.6,mid.z,52]}if(i===5)return face(s,"rosa",2.2,-.5,36);return face(s,"khan",2.5,-1.2,36);
};
// The same on a phone, with room round whoever is moving.
const upright=(s:Story):Look=>{
  const i=n(s,"act"),t=s.game.time-n(s,"from"),[x,y,z,a,b,c,fov]=shot(s),step=(k:number,wide:number):Look=>[x+(x-a)*k,y+.15,z+(z-c)*k,a,b-.1,c,wide];if(s.n.act===undefined)return [x,y,z,a,b,c,fov];if(i<0)return [-270.1,3,365,-270.1,1.6,372,68];
  // The convoy only fits a tall picture from the end of the ring, going away and coming back.
  if(i===4&&!s.n.wrong&&t>=3.4)return [mid.x+31-t*.3,10,mid.z+1,mid.x+2,1.2,mid.z,48];
  return i===3&&!(s.n.wrong&&t>trouble[3])?step(.9,50):i===2?step(.3,s.n.wrong?84:64):s.n.wrong&&i===4?step(.04,76):i===0?step(.25,52):[x,y,z,a,b,c,fov];
};
const mixed=(a:Look,b:Look,t:number)=>a.map((v,i)=>mix(v as number,b[i] as number,smooth(t))) as Look;
// How long each act needs, whatever is said over it.
const lasts=(s:Story)=>s.n.wrong?[2.6,2.6,3,2.6,3,3.4,2.8][s.n.act]:[2.6,2.8,4.1,3.3,6.6,2.9,3.2][s.n.act];

// The lesson, and what comes of it.
const start={x:-272,z:371.4},leave={x:-268,z:364.7};
// The low sun is in the windscreen. Whatever Max arrived in, he is out of it before Khan is at the wheel.
function lesson(s:Story){const g=s.game,h=g.hero;if(g.riding)s.place(h.x,h.z,h.yaw);const c=hatch(s,start.x,start.z,Math.PI/2);c.driver="khan";for(let i=0;i<5;i++)if(g.vehicle("class"+i))set(own(s,i),slots[i],380.6,Math.PI);
  ["ferro","skeet","gupta","rosa","moxie"].forEach((id,i)=>{if(s.game.actor(id))s.put(id,slots[i]+1.7,377.2,Math.PI,1.2,(["arms","lean",undefined,"arms",undefined] as const)[i])});s.put("nana",-262.4,376.4,-2.4,1.2,"arms")}
// At the driver's window, and everybody else in the middle of the yard with a ring left clear all round them.
const pane={...offset(start,Math.PI/2,1.5,.2),yaw:0},beside=(s:Story)=>s.place(pane.x,pane.z,pane.yaw);
const around=[["ferro",-271.6,370.2],["skeet",-269.7,369.4],["moxie",-268.6,369.9],["gupta",-267.2,369.3],["rosa",-265.9,370],["nana",-264.3,369.6]] as const;
function gather(s:Story){for(let i=0;i<5;i++)set(own(s,i),slots[i],381,Math.PI);for(const [id,x,z] of around)s.put(id,x,z,angle({x,z},start),1.2,id==="nana"?"arms":undefined);mum(s)}
// The last word is Khan's until the car has gone.
const mum=(s:Story)=>{for(const a of s.game.actors)if(near(a,start,45))a.hush=s.game.time+9};
// Round he goes. For the first few metres the car has hiccups, never so big that the hood hides him, and the dust stays behind the car.
const straight=[[-288,371.6],[-230,371.6]];
function go(s:Story,dt:number,want:number,hop=0,on=ring){
  const k=s.n,g=s.game,c=s.go("blue"),t=s.film?.t??0,beat=Math.sin(t*5.4);k.go=mix(n(s,"go"),hop?1.2+Math.max(0,beat)*2.4:want,Math.min(1,dt*3));k.lap=n(s,"lap")+k.go*dt;const p=ahead(on,k.lap,on===ring),q=ahead(on,k.lap+2.4,on===ring);c.driver="khan";set(c,p.x,p.z,angle(p,q),k.go);
  c.y=1.2+(hop?Math.max(0,Math.sin(t*5.4+.5))*.07:0);if(hop&&beat<0&&Math.sin((t-dt)*5.4)>=0)g.emit("land",{...offset(c,c.yaw,0,-3.6),y:c.y},.3,"hatch");
  for(const [id] of around){const a=s.who(id);a.yaw+=wrap(angle(a,c)-a.yaw)*Math.min(1,dt*5)}
}
const door={x:slots[5]-1.6,z:375.7};
// Khan at the wheel, over the hood and through the glass.
const wheel=(s:Story,x=.3,z=2.9,fov=24,y=2.68):Look=>{const c=s.go("blue"),a=offset(c,c.yaw,.34,.1),p=offset(c,c.yaw,x,z);return [p.x,y,p.z,a.x,2.28,a.z,fov]};

// The drive-in.
const bay={x:-328.9,z:74},gate={x:-330.6,z:121},hunt=[[-338,150],[-338,126],[-333,112],[-331.3,97],[-327,91.6],[-314,90.6],[-310.4,88.6],[-309.7,84],[-307.6,80],[-301,78.4],[-297.6,75],[-297.8,70.4],[-302,67.3],[-316,67.3],[-324.5,67.3],[-345,67.3],[-368,67.6],[-374,73],[-374,85],[-366,91.5],[-346,91.5],[-335,94],[-331.5,103],[-333,112],[-338,126],[-338,160]],long=abreast(hunt,{x:0,z:0}).total,stop=abreast(hunt,{x:-324.5,z:67.3}).s;
const radio=(s:Story)=>{if(s.told["unit-radio-4"]===undefined)s.bark("unit-radio-4")};
// Vale's men, in person: two black sedans. Each comes the other way, slowly, and has a look. The first turns round and follows, the second is met further on.
// They keep to their own side and never touch anybody, and they only find a car that is standing about.
function men(s:Story,dt:number){
  const g=s.game,h=g.hero,k=s.n,c=s.go("blue"),v=Math.hypot(h.vx,h.vz),on=h.ride==="blue",fx=Math.sin(h.yaw),fz=Math.cos(h.yaw);let duck=false,close=99;
  k.still=v<3?n(s,"still")+dt:0;if(k.still>10&&s.bark("unit-away-7",14))k.still=4;
  const up=k.men?"other":"search",free=k.men?k.men===1&&k.past&&g.time-k.past>2.6:!on||s.time>9||gap(c,leave)>=9;
  if(free){const l=roads(g.plan,h,gate),i=l.findIndex((p,i)=>i>0&&gap(p,h)>105);if(i>0){const p=l[i],q=l[i-1],yaw=angle(p,q),w=offset(p,yaw,-3.4,0);s.car(up,"sedan",w.x,w.z,yaw,"#24304a").driver="goon";k[up]=1;k.men=n(s,"men")+1}}
  for(const id of ["search","other"]){
    if(!k[id])continue;const o=s.go(id),d=gap(o,h),fore=(o.x-h.x)*fx+(o.z-h.z)*fz;
    if(k[id]===1){
      // Once they can see each other it holds the far lane, whatever he does with his.
      if(on&&d<88)o.goal={x:h.x+fz*5.4+fx*(fore-13),z:h.z-fx*5.4+fz*(fore-13),v:v<3?Math.max(0,Math.min(11,(d-10)*.8)):10};else g.pursue(o,1,on?11:Math.max(0,Math.min(11,(d-9)*.8)));
      if(d<46&&on){duck=true;if(!k.duck){k.duck=1;s.say("unit-away-5",0)}}
      if(k.duck&&fore<-9){k[id]=2;if(id==="search"){k.past=g.time;s.say("unit-away-6",.3)}else o.goal=undefined}
    }else if(id==="search"){g.pursue(o,1,d>60?v+9:d>30?Math.max(12,v+1.5):d>17?Math.max(7,v-1.5):0);duck||=on&&d<20}
    close=Math.min(close,d);
  }
  const low=c.low??=[0,0];low[1]+=(+duck-low[1])*Math.min(1,dt*7);if(k.men)s.heat=clamp(1.15-close/110,.3,.9);
  k.held=close<18&&v<3?n(s,"held")+dt:Math.max(0,n(s,"held")-dt*2);return k.held>7;
}
const show=(s:Story)=>{if(!s.game.sets.has("drivein"))s.build("drivein")};
function guests(s:Story){
  // On a second visit the back row is still side by side from the last one, and the man with the lamp has to get through.
  for(const [,model] of keys){const [c,p]=theirs(s,model);set(c,p.x,p.z,p.yaw)}
  const d=owner(s,4,-320.6,70.4,Math.PI),h=owner(s,3,-318.4,70.4,Math.PI);d.clip="lean";h.clip="lean";h.hold="cup";s.game.heavy.kind="goon";
}
function search(s:Story,at:number,v:number){const g=s.game,c=g.vehicle("search")??s.car("search","sedan",-338,150,Math.PI,"#24304a"),p=ahead(hunt,at),q=ahead(hunt,at+3);c.driver="goon";set(c,p.x,p.z,angle(p,q),v);c.y=1.2;Object.assign(g.heavy,{x:c.x,y:1.2,z:c.z});return c}
const over=(s:Story)=>n(s,"hunt")>stop+22;
// What gave them away, told by somebody who is not cross about it.
const caught=(s:Story,why:number)=>{s.now!.lost=([["Once more","Hitting your mark means staying on it."],["He found his light","Khan sat up, and the lamp was very happy to see him. Keep him down."],["Lights","You have been asked to leave by a man with an ice cream. Get down before he comes round."]] as [string,string][])[why];return "fail" as const};
// The back row: whose it is, which of the parked cars, and how far it is from its middle to its lamps. They light up in this order, towards him. The set called "row" hangs its lights on these.
const keys=[["skeet","hatch",2.03],["moxie","coupe",2.25],["hank","sedan",2.38],["della","camper",3.23],["nico","van",3],["lulu","convertible",2.17],["rosa","wagon",2.58],["otis","pickup",2.63]] as const,spot=(i:number)=>-303.5-i*3.1;
const theirs=(s:Story,model:string)=>{const g=s.game,i=g.plan.parked.findIndex(p=>p.model===model&&p.x>-360&&p.x<-303&&p.z>70&&p.z<88),p=g.plan.parked[i];return [g.vehicle("v"+i)??g.car("v"+i,model,p.x,p.z,p.yaw,p.color),p] as const};

const list:Step[]=[
  // His own face, four metres high, and the man himself underneath it in dry weather with an umbrella up.
  {film:[
    {from:()=>{const b=boards[2],p=offset(b,b.yaw,4.6,10.6),q=offset(b,b.yaw,-.2,0);return [p.x,2.3,p.z,q.x,4.7,q.z,50]},to:()=>{const b=boards[2],p=offset(b,b.yaw,2.4,9.2),q=offset(b,b.yaw,-1,0);return [p.x,1.95,p.z,q.x,4.5,q.z,50]},tall:(_,k)=>{const b=boards[2],p=offset(b,b.yaw,.8-k*.8,16.4-k*2.8),q=offset(b,b.yaw,-.3-k*.2,0);return [p.x,2.2-k*.2,p.z,q.x,4,q.z,56]},say:["unit-radio-1"],for:5,fade:"in",hand:.25,hour:17.4,
      begin:s=>{const b=boards[2],at=(r:number,f:number)=>offset(b,b.yaw,r,f),p=at(-2.6,1.3),q=at(-2.5,2.4);s.posters.clear();sun(17.4);s.place(p.x,p.z,b.yaw);s.stroll(q.x,q.z);s.act(undefined,"umbrella");
        // One of them compares the two. The other has his thumb on the number already.
        for(const [i,r] of [-4.6,-.4].entries()){const o=at(r,1.6+i*.3),[id,name,kind]=cold[i+2];s.extra(id,name,kind,o.x,o.z,angle(o,p),undefined,i?"phone":"look");if(i)s.who(id).hold="phone"}},
      // The band stops a moment after it has begun, or nobody would know it had.
      tick:(s,g,t,dt)=>{if(once(s,"hush",t>.15))g.emit("cue",{...g.hero},1,"hush");chill(s,dt);bypass(s,offset(boards[2],boards[2].yaw,-2,7))}},
    // Nobody shouts. They only stop talking.
    {from:()=>[-277,2.3,366.9,-285,2.45,360.4,50],to:()=>[-277.4,2.4,366.5,-282.4,2.55,362.4,42],tall:(_,k)=>mixed([-278.7,2.5,367.8,-284.6,2.4,360.4,52],[-278.9,2.5,367.4,-281.8,2.45,362.9,48],k),for:3.6,hand:.4,begin:s=>{s.game.emit("cue",s.game.hero,1,"back");s.place(-288.6,357.2,.87);s.stroll(-281.4,363.2);s.act(undefined,"umbrella");chilly(s);meet(s)},tick:(s,_,t,dt)=>{chill(s,dt);turn(s,dt,i=>t>.9+i*.5)}},
  ],end:s=>{sun(17.5);s.place(-282.6,362.2,.87)}},

  // He has to walk past all of them.
  {todo:"Walk over to Nana",goal:()=>({x:-264.3,z:377.6}),begin:s=>{chilly(s);meet(s);s.act(undefined,"umbrella");s.n.told=s.n.dry=0},
    tick:(s,g,dt)=>{
      const h=g.hero,f=s.who("fan");turn(s,dt,i=>gap(s.who(cold[i][0]),h)<7+i);chill(s,dt);if(!s.n.told&&near(f,h,6.5)){s.n.told=1;s.say("unit-cold-1",0)}
      if(!s.n.dry&&near(s.who("nana"),h,11)){s.n.dry=1;s.hush();s.say("unit-cold-2",0);s.say("unit-cold-3")}
      return near(h,{x:-264.3,z:377.6},4)&&s.quiet;
    },end:s=>thaw(s)},

  {mark:[-264.1,380.9,1.2],begin:s=>chilly(s),film:([
    // Six toy cars on a harbour, and then the woman who is moving them.
    {from:()=>[-261.5,3.02,383.2,-262.2,2.2,382.4,46],to:()=>[-261.8,2.72,383.1,-262.1,2.2,382.3,44],tall:(_,k)=>mixed([-261.3,3.3,383.4,-262.1,2.2,382.4,60],[-261.6,3,383.2,-262,2.2,382.3,56],k),for:2.1,hour:17.6,begin:s=>{meet(s);s.say("unit-plan-1");s.build("chart");s.pose("nana","reach");s.place(-264.1,380.9,1.2);
      // Nobody else is in on it: whoever strolled up behind him is back at the far end of the road.
      for(const a of s.game.actors)if(!a.fixed&&near(a,s.game.hero,60))Object.assign(a,{x:-330-a.roll*40,z:350+a.roll*41%6,goal:undefined});for(const [id] of cold)s.put(id,-300-gap(s.who(id),s.who("nana"))*.3,352,0)}},
    {from:s=>talk(s,"nana","max",1.7,.5,32),to:s=>talk(s,"nana","max",1.6,.42,30)},
    {from:s=>talk(s,"khan","max"),say:["unit-plan-2"]},
    {from:s=>{const h=s.game.hero;return talk(s,"max",{x:h.x+1.3,z:h.z+.9},1.6,0,28)},say:["unit-plan-3"],begin:s=>s.act("arms")},
    {from:s=>{const a=s.who("gupta");return talk(s,"gupta",{x:a.x+1.2,z:a.z-1.1},1.5,0,32)},say:["unit-plan-4"],begin:s=>s.pose("gupta","shrug")},
    // He knows which one he is.
    {from:s=>{const b=s.who("skeet");return [b.x+1.7,2.62,b.z-2.2,b.x,2.6,b.z,34]},to:s=>{const b=s.who("skeet");return [b.x+1.5,2.66,b.z-1.9,b.x,2.66,b.z,33]},say:["unit-plan-5"],begin:s=>{s.who("skeet").yaw=2.45;s.pose("skeet","arms")},tick:(s,_,t,dt)=>{chill(s,dt);if(t>1.7)s.pose("skeet","salute")}},
  ] as Shot[]).map((x):Shot=>({tick:(s,_,__,dt)=>chill(s,dt),tall:upon(x.from,x.to),...x})),end:s=>{sun(17.7);s.strike("chart");for(const [id] of cold){const a=s.game.actor(id);if(a)a.clip=a.hold=undefined}}},

  // First the car, then the tin. Nothing is counted until both of them are open.
  {mark:[-258,373,-2.7,"blue"],busy:true,clock:"Paste",uses:["patrol"],lost:["The paste is dry","Half a minute, the tin says. The tin does not do second takes."],
    begin:s=>{
      const c=hatch(s,-258,373,-2.7),by=offset(c,c.yaw,2.2,.4);if(!s.cold){c.driver="";s.place(by.x,by.z,c.yaw)}for(const i of [0,1,2,3,4])s.posters.delete(i);
      clear(s);s.extra("nico","Nico","skater",-256,374,0);aboard(s);meet(s,true);const p=s.build("cart");free(s);Object.assign(p,offset(c,c.yaw,0,-4.2),{yaw:c.yaw});
      delete s.n.left;Object.assign(s.n,{told:0,moved:0,loose:0,cast:0,reads:0,last:3,passed:0,idle:0,called:0,was:0,leg:-1,cop:0,sir:0});delete s.n.slow;sun(17.7);s.song="strip";
      if(s.takes>1)s.say(`unit-late-${(s.takes-2)%4+1}`,.4);else if(!s.cold){s.say("unit-load-1",.2);s.say("unit-load-2")}
    },
    spots:(s,g)=>{const c=s.go("blue");return g.hero.ride==="blue"?[]:[{x:c.x,z:c.z,r:4.2,ride:true,text:"Get in with Nico",go:()=>s.ride("blue")}]},
    goal:s=>{if(s.game.hero.ride!=="blue")return s.go("blue");const i=left(s)[0];return i===undefined?undefined:boards[i].stand},
    todo:s=>s.game.hero.ride!=="blue"?n(s,"moved")?"Get back in with Nico":"Get in with Nico":s.n.loose===1&&s.n.passed?"Catch the paste":!s.posters.size?"Put up 5 posters before the paste dries":s.posters.size<5?"Beat the paste ("+s.posters.size+" of 5 up)":"",
    tick:(s,g,dt)=>{
      const k=s.n,h=g.hero,c=g.riding,v=Math.hypot(h.vx,h.vz),{games}=s.town,up=s.posters.size,ride=s.go("blue"),press=g.acted&&!k.was;k.was=+g.acted;
      chill(s,dt,up<3?1:up<4?.6:.3);cast(s);read(s);sun(17.7+up*.06);
      // Nico says what is about to happen, and then the lid comes off.
      if(h.ride==="blue"&&!k.told){k.told=1;if(s.takes<2){s.say("unit-paste-0",0);s.say("unit-paste-1",.3);s.say("unit-paste-2")}}
      if(c&&v>1.5)k.moved=1;if(k.left===undefined&&k.moved&&!s.queue.some(q=>q.id==="unit-paste-0")){k.left=32+9*Math.min(3,s.takes-1);g.emit("shut",h,.5)}
      if(ride.sunk){hatch(s,boards[left(s)[0]??4].stand.x,boards[left(s)[0]??4].stand.z,boards[left(s)[0]??4].yaw+Math.PI/2);s.ride("blue");aboard(s)}if(g.time-n(s,"stuck")>.14)delete k.slow;if(g.time-n(s,"stuck")>.8&&s.who("nico").clip)s.pose("nico",undefined,"bill");
      if(k.loose===0||k.loose===3)tow(s,ride);else if(k.loose===1)roll(s,dt);
      if(up===5)return s.quiet&&g.time-n(s,"stuck")>1.4;
      // One press, still rolling. The board has to be on his side of the glass.
      for(const i of left(s)){const b=boards[i],q=offset(b,b.yaw,0,3.4);if(gap(q,h)<(c?11.5:5)){if(v<13.5){if(!g.prompt)g.prompt={text:"Slap one up",go:()=>stick(s,i)};if(press&&!s.posters.has(i)){stick(s,i);g.spent=true}}else s.bark("unit-late-3",14);break}}
      // The paste has other plans, and the third leg is long enough to hear them.
      if(up===3&&!k.loose&&g.time-n(s,"stuck")>1.2&&c&&v>5){const to=left(s)[0],p=g.sets.get("cart")!;k.loose=1;k.for=to;k.cart=0;k.pace=v;lines.set(s,[[p.x,p.z],...roads(g.plan,p,boards[to].stand).map(q=>[q.x,q.z])]);g.emit("break",{...p,y:p.y+.4},.4,"cart")}
      // The nice man said to ring, so somebody has.
      if(up>=3&&k.loose!==1&&!k.called&&g.time-n(s,"stuck")>5.5&&gap(h,boards[left(s)[0]].stand)>70){k.called=g.time;games.call();s.say("unit-sandy-1",.6)}
      // What he has come to do stays on the screen. She is only a word about it, and gone when she is.
      if(k.called&&!k.sir&&games.cops.length){k.sir=1;s.town.tell("The patrol. Stop for a word, or lose them.",7)}if(k.sir===1&&!games.cops.length){k.sir=2;s.town.note=undefined}
      if(k.called&&!k.cop&&games.last.id==="patrol"&&games.last.at>k.called){k.cop=1;if(!games.last.score){k.left+=8;s.say("unit-sandy-2",.1);s.say("unit-sandy-3")}}
      const talk=games.caught>0,on=k.left!==undefined;if(on&&!talk)k.left-=dt;
      // Anybody who hangs about is offered a lift, and so is he, once the patrol has gone.
      k.idle=on&&v<3&&!talk&&!games.cops.length?n(s,"idle")+dt:Math.max(0,n(s,"idle")-dt*2);
      if(!s.chasers.length&&!games.cops.length&&(k.idle>7||up===4&&k.cop&&g.time-n(s,"stuck")>4)){const w=roads(g.plan,h,g.plan.spots.nana).find(p=>gap(p,h)>75);if(w&&g.flow.hidden(w.x,w.z,60))s.tail(w.x,w.z,angle(w,h))}
      s.chasers=s.chasers.filter(o=>!o.sunk);if(s.chasers.length){const o=s.chasers[0];s.heat=clamp(1.1-gap(o,h)/90,.2,1);if(gap(o,h)<12&&n(s,"bark-heavy")<2)chat(s,"heavy",2,15);if(s.pack.step(s.chasers,.72,dt))return lose(s,[["Boxed in","They were very kind about it. They have a chair for you."],["Boxed in again","He held the door for you. That was the worst part."]])}
      // The band can see the clock too.
      else s.heat=on?clamp(.3+up*.06+.5*(1-k.left/26),.3,.9):.15;
      if(on&&k.left<=0)return lose(s,[["The paste is dry","Half a minute, the tin says. The tin does not do second takes."],["Once more","One board at a time. Paste side down."],["Dry again","Nana says it is a poster, not a marriage."]]);
      // Between two boards somebody says one thing, and not on top of anybody. Then it is quiet, as a town that has been told to be is.
      if(!on||k.leg===up||!s.quiet||g.time-s.free<2.6||g.time-n(s,"stuck")<4)return;const a=g.actor("local"),seen=!!a&&near(a,h,24);
      if(k.left<13&&chat(s,"late",4,12)||seen&&chat(s,"local",4,13)||up===1&&chat(s,"radio",1,40)||up===4&&chat(s,"post",4,16))k.leg=up;
      if(seen){a.yaw+=wrap(angle(a,h)-a.yaw)*Math.min(1,dt*5);if(!a.clip)s.pose("local","point")}
    },end:s=>{thaw(s);delete s.n.left;delete s.n.slow;s.release()}},

  {mark:[60,354,0,"blue"],begin:s=>{if(s.cold){hatch(s,60,354,0);s.n.last=4}pasted(s)},film:[
    {from:s=>{const b=boards[n(s,"last")],p=offset(b,b.yaw,2.4,11);return [p.x,3.4,p.z,b.x,5.6,b.z,44]},to:s=>{const b=boards[n(s,"last")],p=offset(b,b.yaw,1,8.4);return [p.x,3.6,p.z,b.x,5.75,b.z,40]},tall:s=>{const b=boards[n(s,"last")],p=offset(b,b.yaw,1.6,17);return [p.x,3,p.z,b.x,4.7,b.z,58]},for:2.5,hour:17.75,begin:s=>{s.town.note=undefined},tick:s=>{const b=boards[n(s,"last")];bypass(s,offset(b,b.yaw,1.6,9.6),9)}},
    // The upside down one has a reader all the same.
    {from:()=>{const b=boards[1],p=offset(b,b.yaw,.6,11);return [p.x,2.3,p.z,b.x,4.9,b.z,48]},tall:()=>{const b=boards[1],p=offset(b,b.yaw,-.4,17);return [p.x,3.4,p.z,b.x,4.3,b.z,58]},say:["unit-bill-1"],tick:s=>bypass(s,offset(boards[1],boards[1].yaw,0,11),18),begin:s=>{const b=boards[1],p=offset(b,b.yaw,-1.6,3.4);owner(s,0,p.x,p.z,b.yaw+Math.PI);s.pose("otis","look")}},
  ],end:s=>s.strike("cart")},

  {mark:[-271.6,359.8,.2],lost:["Three wrong","Class dismissed. They have all gone the same way, into a wall."],film:[
    {from:shot,tall:upright,for:1e6,hour:17.75,begin:s=>{line(s,true);s.pose("skeet","wave");s.pose("moxie","read","clipboard");s.say(flunked.delete(s)?"unit-order-6":"unit-class-1",.1)},
      tick:(s,g,_,dt)=>{
        const k=s.n,f=s.film!;f.age=0;if(g.tick%20===0)clear(s);const t=g.time-n(s,"from");
        if(k.act===undefined){if(s.quiet)ask(s);return}
        if(k.act<0){if(!s.town.menu)ask(s);return}
        if(k.wrong)bad(s,k.act,t);else good[k.act](s,t,dt);
        if(t<lasts(s)||!s.quiet)return;
        if(k.wrong&&n(s,"errors")>2){lose(s,[["Three wrong","Class dismissed. They have all gone the same way, into a wall."],["Again","You gave them certificates first. Skeet has framed his."],["From the start","A convoy is a queue with ambition. Order matters."]]);flunked.add(s);s.lose();return}
        if(k.round===6){perform(s,6);return}if(k.round>6){f.age=1;f.t=f.len;return}ask(s);
      }},
    {from:s=>face(s,"nana",2.3,.7,34),to:s=>face(s,"nana",1.95,.55,33),tall:upon(s=>face(s,"nana",2.3,.7,34),s=>face(s,"nana",1.95,.55,33)),say:["unit-count-1"],begin:s=>{line(s,true);s.put("nana",-271,368.6,2.9,1.2,"arms")}},
    // Every head turns the same way, and then the camera does.
    {from:s=>{const a=s.who("moxie");return [a.x+.1,2.8,a.z-2.7,a.x+.5,2.62,a.z,33]},tall:s=>{const a=s.who("moxie");return [a.x+.2,2.8,a.z-3,a.x+.52,2.5,a.z,44]},say:["unit-count-2"],
      begin:s=>{line(s,true);s.put("nana",-276,370,1.2,1.2,"arms");const a=s.who("khan");for(const id of crew)if(id!=="khan"){const o=s.who(id);o.yaw=angle(o,a)+.75}s.pose("khan",undefined,"card")}},
    {from:s=>{const a=s.who("khan");return [a.x+.9,2.84,a.z-2.3,a.x-.3,2.7,a.z,36]},to:s=>{const a=s.who("khan");return [a.x+.7,2.84,a.z-1.9,a.x-.15,2.72,a.z,33]},say:["unit-count-3"]},
  ],begin:s=>{s.n={};pasted(s);s.song="";s.heat=0;sun(17.75);if(!s.cold)s.place(-271.6,359.8,.2);yard(s)},
    end:s=>s.town.close()},

  // One door, one man beside it, and nothing else to press.
  {mark:[-262.6,370,.9],todo:"Open the door for Khan",goal:()=>door,begin:s=>{sun(17.75);settle(s);s.place(-262.6,370,.9);delete s.n.held;s.pose("khan","look")},
    spots:(s,g)=>s.n.held?[]:[{...door,r:g.riding?9:6.6,ride:true,text:"Hold the driver's door",go:()=>{s.n.held=1;s.game.emit("door",s.go("blue"),1,"hatch")}}],
    // He stays by his door, whoever walks into him.
    tick:s=>{Object.assign(s.who("khan"),{x:slots[5]-1.9,z:374.6});return !!s.n.held}},

  {mark:[pane.x,pane.z,pane.yaw],begin:s=>{if(s.cold)settle(s);s.song="rain"},film:[
    {from:s=>{const c=s.go("blue"),p=offset(c,c.yaw,1.75,5.3);return [p.x,2.55,p.z,c.x,2.2,c.z-.8,34]},to:s=>{const c=s.go("blue"),p=offset(c,c.yaw,1.65,4.7);return [p.x,2.55,p.z,c.x,2.25,c.z-.85,33]},tall:(s,k)=>{const c=s.go("blue"),p=offset(c,c.yaw,1.7,5.6-k*.5);return [p.x,2.6,p.z,c.x,2.15,c.z-.85,46]},say:["unit-lesson-1","unit-lesson-2","unit-lesson-3"],hour:17.8,begin:s=>{lesson(s);beside(s);s.act("point")}},
    {from:s=>wheel(s),to:s=>wheel(s,.3,2.75,23),tall:(s,k)=>wheel(s,.3,2.9-k*.15,38),say:["unit-lesson-4","unit-lesson-5"],begin:s=>s.act()},
    // He is looking in past the pillar, with the light on him.
    {from:s=>{const h=s.game.hero;return [h.x+2.3,2.8,h.z+.75,h.x,2.6,h.z,29]},tall:s=>{const h=s.game.hero;return [h.x+2.2,2.8,h.z+.75,h.x,2.55,h.z,42]},say:["unit-lesson-6"],begin:s=>{s.act();s.game.hero.yaw=.75}},
    // Nobody cuts here. He turns the key himself.
    {from:s=>wheel(s,.32,2.8,24),to:s=>wheel(s,.32,2.4,21),tall:(s,k)=>wheel(s,.32,2.8-k*.3,37-k*4),for:3.4,say:["unit-lesson-7"],tick:(s,g,t)=>{if(once(s,"key",t>2.5))g.emit("start",s.go("blue"),.7,"hatch");if(t>2.5){const c=s.go("blue");c.y=1.2+Math.sin(t*46)*.012}}},
  ],end:s=>{lesson(s);beside(s);s.act()}},

  // He is asked for one thing, and it is letting go.
  {mark:[pane.x,pane.z,pane.yaw],todo:"Pat the roof and let him go",goal:s=>s.go("blue"),begin:s=>{sun(17.8);if(s.cold)settle(s);clear(s);lesson(s);gather(s);s.put("ferro",-266.4,370.9,-1.5,1.2);beside(s);s.song="rain";delete s.n.go},
    spots:(s,g)=>s.n.go?[]:[{...start,r:g.riding?9:6.6,ride:true,text:"Pat the roof",go:()=>{s.n.go=g.time;s.act("pat");g.emit("punch",{...s.go("blue"),y:2.6},.5,"hatch")}}],
    tick:(s,g)=>{mum(s);s.free=g.time+.1;const c=s.go("blue");c.driver="khan";return !!s.n.go&&g.time-s.n.go>.9}},

  // It starts as hiccups and it ends as driving.
  {mark:[-263.4,362.2,-1],begin:s=>{if(s.cold)settle(s);s.song="rain"},film:[
    // One held shot, from the hood, with the sun on him: he looks up, he finds second, and the people who said he could get smaller behind him.
    {from:s=>wheel(s,.36,3.2,28,2.66),to:s=>wheel(s,.36,2.6,24,2.6),tall:(s,k)=>wheel(s,.36,3.1-k*.5,41-k*4,2.64),for:9.4,hand:.35,hour:17.85,say:["unit-loop-1"],
      begin:s=>{lesson(s);gather(s);s.place(-262,356,0);s.act();s.n.lap=s.n.go=0;for(const [i,[id]] of around.entries())s.put(id,-293.4-(i%2)*1.5,368.7+i*1.15,Math.PI/2,1.2,id==="nana"?"arms":undefined)},
      tick:(s,g,t,dt)=>{
        go(s,dt,7,+(t<5.3),straight);if(once(s,"gear",t>2.9))s.say("unit-loop-2",0);const c=s.go("blue");
        if(once(s,"second",t>5.3)){g.emit("shut",c,.6);for(const id of ["ferro","gupta","rosa"])s.pose(id,"cheer");s.pose("nana","clap");for(const [id,z] of [["skeet",369.3],["moxie",373.9]] as const)s.walk(id,-240,z,6)}
        if(once(s,"toot",t>7.6))g.emit("honk",c,.8,"hatch");if(once(s,"toot2",t>7.95))g.emit("honk",c,.8,"hatch")}},
    // Down the straight at them, with the only audience he ever wanted on the inside of the bend.
    {from:()=>[-252.6,2.1,371.4,-262,2.2,371.7,42],to:()=>[-253.4,2.15,371.3,-262,2.3,371.7,40],tall:()=>[-250.8,2.2,371.4,-262,2.6,371.55,60],say:["unit-loop-3"],begin:s=>{gather(s);s.place(-292,356,0);s.act("arms");[["moxie",-259.8,370.3],["skeet",-260.9,369.2],["gupta",-261.8,370.6],["ferro",-262.8,368.8],["rosa",-263.4,370.2],["nana",-264.2,369.2]].forEach(([id,x,z])=>s.put(id as string,x as number,z as number,1,1.2,id==="nana"?"arms":id==="moxie"||id==="skeet"?"cheer":"clap"));s.n.lap=16;s.n.go=7},tick:(s,g,t,dt)=>{go(s,dt,7.4);const a=s.who("skeet");if(t>.5&&a.y<1.22&&g.tick%40===0)a.vy=3}},
    // He taught somebody something, and it stuck.
    {from:s=>face(s,"max",1.9,.55,30),to:s=>face(s,"max",1.7,.45,29),tall:upon(s=>face(s,"max",1.9,.55,30),s=>face(s,"max",1.7,.45,29)),for:2.1,begin:s=>{gather(s);s.place(-262.4,371.1,1.15);s.act("arms");s.n.lap=15;s.n.go=8},tick:(s,_,__,dt)=>go(s,dt,8)},
    {from:s=>{const c=s.go("blue"),p=offset(c,c.yaw,1.5,5.6);return [p.x,2.35,p.z,c.x,2.15,c.z,34]},to:s=>{const c=s.go("blue"),p=offset(c,c.yaw,1.2,4.8);return [p.x,2.4,p.z,c.x,2.2,c.z,32]},tall:(s,k)=>{const c=s.go("blue"),p=offset(c,c.yaw,1.5-k*.3,5.4-k*.7);return [p.x,2.4,p.z,c.x,2.15,c.z,44]},for:2.9,hand:.5,begin:s=>{gather(s);s.place(-268.4,371.3,.6);s.n.lap=24;s.n.go=8},tick:(s,_,__,dt)=>go(s,dt,8)},
  ],end:s=>{lesson(s);gather(s);s.place(-263.4,362.2,-1);s.act();s.song="strip"}},

  {mark:[-268,366.4,-Math.PI/2,"blue"],todo:s=>s.game.hero.ride==="blue"?"Drive Khan to the Starlite":"Get in with Khan",goal:s=>s.game.hero.ride==="blue"?gate:s.go("blue"),busy:true,
    begin:s=>{
      sun(18.2);const at=s.cold?{x:-268,z:366.4}:leave,c=hatch(s,at.x,at.z,-Math.PI/2);c.mate="khan";for(const i of ["men","search","other","duck","held","still","past"])delete s.n[i];show(s);s.move("drivein",{t:0,on:true});
      s.put("nana",-256.4,370.6,angle({x:-256.4,z:370.6},c),1.2,"point");s.say("unit-away-1",.1);s.n.told=0;s.song="strip";
    },
    spots:(s,g)=>{const c=s.go("blue");return g.hero.ride==="blue"?[]:[{x:c.x,z:c.z,r:4.2,ride:true,text:"Get in with Khan",go:()=>s.ride("blue")}]},
    tick:(s,g,dt)=>{
      const k=s.n,h=g.hero,c=s.go("blue"),on=h.ride==="blue";c.mate="khan";chill(s,dt,.5);if(c.sunk){hatch(s,-254,345,Math.PI/2).mate="khan";s.ride("blue")}
      if(men(s,dt))return lose(s,[["Found you","He only wanted a word. He had brought a chair for it."]]);
      if(on&&s.quiet&&!k.told&&(k.past&&g.time-k.past>2.4||gap(h,leave)>170)){k.told=1;s.say("unit-away-2",0);s.say("unit-away-3");s.say("unit-away-4")}
      else if(on&&k.told&&g.time-s.free>1.5)radio(s);
      return on&&near(h,gate,11);
    },end:s=>{thaw(s);s.go("blue").low=undefined;s.heat=0}},

  // Down in the seats until Vale's man has looked. One of the two in there has never been able to stay out of a light.
  {mark:[-330.6,122,Math.PI,"blue"],todo:s=>s.n.show===undefined?s.game.hero.ride==="blue"?"Park facing the screen":"Get back in with Khan":over(s)?"Watch the end of the film":!n(s,"low")?"Get down":n(s,"up")?"Pull Khan down":"Stay down",goal:s=>s.n.show===undefined?s.game.hero.ride==="blue"?bay:s.go("blue"):undefined,busy:true,
    // The song of the drive plays on until the handbrake is up.
    begin:s=>{sun(18.85);if(s.cold)hatch(s,-330.6,122,Math.PI);const c=s.go("blue");c.mate="khan";c.low=undefined;show(s);s.move("drivein",{t:0,on:true});guests(s);delete s.n.show;delete s.n.seen;s.n.low=s.n.up=s.n.hunt=s.n.talk=s.n.wait=s.n.beam=s.n.close=0;
      // Whoever was behind him pulls up in the street outside, and makes a list of places to look.
      const o=s.game.vehicle("search");if(o)o.goal={x:-338,z:172,v:7}},
    // The seat goes back a long way.
    spots:(s,g)=>s.n.show===undefined||g.hero.ride!=="blue"||over(s)?[]:n(s,"low")?n(s,"up")?[{...bay,r:9,ride:true,text:"Pull Khan down",go:()=>{s.n.up=0;g.emit("shut",g.hero,.5)}}]:[]:[{...bay,r:9,ride:true,text:"Get down",go:()=>{s.n.low=1;g.emit("shut",g.hero,.35)}}],
    // While the lamp is on the glass there is only one thing to look at, and it is their faces.
    tall:true,view:(s,aspect=2)=>{if(!s.n.close)return;const c=s.go("blue"),p=offset(c,c.yaw,0,2.9);return [p.x,c.y+1.5,p.z,c.x,c.y+1.1,c.z,aspect<1?46:26]},
    tick:(s,g,dt)=>{
      const k=s.n,h=g.hero,c=s.go("blue"),v=speed(c),on=h.ride==="blue";c.mate="khan";
      if(k.show===undefined){
        if(s.time>.8)radio(s);if(on&&near(c,bay,4.6)&&v<1.2){if(Math.abs(wrap(c.yaw-Math.PI))<.95){k.show=0;s.song="hush";g.emit("shut",h,.4);s.say("unit-hide-1",2.2);s.say("unit-hide-2");s.say("unit-hide-3")}else s.bark("unit-hide-9",9)}
        return;
      }
      k.show=Math.min(1,k.show+dt/40);s.move("drivein",{t:k.show});sun(mix(18.85,20.5,smooth(k.show*1.15)));
      // Nobody drives lying down. And nobody can be this close to a lamp and not look over the edge.
      if(v>2.4||!on)k.low=0;const sink=c.low??=[0,0],down=k.low&&!over(s)?1:0;sink[0]+=(down*(k.close?.92:1)-sink[0])*Math.min(1,dt*7);sink[1]+=((k.up?0:down*(k.close?.86:1))-sink[1])*Math.min(1,dt*(k.up?4:9));
      // In by the gate, along the row behind, round the end, and back between him and the screen, at a walk.
      const d=k.hunt-stop,t=k.show*40;let safe=true;if(t>4.5&&k.hunt<long){
        // He waits at the glass until the aunt has dealt with him, and whoever is sitting up has sat down.
        const wait=Math.abs(d)<.6&&(k.wait<4||!s.quiet||!!k.up);if(wait)k.wait+=dt;const pace=wait?0:d<-34?9.8:d<0?Math.min(4.4,Math.sqrt(3*-d)+.5):d<22?4:8.4;k.pace=mix(n(s,"pace"),pace,Math.min(1,dt*3));k.hunt+=k.pace*dt;const o=search(s,k.hunt,k.pace);k.beam=1;
        // The nose comes round to see who is in there, and goes back again.
        k.nose=mix(n(s,"nose"),+(wait&&k.wait>.2),Math.min(1,dt*2.2));o.yaw+=wrap(angle(o,h)+Math.sin(k.wait*1.5-1.2)*.62-o.yaw)*k.nose;s.heat=clamp(1-Math.abs(d)/70,0,.8);
        if(k.talk<1&&d>-46){k.talk=1;s.say("unit-hide-4",0);s.say("unit-hide-5")}
        if(k.talk===1&&k.low&&s.quiet&&d>-24&&d<-6&&!k.sat){k.sat=1;k.up=1;s.say("unit-hide-13",0)}
        if(k.talk<2&&wait&&!k.up){k.talk=2;s.hush();s.say("unit-hide-6",.3);s.say("unit-hide-7");s.say("unit-hide-8")}
        // He has been called many things, and never that.
        if(k.talk===2&&s.line?.id==="unit-hide-8"&&k.sat!==2&&k.low){k.sat=2;k.up=1}
        const shut=wait&&k.wait>.5||!!k.close&&d<2;if(+shut!==k.close){k.close=+shut;s.cuts++;g.emit("cue",h,1,shut?"hush":"back")}
        if(Math.abs(d)<30){const a=s.who("della");a.yaw+=wrap(angle(a,o)-a.yaw)*Math.min(1,dt*4);a.clip="arms"}else s.pose("della","lean");
        // A head, a pair of brake lights or an empty seat: the lamp finds all three.
        const bad=!k.low||k.up||v>.7;safe=Math.abs(d)>34||!bad;if(!safe){k.seen=n(s,"seen")+dt*(.1+.4*(1-Math.abs(d)/34))*(k.up?.7:1);if(!k.up)chat(s,"still",4,7)}
        if(n(s,"seen")>=1)return caught(s,!on||v>.7?0:k.up?1:2);
        if(!near(h,bay,16)&&d<24)return caught(s,0);
      }else if(k.hunt>=long){k.beam=0;s.heat=0;const o=g.vehicle("search");if(o)o.goal=undefined}
      if(k.seen!==undefined&&safe){k.seen-=dt*.5;if(k.seen<=0)delete k.seen}
      if(k.show>.95&&k.talk<10&&s.quiet&&d>20){k.talk=10;s.who("della").yaw=Math.PI;s.say("unit-hide-10",.6);s.say("unit-hide-11",.2);s.say("unit-hide-12",.5)}
      // Leaving once he has gone is allowed. So is not leaving.
      return over(s)&&!near(h,bay,62)||k.show>=1&&k.talk>=10&&s.quiet;
    },end:s=>{s.n.beam=s.n.close=0;delete s.n.seen;s.go("blue").low=undefined;s.heat=0}},

  {mark:[-330.9,73.2,-2.8],begin:s=>night(s),film:[
    // The lamp goes out. For a moment there is only the screen, and it has gone to get a cup of tea.
    {from:()=>[-328.9,3.1,82.6,-333,7.4,41,46],to:()=>[-328.9,2.9,81.4,-333,7.4,41,44],tall:()=>[-328.6,2.7,81.5,-336.7,5.6,41,66],for:1.2,fade:"in",hour:20.6,begin:s=>{night(s);s.heat=.2;s.game.emit("cue",s.game.hero,1,"hush")}},
    // Eight dark cars, noses to the lens, and then the far one is not dark.
    {from:()=>[-308.4,2.2,65,-306.6,3.2,77,46],to:()=>[-313.6,2.2,58.4,-314.4,4.4,77,46],tall:(_,k)=>mixed([-312,2.2,72.4,-298,3.6,79,60],[-333,4.3,72.2,-319,4.3,77.8,62],k),rest:true,for:4.3,begin:s=>{
      // The blue one and its people are out of this picture.
      night(s);set(s.go("blue"),-352,70,Math.PI);s.place(-354,70,0);s.put("khan",-355,70,0);s.put("gupta",-356,70,0);s.song="home";s.game.emit("cue",s.game.hero,1,"back")},tick:(s,g,t)=>{const lit=clamp(Math.floor((t+.05)/.4),0,8);if(lit>n(s,"lit")){s.n.lit=lit;g.emit("shut",{x:spot(lit-1),y:1.5,z:80},.7)}s.move("row",{t:lit/8})}},
    // Along their faces, one key after another, to the two who have waited longest.
    {from:()=>[-327.2,2.72,70.8,-325.4,2.58,73.2,42],to:()=>[-323.1,2.72,70.7,-321.6,2.6,73.1,36],for:3.9,hand:.3,tick:s=>{if(once(s,"read",(s.film?.t??0)>1.9))s.say("unit-row-1",0)},begin:s=>{night(s,8);kindle(s,-322.5,60);const l=[["otis","keys"],["rosa","keys"],["lulu","keys"],["nico","keys"],["hank","photo"],["della","keys"]] as const;l.forEach(([id,hold],i)=>{const x=-326+i*.9+(i>3?.35:0),z=73.2-(i%2)*.18;s.put(id,x,z,angle({x,z},{x:-326,z:69}),1.2,i%2?"reach":undefined).hold=hold});s.put("khan",-328.8,69.8,1.2,1.2,"look")}},
    {from:()=>[-327.9,2.8,69,-327.4,2.55,72.3,38],to:()=>[-327.7,2.75,69.5,-327.4,2.55,72.3,36],say:["unit-row-2","unit-row-3"],begin:s=>{night(s,8);kindle(s,-327.6,60);s.put("khan",-327,72.5,-2.95);s.put("gupta",-327.9,72,2.4);s.pose("gupta","pat");s.place(-327.6,67.4,0)}},
    {from:()=>[-330.6,2.5,70.8,-331.4,2.38,73.6,37],to:()=>[-313,6.4,55,-318,2.4,78,48],tall:(_,k)=>mixed([-331.7,2.5,69.7,-331.5,2.3,73.6,52],[-338,6.4,64,-324,3.4,72.7,64],k),say:["unit-row-4"],fade:"out",begin:s=>{kindle(s,-330.6,59);for(const [id] of keys)s.pose(id,"reach","keys");s.put("nana",-331.9,73.5,2.7,undefined,"arms");s.place(-330.8,73.8,-2.8)}},
  ],end:s=>{night(s,8);s.release()}},
];
// People on the pavement who used to wave.
const cold=[["fan","Bystander","foodie",-281.7,365.7,-2.4],["local","Neighbour","tourist",-279.1,361.9,-1.9],["cold1","Neighbour","retiree",-277.6,370.2,2.9],["cold2","Neighbour","dancer",-270.6,367.6,-2]] as const;
const chilly=(s:Story)=>cold.forEach(([id,name,kind,x,z,yaw])=>{s.extra(id,name,kind,x,z,yaw);s.pose(id,"phone","phone")});
// Phone down, back turned, one after another.
const turn=(s:Story,dt:number,when:(i:number)=>boolean)=>cold.forEach(([id],i)=>{const a=s.who(id),to=angle(a,s.game.hero),gone=when(i);s.pose(id,gone?i%2?"arms":undefined:"phone",gone?undefined:"phone");a.yaw+=wrap(to+(gone?Math.PI:0)-a.yaw)*Math.min(1,dt*(gone?4:3))});
// Round the hood, with a harbour on it.
function meet(s:Story,wave=false){
  if(!wave)hatch(s,-262,384,Math.PI);const at:[string,number,number][]=wave?[["nana",-266.5,383],["khan",-264.6,383.6],["gupta",-263,384]]:[["nana",-262.7,380.6],["khan",-260.3,383.1],["gupta",-264.3,382.6]];for(const [id,x,z] of at){s.put(id,x,z,wave?Math.PI:angle({x,z},{x:-262,z:382.2}),1.2);s.who(id).hush=s.game.time+12}
  s.put("moxie",-268,385,2.6,1.2,wave?"wave":"carry").hold="bill";s.put("skeet",-269.6,384,2.2,1.2,wave?"salute":"arms");
}
// Every lamp in the back row, on the faces they are for. The car that lends it is under the ground, where nobody parks.
function kindle(s:Story,x:number,z:number){const c=s.car("search","sedan",x,z,0,"#24304a");c.driver="goon";set(c,x,z,0);c.y=-2;s.n.beam=1}
function night(s:Story,lit=0){
  const g=s.game,c=hatch(s,bay.x,bay.z,Math.PI);show(s);s.move("drivein",{t:1,on:false});if(!g.sets.has("row"))s.build("row");s.move("row",{t:lit/8});s.n.beam=0;const o=g.vehicle("search");if(o){set(o,-338,170,0);o.y=1.2}
  if(g.riding)s.place(-330.9,73.2,Math.PI);else s.place(-330.9,73.2,-2.8);s.act();c.mate="";for(const a of g.actors)if(!a.fixed&&near(a,{x:-316,z:74},30))Object.assign(a,{x:-300+a.roll*12,z:106+a.roll*37%8,goal:undefined,home:{x:-296,z:108}});s.put("khan",-326.8,72.6,-2.7);s.put("gupta",-331.9,71.9,1.1);
  owner(s,0,0,0,0);owner(s,1,0,0,0);owner(s,2,0,0,0);owner(s,3,0,0,0);owner(s,4,0,0,0);s.extra("nico","Nico","skater",0,0,0);for(const [i,[id,model,front]] of keys.entries()){
    // Those same parked cars, side by side. Nobody stands in front of them until their lights are on, so they wait behind the hedge.
    const [c]=theirs(s,model);set(c,spot(i),77+front,Math.PI);c.y=1.2;s.put(id,lit?spot(i)+1.55:-378,lit?76.4:64+i,Math.PI,1.2);
  }
}

// It ends on faces, so nobody plays a fanfare over them.
export const mission:Mission={id:"unit",title:"Second Unit",hour:17.6,pay:0,call:"Meet the crew at Nana Bolt's",song:"hush",at:[-266,394,0],end:"quiet",steps:list};

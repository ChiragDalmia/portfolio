// Plays Port 510 through the same few buttons a visitor has. No teleports and no edits to the state.
import "../city/later.ts";
import { route } from "../city/trail.ts";
import { specs,speed } from "../city/ride.ts";
import { shore } from "../city/land.ts";
import { dt } from "../city/time.ts";
import { idle } from "../city/game.ts";

const wrap=r=>Math.atan2(Math.sin(r),Math.cos(r)),gap=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z),clamp=(n,a,b)=>Math.min(b,Math.max(a,n));
export class Bot {
  constructor(town){this.town=town;this.path=[];this.due=0;this.stuck=0;this.back=0;this.view=0;this.watch=[]}
  get g(){return this.town.game}
  step(cmd={}){this.g.events.length=0;this.town.step(dt,{...idle,view:this.view,...cmd});for(const w of this.watch)w(this.town)}
  wait(seconds){for(let t=0;t<seconds;t+=dt)this.step()}
  // One press of a key, let go again.
  tap(key,extra={}){this.step({...extra,[key]:true});this.step({...extra})}
  // Presses a row of the open panel by its words.
  choose(text){const r=this.town.menu?.rows.find(o=>o.text.includes(text)&&!o.off);if(!r?.act)throw new Error("No row "+text+" in "+(this.town.menu?.title??"nothing")+": "+this.town.menu?.rows.map(o=>o.text+(o.off?" (off)":"")).join(", "));r.act();this.step()}
  // The keys for one step towards a place, on foot, on wheels, afloat or in the air.
  steer(to,{fast=true,near=1.2}={}){
    const g=this.g,h=g.hero,c=g.riding,v=Math.hypot(h.vx,h.vz),kind=c&&specs[c.model].kind;
    if(!this.path.length||g.time>this.due||this.for!==to.x+","+to.z){
      this.due=g.time+(kind==="boat"?4:c?1.5:3);this.for=to.x+","+to.z;
      this.path=this.town.room&&!c?this.indoors(to):this.town.room||kind==="plane"||gap(h,to)<9?[to]:kind==="boat"?this.sea(to):route(g.plan,{...h,ride:c?.model??""},to,g.cars);
    }
    const reach=c?6+v*.42:this.town.room?.35:1.1;while(this.path.length>1&&gap(this.path[0],h)<reach)this.path.shift();
    const aim=this.path[0]??to,want=Math.atan2(aim.x-h.x,aim.z-h.z),d=gap(h,to);
    if(d<near)return {};
    if(!c){this.view=want;this.jam(v<1.2);if(this.town.room)return {y:Math.min(1,.35+gap(aim,h))};// Two metres in two seconds is no way to walk. Something is parked there, so step round it.
      if(!this.spot||g.time>this.spot.t+4||g.time>this.spot.t+2&&gap(this.spot,h)>2)this.spot={x:h.x,z:h.z,t:g.time};else if(g.time>this.spot.t+2){this.aside=1;this.side=-(this.side??1);this.spot=undefined}
      if(this.aside>0){this.aside-=dt;return {y:-.7,x:this.side}}return {y:1,sprint:fast,jump:this.stuck>.7&&this.stuck<.9||h.state==="swim"&&this.stuck>.5&&this.stuck<.6,x:this.stuck>1?Math.sin(g.time*2)*1:0}}
    const off=wrap(want-h.yaw),next=this.path[1]??aim,bend=Math.abs(wrap(Math.atan2(next.x-aim.x,next.z-aim.z)-want));this.view=h.yaw;
    const top=(fast?1:.55)*specs[c.model].top*clamp(1.15-Math.abs(off)*.9-bend*.45,.2,1),stop=to.stop===false?99:Math.sqrt(1.3*specs[c.model].brake*Math.max(0,d-near)+4),cap=Math.min(top,stop);
    this.jam(v<1.5&&cap>4&&!h.board);if(this.stuck>1.1){this.back=.9;this.stuck=0;this.jams=(this.jams??0)+1}// Too close to turn into: back off with the wheel over, as anybody would.
    if(!(this.back>0)&&(kind==="car"||kind==="bike")&&to.stop!==false&&d<6&&Math.abs(off)>1&&v<9)this.back=1.1;if(this.back>0){this.back-=dt;return {y:-1,x:off>0?1:-1}}
    return {y:v<cap?1:v>cap+3?-1:0,x:clamp(-off*2.2,-1,1),sprint:fast&&v>10&&Math.abs(off)<.12&&bend<.2&&d>120};
  }
  // Round the furniture, half a step at a time.
  indoors(to){
    const g=this.g,h=g.hero,s=.4,key=(i,j)=>i+","+j,from=new Map([[key(0,0),undefined]]),q=[[0,0]],at=([i,j])=>({x:h.x+i*s,z:h.z+j*s});let best=q[0],least=gap(h,to);
    for(let n=0;n<q.length&&n<4000;n++){const c=q[n],d=gap(at(c),to);if(d<least){least=d;best=c}if(d<.45)break;for(const [a,b] of [[1,0],[-1,0],[0,1],[0,-1],[1,1],[1,-1],[-1,1],[-1,-1]]){const o=[c[0]+a,c[1]+b],k=key(...o),p=at(o);if(from.has(k)||g.world.hit(p.x,p.z,.4,h.y,1.7,.3))continue;from.set(k,c);q.push(o)}}
    const out=[];for(let c=best;c;c=from.get(key(...c)))out.unshift(at(c));return out.length>1?out.slice(1):[to];
  }
  // Round the jetties and the headlands, eight metres at a time.
  sea(to){
    const g=this.g,h=g.hero,s=6,wet=this.wets??=new Map(),free=(i,j)=>{const k=i*4096+j;let v=wet.get(k);if(v===undefined){v=shore(i*s,j*s)<-1&&!g.world.hit(i*s,j*s,2.6,0,2,.2);wet.set(k,v)}return v};
    const from={i:Math.round(h.x/s),j:Math.round(h.z/s)},end={i:Math.round(to.x/s),j:Math.round(to.z/s)},key=(i,j)=>i*4096+j,seen=new Map([[key(from.i,from.j),undefined]]),open=[[0,from,0]];let best=from,least=Infinity;
    for(let n=0;open.length&&n<9000;n++){let k=0;for(let q=1;q<open.length;q++)if(open[q][0]<open[k][0])k=q;const [,c,cost]=open.splice(k,1)[0],d=Math.hypot(c.i-end.i,c.j-end.j);if(d<least){least=d;best=c}if(d<1.5)break;
      for(const [a,b] of [[1,0],[-1,0],[0,1],[0,-1],[1,1],[1,-1],[-1,1],[-1,-1]]){const o={i:c.i+a,j:c.j+b},e=key(o.i,o.j);if(seen.has(e)||!free(o.i,o.j)||a&&b&&!(free(c.i+a,c.j)&&free(c.i,c.j+b)))continue;seen.set(e,c);const w=cost+Math.hypot(a,b);open.push([w+Math.hypot(o.i-end.i,o.j-end.j)*1.05,o,w])}}
    const out=[];for(let c=best;c;c=seen.get(key(c.i,c.j)))out.unshift({x:c.i*s,z:c.j*s});return least<2.5?[...out.slice(1),to]:out.length>1?out.slice(1):[to];
  }
  jam(slow){this.stuck=slow?this.stuck+dt:Math.max(0,this.stuck-dt*3)}
  // Flies to a place at a height with the stick, the rudder and the throttle a visitor has. Off the water or the runway first, then round.
  fly(to,height,pace=46){
    const c=this.g.riding,off=wrap(Math.atan2(to.x-c.x,to.z-c.z)-c.yaw),v=Math.hypot(c.vx,c.vy,c.vz),power=clamp((pace-v)*.4,-1,1);this.view=c.yaw;
    if(c.ground)return {y:1,x:v<14?clamp(-off*2,-1,1):0,pitch:v>24?.8:0,power:1};
    // In a turn the bank looks after the height, and the pull after the turn.
    const low=c.y<Math.min(height,18),climb=clamp((height-c.y)*.025,-.5,.42),nose=climb+c.pitch,turn=low?0:Math.min(1,Math.abs(off)*1.5),bank=clamp(-off*1.7,-1.15,1.15)*+!low+Math.sign(off)*turn*clamp(nose,-.35,.4),up=Math.cos(c.roll);
    return {x:clamp((bank-c.roll)*1.8,-1,1),y:0,pitch:clamp(nose*3*up*up*(1-turn*.6)+turn*Math.abs(Math.sin(c.roll))*.9,-1,1),power};
  }
  // Walks or rides until the test is met, or gives up.
  until(done,to,{seconds=240,...how}={}){
    const end=this.g.time+seconds,mine=this.g.hero.ride;let long=0,thrown=false;
    while(!done()){thrown||=this.g.hero.state==="tumble";if(this.g.hero.ride)thrown=false;if(this.g.time>end)throw new Error("Gave up at "+[this.g.hero.x,this.g.hero.y,this.g.hero.z].map(n=>n.toFixed(1))+" "+this.g.hero.state+" "+(this.g.riding?.model??"")+": "+this.town.todo+" goal "+JSON.stringify(typeof to==="function"?to():to));const p=typeof to==="function"?to():to??this.town.goal;if(this.town.menu){return}
      // Knocked off, he picks it up and goes on.
      if(mine&&thrown&&!this.g.hero.ride&&this.g.hero.state==="foot"&&gap(this.g.vehicle(mine)??{x:1e9,z:0},this.g.hero)<40){this.board(mine,{seconds:30});continue}
      const cmd=p?this.steer(p,how):{};long=Math.hypot(this.g.hero.vx,this.g.hero.vz)<1?long+dt:0;if(long>9&&p&&!this.town.room){long=0;this.path=[];this.tap("reset");continue}this.step(cmd)}
  }
  go(to,near=1.6,how={}){this.until(()=>gap(this.g.hero,typeof to==="function"?to():to)<near+.1&&(!this.g.riding||speed(this.g.riding)<3.5),to,{near:near*.8,...how})}
  // Goes there and presses E when the words on the screen match.
  press(text,to,how={}){
    const ready=()=>this.g.prompt?.text.includes(text);this.until(()=>{if(this.town.menu)return true;return ready()},to,how);if(!ready())throw new Error("No prompt "+text+", saw "+this.g.prompt?.text);this.tap("act");
  }
  board(id,how={}){const c=()=>this.g.vehicle(id);if(this.g.hero.ride===id)return;if(this.g.riding)this.off();this.until(()=>this.g.hero.ride===id||this.g.beside()===c()&&/^(Get|Take)/.test(this.g.prompt?.text??""),c,{near:.3,...how});if(this.g.hero.ride!==id)this.tap("act");if(this.g.hero.ride!==id)throw new Error("Could not board "+id+" "+this.g.prompt?.text)}
  // Has the nearest hotel bring one of his own round to the front.
  fetch(id,called){const h=this.g.hero,t=this.town,d=t.doors.filter(o=>o.kind==="hotel").sort((p,q)=>gap(p,h)-gap(q,h))[0];this.press("Go into "+d.name,d,{near:.5,seconds:90});this.press("Ask at the desk",t.room.mark("desk"),{near:.4});this.choose("Bring the "+called);this.press("Go outside",t.room.at(0,.3),{near:.4});this.board(id,{seconds:60})}
  off(){this.tap("jump");this.wait(.6)}
  get wet(){return shore(this.g.hero.x,this.g.hero.z)<0}
}

import { back,Bowl,ball,how,line } from "./bowl.ts";
import { Game,idle,type Actor,type Command,type Loose,type Vehicle } from "./game.ts";
import { Games } from "./games.ts";
import type { Hut } from "./guide.ts";
import type { Jobs,Kind as Job } from "./jobs.ts";
import { cash,type Menu,type Row } from "./menu.ts";
import { nearestAlong } from "./land.ts";
import { Missions,type Marker } from "./missions.ts";
import type { Plan } from "./plan.ts";
import { specs,speed } from "./ride.ts";
import { callers,Room,doors,furniture,open,up,type Door,type Kind } from "./rooms.ts";
import type { Save } from "./save.ts";
import type { School } from "./school.ts";
import type { Lift } from "./lift.ts";
import { golden,Sky } from "./sky.ts";
import { clamp,type Point } from "./spatial.ts";
import { Trade,firms } from "./trade.ts";

// Somewhere E does something. With `ride` it also works from the driving seat, once the wheels have all but stopped. With `now` it always works.
export type Spot=Point&{y?:number;r:number;text:string;go:()=>void;ride?:boolean;now?:boolean};
// Everything the glass has to show, as plain values: nobody has to look inside the rules to draw them.
export type Status={
  // The mission in hand or the nearest one, the one line of what to do next, and where the arrow points.
  mission?:Marker;todo:string;goal?:Point&{y?:number};far?:number;
  // What the action button would do, and whether a job just went wrong and can be tried again.
  prompt?:string;retry?:string;
  // Who is speaking, a word from the city, and a clock in seconds that only counts when it is not below nought.
  line?:Missions["line"];note?:string;left:number;
  // How close whoever is after him is, from 0 to 1, and who they are.
  chase:{level:number;who:""|"rivals"|"patrol";count:number};
  // The money, and what last came in or went out until the time it is old news.
  cash:number;change?:{by:number;until:number}};
export const deals:[model:string,name:string,price:number,note:string][]=[["moto","Motorbike",280,"Quick, and thin enough for any gap."],["hatch","Hatchback",450,"Four seats. Good enough for taxi fares."],["jetski","Jet ski",600,"The short way to anywhere wet."],["taxi","Taxi",700,"Guests trust a taxi. Handles like a sofa."],["pickup","Pickup",900,"Heavy, and hard to stop."],["convertible","Convertible",1400,"Fast enough to race."],["launch","Speedboat",1500,"Cap Ferro is jealous."],["comet","Comet",2800,"Duke Palomar has one just like it."],["racer","Racer",3600,"Nothing on wheels is quicker."],["plane","Seaplane",4000,"The whole city in a minute."]];
const names:Record<string,string>={moto:"motorbike",bmx:"bike",hatch:"hatchback",jetski:"jet ski",launch:"boat",tug:"tug",comet:"sports car",racer:"race car",cart:"golf cart",gold:"gold car",plane:"plane"};
const called=(m:string)=>names[m]??m;
const gap=(a:Point,b:Point)=>Math.hypot(a.x-b.x,a.z-b.z);
export const looks=["#69727e","#74725b","#86594d","#516489","#8d8c88"];
// The driving school and the paid work come a moment after the first picture (school.ts and jobs.ts put themselves here). Until then nobody is taking any.
export const lessons:{open?:(t:Town)=>School}={},labour:{open?:(t:Town)=>Jobs}={},rides:{take?:(t:Town,up:boolean)=>void}={};
const shut={now:false,todo:"",left:-1,clear(){},step(){},spots:()=>[]} as unknown as School,nobody={todo:"",left:-1,done:0,honest:true,step(){},stop(){},spots:()=>[]} as unknown as Jobs;
export class Town {
  plan:Plan;game:Game;missions:Missions;sky:Sky;games:Games;trade:Trade;hired?:Jobs;taught?:School;doors:Door[];huts:Map<string,Hut>;
  room?:Room;lift?:Lift;menu?:Menu;bowl?:Bowl;owned:string[]=[];kit=new Set<string>();look=0;note?:{text:string;until:number};after?:Point&{kind:Job;until:number};disc=0;tip?:Point&{y:number;i:number};held=false;mute=false;rail:Loose[]=[];spots:Spot[]=[];gift?:{id:string;from:string};change?:Status["change"];had=0;
  constructor(plan:Plan,save?:Partial<Save>,small=false,huts:Hut[]=[]){
    this.plan=plan;const g=this.game=new Game(plan,small);this.doors=doors(plan);this.huts=new Map(huts.map(h=>[h.title,h]));this.trade=new Trade(g);
    this.owned=[...save?.owned??[]];this.kit=new Set(save?.kit??[]);this.look=save?.look??0;this.fit();g.cash=this.had=save?.cash??0;g.parcels=new Set(save?.parcels??[]);
    for(const [id,b] of Object.entries(save?.shops??{}))this.trade.books[id]={...b};
    this.games=new Games(g,{...save?.best});this.missions=new Missions(this,save?.missions);this.sky=new Sky(save?.hour??golden,save?.rain);g.flow.hour=this.sky.hour;g.world.wet=this.sky.air.wet;this.rail=[...this.pins()];g.items.push(...this.rail);
  }
  fit(){this.game.shoes=this.kit.has("shoes")?1.12:1;this.game.fins=this.kit.has("fins")?1.35:1}
  site(id:string){return this.doors.find(d=>d.firm===id)}
  tell(text:string,seconds=5.5){this.note={text,until:this.game.time+seconds}}
  open(menu:Menu){this.menu=menu;this.game.busy=true}
  close(){this.menu=undefined}
  // Whatever has to happen out in the city while you stand in a room.
  outside<T>(go:()=>T):T{
    const g=this.game,c=g.city;if(!c)return go();const {world,actors,cars,loose,drops,items,grid}=g;Object.assign(g,c);g.city=undefined;const r=go();
    Object.assign(c,{world:g.world,actors:g.actors,cars:g.cars,loose:g.loose,drops:g.drops,items:g.items,grid:g.grid});Object.assign(g,{world,actors,cars,loose,drops,items,grid});g.city=c;return r;
  }
  enter(d:Door,kind:Kind=d.kind){
    const g=this.game,h=g.hero;if(g.riding)return;const r=this.room=new Room(this.plan,d,kind),p=r.at(0,.9),[look,x,z]=r.layout.clerk,c=r.at(x,z),to=r.layout.desk;
    g.city??={world:g.world,actors:g.actors,cars:g.cars,loose:g.loose,drops:g.drops,items:g.items,grid:g.grid};
    const guests:Actor[]=[];if(kind!=="lift"){const a=g.person("clerk:"+d.id,"Clerk",look,c.x,c.z,Math.atan2(r.at(to.x,to.z).x-c.x,r.at(to.x,to.z).z-c.z),0,up);Object.assign(a,{fixed:true,state:"still",floor:undefined,cash:0});guests.push(a)}
    // Somebody is always looking round.
    for(const [i,[id,who]] of callers(d,r.kind).entries()){const l=r.layout,spot=()=>r.at((i?1:-1)*l.w*(.12+g.rng()*.26),2+g.rng()*(l.d-5)),full=(o:Point)=>r.world.hit(o.x,o.z,.5,up,1.7,.2);let q=spot();for(let n=0;n<12&&full(q);n++)q=spot();if(full(q))continue;const p=g.person(id,"Guest",who,q.x,q.z,g.rng()*6,0,up);p.cash=0;guests.push(p)}
    Object.assign(g,{world:r.world,actors:guests,cars:[],loose:[],drops:[],items:[],grid:new Map()});Object.assign(h,{...p,y:up,vx:0,vy:0,vz:0,yaw:r.yaw,state:"foot",ground:true,stun:0,swing:0,air:0});g.emit("door",h,.7,"in");
  }
  // The same door, another room behind it.
  swap(kind:Kind){const d=this.room!.door;this.empty();this.enter(d,kind)}
  empty(){const g=this.game,c=g.city;if(!c)return;Object.assign(g,c);g.city=undefined;this.room=this.lift=undefined;this.disc=0}
  // Inside, with his back to whatever he has just come out of.
  stand(id:string){const r=this.room!;Object.assign(this.game.hero,r.mark(id),{yaw:r.yaw+Math.PI})}
  exit(to?:Point&{y:number;yaw?:number}){
    const g=this.game,d=this.room?.door;if(!d)return;this.school.clear();this.empty();Object.assign(g.hero,{...this.mat(d),...to,vx:0,vy:0,vz:0,state:"foot",ground:true,air:0});g.emit("door",g.hero,.7,"out");
  }
  // Where a door lets him out, and which way he looks. In an alley, along it.
  mat(d:Door){
    const w=this.game.world,f=Math.min(3,Math.max(0,open(w,d,d.yaw)-2)),p={x:d.x+Math.sin(d.yaw)*f,z:d.z+Math.cos(d.yaw)*f,y:d.y};return {...p,yaw:[0,1,-1].map(n=>d.yaw+n*Math.PI/2).sort((a,b)=>open(w,p,b)-open(w,p,a))[0]};
  }
  // Something you own, brought to where he will see it.
  bring(model:string,least=7):Vehicle{
    return this.outside(()=>{const g=this.game,at=this.room?this.mat(this.room.door):{...g.hero},id="own-"+model,kind=specs[model].kind,c=g.vehicle(id)??g.car(id,model,at.x,at.z,0,deals.findIndex(d=>d[0]===model)%2?"#2fa6a0":"#ffb52e");if(kind==="boat"||kind==="plane"){const p=g.sea(at);g.put(c,p.x,p.z,c.yaw,0)}else this.park(c,at,least);c.mine=c.keep=true;return c});
  }
  // In plain sight and nose towards him: under the open sky, off the road, and not in front of a door or a person.
  park(c:Vehicle,p:Point&{y:number;yaw:number},least:number){
    const g=this.game,w=g.world,clear=(q:Point)=>this.clear(q),spots=[];
    for(const a of [0,.25,.5,.8,1.1,1.5,2,2.6,Math.PI])for(const k of [1,-1])for(let r=least;r<least+20;r+=2)spots.push({x:p.x+Math.sin(p.yaw+a*k)*r,z:p.z+Math.cos(p.yaw+a*k)*r,far:r+a*12});
    for(const q of spots.sort((a,b)=>a.far-b.far)){
      const yaw=Math.atan2(p.x-q.x,p.z-q.z)+.35,y=clear(q)?g.fits(c,q.x,q.z,yaw,p.y):undefined;if(y===undefined||w.floor(q.x,q.z,p.y+30)>y+.6)continue;
      if([2,3,4,5,6,7,8,9,10].some(k=>w.hit(p.x+(q.x-p.x)*k/12,p.z+(q.z-p.z)*k/12,1,y+.6,1))||g.plan.tracks.some(t=>nearestAlong(t,q).d<t.way.width/2+1))continue;
      return g.put(c,q.x,q.z,yaw,y);
    }
    // Nowhere like that here: along the curb, as far from the door as it takes.
    this.curb(c,p,p.yaw,0);
  }
  curb(c:Vehicle,p:Point,yaw:number,least:number){for(const k of [0,9,18,27,45,60,75])for(const s of [1,-1]){this.game.tow(c,{x:p.x+Math.cos(yaw)*k*s,z:p.z-Math.sin(yaw)*k*s});if(gap(c,p)>=least&&this.clear(c))return}}
  clear(q:Point){return !this.doors.some(d=>gap(d,q)<4.5)&&!this.game.actors.some(a=>a.fixed&&gap(a,q)<4)}
  // The arrow stays on it until he sits in it, or in anything else.
  fetch(model:string,text:string){const c=this.bring(model),wet=["boat","plane"].includes(specs[model].kind);this.gift={id:c.id,from:this.game.hero.ride};this.tell(text+(wet?" It is on the nearest water.":"")+" Follow the arrow.")}
  // Back from a break: whatever you drive most is waiting a few steps away.
  arrive(last?:Save["ride"]){
    const g=this.game,h=g.hero,s=last&&specs[last.model];
    // What he was driving is under him again, just as he left it.
    if(s&&(s.kind==="car"||s.kind==="bike")&&h.y<40&&!g.world.hit(h.x,h.z,s.r+.2,h.y+.3,1.2)){
      for(const o of g.cars)if(Math.hypot(o.x-h.x,o.z-h.z)<9){if(o.driver==="npc")g.respawn(o);else g.put(o,o.x+Math.cos(h.yaw)*9,o.z-Math.sin(h.yaw)*9,o.yaw)}const mine=this.owned.includes(last.model),c=g.car((mine?"own-":"last-")+last.model,last.model,h.x,h.z,h.yaw,last.color);
      g.put(c,h.x,h.z,h.yaw,h.y);c.mine=mine;c.loan=!mine;c.plate=last.plate;g.enter(c);h.board=undefined;g.events.length=0;return;
    }
    const m=[...this.owned].reverse().find(o=>specs[o].kind==="car"||specs[o].kind==="bike");if(m)this.bring(m,15)
  }
  buy(model:string){const d=deals.find(o=>o[0]===model)!;if(this.owned.includes(model)||!this.trade.spend(d[2]))return false;this.owned.push(model);this.fetch(model,"The "+called(model)+" is yours.");this.game.emit("win",this.game.hero,.6,"deal");return true}
  // Panels for the people and the places.
  get leave():Row{return {text:"Leave",act:()=>this.close()}}
  job(kind:Job,text:string,note:string):Row{const busy=!!this.jobs.now||!!this.missions.now;return {text,note:busy?"Finish the job you have first.":note,off:busy,act:()=>{this.close();this.outside(()=>this.jobs.start(kind))}}}
  quit():Row[]{return this.jobs.now?[{text:"Drop the current job",act:()=>{this.close();this.outside(()=>this.jobs.stop("Job dropped."))}}]:[]}
  get jobs(){return this.hired??(labour.open?this.hired=labour.open(this):nobody)}
  get school(){return this.taught??(lessons.open?this.taught=lessons.open(this):shut)}
  dispatch():Menu{return {title:"Courier desk",text:"Parcels all over town. Quick hands get tips.",rows:[this.job("courier","Take a courier run","Pays by distance. Every other load is fragile and pays more."),...this.quit(),this.leave]}}
  deal():Menu{const g=this.game;return {title:"Nana Bolt's garage",text:"Everything runs. Most of it stops.",facts:[["You have",cash(g.cash)]],rows:[this.job("tow","Recover a car","Follow the owner until he stops, then drive it here."),...deals.map(([m,name,price,note])=>this.owned.includes(m)?{text:name,value:"Yours",note:"Bring it round",act:()=>{this.close();this.fetch(m,"Here comes the "+called(m)+".")}}:{text:name,value:cash(price),note,off:g.cash<price,act:()=>{if(this.buy(m))this.close()}}),...this.quit(),this.leave]}}
  sail():Menu{return {title:"Cap Ferro",text:"Forty years at sea and I have only sunk twice.",rows:[this.job("boat","Take guests out","Three sights and back. Slow down at each one."),this.job("courier","Take a parcel for Ferro","Pays by distance."),...this.quit(),this.leave]}}
  valet(title:string,text:string):Menu{return {title,text,rows:[...this.owned.map(m=>({text:"Bring the "+called(m),act:()=>{this.close();this.fetch(m,"Here comes the "+called(m)+".")}})),this.leave]}}
  pay(n:number,then:()=>void,text:string):()=>void{return ()=>{if(!this.trade.spend(n)){this.game.emit("shut",this.game.hero);return}then();this.close();this.tell(text)}}
  desk(d:Door):Menu{
    const g=this.game,{leave}=this,row=(text:string,n:number,note:string,then:()=>void,said:string,off=false):Row=>({text,value:n?cash(n):"",note,off:off||g.cash<n,act:this.pay(n,then,said)}),f=firms.find(o=>o.id===d.firm);
    if(f)return this.trade.menu(f,()=>{this.menu=this.desk(d)},()=>this.close());
    const fed=()=>{g.pep=g.time+75};
    switch(this.room!.kind){
      case "food":return {title:d.name,rows:[row("Eat something",4,"You run faster for a while.",fed,"That hit the spot. Run!"),leave]};
      case "cafe":return {title:d.name,rows:[row("Order the usual",3,"You run faster for a while.",fed,"Everything is slightly louder now."),leave]};
      case "records":return {title:d.name,text:"Pick something for the shop.",rows:[["Something slow",3],["Something steady",1],["Something loud",4]].map(([text,n])=>({text:text as string,act:()=>{this.disc=n as number;this.close()}} as Row)).concat(leave)};
      case "pawn":return {title:d.name,text:"People bring in all sorts. Mostly other people's.",facts:[["Lost parcels found",g.parcels.size+" of "+this.plan.parcels.length]],rows:[row("Ask about lost parcels",5,"Marks the nearest one.",()=>this.hint(d),"It is on your map.",g.parcels.size>=this.plan.parcels.length),leave]};
      case "salon":return {title:d.name,text:"Sit. We will make you someone else.",rows:[row("Change your colours",10,"New jacket, same driver.",()=>{this.look=(this.look+1)%looks.length},"Looking sharp."),leave]};
      case "gear":return {title:d.name,rows:[row("Running shoes",40,"You run a little faster for good.",()=>{this.kit.add("shoes");this.fit()},"They squeak. They are quick.",this.kit.has("shoes")),row("Swim fins",30,"You swim faster for good.",()=>{this.kit.add("fins");this.fit()},"Half driver, half duck.",this.kit.has("fins")),leave]};
      case "laundry":return {title:d.name,text:"Whatever that is, it will come out.",rows:[row("Wash your shirt",5,"The beach patrol stops looking for you.",()=>{this.games.heat=0;this.outside(()=>this.games.stand())},"Clean. The patrol walks right past."),leave]};
      case "hotel":return this.valet(d.name,"Guests outside always want a taxi. Pull up in your own car and offer.");
      case "park":return this.valet("Park It","Everything you own is on level two.");
      case "courier":return this.dispatch();
      case "garage":return this.deal();
      case "crown":return {title:"Crown Tower",text:"A hundred and twelve metres, and the tallest thing for miles. The lift has its own weather.",rows:[{text:"Take the lift to the roof",note:"Mind the edge. Jump, then press again for the parachute.",act:()=>{this.close();rides.take?.(this,true)}},leave]};
      case "villa":return this.valet("Casa Palomar","Every picture on the wall is of Duke, driving. In three out of four he is winning.");
      case "light":return {title:"Lantern Light",text:"A hundred and eight steps. Nobody has ever counted them going down.",rows:[{text:"Climb to the lamp",act:()=>{this.close();this.exit(this.plan.spots.lamp)}},leave]};
      case "hangar":return {title:"Ferro Air",text:"The stick moves the plane. The throttle moves the bill.",rows:[{text:"Borrow the trainer plane",note:"It is out on the grass.",act:()=>{this.close();const c=g.vehicle("trainer-plane");if(c){this.outside(()=>g.put(c,478,-104,0));c.loan=true}this.tell("The trainer is outside, facing the runway.")}},leave]};
      case "school":return this.school.menu();
      default:{
        const h=this.huts.get(d.name);if(!h)return {title:d.name,rows:[leave]};
        return {title:h.title,text:h.text,facts:h.facts,lines:[...h.points??[],...h.stack?["Built with "+h.stack.join(", ")]:[]],rows:[...h.links.map(l=>({text:l.text,href:l.href})),leave]};
      }
    }
  }
  hint(at:Point){const l=this.plan.parcels.map((p,i)=>({...p,i})).filter(p=>!this.game.parcels.has(p.i)).sort((a,b)=>gap(a,at)-gap(b,at))[0];if(l)this.tip=l}
  // Everything E could do from here, the most important first.
  offers():Spot[]{
    const g=this.game,h=g.hero,r=this.room,out:Spot[]=[];
    if(r){
      if(r.kind==="yard")return [];if(this.lift)return this.lift.spots();out.push(...this.school.spots());
      out.push({...r.at(0,.3),r:1.4,text:"Go outside",go:()=>this.exit()});
      const d=r.door,desk=r.mark("desk"),text:Partial<Record<Kind,string>>={project:"Look at the project",records:"Pick a record",hotel:"Ask at the desk",light:"Ask about the lamp",villa:"Talk to the butler",school:"Ask about driving"};
      if(r.kind!=="courier"||this.jobs.now?.kind!=="courier")out.push({...desk,r:1.9,text:text[r.kind]??(d.firm?this.trade.owns(d.firm)?"Collect the takings":"Ask about the shop":"Ask at the counter"),go:()=>this.open(this.desk(d))});
      for(const [id,words] of [["lift","Take the lift"],["wheels","Look at the keys"],["stairs","Climb to the lamp"],["plane","Borrow the trainer plane"]])if(r.layout.marks[id])out.push({...r.mark(id),r:1.5,text:words,go:()=>{const m=this.desk(d);if(id==="wheels")this.open(m);else m.rows[0].act?.()}});
      return out;
    }
    const c=g.riding,own=this.missions.spots(),a=this.after;out.push(...own);if(this.missions.busy||this.missions.lost){if(!c)this.ways(out);return out}
    out.push(...this.jobs.spots());
    if(a&&g.time<a.until&&!this.jobs.now)if(a.kind==="courier"&&this.jobs.honest)out.push({x:a.x,z:a.z,r:7,ride:true,text:"Take another run",go:()=>this.jobs.start("courier")});
    for(const [id,text,menu] of [["moxie","Talk to Moxie",()=>this.dispatch()],["nana","Talk to Nana Bolt",()=>this.deal()],["ferro","Talk to Cap Ferro",()=>this.sail()]] as const){const p=g.actor(id);if(p&&p.state==="still"&&!own.some(s=>gap(s,p)<4))out.push({x:p.x,z:p.z,y:p.y,r:2.6,text,go:()=>this.open(menu())})}
    if(c){if(this.hires(c)&&!this.jobs.now)for(const d of this.doors)if(d.building.style==="deco"&&Math.abs(d.x-h.x)<18&&Math.abs(d.z-h.z)<18)out.push({x:d.x,z:d.z,y:d.y,r:17,ride:true,text:"Pick up a fare",go:()=>this.jobs.start("taxi")});return out}
    out.push({x:line.x,z:line.z+2,r:3.2,text:"Bowl five frames",go:()=>this.lane()});
    if(rides.take)for(const [id,text,go] of [["lift","Take the lift down",()=>rides.take!(this,false)],["lamp","Go back down",()=>{this.enter(this.doors.find(d=>d.kind==="light")!);this.stand("stairs")}]] as const)out.push({...g.plan.spots[id],r:1.9,text,go});
    this.ways(out);return out;
  }
  // Guests get into his own car, or into any taxi.
  hires(c:Vehicle){return specs[c.model].kind==="car"&&(!!c.mine||c.model==="taxi")}
  ways(out:Spot[]){const h=this.game.hero;if(furniture.plan)for(const d of this.doors)if(Math.abs(d.x-h.x)<2&&Math.abs(d.z-h.z)<2)out.push({x:d.x,z:d.z,y:d.y,r:1.7,text:"Go into "+d.name,go:()=>this.enter(d)})}
  // An offer that is up stays up while he creeps, so it cannot vanish under his finger.
  prompt(){
    const g=this.game,h=g.hero,had=g.prompt;g.prompt=undefined;this.spots=this.offers();if(this.menu||this.bowl)return;
    const c=g.riding,any=this.spots.find(s=>s.now);if(any){g.prompt=any;return}
    if(h.state==="tumble"||h.state==="chute"||c&&speed(c)>(had?6:4)||!c&&h.state!=="foot"&&h.state!=="swim")return;let best:Spot|undefined,cost=Infinity;
    this.spots.forEach((s,i)=>{const d=gap(s,h);if(c&&!s.ride||d>s.r||s.y!==undefined&&Math.abs(s.y-h.y)>3)return;const k=d+(s.ride?-3:0)+i*.01;if(k<cost){cost=k;best=s}});
    // The car he was sent to comes before a door or a chat. The one he has just got out of comes after both.
    if(!c){const {goal}=this,v=g.beside(goal);if(v&&(v===goal||g.gap(v,h)+(v.left&&g.time-v.left<8?2:0)<cost))best={x:v.x,z:v.z,r:0,text:this.label(v),go:()=>g.enter(v)}}
    if(best)g.prompt=best;
  }
  label(c:Vehicle){const on=specs[c.model].kind==="bike"||c.model==="jetski"?"Get on ":"Get in ";return c.id==="first"?on+"Moxie's bike":c.id==="gold"?on+"Duke's gold car":c.id==="wings"?on+"Cap Ferro's plane":c.id==="boat"?on+"Cap Ferro's boat":c.mine?on+"your "+called(c.model):c.loan?on+"the "+called(c.model):"Take the "+called(c.model)}
  // Bowling. The pins stand there whether or not anybody is playing.
  *pins():Generator<Loose>{for(const p of new Bowl().pins)yield this.piece("pin",p.x0,p.z0,.44)}
  piece(kind:Loose["kind"],x:number,z:number,size:number):Loose{const px=line.x+x,pz=line.z-z,o={kind,x:px,z:pz,y:this.game.world.land(px,pz)+.06,yaw:0,size,tint:kind==="ball"?"#3a6fd0":"#fff7e8",vx:0,vy:0,vz:0,spin:0,tilt:0,gone:1e12} as Loose;o.at=o;return o}
  lane(){const g=this.game;this.bowl=new Bowl(g.tick);Object.assign(g.hero,{x:line.x+.9,z:line.z+1.1,yaw:Math.PI,vx:0,vz:0});this.held=true;this.show();this.tell(how,9)}
  // The ball stands on its lowest point, so turning it about its middle also moves that point.
  show(){
    const g=this.game,b=this.bowl;g.items=g.items.filter(o=>!this.rail.includes(o));this.rail=[];
    if(!b)this.rail=[...this.pins()];else{for(const p of b.pins)if(!p.out){const o=this.piece("pin",p.x,p.z,.44);o.tilt=p.tilt;o.yaw=Math.PI-p.dir;this.rail.push(o)}if(b.phase!=="over"){const o=this.piece("ball",b.x+(b.phase==="aim"||b.phase==="power"?Math.sin(b.aim)*.6:0),b.z+.1,ball.r/1.1);const t=-b.z/ball.r;o.tilt=t;o.y+=.02+ball.r*(1-Math.cos(t));o.z-=ball.r*Math.sin(t);this.rail.push(o)}}
    g.items.push(...this.rail);
  }
  play(dt:number,cmd:Command){
    // Nobody strolls across the lane while somebody bowls on it.
    for(const a of this.game.actors)if(Math.abs(a.x-line.x)<3.4&&a.z<line.z+7&&a.z>line.z-back-9){a.goal=undefined;a.x+=(a.x<line.x?-1:1)*dt*5}
    const b=this.bowl!,g=this.game,h=g.hero,was=b.phase,frame=b.frame,rolls=b.rolls[frame].length,out=cmd.jump&&!this.held;this.held=cmd.jump;if(out){this.bowl=undefined;this.show();this.note=undefined;return}
    b.step(dt,cmd);if(was==="power"&&b.phase==="roll"){h.swing=.32;g.emit("swing",h,.8)}for(const f of b.hits)g.emit("break",{x:line.x+b.x,y:h.y+.5,z:line.z-b.z},f,"pin");
    if(b.rolls[frame].length>rolls){g.emit(b.note==="GUTTER"?"shut":"coin",h,.4);if(b.note==="STRIKE"||b.note==="SPARE"){g.emit("cheer",h,1);g.crowd.witness("cheer",h.x,h.z,40,3)}if(b.phase!=="over")this.tell(b.note==="STRIKE"?"Strike!":b.note==="SPARE"?"Spare!":b.note==="GUTTER"?"Gutter. It happens.":b.note==="0"?"Not one. Rude.":b.note+(b.note==="1"?" pin down.":" pins down."))}
    this.show();
    if(b.phase==="over"&&was!=="over"){
      const n=b.score,old=this.games.best.bowl??0,top=n>old;this.games.record("bowl",n);const won=Math.round(n*.6+(top?20+(n-old)*1.5:0));g.cash+=won;g.emit(top?"win":"coin",h,.8,"bowl");
      this.open({title:n+" points",text:top?"A new best. The lane pays "+cash(won)+".":"Your best is "+Math.max(old,n)+". The lane pays "+cash(won)+".",rows:[{text:"Play again",act:()=>{this.close();this.lane()}},{text:"Leave the lane",act:()=>{this.close();this.bowl=undefined;this.show()}}]});
    }
  }
  // The words and the arrow on the screen.
  get todo(){return this.bowl?"":this.school.todo||this.jobs.todo||this.missions.todo||(this.news?this.label(this.news):"")}
  // What was just brought round for him.
  get news(){return this.gift&&!this.missions.now&&!this.jobs.now?(this.game.city?.cars??this.game.cars).find(c=>c.id===this.gift!.id):undefined}
  get goal():(Point&{y?:number})|undefined{if(this.room)return this.school.goal;return this.jobs.now?this.jobs.goal:this.missions.now?this.missions.goal:this.news??this.missions.goal??(this.tip&&!this.game.parcels.has(this.tip.i)?this.tip:undefined)}
  get left(){const s=this.school.left;return s>=0?s:this.jobs.left}
  get status():Status{
    const g=this.game,h=g.hero,{missions:m,goal,games,threat}=this,rivals=m.chasers.length;
    return {mission:m.marker,todo:this.todo,goal,far:goal&&gap(goal,h),prompt:this.menu?undefined:g.prompt?.text,retry:m.lost?.mission.title,line:m.line,note:this.note?.text,left:this.left,
      chase:{level:threat,who:rivals?"rivals":games.cops.length?"patrol":"",count:rivals||games.cops.length},cash:g.cash,change:this.change};
  }
  // How close whoever is after you has come, from nothing to one.
  get threat(){
    let n=this.missions.heat;if(!this.room)for(const o of [...this.missions.chasers,...this.games.cops])n=Math.max(n,clamp(1.15-gap(o,this.game.hero)/130));return n;
  }
  step(dt:number,cmd:Command){
    const g=this.game,press=cmd.act||cmd.jump,{ride}=g.hero;g.hush=!this.missions.quiet;
    if(this.gift&&(this.missions.now||ride&&ride!==this.gift.from))this.gift=this.note=undefined;
    // The press that answered a panel does nothing else.
    if(!press)this.mute=false;else if(this.mute)cmd={...cmd,act:false,jump:false};g.busy=!!this.menu||!!this.bowl;
    if(this.tip&&g.parcels.has(this.tip.i))this.tip=undefined;if(this.note&&g.time>this.note.until)this.note=undefined;
    this.prompt();const free=!this.menu;
    // Wedged behind a sofa. Back to the mat.
    if(cmd.reset&&this.room&&free&&!g.riding)Object.assign(g.hero,this.room.at(0,.9),{y:up,vx:0,vy:0,vz:0,state:"foot"});if(this.bowl&&free)this.play(dt,cmd);if(cmd.reset)g.aim=this.jobs.now||this.missions.now?this.goal:undefined;g.step(dt,this.bowl||!free?{...idle,view:cmd.view}:cmd);if(this.bowl)Object.assign(g.hero,{vx:0,vz:0});if(g.events.some(e=>e.what==="current"))this.tell("The current turns here. It is taking you back to the beach.");if(g.events.some(e=>e.what==="wind"))this.tell("Strong wind off the open sea. Nothing gets through it, so turn back.");
    const {missions}=this;missions.update(dt);this.sky.step(dt,missions.now);g.flow.hour=this.sky.hour;g.crowd.sunny=this.sky.hour>8.5&&this.sky.hour<19.4;const {world}=this.game;world.wet=this.sky.now.wet;if(free){this.lift?.step(dt);this.jobs.step(dt);this.school.step(dt);this.trade.step(dt)}
    if(!this.room)this.games.update(dt,missions.busy||!!this.jobs.now||!!this.bowl,missions.uses);
    if(g.cash!==this.had){const c=this.change;this.change={by:g.cash-this.had+(c&&g.time<c.until?c.by:0),until:g.time+3};this.had=g.cash}else if(this.change&&g.time>this.change.until)this.change=undefined;
  }
  save():Pick<Save,"cash"|"parcels"|"best"|"missions"|"owned"|"kit"|"look"|"shops"|"hour"|"rain"|"ride">{
    const c=this.game.riding,k=c&&specs[c.model].kind;
    return {rain:this.sky.wet?this.sky.air.rain:undefined,ride:c&&(k==="car"||k==="bike")?{model:c.model,color:c.color,plate:c.plate??c.id}:undefined,cash:Math.round(this.game.cash),parcels:[...this.game.parcels],best:this.games.best,missions:[...this.missions.done],owned:[...this.owned],kit:[...this.kit],look:this.look,shops:this.trade.books,hour:Math.round(this.sky.hour*100)/100%24};
  }
}

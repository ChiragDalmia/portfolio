import { back,Bowl,ball,how,line } from "./bowl.ts";
import { Game,idle,type Command,type Loose,type Vehicle } from "./game.ts";
import { Games } from "./games.ts";
import type { Hut } from "./guide.ts";
import { Jobs,type Kind as Job } from "./jobs.ts";
import { cash,tidy,usual,type Menu,type Row } from "./menu.ts";
import { nearestAlong } from "./land.ts";
import type { Plan } from "./plan.ts";
import { Pulse,type Signs } from "./pulse.ts";
import { specs,speed } from "./ride.ts";
import { Room,doors,open,up,type Door,type Kind } from "./rooms.ts";
import type { Save } from "./save.ts";
import { School,type Cert } from "./school.ts";
import { clamp,type Point } from "./spatial.ts";
import { count,Story,type Mission } from "./story.ts";
import { Trade,firms } from "./trade.ts";

// Somewhere E does something. With `ride` it also works from the driving seat, once the wheels have all but stopped.
export type Spot=Point&{y?:number;r:number;text:string;go:()=>void;ride?:boolean};
export const deals:[model:string,name:string,price:number,note:string][]=[["moto","Motorbike",280,"Quick, and thin enough for any gap."],["hatch","Hatchback",450,"Four seats. Good enough for taxi fares."],["jetski","Jet ski",600,"The short way to anywhere wet."],["taxi","Taxi",700,"Guests trust a taxi. Handles like a sofa."],["pickup","Pickup",900,"Heavy, and hard to stop."],["convertible","Convertible",1400,"Fast enough to race."],["launch","Speedboat",1500,"Cap Ferro is jealous."],["comet","Comet",2800,"Duke Palomar has one just like it."],["racer","Racer",3600,"Nothing on wheels is quicker."],["plane","Seaplane",4000,"The whole city in a minute."]];
const names:Record<string,string>={moto:"motorbike",bmx:"bike",hatch:"hatchback",jetski:"jet ski",launch:"boat",tug:"tug",comet:"sports car",racer:"race car",cart:"golf cart",gold:"gold car",plane:"plane"};
const called=(m:string)=>names[m]??m;
const gap=(a:Point,b:Point)=>Math.hypot(a.x-b.x,a.z-b.z);
export const looks=["#69727e","#74725b","#86594d","#516489","#8d8c88"];
export class Town {
  plan:Plan;game:Game;story:Story;games:Games;trade:Trade;jobs:Jobs;school:School;pulse=new Pulse();doors:Door[];huts:Map<string,Hut>;
  room?:Room;menu?:Menu;bowl?:Bowl;certs=new Set<Cert>();owned:string[]=[];kit=new Set<string>();name=usual;look=0;note?:{text:string;until:number};card?:{over:string;title:string;until:number};after?:Point&{kind:Job;until:number};disc=0;tip?:Point&{y:number;i:number};held=false;pressed=false;mute=false;hold=0;rail:Loose[]=[];expects=false;letter=false;spots:Spot[]=[];ours=0;print={scene:0,until:0};idea?:Point&{y?:number;text:string};wait=0;gift?:{id:string;from:string};
  constructor(plan:Plan,save?:Partial<Save>,small=false,huts:Hut[]=[]){
    this.plan=plan;const g=this.game=new Game(plan,small);this.doors=doors(plan);this.huts=new Map(huts.map(h=>[h.title,h]));this.trade=new Trade(g);this.jobs=new Jobs(this);this.school=new School(this);
    this.certs=new Set(save?.certs??[]);this.owned=[...save?.owned??[]];this.kit=new Set(save?.kit??[]);this.look=save?.look??0;this.call(save?.name??usual);this.fit();g.cash=save?.cash??0;g.parcels=new Set(save?.parcels??[]);
    for(const [id,b] of Object.entries(save?.shops??{}))this.trade.books[id]={...b};this.trade.trained=this.certs.has("course");
    this.games=new Games(g,{...save?.best});this.story=new Story(this,save?.mission??0,save?.take??0,save?.done);g.won=!!save?.done;this.rail=[...this.pins()];g.items.push(...this.rail);
  }
  call(name:string){this.name=this.game.zip.name=tidy(name)}
  fit(){this.game.shoes=this.kit.has("shoes")?1.12:1;this.game.fins=this.kit.has("fins")?1.35:1}
  get inside(){return this.room?.door.firm??""}
  site(id:string){return this.doors.find(d=>d.firm===id)}
  tell(text:string,seconds=5.5){this.note={text,until:this.game.time+seconds}}
  title(m:Mission){this.card={over:"Scene "+(this.story.index+1),title:m.title,until:this.game.time+4}}
  // In the can. A scene shot again gets its print and nothing else.
  won(m:Mission,again:boolean){this.print={scene:this.story.missions.indexOf(m)+1,until:this.game.time+5.5};if(again)return;const text=[m.pay?"You were paid "+cash(m.pay)+".":"",m.opens?"Open now: "+m.opens+".":""].join(" ").trim();if(text)this.tell(text);else if(this.story.done)this.tell("The city is yours. Your garage has every scene, if you want another take.",9)}
  // Whoever is still pressing his way through the last film hits nobody and opens no shop.
  get fresh(){return this.game.time<this.print.until}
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
    const a=g.person("clerk:"+d.id,"Clerk",look,c.x,c.z,Math.atan2(r.at(to.x,to.z).x-c.x,r.at(to.x,to.z).z-c.z),0,up);Object.assign(a,{fixed:true,state:"still",floor:undefined,cash:0});
    // Somebody is always looking round.
    const guests=[a];if(!["project","school","yard","garage","light","villa","park"].includes(r.kind))for(let i=0;i<2;i++){const l=r.layout,q=r.at((i?1:-1)*l.w*(.2+g.rng()*.16),2+g.rng()*(l.d-5)),kinds=["tourist","foodie","retiree","skater","dancer"];if(r.world.hit(q.x,q.z,.5,up,1.7,.2))continue;const p=g.person("guest"+i,"Guest",kinds[Math.floor(g.rng()*5)],q.x,q.z,g.rng()*6,0,up);p.cash=0;guests.push(p)}
    Object.assign(g,{world:r.world,actors:guests,cars:[],loose:[],drops:[],items:[],grid:new Map()});Object.assign(h,{...p,y:up,vx:0,vy:0,vz:0,yaw:r.yaw,state:"foot",ground:true,stun:0,swing:0,air:0});g.emit("door",h,.7,"in");
  }
  // The same door, another room behind it.
  swap(kind:Kind){const d=this.room!.door;this.empty();this.enter(d,kind)}
  empty(){const g=this.game,c=g.city;if(!c)return;Object.assign(g,c);g.city=undefined;this.room=undefined;this.disc=0}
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
  // In plain sight and nose towards him: under the open sky, off the road, and not in front of a door, a person or the start of a scene.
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
  clear(q:Point){const {next}=this.story;return !(next&&gap(q,next)<15)&&!this.doors.some(d=>gap(d,q)<4.5)&&!this.game.actors.some(a=>a.fixed&&gap(a,q)<4)}
  // A scene is about to be shot here. What he came in, and whatever else is his, waits further down the street.
  aside(p:Point&{yaw:number},r:number,came?:Vehicle){this.outside(()=>{const g=this.game;for(const c of g.cars)if((c.mine||c===came&&!c.keep)&&!c.driver&&gap(c,p)<r)if(["boat","plane"].includes(specs[c.model].kind)){const q=g.sea({x:p.x+40,z:p.z});g.put(c,q.x,q.z,c.yaw,0)}else this.curb(c,p,p.yaw,45)})}
  // The arrow stays on it until he sits in it, or in anything else.
  fetch(model:string,text:string){const c=this.bring(model),wet=["boat","plane"].includes(specs[model].kind);this.gift={id:c.id,from:this.game.hero.ride};this.tell(text+(wet?" It is on the nearest water.":"")+" Follow the arrow.")}
  // Back from a break: whatever you drive most is waiting a few steps away.
  arrive(){const m=[...this.owned].reverse().find(o=>specs[o].kind==="car"||specs[o].kind==="bike");if(m)this.bring(m,15)}
  buy(model:string){const d=deals.find(o=>o[0]===model)!;if(this.owned.includes(model)||!this.trade.spend(d[2]))return false;this.owned.push(model);this.fetch(model,"The "+called(model)+" is yours.");this.game.emit("win",this.game.hero,.6,"deal");return true}
  // Panels for the people and the places.
  get leave():Row{return {text:"Leave",act:()=>this.close()}}
  job(kind:Job,text:string,note:string,opens=0):Row{const on=this.story.index>=opens||this.story.done,busy=!!this.jobs.now||!!this.story.now;return {text,note:on?busy?"Finish the "+(this.jobs.now?"job":"scene")+" you have first.":note:"Opens after scene "+opens+".",off:!on||busy,act:()=>{this.close();this.outside(()=>this.jobs.start(kind))}}}
  quit():Row[]{return this.jobs.now?[{text:"Drop the current job",act:()=>{this.close();this.outside(()=>this.jobs.stop("Job dropped."))}}]:[]}
  dispatch():Menu{return {title:"Courier desk",text:"Parcels all over town. Quick hands get tips.",rows:[this.job("courier","Take a courier run",this.certs.has("labels")?"Every other load is hazardous and pays more.":"Pays by distance. Hazardous loads need a Safe Enough certificate.",1),...this.quit(),this.leave]}}
  deal():Menu{const g=this.game;return {title:"Nana Bolt's garage",text:"Everything runs. Most of it stops.",facts:[["You have",cash(g.cash)]],rows:[this.job("tow","Recover a car","Follow the owner until he stops, then drive it here.",3),...deals.map(([m,name,price,note])=>this.owned.includes(m)?{text:name,value:"Yours",note:"Bring it round",act:()=>{this.close();this.fetch(m,"Here comes the "+called(m)+".")}}:{text:name,value:cash(price),note,off:g.cash<price,act:()=>{if(this.buy(m))this.close()}}),...this.quit(),this.leave]}}
  sail():Menu{return {title:"Cap Ferro",text:"Forty years at sea and I have only sunk twice.",rows:[this.job("boat","Take guests out","Three sights and back. Slow down at each one.",6),this.job("courier","Take a parcel for Ferro","Pays by distance.",1),...this.quit(),this.leave]}}
  valet(title:string,text:string):Menu{return {title,text,rows:[...this.owned.map(m=>({text:"Bring the "+called(m),act:()=>{this.close();this.fetch(m,"Here comes the "+called(m)+".")}})),this.leave]}}
  pay(n:number,then:()=>void,text:string):()=>void{return ()=>{if(!this.trade.spend(n)){this.game.emit("shut",this.game.hero);return}then();this.close();this.tell(text)}}
  desk(d:Door):Menu{
    const g=this.game,{leave}=this,row=(text:string,n:number,note:string,then:()=>void,said:string,off=false):Row=>({text,value:n?cash(n):"",note,off:off||g.cash<n,act:this.pay(n,then,said)}),f=firms.find(o=>o.id===d.firm);
    if(f)return this.trade.menu(f,()=>{this.menu=this.desk(d)},()=>this.close());
    const fed=()=>{g.pep=g.time+75};
    switch(this.room!.kind){
      case "food":return {title:d.name,rows:[row("Eat something",4,"You run faster for a while.",fed,"That hit the spot. Run!"),leave]};
      case "cafe":return {title:d.name,rows:[row("Order the usual",3,"You run faster for a while.",fed,"Everything is slightly louder now."),leave]};
      case "records":return {title:d.name,text:"Pick something for the shop.",rows:[["Something slow",.05],["Something steady",.45],["Something loud",.95]].map(([text,n])=>({text:text as string,act:()=>{this.disc=n as number;this.close()}} as Row)).concat(leave)};
      case "pawn":return {title:d.name,text:"People bring in all sorts. Mostly other people's.",facts:[["Lost parcels found",g.parcels.size+" of "+this.plan.parcels.length]],rows:[row("Ask about lost parcels",5,"Marks the nearest one.",()=>this.hint(d),"It is on your map.",g.parcels.size>=this.plan.parcels.length),leave]};
      case "salon":return {title:d.name,text:"Sit. We will make you someone else.",rows:[row("Change your colours",10,"New jacket, same driver.",()=>{this.look=(this.look+1)%looks.length},"Looking sharp."),leave]};
      case "gear":return {title:d.name,rows:[row("Running shoes",40,"You run a little faster for good.",()=>{this.kit.add("shoes");this.fit()},"They squeak. They are quick.",this.kit.has("shoes")),row("Swim fins",30,"You swim faster for good.",()=>{this.kit.add("fins");this.fit()},"Half driver, half duck.",this.kit.has("fins")),leave]};
      case "laundry":return {title:d.name,text:"Whatever that is, it will come out.",rows:[row("Wash your shirt",5,"The beach patrol stops looking for you.",()=>{this.games.heat=0;this.outside(()=>this.games.stand())},"Clean. The patrol walks right past."),leave]};
      case "hotel":return this.valet(d.name,this.story.index>1?"Guests outside always want a taxi. Pull up in your own car and offer.":"The valet can bring round anything you own.");
      case "park":return this.valet("Park It","Everything you own is on level two.");
      case "courier":return this.dispatch();
      case "garage":return this.deal();
      case "crown":return {title:"Crown Tower",text:"Vale Pictures has the top nine floors. The lift music is the theme from one of its own films.",rows:[{text:"Take the lift to the roof",note:this.story.index>5||this.story.done?"Mind the edge.":"Closed for filming. Nobody is filming.",off:this.story.index<6&&!this.story.done,act:()=>{this.close();this.exit(this.plan.spots.roof)}},leave]};
      case "villa":return {title:"Casa Palomar",text:"Duke Palomar drives for Vale. Every photograph on the wall is of Duke, driving for Vale.",rows:[{text:"Play Duke's piano",act:()=>{this.close();g.emit("start",g.hero,.5,"piano")}},leave]};
      case "light":return {title:"Lantern Light",text:"A hundred and eight steps. Nobody has ever counted them going down.",rows:[{text:"Climb to the lamp",act:()=>{this.close();const b=d.building;this.exit({x:b.x,z:b.z,y:b.base+b.h})}},leave]};
      case "hangar":return {title:"Ferro Air",text:"The stick moves the plane. The throttle moves the bill.",rows:[{text:"Borrow the trainer plane",note:this.story.index>5||this.story.done?"It is out on the grass.":"Opens after scene 6.",off:this.story.index<6&&!this.story.done,act:()=>{this.close();const c=g.vehicle("trainer-plane");if(c){this.outside(()=>g.put(c,478,-104,0));c.loan=true}this.tell("The trainer is outside, facing the runway.")}},leave]};
      case "school":return this.school.menu();
      default:{
        const h=this.huts.get(d.name);if(!h)return {title:d.name,rows:[leave]};
        return {title:h.title,text:h.text,facts:h.facts,lines:[...h.points??[],...h.stack?["Built with "+h.stack.join(", ")]:[]],rows:[...h.links.map(l=>({text:l.text,href:l.href})),leave]};
      }
    }
  }
  hint(at:Point){const l=this.plan.parcels.map((p,i)=>({...p,i})).filter(p=>!this.game.parcels.has(p.i)).sort((a,b)=>gap(a,at)-gap(b,at))[0];if(l)this.tip=l}
  // Everything E could do from here, the most important first. The first `ours` of them belong to the scene, and win over all the rest.
  offers():Spot[]{
    const g=this.game,h=g.hero,r=this.room,out:Spot[]=[];this.ours=0;
    if(r){
      if(r.kind==="yard")return [];const own=this.school.spots();out.push(...own);if(this.school.now==="labels"&&this.school.held)return out;
      out.push({...r.at(0,.3),r:1.4,text:"Go outside",go:()=>this.exit()});
      // A scene that plays in here has its own things to press.
      const step=this.story.now;if(step?.indoors){if(!this.story.film)out.push(...step.spots?.(this.story,g)??[]);return out}
      const d=r.door,desk=r.mark("desk"),text:Partial<Record<Kind,string>>={project:"Look at the project",records:"Pick a record",hotel:"Ask at the desk",light:"Ask about the lamp",school:"Ask about the tests"};
      out.push({...desk,r:1.9,text:text[r.kind]??(d.firm?this.trade.owns(d.firm)?"Run the shop":"Ask about the shop":"Ask at the counter"),go:()=>this.open(this.desk(d))});
      for(const [id,words] of [["lift","Take the lift"],["piano","Play Duke's piano"],["wheels","Look at the keys"],["stairs","Climb to the lamp"],["plane","Look over the plane"]])if(r.layout.marks[id])out.push({...r.mark(id),r:1.5,text:words,go:()=>{const m=this.desk(d);if(id==="piano"||id==="stairs")m.rows[0].act?.();else this.open(m)}});
      return out;
    }
    const {story}=this,s=story.now,c=g.riding;if(s&&!story.film){out.push(...s.spots?.(story,g)??[]);this.ours=out.length}if(!story.film)out.push(...story.corners(story));
    // A scene has the street to itself: no work, no shopkeepers. In the thick of it the only door that opens is the one he is sent to.
    if(s){if(!c&&!this.school.now)this.ways(out,story.busy&&(story.goal??h));return out}
    out.push(...this.jobs.spots());const a=this.after,index=story.done?count:story.index;
    if(a&&g.time<a.until&&!this.jobs.now)if(a.kind==="courier"&&this.jobs.honest)out.push({x:a.x,z:a.z,r:7,ride:true,text:"Take another run",go:()=>this.jobs.start("courier")});
    for(const [id,text,menu] of [["moxie","Talk to Moxie",()=>this.dispatch()],["nana","Talk to Nana Bolt",()=>this.deal()],["ferro","Talk to Cap Ferro",()=>this.sail()]] as const){const p=g.actor(id);if(p&&p.state==="still"&&index&&!this.fresh)out.push({x:p.x,z:p.z,y:p.y,r:c?9:2.6,ride:true,text,go:()=>this.open(menu())})}
    if(c){if(this.hires(c)&&index>1&&!this.jobs.now)for(const d of this.doors)if(d.building.style==="deco"&&Math.abs(d.x-h.x)<18&&Math.abs(d.z-h.z)<18)out.push({x:d.x,z:d.z,y:d.y,r:17,ride:true,text:"Pick up a fare",go:()=>this.jobs.start("taxi")});return out}
    out.push({x:line.x,z:line.z+2,r:3.2,text:"Bowl five frames",go:()=>this.lane()});
    this.ways(out);return out;
  }
  // Guests get into his own car, and once the film is over into the taxi it left him.
  hires(c:Vehicle){return c.mine?specs[c.model].kind==="car":c.id==="taxi"&&this.story.done}
  ways(out:Spot[],only:Point|false=false){const h=this.game.hero;for(const d of this.doors)if(Math.abs(d.x-h.x)<2&&Math.abs(d.z-h.z)<2&&(!only||only!==h&&gap(d,only)<4))out.push({x:d.x,z:d.z,y:d.y,r:1.7,text:"Go into "+d.name,go:()=>this.enter(d)})}
  prompt(){
    const g=this.game,h=g.hero,s=this.story;g.prompt=undefined;this.spots=this.offers();
    // Nobody is hit, robbed or knocked down while the story is talking to him, and never anybody who is in it.
    g.cast=s.now&&s.extras;g.calm=this.fresh||!!s.now&&!s.film&&!s.uses?.includes("box")&&!s.chasers.length&&(this.ours>0||!s.quiet)&&g.actors.some(a=>gap(a,h)<8&&(g.named.has(a.id)||s.extras.has(a.id)));if(this.menu||this.bowl||s.film||h.state==="tumble"||h.state==="chute")return;
    const c=g.riding;if(c&&speed(c)>4||!c&&h.state!=="foot"&&h.state!=="swim")return;let best:Spot|undefined,cost=Infinity;
    this.spots.forEach((s,i)=>{const d=gap(s,h);if(c&&!s.ride||d>s.r||s.y!==undefined&&Math.abs(s.y-h.y)>3)return;const k=d+(s.ride?-3:0)+i*.01-(i<this.ours?99:0);if(k<cost){cost=k;best=s}});
    // With nowhere to go and somebody talking, he is listening.
    if(!c&&!s.now?.foot&&!(s.now&&!s.quiet&&!s.goal)){const {goal}=this,v=g.beside(goal);
      // Nothing else is on offer beside the car the scene is about, and no car on the mat of the door it is about.
      if(v&&g.gap(v,h)<cost&&!(s.now&&goal&&goal!==v&&("model" in goal?gap(goal,h)<7:best&&gap(goal,best)<1)))best={x:v.x,z:v.z,r:0,text:this.label(v),go:()=>g.enter(v)}}
    if(best)g.prompt=best;
  }
  label(c:Vehicle){const on=specs[c.model].kind==="bike"||c.model==="jetski"?"Get on ":"Get in ";return c.id==="first"?on+"Moxie's bike":c.id==="gold"?on+"Duke's gold car":c.id==="taxi"?on+"the taxi":c.id==="blue"?on+"the blue car":c.id==="wings"?on+"Cap Ferro's plane":c.id==="boat"?on+"Cap Ferro's boat":c.mine?on+"your "+called(c.model):c.loan?on+"the "+called(c.model):"Take the "+called(c.model)}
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
      // In a scene the story has something to say about it.
      if(this.story.uses?.includes("bowl")){this.bowl=undefined;this.show();return}
      this.open({title:n+" points",text:top?"A new best. The lane pays "+cash(won)+".":"Your best is "+Math.max(old,n)+". The lane pays "+cash(won)+".",rows:[{text:"Play again",act:()=>{this.close();this.lane()}},{text:"Leave the lane",act:()=>{this.close();this.bowl=undefined;this.show()}}]});
    }
  }
  // The words and the arrow on the screen.
  get todo(){return this.bowl&&!this.story.uses?.includes("bowl")?"":this.school.todo||this.jobs.todo||(this.news?this.label(this.news):"")||this.story.todo||(this.idea?.text??"")}
  // What was just brought round for him.
  get news(){return this.gift&&!this.story.now&&!this.jobs.now?(this.game.city?.cars??this.game.cars).find(c=>c.id===this.gift!.id):undefined}
  get goal():(Point&{y?:number})|undefined{if(this.room)return this.school.goal??(this.story.now?.indoors?this.story.goal:undefined);return this.jobs.now?this.jobs.goal:this.news??this.story.goal??(this.tip&&!this.game.parcels.has(this.tip.i)?this.tip:undefined)}
  get left(){const s=this.school.left;if(s>=0)return s;const {timed,n:{left:t}}=this.story;return !timed?this.jobs.left:Math.max(0,Math.ceil(t))}
  // What the music listens to.
  get signs():Signs{
    const g=this.game,h=g.hero,c=g.riding;let chase=0;
    if(!this.room)for(const o of [...this.story.chasers,...this.games.cops])chase=Math.max(chase,clamp(1.15-gap(o,h)/130));chase=Math.max(chase,this.story.heat);
    const left=this.left,time=left<0?0:left<25?1-left/40:.3,fall=!h.ground&&h.state!=="ride"&&h.state!=="swim"&&h.y>12&&!this.room?.8:0;
    return {speed:c?speed(c)/Math.min(46,specs[c.model].top):g.pace/60,chase,time:this.room&&!this.school.now?0:time,danger:Math.max(fall,this.story.pack.boxed/4,this.games.heat>=5?.4:0)};
  }
  step(dt:number,cmd:Command){
    const g=this.game,film=this.story.film,press=cmd.act||cmd.jump,tap=press&&!this.pressed,{ride}=g.hero;this.pressed=press;g.hush=this.story.hushed;
    if(this.gift&&(this.story.now||ride&&ride!==this.gift.from))this.gift=this.note=undefined;if(film&&!this.menu&&tap){this.story.skip();this.mute=true}
    // The press that skipped a film, or answered a panel, does nothing else.
    if(!press)this.mute=false;else if(this.mute)cmd={...cmd,act:false,jump:false};g.busy=!!this.menu||!!this.bowl||!!this.story.film||this.letter;
    // Somebody is writing to the person who made the city.
    if(this.letter){g.step(dt,{...idle,view:cmd.view});return}
    // Nobody says a word until there is a name to say.
    if(this.menu?.name){g.step(dt,{...idle,view:cmd.view});return}
    // The first scene is worth a few seconds of black if the line is slow. After that the city opens and the crew turns up when it can.
    if(this.holding){this.hold+=dt;if(this.hold>=8)this.tell("The crew is running late. Have a look round.",9);g.busy=true;g.step(dt,{...idle,view:cmd.view});return}
    if(this.tip&&g.parcels.has(this.tip.i))this.tip=undefined;if(this.note&&g.time>this.note.until)this.note=undefined;if(this.card&&g.time>this.card.until)this.card=undefined;
    this.prompt();const free=!this.menu;if(film&&free){g.led=this.story.legs();g.step(dt,idle);g.led=undefined;this.story.update(dt);this.pulse.step(dt,this.signs);return}
    // Wedged behind a sofa. Back to the mat.
    if(cmd.reset&&this.room&&free&&!g.riding)Object.assign(g.hero,this.room.at(0,.9),{y:up,vx:0,vy:0,vz:0,state:"foot"});if(this.bowl&&free)this.play(dt,cmd);g.step(dt,this.bowl||!free?{...idle,view:cmd.view}:cmd);if(this.bowl)Object.assign(g.hero,{vx:0,vz:0});
    this.story.update(dt);if(free){this.jobs.step(dt);this.school.step(dt);this.trade.step(dt,this.inside)}
    if(!this.room)this.games.update(dt,!!this.jobs.now||this.story.busy||!!this.bowl,!this.bowl&&!this.story.busy,this.jobs.now?undefined:this.story.uses);
    if(this.disc&&this.room)this.pulse.level+=(this.disc-this.pulse.level)*(1-Math.exp(-dt*2));else this.pulse.step(dt,this.signs);
  }
  get holding(){const s=this.story;return this.expects&&!s.ready&&!s.done&&!s.index&&!s.from&&this.hold<8&&!this.menu}
  // Only while the opening waits for a name.
  ask(done:()=>void){this.open({title:"What do they call you?",text:"It goes on the call sheet.",rows:[],name:text=>{this.call(text);this.menu=undefined;done()}})}
  save():Pick<Save,"mission"|"take"|"done"|"cash"|"parcels"|"best"|"name"|"certs"|"owned"|"kit"|"look"|"shops">{
    const {index,take,done}=this.story.kept;return {mission:index,take,done,cash:Math.round(this.game.cash),parcels:[...this.game.parcels],best:this.games.best,name:this.name,certs:[...this.certs],owned:[...this.owned],kit:[...this.kit],look:this.look,shops:this.trade.books};
  }
}


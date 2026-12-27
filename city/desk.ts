import type { Kind as Job } from "./jobs.ts";
import { cash,type Menu,type Row } from "./menu.ts";
import { called,deals,panels,rides,type Spot,type Town } from "./town.ts";
import type { Point } from "./spatial.ts";
import { firms } from "./trade.ts";
import type { Kind } from "./rooms.ts";

const gap=(a:Point,b:Point)=>Math.hypot(a.x-b.x,a.z-b.z);
// Whatever somebody says when he asks: the desks, the counters and the three people who hand out work. It comes with what loads after the first picture.
function job(t:Town,kind:Job,text:string,note:string):Row{const busy=!!t.jobs.now||!!t.missions.now;return {text,note:busy?"Finish the job you have first.":note,off:busy,act:()=>{t.close();t.outside(()=>t.jobs.start(kind))}}}
function quit(t:Town):Row[]{return t.jobs.now?[{text:"Drop the current job",act:()=>{t.close();t.outside(()=>t.jobs.stop("Job dropped."))}}]:[]}
function dispatch(t:Town):Menu{return {title:"Courier runs",text:"Parcels all over town. Quick hands get tips.",rows:[job(t,"courier","Take a courier run","Pays by distance. Every other load is fragile and pays more."),...quit(t),t.leave]}}
function deal(t:Town):Menu{const g=t.game;return {title:"Nana Bolt's garage",text:"Everything runs. Most of it stops.",facts:[["You have",cash(g.cash)]],rows:[job(t,"tow","Recover a car","Follow the owner until he stops, then drive it here."),...deals.map(([m,name,price,note])=>t.owned.includes(m)?{text:name,value:"Yours",note:"Bring it round",act:()=>{t.close();t.fetch(m,"Here comes the "+called(m)+".")}}:{text:name,value:cash(price),note,off:g.cash<price,act:()=>{if(t.buy(m))t.close()}}),...quit(t),t.leave]}}
function sail(t:Town):Menu{return {title:"Cap Ferro",text:"Forty years at sea and I have only sunk twice.",rows:[job(t,"boat","Take guests out","Three sights and back. Slow down at each one."),job(t,"courier","Take a parcel for Ferro","Pays by distance."),...quit(t),t.leave]}}
function valet(t:Town,title:string,text:string,...more:Row[]):Menu{return {title,text,rows:[...more,...t.owned.map(m=>({text:"Bring the "+called(m),act:()=>{t.close();t.fetch(m,"Here comes the "+called(m)+".")}})),t.leave]}}
function pay(t:Town,n:number,then:()=>void,text:string):()=>void{return ()=>{if(!t.trade.spend(n)){t.game.emit("shut",t.game.hero);return}then();t.close();t.tell(text)}}
// What he has bought is in his hand for a while, wherever he takes it. Anything else he needs his hands for ends it.
function take(t:Town,what:string,clip:"drink"|"carry",seconds:number){
  const g=t.game,h=g.hero,end=g.time+seconds;
  t.meal={what,step(){const over=g.time>end||h.state!=="foot"||!!t.bowl||!!t.jobs.now||t.games.now==="box";if(!over||h.clip===clip)h.clip=over?undefined:clip;return over}};
}
// The hoodie as it is, and the four a turn of the dye makes of it.
export const colours=["Purple","Magenta","Rust","Olive","Green"];
function salon(t:Town,name:string):Menu{
  const {trying,look}=t,leave:Row={...t.leave,see(){t.trying=undefined}},price=10;
  return {title:name,text:"No nails until spring. We dye hoodies while you wait. Look first, pay after.",rows:[...colours.map((text,i):Row=>({text,value:i===look?"Yours":cash(price),note:i===trying&&i!==look?"Press again to keep it.":undefined,off:i===look,see(){t.trying=i},act(){
    if(t.trying!==i||t.game.cash<price){if(t.trying===i)t.game.emit("shut",t.game.hero);t.trying=i;t.menu=salon(t,name)}else{t.trade.spend(price);t.look=i;t.close();t.tell(text+" it is. Looking sharp.")}}})),leave]};
}
function hint(t:Town,at:Point){const l=t.plan.parcels.map((p,i)=>({...p,i})).filter(p=>!t.game.parcels.has(p.i)).sort((a,b)=>gap(a,at)-gap(b,at))[0];if(l)t.tip=l}
// What a room has to offer, besides the way out.
panels.spots=t=>{
  const out:Spot[]=[],r=t.room!,d=r.door,desk=r.mark("desk"),text:Partial<Record<Kind,string>>={project:"Look at the project",records:"Pick a record",hotel:"Ask at the desk",light:"Ask about the lamp",villa:"Talk to the butler",school:"Ask about driving"};
  if(r.kind!=="courier"||t.jobs.now?.kind!=="courier")out.push({...desk,r:1.9,text:text[r.kind]??(d.firm?t.trade.owns(d.firm)?"Collect the takings":"Ask about the shop":"Ask at the counter"),go:()=>t.open(t.desk(d))});
  for(const [id,words] of [["lift","Take the lift"],["wheels","Look at the keys"],["stairs","Climb to the lamp"],["plane","Borrow the trainer plane"]])if(r.layout.marks[id])out.push({...r.mark(id),r:1.5,text:words,go:()=>{const m=t.desk(d);if(id==="wheels")t.open(m);else m.rows[0].act?.()}});
  return out;
};
panels.open=(t,kind,door)=>{
  if(kind==="boat")return sail(t);if(kind==="courier")return dispatch(t);if(kind==="garage")return deal(t);
  const d=door!,g=t.game,{leave}=t,row=(text:string,n:number,note:string,then:()=>void,said:string,off=false):Row=>({text,value:n?cash(n):"",note:!off&&g.cash<n?"You have "+cash(g.cash)+".":note,off:off||g.cash<n,act:pay(t,n,then,said)}),f=firms.find(o=>o.id===d.firm);
  if(f)return t.trade.menu(f,()=>{t.menu=t.desk(d)},()=>t.close());
  const fed=(what:string)=>()=>{g.pep=g.time+75;take(t,what,"drink",11)},just=(text:string,does:string,said:string):Menu=>({title:d.name,text,rows:[{text:does,value:"Free",act(){t.close();t.tell(said)}},leave]});
  switch(kind){
    case "food":return {title:d.name,rows:[row("Eat something",4,"You run faster for a while.",fed("food"),"Hot, and it drips. Take it with you: you run faster now."),leave]};
    case "cafe":return {title:d.name,rows:[row("Order the usual",3,"You run faster for a while.",fed("drink"),"Take it with you. Everything is slightly faster now."),leave]};
    case "records":return {title:d.name,text:"Pick something for the shop.",rows:[["Something slow",3],["Something steady",1],["Something loud",4]].map(([text,n])=>({text:text as string,act:()=>{t.disc=n as number;t.close()}} as Row)).concat(leave)};
    case "pawn":return {title:d.name,text:"People bring in all sorts. Mostly other people's.",facts:[["Lost parcels found",g.parcels.size+" of "+t.plan.parcels.length]],rows:[row("Ask about lost parcels",5,"Marks the nearest one.",()=>hint(t,d),"It is on your map.",g.parcels.size>=t.plan.parcels.length),leave]};
    case "salon":return salon(t,d.name);
    case "tattoo":return just("The needle has the day off. The drawings are free to look at.","Look through the book","Page one is a fish. Page two is a bigger fish.");
    case "dentist":return just("Open wide. Wider than that.","Let her take a look","All there. She counted them twice, to the beat.");
    case "gear":return {title:d.name,rows:[row("Running shoes",40,"You run a little faster for good.",()=>{t.kit.add("shoes");t.fit()},"Running shoes on. You run faster for good.",t.kit.has("shoes")),row("Swim fins",30,"You swim faster for good.",()=>{t.kit.add("fins");t.fit()},"Swim fins packed. You swim faster for good.",t.kit.has("fins")),leave]};
    case "laundry":return {title:d.name,text:"Whatever that is, it will come out.",rows:[row("Wash your shirt",5,"The beach patrol stops looking for you.",()=>{t.games.heat=0;t.outside(()=>t.games.stand());take(t,"parcel","carry",6)},"Clean, dry and wrapped. The patrol walks right past."),leave]};
    case "hotel":return valet(t,d.name,"Guests outside always want a taxi. Pull up in your own car and offer.",row("Have a coffee",3,"You run faster for a while.",fed("drink"),"It comes in a paper cup, so take it along. You run faster now."));
    case "park":return valet(t,"Park It",t.owned.length?"Everything you own is on level two.":"Nothing of yours on any level yet. Nana Bolt sells wheels, and most of them turn.");
    case "crown":return {title:"Crown Tower",text:"A hundred and twelve metres, and the tallest thing for miles. The lift has its own weather.",rows:[{text:"Take the lift to the roof",note:"Mind the edge. Jump, then press again for the parachute.",act:()=>{t.close();rides.take?.(t,true)}},leave]};
    case "villa":return valet(t,"Casa Palomar","Every picture on the wall is of Duke, driving. In three out of four he is winning.",row("Take a snack from the tray",0,"You run faster for a while.",fed("food"),"Shrimp, on something. You run faster now."));
    case "light":return {title:"Lantern Light",text:"A hundred and eight steps. Nobody has ever counted them going down.",rows:[{text:"Climb to the lamp",act:()=>{t.close();t.exit(t.plan.spots.lamp)}},leave]};
    case "hangar":return {title:"Ferro Air",text:"The stick moves the plane. The throttle moves the bill.",rows:[{text:"Borrow the trainer plane",note:"It is out on the grass.",act:()=>{t.close();const c=g.vehicle("trainer-plane");if(c){t.outside(()=>g.put(c,478,-104,0));c.loan=true}t.tell("The trainer is outside, facing the runway.")}},leave]};
    case "school":return t.school.menu();
    default:{
      const h=t.huts.get(d.name);if(!h)return {title:d.name,rows:[leave]};
      return {title:h.title,text:h.text,facts:h.facts,lines:[...h.points??[],...h.stack?["Built with "+h.stack.join(", ")]:[]],rows:[...h.links.map(l=>({text:l.text,href:l.href})),leave]};
    }
  }
}

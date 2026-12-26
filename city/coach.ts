import { falling } from "./glass.ts";
import type { Command,Vehicle } from "./game.ts";
import { specs,speed } from "./ride.ts";
import type { Point } from "./spatial.ts";
import type { Town } from "./town.ts";

// `key` is one control or several, with spaces between. `ring` draws where the thumb goes.
export type Tip={key:string;text:string;ring?:boolean};
// What the coach has to know about the hands: glass or keys, which thumb steers, which way is up, and whether this tab may save.
export type Hands={touch:boolean;left:boolean;invert:boolean;unsaved:boolean};
// `when` it is true, how long it has to stay true, and what it says. An urgent one does not wait for people to stop talking.
type Lesson={id:string;when:boolean;after?:number;key:string;text:string;touch?:string;urgent?:boolean};
const stay=5,patience=6;
// The games out in the city: where they are, and what to say about them at the wheel and on foot.
const todo={bowl:["bowling","Bowl five frames","Bowl five frames"],box:["ring","Box with Mrs. Gupta","Box with Mrs. Gupta"],air:["jump","Try the long jump","Get some wheels for the long jump"],flat:["flat","Go flat out on the strip","Get some wheels and go flat out"],buoy:["buoys","Get a boat for the buoy run","Get a boat for the buoy run"]};
type Idle=keyof typeof todo;
// The one control he has not found yet, and only when it matters. Films, panels and maps do not count as time spent learning.
export class Coach {
  known:Set<string>;now?:Tip;next?:Idle;id="";until=0;time=0;wait:Record<string,number>={};pushed=0;idle=0;stuck=0;flown=0;
  constructor(known:Set<string>){this.known=known}
  step(town:Town,cmd:Command,dt:number,hands:Hands):Tip|undefined{
    const {story:s,game:g}=town,{known}=this,h=g.hero,c=g.riding,kind=c&&specs[c.model].kind,n=s.n,push=Math.hypot(cmd.x,cmd.y),v=c?speed(c):0;
    if(cmd.sprint)known.add(c?"boost":"run");if(c&&c.charge>.2)known.add("drift");
    if(town.bowl&&!town.menu&&!hands.touch)return this.keep("lane",{key:"hop",text:"Leave the lane"});
    if(town.menu||town.bowl||town.school.now||town.letter||s.film||s.now?.view)return this.now=undefined;
    this.time+=dt;if(push>.5&&(this.pushed+=dt)>.3)known.add("move");this.idle=push>.2||v>3?0:this.idle+dt;
    if(kind==="plane"&&!c!.ground){if((this.flown+=dt)>2)known.add("fly")}else this.flown=0;
    // Pushing, and going nowhere. A car that is held on a starting grid touches nothing, so it is not stuck.
    this.stuck=!c||cmd.reset||v>4?0:push>.5&&v<1.2&&(c.touch>0||kind==="boat")?this.stuck+dt:this.stuck;
    // Some things stay up until he has done them.
    const last=this.lasting(town,hands);if(last)return this.keep(last[0],last[1]);
    const free=!s.started&&!town.jobs.now,busy=s.busy||s.uses?.includes("sky");
    const lessons:Lesson[]=[
      {id:"leap",when:h.state==="swim",after:2.5,key:"hop",text:"Leap out of the water",urgent:true},
      // Running is loud, so nobody is told to while he hides.
      {id:"run",when:!c&&!town.room&&h.state==="foot"&&h.ground&&push>.5&&n.seen===undefined,after:4,key:"run",text:"Hold to run",touch:"Push further to run"},
      {id:"boost",when:!!c&&kind!=="plane"&&push>.5&&v>6,after:2.6,key:"run",text:"Hold for full speed",touch:"Push further for full speed"},
      {id:"off",when:!!c&&kind!=="plane"&&!busy&&!s.chasers.length&&v<2,after:2.4,key:"hop",text:"Get out, moving or not",touch:"Get out works moving or not"},
      {id:"climb",when:kind==="plane"&&!c!.ground,after:1.5,key:hands.invert?"up":"down",text:"Pull back to climb. Bank, then pull, to turn",touch:"Pull "+(hands.invert?"up":"down")+" to climb. Bank, then pull, to turn"},
      {id:"lever",when:kind==="plane"&&!c!.ground&&!hands.touch,after:16,key:"run slow",text:"Throttle up and down"},
      {id:"drift",when:(kind==="car"||kind==="bike")&&Math.abs(cmd.x)>.6&&v>24&&known.has("boost"),after:.4,key:"act",text:"Hold to drift, let go for a boost"},
      {id:"unsaved",when:hands.unsaved,after:12,key:"",text:"This tab can't save your game. Another one may be open."},
      {id:"map",when:free&&!town.room&&s.index>0&&s.ready,after:12,key:"map",text:"Open the map"},
    ];
    const quiet=!s.line&&s.quiet;
    // A tip on screen stays its few seconds, unless what it is about is over.
    if(this.now&&this.time<this.until){const l=lessons.find(l=>l.id===this.id);if(l&&(l.when||l.id==="drift"))return this.now}this.now=undefined;
    for(const l of lessons){
      const t=this.wait[l.id]=l.when?(this.wait[l.id]??0)+dt:Math.max(0,(this.wait[l.id]??0)-dt*2);if(this.now||known.has(l.id)||!l.when||t<(l.after??0)||!l.urgent&&!quiet&&t<(l.after??0)+patience)continue;
      known.add(l.id);this.until=this.time+stay;this.keep(l.id,{key:hands.touch?"":l.key,text:hands.touch?l.touch??l.text:l.text});
    }
    return this.now;
  }
  // What to do with a city that is his: one fare, because somebody has just asked him where to, and then the nearest game with no record in it yet, by way of something to ride if it takes one.
  idea(town:Town):(Point&{y?:number;text:string})|undefined{
    const {story:s,game:g,jobs,games:{best,now,buoys}}=town,h=g.hero,c=g.riding;if(town.goal||town.room||town.bowl||jobs.now||!s.done||s.film)return;
    const far=(p:Point)=>Math.hypot(p.x-h.x,p.z-h.z),close=<P extends Point>(list:P[])=>list.sort((a,b)=>far(a)-far(b)).at(0),afloat=(v:Vehicle)=>specs[v.model].kind==="boat",at=(k:Idle)=>g.plan.spots[todo[k][0]];
    const to=(p:(Point&{y?:number})|undefined,text:string)=>p&&{x:p.x,z:p.z,y:p.y,text};
    const cab=g.vehicle("taxi");if(!now&&!jobs.done&&cab&&!cab.sunk&&far(cab)<300&&(!c||town.hires(c)))return c?to(close(town.doors.filter(d=>d.building.style==="deco")),"Pick up a fare"):to(cab,"Take the taxi out");
    if(c&&afloat(c))return now==="buoy"||best.buoy===undefined?to(close(buoys.filter(p=>!g.gone.has(p))),"Hit the buoys"):undefined;
    const left=(Object.keys(todo) as Idle[]).filter(k=>best[k]===undefined);if(now||!left.length)return;
    const near=left.reduce((a,b)=>far(at(b))<far(at(a))?b:a);if(!this.next||!left.includes(this.next)||far(at(near))<far(at(this.next))-60)this.next=near;
    const {next}=this,[,wheels,foot]=todo[next],ok=next==="buoy"?afloat:c||foot===wheels?undefined:(v:Vehicle)=>/car|bike/.test(specs[v.model].kind)&&specs[v.model].top>30&&v.y-g.world.land(v.x,v.z)<2;
    return to((ok&&close(g.cars.filter(v=>!v.driver&&!v.sunk&&ok(v))))??at(next),c?wheels:foot);
  }
  keep(id:string,tip:Tip){if(!this.now||this.id!==id||this.now.text!==tip.text)this.now=tip;this.id=id;return this.now}
  lasting({game:g,story:s}:Town,{touch,left,invert}:Hands):[string,Tip]|undefined{
    const c=g.riding,kind=c&&specs[c.model].kind,v=c?speed(c):0,thumb=left?"right":"left";
    // On glass the big button says it already.
    if(falling(g))return touch?undefined:["chute",{key:"hop",text:"Open the parachute"}];
    // The job itself is to get out.
    if(c&&/\{hop\}/.test(s.todo)&&!(touch&&kind==="plane"))return ["jump",{key:touch?"":"hop",text:touch?"Tap Get out":kind==="plane"?"Jump out":"Get out"}];
    if(kind==="plane"){
      if(!c!.ground||this.known.has("fly")&&this.idle<patience)return;
      return v<24?["go",{key:touch?"":"up",text:touch?"Push your "+thumb+" thumb up to go":"Go",ring:touch}]:["nose",{key:touch?"":invert?"up":"down",text:touch?(invert?"Push up":"Pull down")+" to lift the nose":"Nose up"}];
    }
    if(this.stuck>2.5){const road=kind==="car"||kind==="bike";return ["reset",{key:touch?"":"reset",text:touch?"Reset puts you back on "+(road?"the road":"open water"):road?"Back on the road":"Back to open water"}]}
    // And nobody is told to drive when the job is to wait.
    if(this.known.has("move")||g.hero.state==="tumble"||g.hero.state==="chute"||/^Wait/.test(s.todo))return;
    const what=!c?g.hero.state==="swim"?"swim":"walk":kind==="boat"?"steer":"drive";
    if(touch)return this.idle>(c?.3:3)||this.id==="move"&&this.now?["move",{key:"",text:"Slide your "+thumb+" thumb to "+what,ring:true}]:undefined;
    return this.idle>stay||this.id==="move"&&this.now&&v<3?["move",{key:"up left down right",text:what[0].toUpperCase()+what.slice(1)}]:undefined;
  }
}

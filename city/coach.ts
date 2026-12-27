import { falling } from "./glass.ts";
import type { Command } from "./game.ts";
import { specs,speed } from "./ride.ts";
import type { Town } from "./town.ts";

// `key` is one control or several, with spaces between. `ring` draws where the thumb goes.
export type Tip={key:string;text:string;ring?:boolean};
// What the coach has to know about the hands: glass or keys, which thumb steers, which way is up, and whether this tab may save.
export type Hands={touch:boolean;left:boolean;invert:boolean;unsaved:boolean};
// `when` it is true, how long it has to stay true, and what it says. An urgent one does not wait for people to stop talking.
type Lesson={id:string;when:boolean;after?:number;key:string;text:string;touch?:string;urgent?:boolean};
const stay=5,patience=6;
// The one control he has not found yet, and only when it matters. Panels and maps do not count as time spent learning.
export class Coach {
  known:Set<string>;now?:Tip;id="";until=0;time=0;wait:Record<string,number>={};pushed=0;idle=0;stuck=0;flown=0;
  constructor(known:Set<string>){this.known=known}
  step(town:Town,cmd:Command,dt:number,hands:Hands):Tip|undefined{
    const {missions:m,game:g}=town,{known}=this,h=g.hero,c=g.riding,kind=c&&specs[c.model].kind,push=Math.hypot(cmd.x,cmd.y),v=c?speed(c):0;
    if(cmd.sprint)known.add(c?"boost":"run");if(c&&c.drift>.6)known.add("drift");
    if(town.bowl&&!town.menu&&!hands.touch)return this.keep("lane",{key:"hop",text:"Leave the lane"});
    if(town.menu||town.bowl||town.school.now)return this.now=undefined;
    this.time+=dt;if(push>.2&&(this.pushed+=dt)>.3)known.add("move");this.idle=push>.2||v>3?0:this.idle+dt;
    if(kind==="plane"&&!c!.ground){if((this.flown+=dt)>2)known.add("fly")}else this.flown=0;
    // Pushing, and going nowhere. A car that is held on a starting grid touches nothing, so it is not stuck.
    this.stuck=!c||cmd.reset||v>4?0:push>.5&&v<1.2&&(c.touch>0||kind==="boat")?this.stuck+dt:this.stuck;
    // Some things stay up until he has done them.
    const last=this.lasting(town,hands,Math.max(push,cmd.power??0)>.3);if(last)return this.keep(last[0],last[1]);
    const free=!m.now&&!town.jobs.now&&!town.jobs.bout;
    const lessons:Lesson[]=[
      {id:"leap",when:h.state==="swim"&&g.ledge()!==undefined,after:.4,key:"hop",text:"Climb out of the water",touch:"Tap Climb to get out of the water",urgent:true},
      {id:"run",when:!c&&!town.room&&h.state==="foot"&&h.ground&&push>.5,after:4,key:"run",text:"Hold to run",touch:"Push further to run"},
      {id:"boost",when:!!c&&kind!=="plane"&&push>.5&&v>6&&v<specs[c.model].top*.6,after:2.6,key:"run",text:"Hold for full speed",touch:"Push further for full speed"},
      // One key does one thing: while E has an offer up, it is not the one that gets him out.
      {id:"off",when:free&&!!c&&!g.prompt&&kind!=="plane"&&!m.chasers.length&&v<2,after:2.4,key:"hop",text:kind==="bike"?"Get off, moving or not":"Get out, moving or not",touch:kind==="bike"?"Get off works moving or not":"Get out works moving or not"},
      {id:"alight",when:kind==="plane"&&c!.ground&&v<2.5&&push<.2&&known.has("fly"),after:1.5,key:"hop",text:"Get out",touch:"Get out works moving or not"},
      {id:"climb",when:kind==="plane"&&!c!.ground,after:1.5,key:hands.invert?"up":"down",text:"Pull back to climb. Bank, then pull, to turn",touch:"Pull "+(hands.invert?"up":"down")+" to climb. Bank, then pull, to turn"},
      {id:"bail",when:kind==="plane"&&!c!.ground&&h.y>45,after:2,key:"hop",text:"Jump out. He has a parachute on",touch:"Jump out works up here. He has a parachute on"},
      {id:"lever",when:kind==="plane"&&!c!.ground&&!hands.touch,after:16,key:"run slow",text:"Throttle up and down"},
      {id:"drift",when:(kind==="car"||kind==="bike")&&Math.abs(cmd.x)>.6&&v>24&&known.has("boost"),after:.4,key:"act",text:"Hold for the handbrake",touch:"Hold Drift for the handbrake"},
      {id:"unsaved",when:hands.unsaved,after:12,key:"",text:"This tab can't save your game. Another one may be open."},
      {id:"job",when:free&&!town.room&&!c&&!m.led&&known.has("move"),after:20,key:"job",text:"See what somebody needs doing",touch:"Tap the badge to see what somebody needs doing"},
      {id:"map",when:free&&!town.room&&m.done.size>0,after:12,key:"map",text:"Open the map"},
    ];
    const quiet=!m.line&&m.quiet;
    // A tip on screen stays its few seconds, unless what it is about is over.
    if(this.now&&this.time<this.until){const l=lessons.find(l=>l.id===this.id);if(l&&(l.when||l.id==="drift"&&!!c))return this.now}this.now=undefined;
    for(const l of lessons){
      const t=this.wait[l.id]=l.when?(this.wait[l.id]??0)+dt:Math.max(0,(this.wait[l.id]??0)-dt*2);if(this.now||known.has(l.id)||!l.when||t<(l.after??0)||!l.urgent&&!quiet&&t<(l.after??0)+patience)continue;
      known.add(l.id);this.until=this.time+stay;this.keep(l.id,{key:hands.touch?"":l.key,text:hands.touch?l.touch??l.text:l.text});
    }
    return this.now;
  }
  keep(id:string,tip:Tip){if(!this.now||this.id!==id||this.now.text!==tip.text)this.now=tip;this.id=id;return this.now}
  lasting({game:g,missions:m}:Town,{touch,left,invert}:Hands,pushing:boolean):[string,Tip]|undefined{
    const c=g.riding,kind=c&&specs[c.model].kind,v=c?speed(c):0,thumb=left?"right":"left";
    // On glass the big button says it already.
    if(falling(g))return touch?undefined:["chute",{key:"hop",text:"Open the parachute"}];
    if(kind==="plane"&&(c!.wing?.stall??0)>.35)return ["stall",{key:touch?"":"run",text:touch?"Too slow. Let the nose drop":"Too slow. Let the nose drop and give it throttle"}];
    // The job itself is to get out.
    if(c&&/\{hop\}/.test(m.todo)&&!(touch&&kind==="plane"))return ["jump",{key:touch?"":"hop",text:touch?"Tap Get out":kind==="plane"?"Jump out":"Get out"}];
    if(kind==="plane"){
      if(!c!.ground||this.known.has("fly"))return;
      // Nobody has to be told what he is doing already.
      return v<24?pushing?undefined:["go",{key:touch?"":"up",text:touch?"Push your "+thumb+" thumb up to go":"Go",ring:touch}]:["nose",{key:touch?"":invert?"up":"down",text:touch?(invert?"Push up":"Pull down")+" to lift the nose":"Nose up"}];
    }
    if(this.stuck>2.5){const road=kind==="car"||kind==="bike";return ["reset",{key:touch?"":"reset",text:touch?"Reset puts you back on "+(road?"the road":"open water"):road?"Back on the road":"Back to open water"}]}
    if(this.known.has("move")||g.hero.state==="tumble"||g.hero.state==="chute")return;
    const what=!c?g.hero.state==="swim"?"swim":"walk":kind==="boat"?"steer":"drive";
    if(touch)return this.idle>(c?.3:1.5)||this.id==="move"&&this.now?["move",{key:"",text:"Slide your "+thumb+" thumb to "+what,ring:true}]:undefined;
    return this.idle>(c?stay:9)||this.id==="move"&&this.now&&v<3?["move",{key:"up left down right",text:what[0].toUpperCase()+what.slice(1)}]:undefined;
  }
}

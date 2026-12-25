import {hash} from "../../../city/spatial.ts";
import type {Event} from "../../../city/game.ts";
import type {Bank} from "./bank.ts";
import type {Ear} from "./ear.ts";
import type {Stage} from "./stage.ts";

// Friends keep their own throat. Everyone else is given one by their name.
const known:Record<string,[string,number]>={Moxie:["high",.96],Skeet:["mid",1.16],Duke:["deep",.86],"Nana Bolt":["thin",.88],"Cap Ferro":["deep",1.04],Goon:["deep",.94]};
const throats=["mid","high","deep","thin","mid","high"];
export function voice(name:string):[string,number]{const n=hash(77,name)>>>0;return known[name]??[throats[n%6],.9+(n>>>4)%21/100]}
// Turns a line into a run of beats: when, how high and how loud each one is.
export function tune(text:string,r=Math.random){
  const words=text.replace(/\(.*?\)/g,"").match(/[a-z']+/gi)??[],count=words.reduce((n,w)=>n+Math.max(1,(w.toLowerCase().match(/[aeiouy]+/g)??[]).length),0);
  const n=count&&Math.min(8,Math.max(2,Math.round(count*.62))),ask=text.trimEnd().endsWith("?"),loud=text.includes("!"),beats:{at:number;rate:number;level:number}[]=[];
  for(let i=0,at=0;i<n;i++){
    const u=n>1?i/(n-1):0,end=i===n-1;
    beats.push({at,rate:(1.07-.13*u+(r()-.5)*.1)*(ask&&u>.6?1+.42*(u-.6):1)*(loud?1.07:1),level:(loud?1.18:1)*(i%2?.78:1)*(end&&!ask?.86:1)});
    at+=(loud?.108:.122)*(.86+.3*r())+(r()<.16?.07:0);
  }
  return beats;
}
export type Beat={at:number;rate:number;level:number};
const crew:Record<string,[string,number]>={khan:["khan",1],invoice:["invoice",1],vale:["vale",1],nana:["nana",1],ferro:["ferro",1],gupta:["gupta",1],max:["max",1],moxie:known.Moxie,skeet:known.Skeet,duke:known.Duke};
export const cast=(id:string,name:string)=>crew[id]??voice(name);
// How much of the line each of them uses up, and how far their voice travels up and down.
const habit:Record<string,[pace:number,sway:number]>={khan:[1.02,.14],invoice:[.9,.05],vale:[1,.07],nana:[.66,.16],ferro:[.95,.12],gupta:[.82,.22]};
// Follows the words themselves: one sound to a syllable, a breath at each comma, a stop at each full stop, a lift before a question mark.
export function chant(text:string,seconds:number,kind:string,r=Math.random):Beat[]{
  const [pace,sway]=habit[kind]??[.9,.13],beats:(Beat&{end:boolean})[]=[];let at=0;
  for(const part of text.replace(/\(.*?\)/g,"").match(/[^.!?]+[.!?]*/g)??[]){
    const words=part.match(/[a-z0-9']+[,;:]?/gi)??[],ask=part.trimEnd().endsWith("?"),loud=part.includes("!"),from=beats.length;
    for(const w of words){
      const n=Math.min(3,Math.max(1,(w.toLowerCase().match(/[aeiouy]+/g)??[]).length-(/[^aeiou]es?$/i.test(w)&&w.length>3?1:0))),small=w.length<4;
      for(let i=0;i<n;i++){beats.push({at,rate:1,level:(i?.62:small?.6:1)*(loud?1.18:1),end:false});at+=small?.72:i<n-1?.86:1.06}
      if(/[,;:]$/.test(w))at+=.9;
    }
    for(let i=from,n=beats.length-from;i<beats.length;i++){const u=n>1?(i-from)/(n-1):0,b=beats[i];b.rate=(1+sway*(.55-u)+sway*.7*(b.level>.9?1:0)*(r()-.2))*(ask&&u>.7?1+(u-.7):1)}
    at+=1.7;
  }
  // Squeezed or stretched to end just before the caption does, but never faster than a mouth can move.
  const total=at-1.7+.8,unit=Math.max(.098,Math.min(.24,(seconds*.94-.15)*pace/Math.max(1,total)));
  return beats.map(b=>({at:.04+b.at*unit*(1+.03*(r()-.5)),rate:b.rate,level:b.level})).filter(b=>b.at<seconds-.12);
}
// A few soft syllables whenever somebody speaks, and never two crowds at once.
export class Talk {
  stage:Stage;bank:Bank;busy:number[]=[];heard=new Map<string,number>();
  constructor(stage:Stage,bank:Bank){this.stage=stage;this.bank=bank}
  say(e:Event,ear:Ear,time:number){
    const text=e.what??"",cut=text.indexOf(": "),name=text.slice(0,cut),line=text.slice(cut+2),q=ear.place({x:e.x,y:e.y+1.6,z:e.z},8,46),now=this.stage.audio.currentTime;
    this.busy=this.busy.filter(t=>t>now);
    const friend=name in known&&name!=="Goon";
    if(q.level<.05||!friend&&(this.busy.length>1||time-(this.heard.get(name)??-9)<1.2))return;
    this.heard.set(name,time);if(this.heard.size>40)this.heard.clear();
    const [kind,pitch]=voice(name),beats=tune(line),level=(friend?.4:.3)*Math.max(q.level,friend?.55:0);
    if(!beats.length){this.bank.soon("cloth",b=>this.stage.play(b,{level:.3*q.level,pan:q.pan,cut:q.cut}),.4,2);return}
    this.busy.push(now+beats[beats.length-1].at+.2);
    this.bank.soon("say:"+kind,()=>{for(const b of beats)this.stage.play(this.bank.pick("say:"+kind),{level:level*b.level,pan:q.pan*.8,rate:pitch*b.rate,delay:b.at+q.d/343,cut:Math.min(5200,q.cut),echo:.12})},.5,8);
  }
}

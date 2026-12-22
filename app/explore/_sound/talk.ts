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

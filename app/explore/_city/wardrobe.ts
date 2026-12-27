import { hes } from "../../../city/names";
import { hash } from "./folk";

type Ink=readonly [number,number,number];
// What somebody has on for as long as they stay: a body, the colours of what they wear and of their hair, and how tall and how broad they are.
export type Look={cast:string;kind:string;size:number;wide:number;inks:(Ink|undefined)[];tag:string;top:number;x:number;z:number;t:number;own:boolean};
// The bodies each kind of person comes in. A name in the town goes before a trade.
export const looks:Record<string,string>={
  valet:"waistcoat",khan:"khan",moxie:"moxie",skeet:"skeet",duke:"duke",nana:"nana",ferro:"ferro",gupta:"gupta",
  surfer:"swim wave sun blond gym fit tee red mint",influencer:"glam disco mint plum tee rose pink exec zipper red hood blond sky",kid:"boy lad girl",gym:"gym swim blond wave fit sun mint",
  // Only faces that have lived a little: whoever says "in my day" has to have had one.
  retiree:"tweed argyle waistcoat blair",lifeguard:"gym swim fit sun",tourist:"polo sky brown argyle red shirt blond wave vest cardigan rose tee pink plum mint zipper disco blair",
  detector:"vest argyle polo tweed sky",yogi:"fit mint sun tee plum gym wave",dancer:"disco glam zipper plum fit hood wave red track brown",suit:"navy black waistcoat shirt tweed exec pink blair",
  foodie:"cardigan sky red shirt brown argyle polo track rose plum exec disco tee mint pink",skater:"zipper fit tee glam hood track cowl brown wave",preacher:"waistcoat tweed black navy cardigan",mime:"mime",
  goon:"black waistcoat navy shirt",cop:"patrol",crew:"worker",mechanic:"worker",clerk:"shirt sky cardigan waistcoat exec tee pink rose plum",cook:"chef",sailor:"ferro",bather:"swim sun",
};
export const women=new Set("glam pink girl fit sun blair tee mint disco exec rose zipper moxie nana gupta plum chef".split(" "));
// What nobody walks about town in.
export const swimwear=new Set(["swim","sun"]);
// Nobody lies in the sun in a suit if there is anything else to be had.
const formal=new Set("black navy waistcoat tweed exec blair pink argyle cardigan".split(" "));
const stuffy=new Set("vest zipper hood track cowl shirt".split(" "));
const ink=(s:string)=>s.split(" ").map(c=>[1,3,5].map(i=>parseInt(c.slice(i,i+2),16)/255) as unknown as Ink);
// Natural colours only. The first of every set is what the clothes were made in.
const sets:Record<string,(Ink|undefined)[]>={
  c:[undefined,...ink("#c9c0ac #29344b #6f7d68 #8a5440 #a58850 #8aa1b5 #2f2f32 #5e2c36 #bd9490 #33605f #6d6480 #d8d5ce #5a5a42 #b87566")],
  s:[undefined,...ink("#232c45 #35353a #6a6d74 #4b382b #a8956f #414a43 #4a2430")],
  w:[undefined,...ink("#b5622c #5b6a50 #6d7278 #8a7a55")],u:[undefined,...ink("#2c3550 #8697a8 #a3946f")],
  b:[undefined,...ink("#ab4540 #347a7e #c9a04e #23262e #dedad0 #6c5a8c #4d7f5c #cb8b9b")],
  j:[undefined,...ink("#4a5a75 #8797aa #26272a #978768 #6d6e72 #525240 #4f3f34 #c6c1b6")],d:[undefined,...ink("#333e52 #1f2023 #433830 #434436 #56575b")],m:ink("#1b1b1e #2a2d36 #3a3a3e"),
  // Hair: any, only the darkest, fair, and gone or going grey.
  n:[undefined,...ink("#1d1613 #38281f #523829 #6a4430 #80664a")],k:[undefined,...ink("#14110f #2a1c15 #3e2318")],f:[undefined,...ink("#3f2a1c #55321f #6b5236 #2b1d14 #86694a")],g:ink("#b9b6b0 #8f8b86 #6d655d #d5d2cc #5a4a3c"),
  // Chalk, for whoever performs in stripes.
  z:ink("#efece4"),x:[undefined],
};
// What can be dyed on each body: above the waist, below it, and the hair. A suit is one colour all over, and the shirt under it stays white.
const dyes:Record<string,string>={
  argyle:"cjg",black:"s=n",navy:"s=k",waistcoat:"s=x",shirt:"cdn",worker:"w=n",exec:"s=k",pink:"cjn",tee:"cjk",rose:"cjf",plum:"cdk",zipper:"cdn",mint:"cjf",glam:"cxf",disco:"cxk",fit:"cdn",sun:"b=f",polo:"cxn",red:"cdn",cardigan:"cjn",sky:"cdn",wave:"cjk",
  hood:"cdk",vest:"cxn",tweed:"s=g",blond:"cjf",track:"cdx",cowl:"cdx",brown:"cdn",gym:"cjn",swim:"xbn",boy:"cjn",lad:"xjk",girl:"cjf",blair:"s=f",patrol:"uxx",nana:"xxg",gupta:"xxg",mime:"zmn",
};
const suited=new Set(["black","navy","exec","worker","blair"]);
// Some of these come in a body somebody else has too.
const bodies:Record<string,string>={mime:"polo"};
export const bodyOf=(cast:string)=>bodies[cast]??cast;
const pickings=(cast:string)=>{const s=dyes[cast]??"xxx",top=sets[s[0]],bottom=s[1]==="="?undefined:sets[s[1]],hair=sets[s[2]];return {top,bottom,hair}};
export class Wardrobe {
  worn=new Map<string,Look>();pool=new Set<string>();private swept=0;
  // Whoever is suddenly somewhere else has become somebody else. "cost" says how dear a body is that is not here yet.
  keep(id:string,kind:string,name:string,x:number,z:number,time:number,cost:(cast:string)=>number=()=>0,beach=true,seen=false):Look{
    const w=this.worn.get(id);if(w){const jump=Math.hypot(w.x-x,w.z-z)>8+70*Math.max(0,time-w.t);w.x=x;w.z=z;w.t=time;if(w.own||!jump&&w.kind===kind&&(beach||seen||!swimwear.has(w.cast)))return w}
    if(time-this.swept>20){this.swept=time;for(const [k,o] of this.worn)if(time-o.t>150)this.worn.delete(k)}
    return this.dress(id,kind,name,x,z,time,cost,beach);
  }
  dress(id:string,kind:string,name:string,x:number,z:number,time:number,cost:(cast:string)=>number,beach=true):Look{
    // Whoever stands behind a counter is the same person every time.
    const clerk=id.startsWith("clerk"),own=id in looks,h=hash(clerk?id:id+Math.round(x)+","+Math.round(z)),near:{o:Look;d:number}[]=[];let l=(looks[own?id:kind]??looks.tourist).split(" ");
    // Nobody drives with his hood up.
    if(id.startsWith("in:"))l=l.filter(c=>c!=="cowl");
    // Once the sun is down, or away from the sand, they have put something on.
    if(!beach){const on=l.filter(c=>!swimwear.has(c));if(on.length)l=on}
    // And on the sand by day nobody but the old and the old-fashioned is dressed for town.
    else if(!own&&kind!=="bather"){const on=l.filter(c=>!formal.has(c)&&!stuffy.has(c));l=on.length>3?[...on,"swim","sun","swim","sun"]:kind==="suit"||kind==="goon"?["polo","wave","swim","tee","sun"]:on.length?on:l}
    // "Guest" and "Clerk" are nobody's name, so they may be either.
    if(l.length>1&&name&&name!=="Guest"&&name!=="Clerk"){const he=hes.has(name),same=l.filter(c=>women.has(c)!==he);if(same.length)l=same}
    if(!clerk)for(const [k,o] of this.worn)if(k!==id){const d=Math.hypot(o.x-x,o.z-z);if(d<95)near.push({o,d})}
    const from=h%l.length;let cast=l[from],least=Infinity;
    for(let i=0;i<l.length;i++){const c=l[(from+i)%l.length],body=bodyOf(c);let n=(clerk?0:cost(body))+i*.01+(beach&&formal.has(c)?2.5:0);for(const {o,d} of near)if(bodyOf(o.cast)===body)n+=d<16?6:d<40?3:.5;if(n<least){least=n;cast=c}}
    const {top,bottom,hair}=pickings(cast),a=top.length,b=bottom?.length??1,c=hair.length,all=a*b*c,same=near.filter(({o})=>bodyOf(o.cast)===bodyOf(cast));let best=0,worst=Infinity;
    for(let i=0;i<all&&worst>0;i++){
      // Tops change fastest, because that is what is seen first.
      const n=i+(h>>>4)%a,t=n%a,q=(Math.floor(i/a)+(h>>>9))%b,r=(Math.floor(i/a/b)+q+(h>>>14))%c,tag=t+"."+q+"."+r;let bad=0;for(const {o,d} of same)bad+=o.tag===cast+"."+tag?100-d:o.top===t&&a>1?d<40?6:1:0;for(const {o,d} of near)if(d<7&&t&&o.top===t&&sets.c===top)bad+=2;for(const {o,d} of same)if(d<40&&c>1&&o.inks[2]===hair[r])bad+=4;
      if(bad<worst){worst=bad;best=t*b*c+q*c+r}
    }
    const t=Math.floor(best/b/c),q=Math.floor(best/c)%b,r=best%c,grey=kind==="retiree"&&hair.length>1&&hair!==sets.g,he=!women.has(cast);
    const w:Look={cast,kind,size:kind==="kid"?.95+(h>>>17)%12*.01:(he?.965:.955)+(h>>>17)%9*.0095,wide:kind==="kid"?1:.96+(h>>>21)%9*.0125,inks:[top[t],bottom?bottom[q]:top[t],grey?sets.g[r%sets.g.length]:hair[r]],tag:cast+"."+t+"."+q+"."+r,top:t,x,z,t:time,own};
    this.worn.set(id,w);if(!own)this.pool.add(bodyOf(cast));return w;
  }
}
// The dyes for one look on one body: how much brighter or darker each colour has to be than what is under it, and how bright a shirt is left alone.
export function mixed(w:Look,tone:readonly number[]=[.4,.3,.2]):number[]|undefined{
  if(!w.inks.some(Boolean))return;const out=Array<number>(11).fill(0);
  w.inks.forEach((c,i)=>{if(!c)return;const l=Math.max(.05,tone[i]),k=Math.min(i===2?4.5:3.6,1/l);for(let j=0;j<3;j++)out[i*4+j]=c[j]*k;if(i<2)out[i*4+3]=w.cast==="mime"&&!i?50:suited.has(w.cast)?Math.min(.5,Math.max(.27,l*1.8)):9});return out;
}

import { along } from "../land.ts";
import type { Plan } from "../plan.ts";
import { clamp,mix,wrap,type Point,type Rng } from "../spatial.ts";

// The Port 510 Grand Prix: the road, the tyres and seven other people who want to win it. Nothing in here touches the city, so a whole
// race can be run in a test. The reel moves the cars.

// The road, one point every few metres, starting at the flag and heading south down the strip. Left of the middle is plus.
export type Ring={n:number;step:number;total:number;x:number[];z:number[];yaw:number[];half:number[];best:number[];tops:number[][];bends:number[]};
const rings=new WeakMap<Plan,Ring>(),grips=[56,34,17];
export const flag=-455;
export function ring(plan:Plan):Ring{
  const old=rings.get(plan);if(old)return old;const loop=plan.tracks.find(t=>t.way.id==="loop")!,raw:number[][]=[];
  for(let z=flag;z<452;z+=3)raw.push([28,z,10]);
  for(let s=loop.length-26;s>30;s-=3){const p=along(loop,s);raw.push([p.x,p.z,11])}
  for(let z=-470;z<flag;z+=3)raw.push([28,z,10]);
  // Evenly spaced, with the joins smoothed over.
  for(let k=0;k<6;k++)for(let i=0;i<raw.length;i++){const a=raw[(i+raw.length-1)%raw.length],b=raw[(i+1)%raw.length];raw[i]=[(a[0]+b[0]+raw[i][0]*2)/4,(a[1]+b[1]+raw[i][1]*2)/4,raw[i][2]]}
  const at=[0];for(let i=0;i<raw.length;i++){const a=raw[i],b=raw[(i+1)%raw.length];at.push(at[i]+Math.hypot(b[0]-a[0],b[1]-a[1]))}
  const total=at[raw.length],n=Math.round(total/6),step=total/n,x:number[]=[],z:number[]=[],half:number[]=[];
  for(let i=0,j=0;i<n;i++){while(at[j+1]<i*step)j++;const a=raw[j],b=raw[(j+1)%raw.length],k=(i*step-at[j])/(at[j+1]-at[j]);x.push(mix(a[0],b[0],k));z.push(mix(a[1],b[1],k));half.push(a[2])}
  const w=(i:number)=>(i%n+n)%n,yaw=x.map((_,i)=>Math.atan2(x[w(i+1)]-x[w(i-1)],z[w(i+1)]-z[w(i-1)]));
  // The quick way round is the straightest one that fits: every point is pulled towards the middle of its neighbours.
  const best=new Array<number>(n).fill(0),px=(i:number)=>x[i]+Math.cos(yaw[i])*best[i],pz=(i:number)=>z[i]-Math.sin(yaw[i])*best[i];
  for(const far of [12,6,3])for(let k=0;k<160;k++)for(let i=0;i<n;i++){const a=w(i-far),b=w(i+far),mx=(px(a)+px(b))/2-px(i),mz=(pz(a)+pz(b))/2-pz(i),lim=half[i]-3.4;best[i]=clamp(best[i]+(mx*Math.cos(yaw[i])-mz*Math.sin(yaw[i]))*.5,-lim,lim)}
  // How fast each point can be taken with a lot of grip, with some, and with hardly any: the bend first, then the braking for it, then the climb out.
  const bend=x.map((_,i)=>{const a=w(i-3),b=w(i+3);return Math.abs(wrap(Math.atan2(px(b)-px(i),pz(b)-pz(i))-Math.atan2(px(i)-px(a),pz(i)-pz(a))))/(3*step)});
  const tops=grips.map(g=>{const v=bend.map(b=>Math.min(75.6,Math.sqrt(g/Math.max(b,1e-4))));for(let k=0;k<2;k++)for(let i=n;i--;)v[i]=Math.min(v[i],Math.sqrt(v[w(i+1)]**2+2*g*.62*step));
    for(let k=0;k<2;k++)for(let i=0;i<n;i++)v[i]=Math.min(v[i],Math.sqrt(v[w(i-1)]**2+2*40*(1-(v[w(i-1)]/75.6)**2*.86)*step));return v});
  // The corners where somebody can get it wrong: slower than everything round them.
  const bends:number[]=[];tops[1].forEach((v,i)=>{if(v<62&&!bends.some(b=>Math.abs(w(b-i+n/2)-n/2)<20)){let low=true;for(let k=-16;k<=16;k++)if(tops[1][w(i+k)]<v)low=false;if(low)bends.push(i)}});
  const r={n,step,total,x,z,yaw,half,best,tops,bends:bends.map(i=>i*step)};rings.set(plan,r);return r;
}
const read=(r:Ring,l:number[],s:number)=>{const f=(s/r.step%r.n+r.n)%r.n,i=Math.floor(f);return mix(l[i],l[(i+1)%r.n],f-i)};
export const line=(r:Ring,s:number)=>read(r,r.best,s);
// So far round, so far from the middle.
export function spot(r:Ring,s:number,o=0){
  const f=(s/r.step%r.n+r.n)%r.n,i=Math.floor(f),j=(i+1)%r.n,k=f-i,yaw=r.yaw[i]+wrap(r.yaw[j]-r.yaw[i])*k;return {x:mix(r.x[i],r.x[j],k)+Math.cos(yaw)*o,z:mix(r.z[i],r.z[j],k)-Math.sin(yaw)*o,yaw};
}
// Where that is on the road. With `near`, only the piece of road he was on a moment ago is looked at, so a short cut is not one. `wide` looks
// a good way up and down the road as well, for somebody who has left it.
export function find(r:Ring,p:Point,near=-1,wide=false){
  let best=Infinity,s=0,o=0;const from=near<0?0:Math.floor(near/r.step)-(wide?70:9),to=near<0?r.n:from+(wide?141:19);
  for(let i=from;i<to;i++){const a=(i%r.n+r.n)%r.n,b=(a+1)%r.n,dx=r.x[b]-r.x[a],dz=r.z[b]-r.z[a],l=Math.hypot(dx,dz)||1,k=clamp(((p.x-r.x[a])*dx+(p.z-r.z[a])*dz)/l/l),ex=p.x-r.x[a]-dx*k,ez=p.z-r.z[a]-dz*k,d=Math.hypot(ex,ez);if(d<best){best=d;s=(a+k)*r.step;o=(ex*dz-ez*dx)/l}}
  return {s,o,d:best};
}

// Tyres. `wear` is how much of one goes in a lap. Soft is quick and then it is ice, hard is slow and then it is still there.
export type Tyre="soft"|"medium"|"hard"|"wet";
export const tyres:Record<Tyre,{grip:number;pace:number;fade:number;wear:number}>={
  soft:{grip:1.14,pace:1.035,fade:.1,wear:.47},medium:{grip:1,pace:1.004,fade:.03,wear:.32},hard:{grip:.94,pace:.975,fade:-.05,wear:.2},wet:{grip:.84,pace:.955,fade:.06,wear:.3}};
// What is left of the grip, from everything to a skating rink. `wet` is the road.
export function hold(t:Tyre,wear:number,wet:number){
  const {grip}=tyres[t],tired=1-.14*wear-.42*clamp((wear-.72)/.28)**2;return (t==="wet"?mix(grip,.94,clamp(wet*1.6)):grip*(1-.64*clamp((wet-.12)/.6)))*tired;
}
// And what it does to the speed on a straight.
export function pace(t:Tyre,wear:number,wet:number){const o=tyres[t];return (o.pace-o.fade*wear)*(t==="wet"?mix(1,1.02,clamp(wet*1.6)):1-.09*clamp((wet-.12)/.6))}
export const wears=(t:Tyre,wet:number)=>tyres[t].wear*(t==="wet"?mix(1.9,1,clamp(wet*1.6)):1-.3*wet);
// The fastest that piece of road can be taken with that much grip.
export function limit(r:Ring,s:number,grip:number){const [a,b,c]=r.tops,k=grip*56;return k>=34?mix(read(r,b,s),read(r,a,s),clamp((k-34)/22)):mix(read(r,c,s),read(r,b,s),clamp((k-17)/17))}

// Who they are. pace is against the player's own, start is how they leave the line, late is how often they brake too late, wet is what rain does to
// them. A guard covers the inside once. A mule never leaves his line. A ham looks at himself on the big screens, every lap, in the last corner.
// Duke's car is the twin of the one that was stolen from him, down to the paint, and it is the only gold one out there.
export const gold="#ffc22e";
export type Driver={id:string;name:string;model:string;color:string;pace:number;start:number;late:number;rain:number;tyre:Tyre;stop:number;guard?:boolean;mule?:boolean;ham?:boolean};
export const field:Driver[]=[
  {id:"duke",name:"DUKE",model:"gold",color:gold,pace:1.022,start:1.05,late:.05,rain:.985,tyre:"soft",stop:2,guard:true,ham:true},
  {id:"vera",name:"VERA",model:"comet",color:"#1f9c93",pace:1.004,start:1,late:.02,rain:1.015,tyre:"medium",stop:2},
  {id:"gus",name:"GUS",model:"racer",color:"#e9ecef",pace:.985,start:1.3,late:.08,rain:.95,tyre:"soft",stop:2,guard:true},
  {id:"mabel",name:"MABEL",model:"convertible",color:"#d9a4c8",pace:.972,start:.9,late:0,rain:1.02,tyre:"hard",stop:3,mule:true},
  {id:"tobi",name:"TOBI",model:"comet",color:"#3a63d8",pace:.99,start:1.1,late:.5,rain:.955,tyre:"medium",stop:2},
  {id:"ines",name:"INES",model:"coupe",color:"#8a4fd0",pace:.968,start:.95,late:.03,rain:1.05,tyre:"medium",stop:2},
];
// Everybody on the road, the player too: `s` is metres since the flag first fell, `o` metres left of the middle.
export type Racer={who:Driver;s:number;o:number;v:number;want:number;aim:number;tyre:Tyre;wear:number;side:number;until:number;slip:number;bend:number;stops:number;halt:number;done:number;gate:number;cover:number;boxed:boolean};
export const me:Driver={id:"max",name:"MAX",model:"coupe",color:"",pace:1,start:1,late:0,rain:1,tyre:"medium",stop:0};
export const enter=(who:Driver,s:number,o:number,tyre=who.tyre):Racer=>({who,s,o,v:0,want:0,aim:o,tyre,wear:0,side:0,until:0,slip:0,bend:-1,stops:0,halt:0,done:0,gate:0,cover:0,boxed:false});
// Their crews work at the curb just past the flag, on the far side from Gull Gas.
export const kerb=(i:number)=>60+i*17;
export class Race {
  ring:Ring;laps:number;me:Racer;cars:Racer[];rng:Rng;time=0;go=false;wet=0;soon=false;drying=false;tempo=.87;ease=0;owed=0;held=false;track:number;
  constructor(r:Ring,laps:number,player:Racer,cars:Racer[],rng:Rng){this.ring=r;this.laps=laps;this.me=player;this.cars=cars;this.rng=rng;this.track=r.total}
  get all(){return [this.me,...this.cars]}
  get order(){return this.all.sort((a,b)=>a.done||b.done?(a.done||1e9)-(b.done||1e9):b.s-a.s)}
  get place(){return this.order.indexOf(this.me)+1}
  get lap(){return clamp(Math.floor(this.me.s/this.track)+1,1,this.laps)}
  // Seconds to whoever is in front, or in the lead, with a minus, to whoever is behind.
  get gap(){const l=this.order,i=l.indexOf(this.me),o=l[i?i-1:1],d=o?o.s-this.me.s:0;return clamp(d/Math.max(22,this.me.v),-60,60)}
  // How far through the race the player is, in laps.
  get far(){return this.me.s/this.track}
  // Somebody close ahead punches a hole in the air.
  tow(c:Racer){let k=0;if(c.v>26)for(const o of this.all)if(o!==c&&!o.done&&Math.abs(o.o-c.o)<2.4){const d=o.s-c.s;if(d>4.5&&d<42)k=Math.max(k,clamp((42-d)/24)*clamp((o.v-20)/20))}return k}
  room(c:Racer,o:number){const lim=this.ring.half[Math.floor((c.s/this.ring.step%this.ring.n+this.ring.n)%this.ring.n)]-1.7;return Math.abs(o)<=lim&&!this.all.some(q=>q!==c&&!q.done&&Math.abs(q.s-c.s)<7.5&&Math.abs(q.o-o)<2.7)}
  // Where the favourite wants to be on the last lap, in metres ahead of the player: in his mirror or just out of reach, level with him down the
  // back straight, and level again into the last corner. After that they are both on their own.
  get duel(){const f=this.far-this.laps+1,g=this.cars[0].s-this.me.s;return f<0||f>.945||this.me.done?undefined:f>.6&&f<.7||f>.88?1:g>0?13:-10}
  step(dt:number){
    this.time+=dt;if(!this.go)return;const {me,ring:r,track}=this,own=hold(me.tyre,me.wear,this.wet);
    if(!me.done&&me.s>=track*this.laps)me.done=this.time;
    // The field is about as quick as the player has been lately. A mistake is not forgiven at once, and nobody is ever slower than slow or faster than fast.
    if(!this.held&&me.v>14&&this.time>5){const k=clamp(me.v/(limit(r,me.s,own)*pace(me.tyre,me.wear,this.wet)),.6,1.06);this.tempo+=(clamp(k,.7,1)-this.tempo)*dt/9}
    const T=(.3*.88+.7*this.tempo)*(1-this.ease),{duel}=this;this.owed=Math.max(0,this.owed-dt*.08);
    for(const [i,c] of this.cars.entries()){
      const w=c.who,g=c.s-me.s;if(!c.done&&c.s>=track*this.laps)c.done=this.time;
      const near=this.all.filter(o=>o!==c&&Math.abs(o.s-c.s)<90),grip=hold(c.tyre,c.wear,this.wet),lap=Math.floor(c.s/track),here=c.s-lap*track;c.wear=Math.min(1,c.wear+wears(c.tyre,this.wet)*c.v*dt/track);
      let v=limit(r,c.s+c.v*.12,grip)*pace(c.tyre,c.wear,this.wet)*w.pace*mix(1,w.rain,clamp(this.wet*1.4))*T,o=line(r,c.s+c.v*.4)*(w.mule?.5:.86)+(i%3-1)*.8;
      // Kept in the same picture, and never by much: the leash only pulls once somebody is half a straight away.
      const last=me.s>track*(this.laps-1),far=last?38:32,back=w.ham?-40:-50;v*=1+(g>far?-Math.min(.16,(g-far)/600):g<back?Math.min(w.ham?.075:.05,(back-g)/1800):0);
      // Until then the gold car is the one to look at: never far in front for long, and never let go of.
      if(w.ham&&duel===undefined&&!last&&this.time>9&&me.v>14&&g<70)v=Math.min(clamp(me.v+(20-g)*.5,v*.86,v*1.05),limit(r,c.s+c.v*.12,grip)*1.04);
      if(w.ham&&duel!==undefined)v=Math.min(clamp(me.v+(duel-g)*.55,v*.86,v*(g<-60?1.4:1.12)),limit(r,c.s+c.v*.12,grip)*(g<-150?1.36:g<-60?1.22:1.08));
      // Whoever cut a corner pays the time back.
      if(this.owed)v*=1.08;
      // Away from the line, some with more tyre smoke than others.
      if(c.s<260&&this.time<14)v*=1+(w.start-1)*clamp(1-c.s/260);
      // Whoever brakes too late goes wide, and waves everybody through.
      const next=r.bends.findIndex(b=>b-here>8&&b-here<46+c.v*.4);
      if(next>=0&&c.bend!==lap*10+next){c.bend=lap*10+next;const pushed=near.some(p=>p.s<c.s&&c.s-p.s<22),slick=c.tyre!=="wet"&&this.wet>.4;if(this.rng()<w.late*(pushed?1.5:1)+(slick?.35:0)||w.ham&&next===r.bends.length-1){c.slip=w.ham&&next===r.bends.length-1?pushed?2.1:1.5:1.7}}
      if(c.slip>0){c.slip-=dt;v*=w.ham?.87:.84;const b=r.bends.reduce((a,q)=>Math.abs(q-here)<Math.abs(a-here)?q:a,0);o=-Math.sign(line(r,b)||1)*(r.half[0]-2.2)}
      // Fresh tyres, at the curb. The reel can hold somebody there until the picture is right.
      const rest=track-here+kerb(i);if(this.drying&&lap===this.laps-2&&c.stops<2&&rest<620&&rest>260&&(w.ham||w.id==="vera"))c.boxed=true;
      const stop=c.stops<1&&lap===w.stop-1||c.boxed&&lap===this.laps-2;
      // His crew knows when the player has gone by without stopping, and lets him go at once.
      if(c.halt>0){c.halt-=w.ham&&g<-60?dt*4:dt;v=0;o=8.2;c.v=0;if(c.halt<=0){c.boxed=false;c.stops++;c.gate=0}}
      else if(stop&&rest<300){v=Math.min(v,Math.sqrt(2*30*Math.max(0,rest-1.5))+1);if(rest<210)o=8.2}
      else if(c.gate&&c.gate===lap){v=Math.min(v,Math.sqrt(2*30*Math.max(0,kerb(i)-here))+1);o=8.2;if(kerb(i)-here<2.2||w.ham&&c.stops&&g<0&&c.v<6){c.halt=c.stops&&w.ham?2.6:5.6;c.wear=0;c.tyre=this.drying?"soft":"wet"}}
      if(stop&&rest<260)c.gate=lap+1;
      const busy=c.halt>0||c.gate>0||stop&&rest<300;
      if(!busy){
        // Whoever is slower and in the way is gone round, on the side with room. The choice is kept for a moment, so nobody dithers.
        let block:Racer|undefined;for(const p of near){const d=p.s-c.s;if(d>3&&d<9+c.v*.75&&Math.abs(p.o-c.o)<2.8&&p.v<v+1&&(!block||d<block.s-c.s))block=p}
        // Somebody standing at the curb is steered round, not waited for.
        if(block){
          if(c.until<this.time||!c.side){const a=block.o+3.3,b=block.o-3.3,ra=this.room(c,a),rb=this.room(c,b);c.side=ra&&(!rb||Math.abs(a-o)<Math.abs(b-o))?1:rb?-1:0;c.until=this.time+1.6}
          const d=block.s-c.s;if(c.side&&!(w.mule&&d>16))o=block.o+c.side*3.3;if(!c.side||Math.abs(block.o-c.o)<2.3)v=Math.min(v,Math.max(block.halt>0&&c.side?7:0,block.v+(d-8)*.9))
        }else if(w.guard&&c.cover<this.time-7){
          // One move to cover, never two, and never into somebody already there.
          const b=near.find(p=>c.s-p.s>6&&c.s-p.s<20&&p.v>c.v-1&&Math.abs(p.o-c.o)>1.2&&Math.abs(p.o-c.o)<5);if(b&&this.room(c,b.o)){c.cover=this.time;c.side=0;c.aim=b.o}
        }
        if(c.cover>this.time-1.6&&!block)o=c.aim;
        // Side by side, a car's width is always left.
        for(const p of near)if(!p.done&&Math.abs(p.s-c.s)<6&&Math.abs(o-p.o)<2.9){const k=Math.sign(c.o-p.o)||1;o=p.o+k*2.95}
        v*=1+.04*this.tow(c);
      }
      const lim=r.half[0]-1.7;c.aim=clamp(o,-lim,lim);
      // A finisher lifts, and has the whole city to stop in.
      c.want=c.done?Math.min(v,38):Math.max(0,v);
    }
  }
  // What a car does about what its driver wants. In the city the wheels do it. In a test this is all there is.
  roll(dt:number,list=this.cars){for(const c of list){c.v+=clamp(c.want-c.v,-42*dt,(c.v<30?26:15)*dt);c.s+=c.v*dt;c.o+=clamp((c.aim-c.o)*2.2,-7,7)*dt}}
}

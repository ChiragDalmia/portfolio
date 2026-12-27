import {Car} from "./car.ts";
import {Filter,random,type Rng} from "./dsp.ts";
import {motors} from "./motors.ts";

// One steady stretch of a real engine: samples to a beat, engine cycles a second it was turning at, and whether the pedal was down (1), up (0) or either (-1).
export type Layer={data:Float32Array;period:number;cycle:number;load:number};
// Which recordings an engine is built from, each with what its cycles are worth in this one: an eight fires twice as often as a four at the same revs.
// `idle` is how far a model that whispers at rest may be turned up.
// `real` is how much of what you hear is recorded. The rest is worked out from its pipes and valves, which is all there is where no recording reaches.
export type Voice={banks:[name:string,worth:number,only?:number][];real:number;level:number;gears?:number;pops?:boolean;idle?:number};
const four:Voice["banks"]=[["v8",2,0],["four",1]],six:Voice["banks"]=[["v8",1.333,0],["four",.667]],eight:Voice["banks"]=[["v8",1,0],["four",.5]];
export const voices:Record<string,Voice>={
  hatch:{banks:four,real:.8,level:.85},sedan:{banks:six,real:.8,level:.8},taxi:{banks:eight,real:.72,level:.85},convertible:{banks:four,real:.82,level:.95,pops:true},
  coupe:{banks:six,real:.85,level:1,gears:.5,pops:true},comet:{banks:eight,real:.8,level:1.1,gears:.35,pops:true},gold:{banks:[["v8",.8,0],["four",.42]],real:.75,level:1.05,gears:.4,pops:true},
  buggy:{banks:four,real:.75,level:.95,pops:true},wagon:{banks:six,real:.75,level:.8},pickup:{banks:eight,real:.7,level:.95},camper:{banks:[["diesel",1.2]],real:.75,level:.85},van:{banks:[["diesel",1.5]],real:.75,level:.85},
  bus:{banks:[["diesel",1]],real:.85,level:1.1,gears:.3},moto:{banks:[["bike",1]],real:.8,level:1,pops:true},launch:{banks:[["inboard",1]],real:.8,level:.95,idle:40},jetski:{banks:[["outboard",1.6]],real:.75,level:.9,idle:40},
  tug:{banks:[["diesel",.5]],real:.8,level:1},plane:{banks:[["prop",1]],real:.8,level:1.9,idle:20},
};
type Head={from:number;run:number;at:number};
type Part=Layer&{heads:[Head,Head];len:number;gain:number;aim:number};
// Plays an engine from a handful of its cycles. Two short stretches overlap at all times, both on the beat, and each new one starts somewhere else, so it never comes round.
export class Grains {
  parts:Part[];r:Rng;
  constructor(layers:Layer[],rate:number,r:Rng){
    this.r=r;this.parts=layers.map(l=>{
      const beats=Math.max(3,Math.min(Math.floor(l.data.length*.45/l.period),Math.round(.24*rate/l.period))),p:Part={...l,len:beats*l.period,gain:0,aim:0,heads:[{from:0,run:0,at:0},{from:0,run:0,at:.5}]};
      this.jump(p,p.heads[0],0);this.jump(p,p.heads[1],p.len/2);// One is at its loudest while the other is silent.
      p.heads[1].run=p.len/2;return p;
    });
  }
  // Somewhere new, on the same point of the beat as the one that is still playing. Of a few places the one that fits it best wins, or the two would beat against each other.
  jump(p:Part,h:Head,on:number){
    const {data,period}=p,spare=Math.floor((data.length-p.len-period-4)/period),at=on%period,look=Math.min(data.length-on|0,period*2|0);let best=-Infinity;h.run=0;
    for(let k=0;k<6;k++){
      const from=Math.max(0,Math.floor(this.r()*(spare+1)))*period+at,a=on|0,b=from|0;let same=0,size=1e-6;
      for(let i=0;i<look;i+=5){const v=data[b+i]??0;same+=v*data[a+i];size+=v*v}
      const fit=Math.abs(from-on)<period*2?-9:same/Math.sqrt(size);if(fit>best){best=fit;h.from=from}
    }
  }
  // How far the nearest recording is from these revs, as a ratio.
  reach(cycle:number){let best=9;for(const p of this.parts)best=Math.min(best,Math.abs(Math.log(cycle/p.cycle)));return Math.exp(best)}
  // Between two recordings both are heard. The pedal moves between those made with it down and those made with it up.
  mix(cycle:number,load:number){
    for(const p of this.parts)p.aim=0;
    for(const [down,share] of [[1,load],[0,1-load]]){
      const list=this.parts.filter(p=>p.load<0||p.load===down),f=Math.log(cycle);if(!list.length)continue;
      let low:Part|undefined,high:Part|undefined;for(const p of list)if(p.cycle<=cycle){if(!low||p.cycle>low.cycle)low=p}else if(!high||p.cycle<high.cycle)high=p;
      const k=low&&high?(f-Math.log(low.cycle))/(Math.log(high.cycle)-Math.log(low.cycle)):low?0:1;
      if(low)low.aim+=share*Math.cos(k*Math.PI/2)**2;if(high)high.aim+=share*Math.sin(k*Math.PI/2)**2;
    }
    for(const p of this.parts)p.aim=Math.sqrt(p.aim);
  }
  run(out:Float32Array,cycle:number,load:number){
    if(!this.parts.length||cycle<.5)return;this.mix(cycle,load);
    for(const p of this.parts){
      if(p.gain<.002&&p.aim<.002)continue;
      const speed=cycle/p.cycle,{data,heads:[a,b],len}=p,step=(p.aim-p.gain)/out.length;
      for(let i=0;i<out.length;i++){
        p.gain+=step;let y=0;
        for(const [h,o] of [[a,b],[b,a]] as const){
          const x=h.from+h.run,n=x|0,t=x-n,w=Math.sin(Math.PI*h.run/len)**2;
          // A curve through four samples, since a straight line dulls it.
          const p0=data[n>0?n-1:0],p1=data[n],p2=data[n+1]??0,p3=data[n+2]??0;
          y+=w*(p1+.5*t*(p2-p0+t*(2*p0-5*p1+4*p2-p3+t*(3*(p1-p2)+p3-p0))));
          h.run+=speed;if(h.run>=len){const on=o.from+o.run;this.jump(p,h,on);h.run=0}
        }
        out[i]+=y*p.gain;
      }
    }
  }
}
// The whole machine: the recording, the model under it, what the pedal does to both, the air it swallows, its gears and the fuel that burns late.
export class Engine {
  v:Voice;car?:Car;grains?:Grains;rate:number;r:Rng;rpm=0;load=0;speed=0;turns:number;cylinders:number;idle:number;top:number;
  s={rpm:0,load:0};dry:Float32Array;wet:Float32Array;real=0;dull:Filter;body:Filter;air:Filter;beat=0;gear=0;late=0;spit=0;soft=.05;loud=1;sway=0;
  // `lite` is for everybody else on the road: the recording alone, at a quarter of the work, and further under the noise of its tyres.
  constructor(id:string,rate:number,layers:(name:string)=>Layer[]|undefined,lite=false,seed=1){
    const m=motors[id];this.v=voices[id]??{banks:[],real:0,level:1};this.loud=this.v.level*(lite?.6:1);this.rate=rate;this.r=random(seed);this.turns=m.turns;this.cylinders=m.fire.length;this.idle=m.idle;this.top=m.top;
    const all=this.v.banks.flatMap(([name,worth,only])=>(layers(name)??[]).filter((_,i)=>only===undefined||i===only).map(l=>({...l,cycle:l.cycle*worth})));
    if(all.length)this.grains=new Grains(all,rate,this.r);if(!lite||!all.length)this.car=new Car({...m,tyre:undefined},rate,seed);
    this.dry=new Float32Array(128);this.wet=new Float32Array(128);this.dull=new Filter("low",3000,.6,rate);this.body=new Filter("low",3000,.6,rate);this.air=new Filter("band",620,1.1,rate);
  }
  run(out:Float32Array){
    const {s,dry,wet,v,rate,r}=this,from=s.rpm,n=out.length,ease=1-Math.exp(-n/(rate*.02));s.rpm+=(this.rpm-s.rpm)*ease;s.load+=(this.load-s.load)*(1-Math.exp(-n/(rate*.045)));
    dry.fill(0);wet.fill(0);// No engine holds a note. The road and the mixture push it about by half a percent.
    this.sway+=(r()-.5)*.02-this.sway*n/rate*3;const cycle=(from+s.rpm)/2/60/this.turns*(1+.006*Math.tanh(this.sway*9)),open=s.load,high=Math.min(1,s.rpm/this.top);
    // Far from any recording its voice would come out wrong, and a starter motor was never recorded.
    const far=this.grains?.reach(Math.max(.5,cycle))??9,hold=s.rpm<this.idle*.5?0:this.car?Math.min(1,Math.max(0,(2.4-far)/.9)):1,was=this.real;this.real+=((hold*(this.car?v.real:1))-this.real)*.08;
    if(this.grains&&this.real>.003)this.grains.run(wet,cycle,open);
    if(this.car){Object.assign(this.car,{rpm:cycle*60*this.turns,load:open,speed:this.speed,slip:0,wet:0});this.car.run(dry);
      // Some of the models idle at a whisper. Both halves are brought to one level before they are mixed.
      if(s.rpm>this.idle*.6){let sum=0;for(const x of dry)sum+=x*x;this.soft+=(Math.sqrt(sum/n)-this.soft)*.004}}
    // The pedal opens the sound as much as it raises it.
    this.dull.set("low",Math.min(rate*.42,900+2600*high+9000*open**1.3),.6,rate);
    // Where there is a recording the treble comes from that, since the model's own edges are sharper than any pipe's.
    this.body.set("low",Math.min(rate*.42,1300+1400*high+2400*open+7000*(1-this.real)*open),.6,rate);
    if(v.pops&&this.late>0){this.late-=n/rate;if(r()<n/rate*17*high)this.spit=(.5+.5*r())*Math.min(1,this.late*2)}
    const even=this.cylinders?Math.min(v.idle??9,.15/(this.soft+(v.idle?.001:.004))):1.6,push=.42+.5*open+.2*high,drive=1+1.6*open;
    for(let i=0;i<n;i++){
      const k=was+(this.real-was)*i/n,white=r()*2-1;let y=this.dull.run(wet[i])*k*1.5*push+this.body.run(dry[i])*Math.min(1,1.35*(1-k))*even*push;
      // Each breath of the intake, once for every cylinder.
      this.beat+=cycle*Math.max(1,this.cylinders)/rate;if(this.beat>=1)this.beat-=1;
      if(this.cylinders)y+=this.air.run(white)*open*open*(.25+.75*high)*.16*(1-Math.cos(this.beat*Math.PI*2));
      if(v.gears){this.gear=(this.gear+cycle*this.turns*(1.9+17)/rate)%1;y+=Math.sin(this.gear*Math.PI*2)*v.gears*.022*high*(.3+.7*open)}
      if(this.spit>.002){y+=white*this.spit*.5;this.spit*=.9965}
      out[i]=Math.tanh(y*drive)/drive**.55*this.loud;
    }
  }
  // Fuel left in a hot pipe goes off when the pedal comes up.
  lift(){if(this.v.pops&&this.s.rpm>this.top*.5)this.late=.5+.5*this.r()}
}

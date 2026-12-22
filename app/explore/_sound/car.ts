import {db,Filter,gauss,match,Mode,random,TAU,type Rng} from "./dsp.ts";

// A petrol engine heard from behind the car. `fire` is each cylinder's place
// in the two-turn cycle and `trim` how far it differs from its neighbours.
// Pipe lengths are in metres and set the exhaust's own notes.
export type Motor={
  fire:number[];trim:number[];bank:number[];runner:[number,number];pipe:number;tail:number;muffle:number;
  open:number;intake:[number,number,number][];block:number;roar:number;idle:number;top:number;gears:number[];
};
export const motors:Record<string,Motor>={
  hatch:{fire:[0,.2515,.4985,.752],trim:[0,-.09,.07,-.04],bank:[0,1,1,0],runner:[.38,.47],pipe:2.5,tail:.62,muffle:620,
    open:17,intake:[[92,2.1,1],[228,3,.62],[455,3.4,.4],[890,2.6,.16]],block:1,roar:.8,idle:830,top:6100,gears:[132,76,51,38.5,31]},
};
export const surfaces=["asphalt","kerb","path","grass","sand","snow","rail","water"] as const;
// Rolling and engine noise of a light vehicle by octave from 63 Hz, from the
// EU's common method (Directive 2015/996, table F-1). Reference 70 km/h.
export const octaves=[63,125,250,500,1000,2000,4000,8000];
export const rolling=[[79.7,30],[85.7,41.5],[84.5,38.9],[90.2,25.7],[97.3,32.5],[93.9,37.2],[84.1,39],[74.3,40]];
export const propulsion=[[94.5,-1.3],[89.2,7.2],[88,7.7],[85.9,8],[84.2,8],[86.9,8],[83.3,8],[76.1,8]];
// How other ground changes that spectrum in dB, then stones thrown each second.
const ground:Record<string,[number[],number]>={
  asphalt:[[0,0,0,0,0,0,0,0],0],kerb:[[3,3,2,1,0,-1,-1,-1],0],path:[[8,9,8,5,-1,-1,4,6],240],grass:[[8,6,2,-5,-11,-9,-6,-6],10],
  sand:[[5,3,-1,-5,-9,-4,1,2],70],snow:[[3,3,2,0,-6,-7,-4,-5],190],rail:[[8,8,7,6,2,1,0,0],30],water:[[4,4,2,0,2,6,9,10],0],
};
class Pipe {
  data:Float32Array;at=0;last=0;
  constructor(seconds:number,rate:number){this.data=new Float32Array(Math.max(2,Math.round(seconds*rate)))}
  // Reflects `back` of what arrives, dulled by `loss`.
  run(x:number,back:number,loss:number){
    const old=this.data[this.at];
    this.last+=(old-this.last)*loss;
    const y=x+this.last*back;
    this.data[this.at]=y;this.at=this.at+1===this.data.length?0:this.at+1;
    return y;
  }
}
export class Car {
  rate:number;r:Rng;m:Motor;
  rpm=0;load=0;speed=0;slip=0;wet=0;surface="asphalt";
  phase=0;turn=0;amps:number[];before:number[];
  runners:Pipe[];main:Pipe;tail:Pipe;boxes:Pipe[];
  muffler=new Filter();second=new Filter();rumble:Filter;shell:Filter[];dc=0;edge=0;
  intake:Filter[];ribs:Mode[];spark=0;tick=0;ticks=0;
  bands:Filter[];round:Filter;fits:Record<string,number[]>={};levels=new Float32Array(8);goals=new Float32Array(8);
  tread=0;blocks:Float32Array;block=0;grains:Filter[];grain=0;pebbles=0;spray:Filter;
  squeals:{phase:number;hz:number;drift:number;gate:number;aim:number}[];voice:Filter[];scrub:Filter;grip=0;
  smooth={rpm:0,load:0,slip:0};breath=0;
  constructor(m:Motor,rate:number,seed=1){
    this.m=m;this.rate=rate;const r=this.r=random(seed);
    this.amps=m.fire.map(()=>0);this.before=m.fire.map(()=>0);
    // Exhaust gas is hot, so sound runs through it at about 520 m/s.
    const pipe=(metres:number)=>new Pipe(2*metres/520,rate);
    this.runners=m.runner.map(pipe);this.main=pipe(m.pipe);this.tail=pipe(m.tail);this.boxes=[.19,.31].map(pipe);
    this.intake=m.intake.map(([f,q])=>new Filter("band",f,q,rate));
    this.ribs=[340,470,650,880,1190,1610,2180,2950,4000,5400].map((f,i)=>new Mode(f*(1+.06*gauss(r)),.0105*(f/340)**-.55,[.5,.6,.7,.8,.9,1,1.15,1.1,.8,.5][i],rate));
    this.bands=octaves.map(f=>new Filter("band",f,1.15,rate));this.round=new Filter("low",2100,.7,rate);
    this.blocks=Float32Array.from({length:62},()=>.026+.011*r());
    this.grains=[620,1500,3300,5600].map(f=>new Filter("band",f,4,rate));
    this.rumble=new Filter("high",27,.7,rate);
    this.shell=[new Filter("peak",170,.7,rate,-5.5),new Filter("shelf",1500,.6,rate,5)];
    this.spray=new Filter("band",3900,.5,rate);this.scrub=new Filter("band",1500,.7,rate);
    this.squeals=[628,797].map(hz=>({phase:r(),hz,drift:0,gate:0,aim:0}));
    this.voice=[[900,2.2],[1750,3],[2700,3.4]].map(([f,q])=>new Filter("band",f,q,rate));
  }
  aim(){
    const log=Math.log10(Math.max(1,this.speed*3.6)/50),moving=Math.min(1,this.speed/2.2)**1.5;
    const fit=this.fits[this.surface]??=match(this.bands,octaves,rolling.map(([a,b],i)=>a+b*Math.log10(50/70)+(ground[this.surface]??ground.asphalt)[0][i]-97),this.rate,this.round);
    for(let i=0;i<8;i++)this.goals[i]=moving*5.2*fit[i]*db(rolling[i][1]*log+(i>4?this.wet*(i-3)*2.4:0));
    const s=this.smooth,cut=this.m.muffle*(1+.9*s.load+.5*s.rpm/this.m.top);
    this.muffler.set("low",cut,.75,this.rate);this.second.set("low",cut*3.4,.6,this.rate);
    for(const q of this.squeals){
      if(this.r()<.06)q.aim=this.r()<.72?.35+.65*this.r():0;
      q.drift+=(gauss(this.r)*.035-q.drift)*.12;
    }
  }
  run(out:Float32Array){
    this.aim();
    const {m,r,rate,smooth:s}=this,fires=m.fire.length,ease=1-Math.exp(-1/(rate*.012)),slow=1-Math.exp(-1/(rate*.05));
    const [,rateOfStones]=ground[this.surface]??ground.asphalt,firm=["asphalt","kerb"].includes(this.surface);
    for(let i=0;i<out.length;i++){
      s.rpm+=(this.rpm-s.rpm)*ease;s.load+=(this.load-s.load)*slow;s.slip+=(this.slip-s.slip)*slow;
      const white=r()*2-1;
      let y=0;
      if(s.rpm>4){
        this.turn+=s.rpm/60/rate;this.phase=(this.phase+s.rpm/120/rate)%1;
        const running=s.rpm>430,effort=.2+.8*s.load,flows=[0,0];
        let draw=0;
        for(let c=0;c<fires;c++){
          let x=this.phase-m.fire[c];if(x<0)x+=1;
          if(x<this.before[c]){
            // No two burns match, least of all at idle.
            const rough=.035+.1*Math.max(0,1-s.rpm/1500)*(1-s.load);
            this.amps[c]=Math.max(.2,1+m.trim[c]*(1-.45*s.load)+rough*gauss(r))*(running?effort:.13);
            this.spark=this.amps[c];
          }
          this.before[c]=x;
          const turned=x*720,a=m.open*(1+.35*s.rpm/m.top),amp=this.amps[c];
          if(turned<a*9)flows[m.bank[c]]+=amp*turned/a*Math.exp(1-turned/a);
          if(turned>70&&turned<260)flows[m.bank[c]]+=amp*.2*Math.sin(Math.PI*(turned-70)/190);
          if(turned>270&&turned<470)draw+=Math.sin(Math.PI*(turned-270)/200)*(.16+.84*s.load);
        }
        let gas=0;
        for(let b=0;b<2;b++)gas+=this.runners[b].run(flows[b]*(1+white*.16*m.roar),-.34,.5);
        gas=this.main.run(gas,-.46,.24);
        const near=this.boxes[0].run(gas,.36,.4)-.55*this.boxes[1].run(gas,.4,.35);
        gas=this.second.run(this.muffler.run(near))+near*.018*m.roar;
        gas=this.tail.run(gas,-.5,.38);
        // The open end radiates changes in flow, not the flow itself.
        const slope=gas-this.edge;this.edge=gas;
        this.dc+=(gas-this.dc)*.0016;
        y+=(slope*5.6+(gas-this.dc)*(.12+.42*Math.max(0,1-s.rpm/1700)))*(.55+.45*s.load);
        const suck=draw*(1+white*.1)*(.35+.65*s.rpm/m.top);
        for(let k=0;k<this.intake.length;k++)y+=this.intake[k].run(suck)*m.intake[k][2]*.12;
        // Combustion knocks the block, then valves and injectors tick on top.
        this.spark*=.986;
        let blow=this.spark*(.2+.8*s.load)*(white*.5+.5)*.034;
        this.ticks+=s.rpm/120*fires*2/rate;
        if(this.ticks>=1){this.ticks-=1;this.tick=(.35+.65*r())*(.14+1.2*s.rpm/m.top)}
        blow+=this.tick*white*.016;this.tick*=.955;
        let rib=0;
        for(const mode of this.ribs)rib+=mode.run(blow);
        y+=rib*m.block*(running?.95:.2);
        if(!running)y+=(Math.sin(this.turn*TAU*131)*.5+Math.sin(this.turn*TAU*262+1.3*Math.sin(this.turn*TAU))*.3+Math.sin(this.turn*TAU*393)*.12+this.grains[1].run(white)*.7)*.075*Math.min(1,s.rpm/150)*(.75+.25*Math.sin(this.turn*TAU*2));
      }
      // The body and the ground around it colour what reaches the ear.
      y=this.shell[1].run(this.shell[0].run(this.rumble.run(y)))*.62;
      // Tread blocks of several lengths strike the road one after another.
      this.tread+=this.speed/rate;
      if(this.tread>this.blocks[this.block]){this.tread-=this.blocks[this.block];this.block=(this.block+1)%this.blocks.length}
      const strike=1+.55*Math.sin(TAU*this.tread/this.blocks[this.block]);
      this.breath+=(r()*2-1-this.breath)*.0011;
      const patch=1+this.breath*9,hiss=this.round.run(white);
      for(let k=0;k<8;k++){
        const g=this.levels[k]+=(this.goals[k]-this.levels[k])*.0009;
        if(g>1e-5)y+=this.bands[k].run(hiss)*g*(k>2&&k<6?strike:1)*patch;
      }
      if(rateOfStones&&this.speed>.4&&r()<rateOfStones*Math.min(1.6,this.speed/9)/rate)this.pebbles=(r()<.5?-1:1)*(.02+.3*r()**4);
      if(this.pebbles||this.grain>1e-5){
        const kick=this.pebbles;this.pebbles=0;this.grain=Math.max(Math.abs(kick),this.grain*.9992);
        for(let k=0;k<4;k++)y+=this.grains[k].run(kick)*[.94,1.06,.94,.62][k];
      }
      if(this.wet>.05&&this.speed>1)y+=this.spray.run(r()*2-1)*this.wet*Math.min(1,this.speed/18)**1.6*.07*patch;
      if(s.slip>.01){
        if(firm){
          let cry=0;
          for(const q of this.squeals){
            q.gate+=(q.aim-q.gate)*.0016;
            const step=q.hz*(1+q.drift+.1*s.slip)/rate;
            q.phase+=step;if(q.phase>=1)q.phase-=1;
            // Rubber sticks slowly and lets go fast.
            let saw=2*q.phase-1;
            if(q.phase<step){const t=q.phase/step;saw-=t+t-t*t-1}else if(q.phase>1-step){const t=(q.phase-1)/step;saw-=t*t+t+t+1}
            cry+=saw*q.gate;
          }
          for(let k=0;k<3;k++)y+=this.voice[k].run(cry+white*.5)*s.slip*[.075,.053,.028][k]*(1-.8*this.wet);
        }
        y+=this.scrub.run(white)*s.slip*(firm?.062:.15);
      }
      out[i]=y;
    }
  }
}

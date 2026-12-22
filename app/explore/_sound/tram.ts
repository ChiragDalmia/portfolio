import {db,Filter,gauss,match,random,TAU,type Rng} from "./dsp.ts";
import {wheel} from "./rail.ts";

// Pass-by of a tram at 55 km/h in third octaves, the middle of five measured
// runs (Sun, Thompson and others, Applied Acoustics 170, 2020, figure 14).
export const thirds=[50,63,80,100,125,160,200,250,315,400,500,630,800,1000,1250,1600,2000,2500,3150,4000,5000];
export const passby=[57,54.5,54,54.5,54.5,57,63,68,70,67.5,65.5,69,69.5,66.5,66,61,61,64,57,56.5,50];
// Every other band is plenty for the ear and halves the work.
const spots=thirds.filter((_,i)=>i%2===0);
const diameter=.6,ratio=6.1,teeth=19,poles=2;
export class Tram {
  rate:number;r:Rng;speed=0;load=0;curve=0;wet=0;
  bands:Filter[];round:Filter;fit:number[];gains=new Float32Array(spots.length);goals=new Float32Array(spots.length);
  mesh=0;rotor=0;field=0;carrier=0;hum=0;air:Filter;fan:Filter;
  pace=0;pull=0;flutter=0;patch=0;
  tones:{phase:number;pair:number;hz:number;gate:number;aim:number;drift:number;level:number}[];grit=0;
  constructor(rate:number,seed=2){
    this.rate=rate;const r=this.r=random(seed);
    this.bands=spots.map(f=>new Filter("band",f,1.9,rate));this.round=new Filter("low",1500,.7,rate);
    this.fit=match(this.bands,spots,passby.filter((_,i)=>i%2===0).map(v=>v-70),rate,this.round);
    this.air=new Filter("band",260,.6,rate);this.fan=new Filter("band",1150,.7,rate);
    // Only the higher wheel modes sing, and rarely more than two together.
    this.tones=wheel.slice(0,5).map((hz,i)=>({phase:r(),pair:r(),hz:hz*(1+.012*gauss(r)),gate:0,aim:0,drift:0,level:[.42,.7,1,.6,.34][i]}));
  }
  aim(){
    const grow=30*Math.log10(Math.max(.3,this.pace*3.6)/55),moving=Math.min(1,this.pace/1.2);
    for(let i=0;i<spots.length;i++)this.goals[i]=moving*7*this.fit[i]*db(grow*(spots[i]<200?.7:1));
    const bite=Math.max(0,this.curve-.12)*Math.min(1,this.pace/1.5)*(1-.85*this.wet);
    for(const t of this.tones){
      if(this.r()<.012)t.aim=this.r()<.42*Math.min(1,bite*2.2)&&this.tones.filter(o=>o.aim).length<2?(.3+.7*this.r())*t.level:0;
      t.drift+=(gauss(this.r)*.004-t.drift)*.06;
      if(bite<.02)t.aim=0;
    }
  }
  run(out:Float32Array){
    this.aim();
    const {r,rate}=this,ease=1-Math.exp(-1/(rate*.06));
    for(let i=0;i<out.length;i++){
      this.pace+=(this.speed-this.pace)*ease;this.pull+=(this.load-this.pull)*ease;
      const white=r()*2-1,turn=this.pace/(Math.PI*diameter),shaft=turn*ratio,effort=Math.abs(this.pull);
      this.flutter+=(r()*2-1-this.flutter)*.0016;this.patch+=(r()*2-1-this.patch)*.0004;
      let y=0;
      // Wheels are never quite round, so the roll breathes once a turn.
      this.rotor=(this.rotor+turn/rate)%1;
      const roll=1+.16*Math.sin(TAU*this.rotor)+.08*Math.sin(TAU*this.rotor*3+1)+this.patch*14;
      const steel=this.round.run(white);
      for(let k=0;k<this.bands.length;k++){
        const g=this.gains[k]+=(this.goals[k]-this.gains[k])*.0007;
        if(g>1e-6)y+=this.bands[k].run(steel)*g*roll;
      }
      if(this.pace>.05){
        // Gear teeth meet, a little stronger once each motor turn.
        this.mesh=(this.mesh+shaft*teeth*(1+.09*this.flutter)/rate)%1;this.field=(this.field+shaft*poles/rate)%1;
        const m=TAU*this.mesh,e=TAU*this.field,hz=shaft*teeth,sit=Math.min(1,hz/190)*Math.min(1,1400/(hz+1)),wear=1+.3*Math.sin(TAU*this.field/poles)+this.flutter*5;
        y+=(Math.sin(m)*.5+Math.sin(2*m+.7)*.24+Math.sin(3*m+2)*.08+Math.sin(4*m+.3)*.03)*sit*wear*(.006+.026*effort);
        y+=(Math.sin(6*e)*.5+Math.sin(12*e+1)*.34+Math.sin(18*e)*.12)*(.0025+.013*effort);
        // The inverter chops at a fixed pitch while the motor turns slowly.
        const chop=Math.max(0,1-this.pace/4.2)*effort;
        this.carrier=(this.carrier+980*(1+.5*this.flutter)/rate)%1;
        if(chop>.002){const c=TAU*this.carrier;y+=(Math.sin(c+2*e)+Math.sin(c-2*e)+.55*Math.sin(2*c+e)+.55*Math.sin(2*c-e)+.2*Math.sin(3*c))*chop*.0032}
      }
      // Steel sticks and slips unevenly, and two wheels never quite agree.
      this.grit+=(white-this.grit)*.012;
      for(const t of this.tones){
        t.gate+=(t.aim-t.gate)*(t.aim>t.gate?.0003:.0008);
        if(t.gate<1e-4)continue;
        t.phase=(t.phase+t.hz*(1+t.drift)/rate)%1;
        t.pair=(t.pair+t.hz*1.0062*(1-t.drift*.6)/rate)%1;
        const p=TAU*t.phase+this.grit*2.2,q=TAU*t.pair-this.grit*1.6;
        y+=(Math.sin(p)+.22*Math.sin(2*p+.4)+.09*Math.sin(3*p)+.55*Math.sin(q)+.1*Math.sin(2*q))*t.gate*.034*(.8+this.flutter*5+this.grit*3);
      }
      y+=this.air.run(white)*.02+this.fan.run(white)*.0065;
      out[i]=y;
    }
  }
}

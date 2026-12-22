import {between,bubble,bubbleSize,crackle,fade,Filter,gauss,Mode,noise,ping,press,scaled,type Rng} from "./dsp.ts";

// What the foot meets. `hold` is how long heel and sole take to land in ms.
// `body` is the low knock, `ring` the surface's own resonances, and `grit`
// the loose grains: count, seconds, lowest and highest pitch, ring in ms, level.
type Ground={
  hold:[number,number];snap?:number;shoe:number;body:[number,number,number];ring?:[number,number,number][];
  grit?:[number,number,number,number,number,number];blades?:number;crush?:number;clods?:number;wet?:number;level:number;
};
const sole:[number,number,number][]=[[176,.05,.16],[318,.038,.28],[546,.028,.58],[930,.02,.95],[1480,.015,1.25],[2350,.011,1.35],[3700,.008,1.2],[5600,.005,.95]];
const boards:[number,number,number][]=[[104,.12,.06],[158,.11,.11],[236,.1,.17],[352,.09,.27],[498,.08,.38],[726,.06,.46],[1090,.042,.5],[1620,.028,.48],[2410,.018,.42],[3500,.011,.3]];
const plate:[number,number,number][]=[[128,.3,.1],[233,.42,.14],[391,.5,.18],[617,.56,.22],[958,.54,.25],[1421,.46,.27],[2087,.38,.28],[2984,.28,.27],[4310,.19,.25],[6050,.12,.2]];
export const grounds:Record<string,Ground>={
  pavement:{hold:[2.1,3.4],snap:1.4,shoe:1,body:[96,.06,.2],grit:[34,.05,2400,8200,2.2,.045],level:0.34},
  asphalt:{hold:[2.5,4],snap:1.15,shoe:.86,body:[84,.06,.24],grit:[60,.07,1900,7000,2,.05],level:0.35},
  wood:{hold:[2.2,3.8],snap:2.1,shoe:1,body:[86,.09,.16],ring:boards,grit:[10,.05,1500,5200,2,.03],level:0.18},
  metal:{hold:[1.5,2.8],snap:1.4,shoe:.6,body:[80,.09,.12],ring:plate,grit:[12,.04,3000,9000,3,.03],level:0.25},
  grass:{hold:[17,24],shoe:.2,body:[66,.075,.6],grit:[44,.14,600,3800,3.5,.09],blades:.8,level:0.75},
  sand:{hold:[24,34],shoe:.07,body:[52,.08,.85],grit:[1500,.17,900,5200,1.1,.05],level:0.5},
  path:{hold:[9,13],shoe:.3,body:[74,.065,.72],grit:[190,.16,2700,17000,3,.27],level:0.4},
  snow:{hold:[26,38],shoe:.05,body:[58,.08,.72],grit:[430,.19,1400,16500,1.7,.16],crush:.55,clods:7,level:0.5},
  rail:{hold:[3,5],snap:.8,shoe:.6,body:[82,.07,.5],ring:plate.map(([f,t,g])=>[f*1.9,t*.3,g*.32]),grit:[70,.12,1300,6800,4,.16],level:0.65},
  roof:{hold:[3.4,5.6],snap:.8,shoe:.6,body:[64,.14,.8],ring:boards.map(([f,t,g])=>[f*1.32,t*.8,g*.55]),grit:[70,.07,1700,6500,2,.07],level:0.65},
  water:{hold:[14,20],shoe:.05,body:[60,.09,.6],wet:1,level:0.4},
};
export const parts=["heel","toe","scuff"] as const;
export type Part=typeof parts[number];

export function footstep(name:string,part:Part,r:Rng,rate:number){
  const g=grounds[name]??grounds.pavement,toe=part==="toe",scuff=part==="scuff";
  const long=Math.max(.2,...(g.ring??[]).map(m=>m[1]*.95+.05),(g.grit?.[1]??0)+.09,g.wet?.5:0);
  const n=Math.round(long*rate),out=new Float32Array(n),push=new Float32Array(n),lead=Math.round(rate*.002);
  const hold=g.hold[toe?1:0]*between(r,.84,1.22),force=scuff?.1:toe?between(r,.42,.6):between(r,.86,1.06);
  // The edge lands first and the flat follows a few milliseconds later.
  press(push,lead,hold,force,rate);
  if(g.snap){
    const sharp=g.snap*between(r,.6,1.5)*(scuff?.5:1);
    press(push,lead,hold*.17,force*.3*sharp,rate);
    press(push,lead+rate*hold*between(r,.3,.8)/1000,hold*.12,force*.2*sharp*between(r,.3,1),rate);
  }
  if(!scuff){
    const again=lead+rate*(hold*.7+between(r,2.5,toe?13:9))/1000;
    press(push,again,hold*between(r,.6,1.2),force*between(r,.2,.55),rate);
    if(r()<.4)press(push,again+rate*between(r,.004,.012),hold*.8,force*between(r,.08,.2),rate);
  }
  const drift=between(r,.9,1.12),tilt=between(r,.72,1.32);
  const modes=sole.map(([f,t,a],i)=>new Mode(f*drift*(toe?.88:1)*between(r,.9,1.1),t*between(r,.75,1.3),a*g.shoe*tilt**(i-3)*between(r,.45,1.5),rate));
  for(const [f,t,a] of g.ring??[])modes.push(new Mode(f*between(r,.95,1.05),t*between(r,.7,1.25),a*between(r,.35,1.6),rate));
  modes.push(new Mode(g.body[0]*between(r,.78,1.3),g.body[1]*between(r,.75,1.25),g.body[2]*(toe?.7:1),rate));
  for(const m of modes)for(let i=0;i<n;i++)out[i]+=m.run(push[i]);
  // Loose material keeps moving for as long as the weight is changing.
  const travel=(seconds:number)=>{
    const t=scuff?r():toe?r()**1.25:r()**1.9;
    return lead+t*seconds*rate;
  };
  const load=scuff?.55:toe?.8:1;
  if(g.grit){
    const [count,seconds,lo,hi,ms,level]=g.grit,total=Math.round(count*between(r,.7,1.3)*(scuff?.7:1));
    const fine=count>400,breaks=Array.from({length:g.clods??0},()=>travel(seconds)).sort((a,b)=>a-b);
    for(let i=0;i<total;i++){
      // Snow gives way in a few lumps, each a small rush of its own.
      const at=breaks.length&&r()<.8?breaks[Math.floor(r()*breaks.length)]-rate*.007*Math.log(1-r()):travel(seconds),late=(at-lead)/(seconds*rate),a=crackle(r,fine?.12:.05);
      const hz=scaled(r,lo,hi)*(1-.35*a)*between(r,.9,1.1);
      ping(out,at,hz,1000/(ms*between(r,.5,1.6)),(r()<.5?-1:1)*level*load*a*Math.max(.2,1-late*.72)*(fine?1:1.6),rate);
      // A shifted stone knocks its neighbours.
      if(ms>4&&a>.2&&r()<.6)ping(out,at+rate*between(r,.0015,.009),hz*between(r,.7,1.3),1000/ms,level*load*a*.5,rate);
    }
  }
  if(g.blades){
    // Blades brush past the shoe: soft, high and never quite steady.
    const air=noise(n,r),band=new Filter("band",between(r,2500,4900),between(r,.45,.8),rate),dull=new Filter("low",7600,.6,rate);
    const linger=between(r,.6,1.6);
    let flutter=0;
    for(let i=0;i<n;i++){
      const t=(i-lead)/rate,shape=t<0?0:scuff?.5*Math.sin(Math.PI*Math.min(1,t/.15))**2:Math.min(1,t/.022)*Math.exp(-t/(linger*(toe?.05:.038)));
      if(i%60===0)flutter+=(r()-flutter)*.5;
      out[i]+=dull.run(band.run(air[i]))*shape*g.blades*.2*load*(.35+1.3*flutter);
    }
  }
  if(g.crush&&!scuff){
    // Packed snow grips and lets go a few hundred times a second.
    const start=lead+rate*between(r,.018,.04),end=start+rate*between(r,.06,.11);
    let at=start,rateNow=between(r,190,320);
    const tone=between(r,1150,1900);
    while(at<end){
      const u=(at-start)/(end-start);
      ping(out,at,tone*between(r,.94,1.06),between(r,420,700),g.crush*.075*Math.sin(Math.PI*u)*between(r,.4,1)*load,rate);
      rateNow*=between(r,.96,1.05);at+=rate/rateNow*between(r,.86,1.16);
    }
  }
  if(g.wet)splash(out,lead,r,rate,load*g.wet);
  for(let i=0;i<n;i++)out[i]*=g.level;
  return [fade(out,rate,.0012,.03)];
}
// Water thrown aside: a hollow plunge, then drops and bubbles closing.
export function splash(out:Float32Array,lead:number,r:Rng,rate:number,level:number){
  const n=out.length,air=noise(n,r),band=new Filter("band",between(r,900,1500),.5,rate),high=new Filter("low",2600,.6,rate);
  for(let i=lead;i<n;i++){
    const t=(i-lead)/rate;
    out[i]+=high.run(band.run(air[i]))*level*.2*Math.min(1,t/.012)*Math.exp(-t/.07);
  }
  for(let i=0;i<170;i++){
    const t=between(r,.004,.05)+-.085*Math.log(1-r());
    const size=bubbleSize(r,.0011,.0085,.002);
    bubble(out,lead+t*rate,size,level*.052*(size/.002)**.8*between(r,.3,1)*(r()<.5?-1:1),rate,.08);
  }
}
// A thin film of rainwater under the sole.
export function puddle(r:Rng,rate:number){
  const n=Math.round(.26*rate),out=new Float32Array(n),air=noise(n,r),band=new Filter("band",between(r,3600,5200),.6,rate);
  let wobble=0;
  for(let i=0;i<n;i++){
    const t=i/rate;
    if(i%90===0)wobble+=(r()-wobble)*.6;
    out[i]=band.run(air[i])*.16*Math.min(1,t/.008)*Math.exp(-t/.032)*(.4+wobble);
  }
  for(let i=0;i<46;i++)bubble(out,rate*(.004+-.04*Math.log(1-r())),bubbleSize(r,.0005,.003),.03*crackle(r,.15)*(gauss(r)>0?1:-1),rate);
  return [fade(out,rate,.002,.03)];
}

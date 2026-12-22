import type {Car} from "./car.ts";
import {bubbleSize,Filter,gauss,Mode,TAU} from "./dsp.ts";
import type {Extra} from "./motors.ts";

// Everything on a vehicle that is not its engine or its tyres.
export interface Working{aim?(c:Car):void;run(c:Car,white:number):number}

// An electric motor turning the wheels through gears.
class Whine implements Working {
  mesh=0;field=0;drift=0;o;air:Filter;
  constructor(o:Extract<Extra,["whine",unknown]>[1],c:Car){this.o=o;this.air=new Filter("band",2600,.6,c.rate)}
  run(c:Car,white:number){
    const {o}=this,shaft=c.smooth.speed/(Math.PI*o.wheel)*o.ratio;
    this.drift+=(white-this.drift)*.0016;
    if(shaft<.2)return 0;
    this.mesh=(this.mesh+shaft*o.teeth*(1+.05*this.drift)/c.rate)%1;this.field=(this.field+shaft*o.poles/c.rate)%1;
    const m=TAU*this.mesh,e=TAU*this.field,hz=shaft*o.teeth,pull=c.smooth.load,sit=Math.min(1,hz/260)*Math.min(1,2600/(hz+1));
    const teeth=(Math.sin(m)*.6+Math.sin(2*m+.7)*.2+Math.sin(3*m+2)*.07)*sit*(1+.35*Math.sin(TAU*this.field/o.poles)+this.drift*6)*(.007+.021*pull);
    const coils=(Math.sin(6*e)*.55+Math.sin(12*e+1)*.32+Math.sin(18*e+.4)*.1)*Math.min(1,shaft/9)*(.003+.013*pull);
    // Carbon brushes hiss, once for every bar they cross.
    const hiss=o.brush?this.air.run(white)*(.5+.5*Math.sin(TAU*this.field*7))*.05*o.brush*Math.min(1,shaft/30)*(.3+pull):0;
    return (teeth+coils+hiss)*o.level;
  }
}
// Each blade throws a pressure pulse, sharper as its tip nears the speed of sound.
class Prop implements Working {
  turn=0;air:Filter;low:Filter;o;blades:number[];last=0;
  constructor(o:Extract<Extra,["prop",unknown]>[1],c:Car){
    this.o=o;this.air=new Filter("band",1150,.5,c.rate);this.low=new Filter("low",5200,.6,c.rate);
    this.blades=Array.from({length:o.blades},()=>1+.09*gauss(c.r));
  }
  run(c:Car,white:number){
    const rpm=c.smooth.rpm;
    if(rpm<40)return 0;
    const {blades,level}=this.o,tip=rpm/c.m.top;
    this.turn=(this.turn+rpm/60/c.rate)%1;
    const at=this.turn*blades,k=Math.floor(at),sharp=3+13*tip*tip,push=Math.exp(sharp*(Math.cos(TAU*(at-k))-1))*this.blades[k];
    const y=(push-this.last)*9+(push-.39/Math.sqrt(sharp))*.34;
    this.last=push;
    return (this.low.run(y)*.34+this.air.run(white)*(.25+push)*.19)*tip**2.2*level;
  }
}
class Turbo implements Working {
  spin=0;phase=0;drift=0;air:Filter;o;
  constructor(o:Extract<Extra,["turbo",unknown]>[1],c:Car){this.o=o;this.air=new Filter("band",o.hz,3,c.rate)}
  aim(c:Car){
    const goal=Math.sqrt(Math.max(0,c.load)*.85+.05)*Math.min(1,c.rpm/c.m.top*1.35);
    this.spin+=(goal-this.spin)*(goal>this.spin?.006:.0035);this.air.set("band",this.o.hz*(.35+.75*this.spin),3,c.rate);
  }
  run(c:Car,white:number){
    this.drift+=(white-this.drift)*.004;
    this.phase=(this.phase+this.o.hz*(.22+.86*this.spin)*(1+.02*this.drift)/c.rate)%1;
    return (Math.sin(TAU*this.phase)*.011+this.air.run(white)*.045)*this.spin**2*this.o.level;
  }
}
// A rubber belt: every lug slaps the ground and the tunnel above it.
class Track implements Working {
  far=0;modes:Mode[];o;low:Filter;
  constructor(o:Extract<Extra,["track",unknown]>[1],c:Car){
    this.o=o;this.low=new Filter("low",420,.7,c.rate);
    this.modes=([[132,.05,1],[286,.04,.9],[640,.024,.7],[1380,.014,.5],[2900,.007,.3]] as const).map(([f,t,g])=>new Mode(f,t,g,c.rate));
  }
  run(c:Car,white:number){
    this.far+=c.smooth.speed/c.rate;
    let push=0;
    if(this.far>this.o.pitch){this.far%=this.o.pitch;push=(.55+.45*c.r())*Math.min(1,c.smooth.speed/12)*.1}
    let y=this.low.run(white)*Math.min(1,c.smooth.speed/16)*.34;
    for(const m of this.modes)y+=m.run(push);
    return y*this.o.level;
  }
}
// The back wheel of a bicycle. Pedalling runs the chain over its teeth.
// Coasting lets the pawls click round the ratchet.
class Hub implements Working {
  pawl=0;link=0;o;click:Mode[];chain:Mode[];rub:Filter;pedal=0;
  constructor(o:Extract<Extra,["hub",unknown]>[1],c:Car){
    this.o=o;this.rub=new Filter("band",3100,.7,c.rate);
    this.click=([[2350,.004,.5],[3850,.0045,.8],[6200,.003,.7],[8700,.002,.4]] as const).map(([f,t,g])=>new Mode(f*(1+.05*gauss(c.r)),t,g,c.rate));
    this.chain=([[620,.006,.6],[1480,.005,.7],[2900,.004,.6]] as const).map(([f,t,g])=>new Mode(f*(1+.05*gauss(c.r)),t,g,c.rate));
  }
  run(c:Car,white:number){
    const {o}=this,turn=c.smooth.speed/(Math.PI*o.wheel);
    this.pedal+=(Math.min(1,c.work*1.6)-this.pedal)*.0004;
    let a=0,b=0;
    this.pawl+=turn*o.teeth/c.rate;
    if(this.pawl>1){this.pawl=-.12*c.r();a=(1-this.pedal)*(.6+.4*c.r())*.075}
    this.link+=turn/2.5*o.links/c.rate;
    if(this.link>1){this.link=-.1*c.r();b=this.pedal*(.35+.65*c.r())*.026}
    let y=this.rub.run(white)*this.pedal*Math.min(1,turn/2)*.012*(1+.6*Math.sin(TAU*this.link));
    for(const m of this.click)y+=m.run(a);
    for(const m of this.chain)y+=m.run(b);
    return y*o.level;
  }
}
const rough:Record<string,number>={asphalt:1,kerb:.62,path:1.7,roof:.8,grass:.3,sand:.35,snow:.22,rail:1.6};
// Small hard wheels under a stiff board. The road shakes the board, and the
// board is what you hear.
class Deck implements Working {
  modes:Mode[];o;shake:Filter;ball:Filter;turn=0;far=0;late=-1;patch=0;bump=1;slab=1.5;
  constructor(o:Extract<Extra,["deck",unknown]>[1],c:Car){
    this.o=o;this.shake=new Filter("band",760,.34,c.rate);this.ball=new Filter("band",5200,1.1,c.rate);
    this.modes=o.modes.map(([f,t,g])=>new Mode(f*(1+.03*gauss(c.r)),t,g,c.rate));
  }
  aim(c:Car){this.bump=rough[c.surface]??1}
  run(c:Car,white:number){
    const v=c.smooth.speed,step=v/c.rate;
    this.turn=(this.turn+step/.17)%1;this.patch+=(white-this.patch)*.0013;
    const drive=this.shake.run(white)*Math.min(1.4,v/6)**1.25*this.bump*(1+this.patch*13)*.13;
    let push=drive*.052;
    // Slabs of pavement have gaps, met by the front wheels and then the back.
    if(c.surface==="kerb"&&v>.3){
      this.far+=step;
      if(this.far>this.slab){this.far=0;this.slab=1.35+.35*c.r();this.late=this.o.axle;push+=.05*Math.min(1,v/5)}
      if(this.late>0){this.late-=step;if(this.late<=0)push+=.043*Math.min(1,v/5)}
    }
    let y=drive*.3+this.ball.run(white)*Math.min(1,v/7)*.009*(.6+.4*Math.sin(TAU*this.turn));
    for(const m of this.modes)y+=m.run(push);
    return y*this.o.level;
  }
}
// A flat hull sliding over snow, or scraping where there is none.
class Runner implements Working {
  low:Filter;hiss:Filter;shell:Mode[];o;patch=0;hard=0;
  constructor(o:Extract<Extra,["runner",unknown]>[1],c:Car){
    this.o=o;this.low=new Filter("band",330,.5,c.rate);this.hiss=new Filter("band",1350,.6,c.rate);
    this.shell=([[118,.09,1],[214,.07,.8],[390,.05,.6],[720,.03,.4]] as const).map(([f,t,g])=>new Mode(f,t,g,c.rate));
  }
  aim(c:Car){this.hard=c.surface==="snow"?0:c.surface==="grass"?.3:1}
  run(c:Car,white:number){
    const v=Math.min(1.3,c.smooth.speed/9);
    this.patch+=(white-this.patch)*.0016;
    const near=Math.max(0,1+this.patch*15),bump=c.r()<(6+22*v)*v/c.rate?c.r()**3*.12*v:0;
    const drag=this.low.run(white)*v**1.2*near;
    let y=drag*.13+this.hiss.run(white)*v**1.5*(.028+.11*this.hard)*near;
    for(const m of this.shell)y+=m.run(bump+drag*.02);
    return y*this.o.level*(c.surface==="water"?.2:1);
  }
}
// Water parting at the bow: a rush, bubbles closing, and slaps once it planes.
class Hull implements Working {
  rush:Filter;foam:Filter;thump:Mode[];voices:Mode[];at=0;o;swell=0;slap=0;
  constructor(o:Extract<Extra,["hull",unknown]>[1],c:Car){
    this.o=o;this.rush=new Filter("band",420,.42,c.rate);this.foam=new Filter("band",1250,.5,c.rate);
    this.thump=([[68,.13,1],[131,.1,.8],[262,.07,.5],[540,.04,.3]] as const).map(([f,t,g])=>new Mode(f,t,g,c.rate));
    this.voices=Array.from({length:7},()=>new Mode(900,.01,0,c.rate));
  }
  run(c:Car,white:number){
    const v=c.smooth.speed,pace=Math.min(1.35,v/11),{r,rate}=c;
    this.swell+=(white-this.swell)*.0009;
    const heave=Math.max(.15,1+this.swell*18);
    const foam=this.foam.run(white);
    let y=(this.rush.run(white)*pace**1.4*.2+foam*pace**1.9*.045)*heave,k=-1,amp=0;
    if(r()<(3+34*Math.min(1,v/3))/rate){
      const size=bubbleSize(r,.0011,.009,.002);
      k=this.at=(this.at+1)%7;this.voices[k].tune(3/size,6.9/(.13/size+.0072*size**-1.5),1,rate);amp=.02*(size/.002)**.8*(.3+.7*r())*(1.2-.5*Math.min(1,pace));
    }
    for(let i=0;i<7;i++)y+=this.voices[i].run(i===k?amp:0);
    const hit=this.o.plane&&v>5&&r()<(1.1+v*.09)/rate?(.2+.8*r()**2)*this.o.plane*Math.min(1,v/18)*.2:0;
    if(hit)this.slap=hit;
    this.slap*=.9994;y+=foam*this.slap*1.2;
    for(const m of this.thump)y+=m.run(hit);
    return y*this.o.level*(c.surface==="water"?1:.05);
  }
}
// Steel rope running over rollers.
class Cable implements Working {
  far=0;low:Filter;hum=0;modes:Mode[];o;
  constructor(o:Extract<Extra,["cable",unknown]>[1],c:Car){
    this.o=o;this.low=new Filter("band",230,.5,c.rate);
    this.modes=([[190,.05,.8],[430,.045,.7],[905,.035,.5],[1720,.02,.35]] as const).map(([f,t,g])=>new Mode(f,t,g,c.rate));
  }
  run(c:Car,white:number){
    const v=c.smooth.speed,go=Math.min(1,v/3);
    this.far+=v/c.rate;this.hum=(this.hum+(46+4*go)/c.rate)%1;
    let push=0;
    if(this.far>this.o.pitch){this.far%=this.o.pitch;push=.03*go*(.4+.6*c.r())}
    let y=this.low.run(white)*go*.14+(Math.sin(TAU*this.hum)*.5+Math.sin(TAU*2*this.hum+1)*.35+Math.sin(TAU*3*this.hum)*.2)*.016*go;
    for(const m of this.modes)y+=m.run(push);
    return y*this.o.level;
  }
}
// A steel edge on the road. It grips and lets go, and the whole plate shakes.
class Blade implements Working {
  modes:Mode[];rub:Filter;o;chatter=0;hold=0;
  constructor(o:Extract<Extra,["blade",unknown]>[1],c:Car){
    this.o=o;this.rub=new Filter("band",1900,.4,c.rate);
    this.modes=([[96,.16,1],[177,.15,.9],[318,.13,.7],[560,.1,.6],[1010,.07,.5],[1790,.05,.42],[3100,.03,.3]] as const).map(([f,t,g])=>new Mode(f,t,g,c.rate));
  }
  run(c:Car,white:number){
    const v=c.smooth.speed;
    this.hold+=((c.work>.5&&v>.2?1:0)-this.hold)*.0003;
    if(this.hold<.002)return 0;
    this.chatter+=(17+v*3.4)/c.rate*(.6+.8*c.r());
    let push=white*.004;
    if(this.chatter>1){this.chatter=0;push+=.075*(.3+.7*c.r())}
    let y=this.rub.run(white)*.2;
    for(const m of this.modes)y+=m.run(push);
    return y*this.hold*Math.min(1,v/3)*(c.surface==="snow"?.45:1)*this.o.level;
  }
}
class Chain implements Working {
  link=0;modes:Mode[];o;
  constructor(o:Extract<Extra,["chain",unknown]>[1],c:Car){this.o=o;this.modes=([[1150,.005,.8],[2700,.004,.7],[4600,.003,.5]] as const).map(([f,t,g])=>new Mode(f,t,g,c.rate))}
  run(c:Car){
    this.link+=c.smooth.speed/1.95*this.o.links/c.rate;
    let push=0,y=0;
    if(this.link>1){this.link=0;push=.024*(.5+.5*c.r())}
    for(const m of this.modes)y+=m.run(push);
    return y*this.o.level;
  }
}
// The ribbed edge of a race track, struck once for every rib.
class Strip implements Working {
  far=0;modes:Mode[];o;
  constructor(o:Extract<Extra,["strip",unknown]>[1],c:Car){this.o=o;this.modes=([[84,.05,1],[171,.04,.8],[318,.03,.6],[720,.015,.35]] as const).map(([f,t,g])=>new Mode(f,t,g,c.rate))}
  run(c:Car){
    let push=0,y=0;
    if(c.surface==="strip"){this.far+=c.smooth.speed/c.rate;if(this.far>this.o.pitch){this.far%=this.o.pitch;push=.13*(.7+.3*c.r())*Math.min(1,c.smooth.speed/20)}}
    for(const m of this.modes)y+=m.run(push);
    return y*this.o.level;
  }
}
const makers={whine:Whine,prop:Prop,turbo:Turbo,track:Track,hub:Hub,deck:Deck,runner:Runner,hull:Hull,cable:Cable,blade:Blade,chain:Chain,strip:Strip};
export const fit=([kind,o]:Extra,c:Car)=>new (makers[kind] as new(o:unknown,c:Car)=>Working)(o,c);

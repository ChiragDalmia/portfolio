import {fleet} from "../../../city/atlas";
import type {Cue,Feel,Simulation} from "../../../city/sim";
import {clamp,distance,local,random,type Point} from "../../../city/spatial";
import {onLine,scheduled} from "../../../city/transit";
import {shore} from "../../../city/terrain";
import type {Preferences} from "../../../city/profile";
import {audioContext} from "../sound";
import {Scene,type Files} from "../_sound/scene";
import {follow,Stage,type Bus} from "../_sound/stage";

type Note={source:AudioScheduledSourceNode;gain:GainNode;bus:Bus};
type Loop={shape:BiquadFilterNode;out:GainNode};
type Voice={tone:OscillatorNode;roll:GainNode;shape:BiquadFilterNode;out:GainNode;pan:StereoPannerNode};
const scores=[
  [],[0,7,12,14,16,14,7,4,2,7,11,14,12,7,4,2],
  [12,10,7,5,2,0,-5,0,3,7,5,3,0,3,5,10],
  [4,11,7,14,4,9,0,7,-1,6,11,14,11,9,7,2],
  [0,4,7,9,12,16,14,9,7,11,14,16,19,16,14,12],
  [0,12,7,16,9,21,16,19,14,7,11,19,12,4,7,2],
];
const gain=(audio:AudioContext,value=0)=>{
  const g=audio.createGain();g.gain.value=value;return g;
};
export class CitySound {
  audio=audioContext();
  stage:Stage;scene?:Scene;
  buses:Record<Bus,GainNode>;
  notes=new Set<Note>();
  noise:AudioBuffer;
  tone:OscillatorNode;
  sub:OscillatorNode;
  drive:GainNode;
  intake:Loop;tyres:Loop;skid:Loop;wind:Loop;hum:Loop;
  traffic:Voice[];
  send:GainNode;
  filter:BiquadFilterNode;
  beat=0;next=0;tick=0;cross=0;ferry=0;area="";station=0;
  life=0;last=0;pull=0;
  suspended=false;
  constructor(files?:Files,small=false){
    const a=this.audio;
    this.stage=new Stage(a,small);this.buses=this.stage.buses;
    if(files)this.scene=new Scene(this.stage,files);
    const buffer=this.noise=a.createBuffer(1,2*a.sampleRate,a.sampleRate);
    const samples=buffer.getChannelData(0),rng=random(510);
    for(let i=0;i<samples.length;i++)samples[i]=rng()*2-1;
    this.send=gain(a,.2);this.send.connect(this.stage.send);
    this.filter=a.createBiquadFilter();this.filter.type="lowpass";this.filter.Q.value=1.6;
    this.drive=gain(a);this.filter.connect(this.drive).connect(this.buses.engine);
    this.tone=a.createOscillator();this.tone.type="sawtooth";
    this.sub=a.createOscillator();this.sub.type="triangle";
    for(const osc of [this.tone,this.sub]){osc.connect(this.filter);osc.start()}
    this.intake=this.loop("bandpass",420,.7,"engine");
    this.tyres=this.loop("bandpass",820,.5,"engine");
    this.skid=this.loop("bandpass",1240,5,"engine");
    this.wind=this.loop("lowpass",420,.4,"ambience");
    this.hum=this.loop("lowpass",150,.4,"ambience");
    this.traffic=[0,1,2].map(()=>this.voice("triangle",400));
  }
  loop(type:BiquadFilterType,hz:number,q:number,bus:Bus):Loop{
    const a=this.audio,n=a.createBufferSource(),shape=a.createBiquadFilter(),out=gain(a);
    shape.type=type;shape.frequency.value=hz;shape.Q.value=q;
    n.buffer=this.noise;n.loop=true;n.playbackRate.value=.93+Math.random()*.14;
    n.connect(shape).connect(out).connect(this.buses[bus]);n.start(0,Math.random());
    return {shape,out};
  }
  // One pooled passer-by: a motor and its tyres, placed in the stereo field.
  voice(type:OscillatorType,hz:number):Voice{
    const a=this.audio,tone=a.createOscillator(),motor=gain(a,.5),hiss=a.createBufferSource(),roll=gain(a,.4),shape=a.createBiquadFilter(),out=gain(a),pan=a.createStereoPanner();
    tone.type=type;tone.connect(motor).connect(shape);tone.start();
    hiss.buffer=this.noise;hiss.loop=true;hiss.connect(roll).connect(shape);hiss.start(0,Math.random());
    shape.type="lowpass";shape.frequency.value=hz;
    shape.connect(out).connect(pan).connect(this.buses.engine);out.connect(this.send);
    return {tone,roll,shape,out,pan};
  }
  adjust(settings:Preferences){
    const now=this.audio.currentTime;
    this.stage.adjust(settings,this.suspended);
    if(this.station!==settings.station){this.station=settings.station;this.beat=0;this.next=now}
  }
  place(p:Point,sim:Simulation,range=60){
    const d=distance(p,sim.at),q=local(p,{x:sim.at.x,z:sim.at.z,yaw:sim.camera});
    return {pan:clamp(-q.x/(5+d*.75),-.9,.9),level:clamp(1-d/range)**1.8,d};
  }
  start(source:AudioScheduledSourceNode,g:GainNode,bus:Bus,t:number,duration:number,pan=0,echo=0){
    const a=this.audio,n={source,gain:g,bus};
    let out:AudioNode=g;
    if(pan){const s=a.createStereoPanner();s.pan.value=clamp(pan,-1,1);g.connect(s);out=s}
    out.connect(this.buses[bus]);
    if(echo){const e=gain(a,echo);g.connect(e).connect(this.send)}
    this.notes.add(n);
    source.onended=()=>{this.notes.delete(n);source.disconnect();g.disconnect();if(out!==g)out.disconnect()};
    if(source instanceof AudioBufferSourceNode)source.start(t,Math.random()*1.5);else source.start(t);
    source.stop(t+duration+.02);
  }
  full(bus:Bus){return this.suspended||this.audio.state==="closed"||this.notes.size>=(bus==="ui"?26:20)}
  note(hz:number,duration:number,level:number,bus:Bus="ui",type:OscillatorType="sine",delay=0,bend=1,pan=0,echo=0){
    if(this.full(bus))return;
    const a=this.audio,source=a.createOscillator(),g=gain(a),t=a.currentTime+delay;
    source.type=type;source.frequency.value=hz;
    source.frequency.setValueAtTime(hz,t);source.frequency.exponentialRampToValueAtTime(hz*bend,t+duration);
    g.gain.setValueAtTime(0,t);g.gain.linearRampToValueAtTime(level,t+.009);
    g.gain.exponentialRampToValueAtTime(.0001,t+duration);
    source.connect(g);this.start(source,g,bus,t,duration,pan,echo);
  }
  burst(hz:number,q:number,duration:number,level:number,bus:Bus="ambience",delay=0,bend=1,pan=0,echo=0,type:BiquadFilterType="bandpass"){
    if(this.full(bus))return;
    const a=this.audio,source=a.createBufferSource(),shape=a.createBiquadFilter(),g=gain(a),t=a.currentTime+delay;
    source.buffer=this.noise;source.loop=true;source.playbackRate.value=.85+Math.random()*.3;
    shape.type=type;shape.Q.value=q;shape.frequency.setValueAtTime(hz,t);shape.frequency.exponentialRampToValueAtTime(Math.max(40,hz*bend),t+duration);
    g.gain.setValueAtTime(0,t);g.gain.linearRampToValueAtTime(level,t+.004);g.gain.exponentialRampToValueAtTime(.0001,t+duration);
    source.connect(shape).connect(g);this.start(source,g,bus,t,duration,pan,echo);
  }
  cue(cue:Cue,sim:Simulation){
    const at=sim.at,quick=clamp(Math.abs(at.speed)/5.5,.45,1);
    if(cue==="step"||cue==="water"){
      this.scene?.step(cue==="water"?"water":at.surface,quick,sim);
    }else if(cue==="horn"){
      const pair=at.ride==="tug"||at.ride==="launch"?[139,175]:["bike","bmx","cargo","board","scooter"].includes(at.ride)?[1480,1865]:[349,440];
      for(const f of pair)this.note(f,.42,.17,"ui",f>1000?"sine":"square",0,.99,0,.7);
    }else if(cue==="bell")this.scene?.gong(sim);
    else if(cue==="shutter"||cue==="click"){
      this.burst(3400,1.4,.028,.24,"ui");this.note(618,.04,.05,"ui","square",0,.3);
      if(cue==="shutter"){this.burst(2100,1.2,.05,.27,"ui",.085);this.note(214,.07,.1,"ui","square",.1,.41)}
    }else if(cue==="brake"){
      this.note(980,.34,.05,"engine","sawtooth",0,.72);this.burst(1500,4,.3,.16,"engine",0,.7);
    }else if(cue==="wave"||cue==="jump"){
      this.note(374,.2,.1,"ui","sine",0,1.7);
    }else [587,740,880,1175].forEach((f,i)=>{this.note(f,.42,.15,"ui","sine",i*.068,1,(i-1.5)*.16,.7);this.note(f*2,.2,.03,"ui","triangle",i*.068)});
  }
  feel(kind:Feel,force:number,sim:Simulation){
    const surface=sim.at.surface;
    if(kind==="hop"){this.burst(700,.7,.13,.16,"ambience",0,2.1);this.scene?.step(surface,.6,sim)}
    if(kind==="land"){
      const k=clamp(force/9,.3,1);
      this.note(sim.at.ride?74:96,.17,.42*k,"ambience","sine",0,.45,0,.2);this.scene?.step(surface,.7+k*.6,sim);
      if(sim.at.ride)this.burst(2700,3,.12,.13*k,"ambience",.03,.8);
    }
    if(kind==="hit"){
      const k=clamp(force/11,.25,1);
      this.note(82,.26,.62*k,"engine","sine",0,.36,0,.5);this.burst(900,.6,.2,.62*k,"engine",0,.3,0,.6);
      this.burst(3600,2.4,.32*k,.2*k,"engine",.012,.55,0,.5);
      if(k>.5)for(const f of [613,947,1390])this.note(f,.22,.05*k,"engine","triangle",.02,.93,0,.6);
    }
    if(kind==="splash"){this.burst(1300,.5,.46,.5,"ambience",0,.35,0,.4);this.note(190,.2,.2,"ambience","sine",0,.5);this.burst(3200,.7,.5,.13,"ambience",.09,.6)}
    if(kind==="collect")[1047,1319,1568,2093].forEach((f,i)=>this.note(f,.5,.1,"ui","sine",i*.052,1,(i-1.5)*.24,.9));
    if(kind==="cheer"){
      [523,659,784,1047,1319].forEach((f,i)=>{this.note(f,.62,.13,"ui","triangle",i*.085,1,(i-2)*.2,.9);this.note(f/2,.5,.07,"ui","sine",i*.085)});
      for(let i=0;i<9;i++)this.burst(1500+Math.random()*900,1.8,.05,.11,"ui",.3+i*.045+Math.random()*.05,.8,Math.random()*1.6-.8,.4);
    }
  }
  // Birds by day, crickets by night, gulls where there is water.
  creatures(sim:Simulation,now:number,coast:number){
    if(now<this.life)return;
    const dark=sim.hour<5.6||sim.hour>20,wet=sim.weather==="rain"||sim.weather==="snow",green=["commons","cedar","summit","square","isles","quay"].includes(sim.region);
    this.life=now+(dark?.55+Math.random()*.5:2.2+Math.random()*4.6);
    if(wet)return;
    const pan=Math.random()*1.7-.85,far=.35+Math.random()*.65;
    if(dark){
      if(green)for(let i=0;i<3;i++)this.note(4150+Math.random()*90,.035,.018*far,"ambience","triangle",i*.055,1,pan);
    }else if(coast>.3&&Math.random()<.62){
      const f=880+Math.random()*260;
      for(let i=0;i<1+Math.floor(Math.random()*4);i++)this.note(f*(1-i*.04),.24,.05*far,"ambience","triangle",i*.29,.62,pan,.9);
    }else if(green){
      const f=2300+Math.random()*1500,n=2+Math.floor(Math.random()*5);
      for(let i=0;i<n;i++)this.note(f*(1+.12*Math.sin(i*2.1)),.06+Math.random()*.05,.034*far,"ambience","sine",i*(.085+Math.random()*.05),Math.random()<.5?1.32:.76,pan,.7);
    }
  }
  street(sim:Simulation,now:number){
    const cars=sim.traffic.vehicles.map(c=>({c,...this.place(c,sim,46)})).filter(q=>q.level>.01).sort((a,b)=>a.d-b.d);
    this.traffic.forEach((v,i)=>{
      const q=cars[i];
      if(!q){follow(v.out.gain,0,now,.12);return}
      // Closing speed bends the pitch as a car goes by.
      const {c}=q,away=((c.x-sim.at.x)*Math.sin(c.yaw)+(c.z-sim.at.z)*Math.cos(c.yaw))/Math.max(2,q.d)*c.speed;
      const hz=(46+c.id%5*4+c.speed*6.2)*(1-clamp(away*.011,-.16,.16));
      follow(v.tone.frequency,hz,now,.09);follow(v.shape.frequency,230+c.speed*58+q.level*620,now,.1);
      follow(v.roll.gain,.06+c.speed*.034+sim.ground.wet*c.speed*.04,now,.1);
      follow(v.out.gain,q.level*(.07+c.speed*.013),now,.1);follow(v.pan.pan,q.pan,now,.08);
    });
  }
  update(sim:Simulation){
    const a=this.audio,now=a.currentTime;
    if(this.suspended||a.state!=="running"||now<this.tick)return;
    this.tick=now+.046;
    const at=sim.at,id=sim.ride?.service.line.model??at.ride,v=fleet[id],speed=Math.abs(at.speed);
    const family=v?.family??(id==="ferry"?"water":id==="funicular"?"rail":"");
    const electric=["sedan","cart","scooter","tram","funicular"].includes(id);
    const free=["","bike","board","bmx","cargo","kayak","sled","chair","tram","hatch"].includes(id);
    const top=v?.max??13,ratio=clamp(speed/top),surge=clamp((speed-this.last)*1.6);
    this.last=speed;this.pull+=(surge-this.pull)*.22;
    // Four gears: the note climbs, drops back and climbs again.
    const gears=electric||family==="air"||family==="water"?1:4,g=ratio*gears,within=gears===1?ratio:ratio>=.999?1:g-Math.floor(g),gear=gears===1?0:Math.min(3,Math.floor(g));
    const rpm=electric?88:family==="air"?52:family==="utility"?31:family==="wheels"?66:family==="water"?41:family==="snow"?57:40;
    const pitch=rpm*(electric||gears===1?1+ratio*2.9:1+within*(1.35-gear*.12)+gear*.32+(speed<.3?0:.12))*(1+Math.sin(now*11)*(electric?0:.014))*(1+this.pull*.07);
    follow(this.tone.frequency,pitch,now,.05);follow(this.sub.frequency,pitch*(electric?2.01:.5),now,.05);
    follow(this.filter.frequency,(electric?150:230)+ratio*420+this.pull*(electric?160:520),now);
    follow(this.drive.gain,free?0:.06+.055*ratio+this.pull*.055,now);
    follow(this.intake.shape.frequency,260+pitch*3,now);follow(this.intake.out.gain,free||electric?0:.02+this.pull*.1+ratio*.04,now);
    const grounded=!!id&&!["hatch","tram"].includes(id)&&!at.flying&&family!=="water"&&at.y<at.floor+.1,slip=Math.max(Math.abs(at.slide)-.9,at.drift*2.4,0);
    const loose=["grass","sand","path","snow"].includes(at.surface);
    follow(this.tyres.shape.frequency,(loose?430:760)+speed*24,now);
    follow(this.tyres.out.gain,family==="water"&&!at.flying?clamp(speed*.03)*.24:grounded?clamp(speed*.045)*(.06+sim.ground.wet*.13+(loose?.12:0)):0,now);
    follow(this.skid.shape.frequency,980+speed*22+Math.sin(now*23)*60,now,.03);
    follow(this.skid.out.gain,grounded&&!loose&&speed>2?clamp(slip*.24)*(1-sim.ground.wet*.6)*.62:0,now,.04);
    const coast=family==="water"?1:clamp(1-shore(at.x,at.z)/95),height=clamp(at.y/70);
    const inside=!!sim.ride||family==="street"||family==="utility";
    follow(this.wind.out.gain,.016+speed*.0042*(inside?.5:1)+height*.17+sim.intensity("snow")*.07+sim.intensity("fog")*.02,now,.3);
    follow(this.wind.shape.frequency,300+speed*16+Math.sin(now*.37)*90+height*220,now,.3);
    follow(this.hum.out.gain,["ridge","isles","cedar"].includes(sim.region)?.05:.15*(1-height),now,.6);
    follow(this.stage.room.frequency,inside?3200:16000,now,.12);
    this.scene?.update(sim,now,inside);
    follow(this.send.gain,["square","exchange","market","studio"].includes(sim.region)?.34:.17,now,.5);
    this.street(sim,now);this.creatures(sim,now,coast);
    const crossing=distance(at,{x:-12,z:286});
    if(sim.crossing&&crossing<24&&now>this.cross){this.cross=now+.41;this.note(1130,.063,.12*(1-crossing/24),"ambience","triangle",0,1,this.place({x:-12,z:286},sim).pan)}
    if(coast&&sim.weather==="fog"&&now>this.ferry){
      this.ferry=now+11;
      const line=sim.services.find(l=>l.line.model==="ferry");
      if(line){
        const t=scheduled(line,sim.elapsed),q=onLine(line,t.s,t.direction),d=distance(at,q);
        this.note(146,2,.32*clamp(1-d/680),"ambience","triangle",0,.98,this.place(q,sim).pan,.9);
      }
    }
    const score=scores[this.station];
    const region=sim.atlas.regions.findIndex(r=>r.id===sim.region);
    if(this.area!==sim.region){
      this.area=sim.region;
      if(score.length)this.note(220*2**(region/12),.81,.163,"music","sine",0,1,0,.6);
    }
    if(!score.length||now<this.next)return;
    this.next=now+[0,.228,.377,.289,.187,.246][this.station];
    const i=this.beat++%score.length,transpose=[0,2,5,7][region%4]??0;
    const pitchOf=(n:number)=>220*2**((n+transpose)/12),note=pitchOf(score[i]);
    this.note(note,.62,.12,"music",i%2?"sine":"triangle",0,1,i%2?.28:-.28,.55);
    if(i%8===0)for(const n of [score[i],score[(i+2)%16],score[(i+4)%16]])this.note(pitchOf(n)/2,2.6,.042,"music","triangle",0,1,0,.5);
    if(i%4===0)this.note(note/4,.7,.21,"music","sine");
    if(this.station>=3){
      if(i%4===2)this.burst(5200,.8,.05,.05,"music",0,.8,.2);
      if(i%8===0)this.note(116,.2,.24,"music","sine",0,.35);
      if(i%8===4)this.burst(1700,.7,.12,.1,"music",0,.6,0,.4);
    }
    if(this.station===5&&i%3===0)this.note(note*.5,.62,.082,"music","triangle",.04);
    if(this.station===4&&sim.complete&&i%2===0)this.note(note*1.5,.44,.099,"music","sine",.09);
  }
  pause(){
    if(this.suspended||this.audio.state==="closed")return;
    this.suspended=true;this.scene?.bank.hold(true);this.stage.halt();
    this.stage.main.gain.cancelScheduledValues(this.audio.currentTime);this.stage.main.gain.value=0;
    for(const n of this.notes){n.source.stop();n.gain.disconnect()}
    this.notes.clear();
    void this.audio.suspend().catch(()=>{});
  }
  play(p:Preferences){
    this.suspended=false;this.scene?.bank.hold(false);this.adjust(p);
    void this.audio.resume().catch(()=>this.pause());
  }
  dispose(){this.pause();this.scene?.dispose();void this.audio.close().catch(()=>{})}
}

import {fleet} from "../../../city/atlas";
import type {Cue,Simulation} from "../../../city/sim";
import {clamp,distance,random} from "../../../city/spatial";
import {onLine,scheduled} from "../../../city/transit";
import type {Preferences} from "../../../city/profile";
import {audioContext} from "../sound";

type Bus="music"|"engine"|"ambience"|"ui";
type Note={source:AudioScheduledSourceNode;gain:GainNode;bus:Bus};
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
const follow=(v:AudioParam,value:number,now:number)=>v.setTargetAtTime(value,now,.06);
export const stations=["Radio off","Overhead wires","Midnight ferry","Cedar FM","Festival platform","Harbour Suite"];
export class CitySound {
  audio=audioContext();
  main=gain(this.audio);
  buses={music:gain(this.audio),engine:gain(this.audio),ambience:gain(this.audio),ui:gain(this.audio)};
  notes=new Set<Note>();
  tone:OscillatorNode;
  sub:OscillatorNode;
  drive:GainNode;
  tyres:GainNode;
  wind:GainNode;
  filter:BiquadFilterNode;
  room:BiquadFilterNode;
  beat=0;next=0;tick=0;cross=0;ferry=0;area="";station=0;
  suspended=false;
  constructor(){
    const a=this.audio;
    this.room=a.createBiquadFilter();
    this.room.type="lowpass";this.room.frequency.value=9000;
    this.room.connect(this.main);
    this.main.connect(a.destination);
    for(const [bus,g] of Object.entries(this.buses))g.connect(bus==="ambience"||bus==="engine"?this.room:this.main);
    this.filter=a.createBiquadFilter();this.filter.type="lowpass";
    this.drive=gain(a);this.filter.connect(this.drive).connect(this.buses.engine);
    this.tone=a.createOscillator();this.tone.type="sawtooth";
    this.sub=a.createOscillator();this.sub.type="triangle";
    for(const osc of [this.tone,this.sub]){osc.connect(this.filter);osc.start()}
    const buffer=a.createBuffer(1,2*a.sampleRate,a.sampleRate);
    const samples=buffer.getChannelData(0),rng=random(510);
    for(let i=0;i<samples.length;i++)samples[i]=rng()*2-1;
    const loop=(hz:number,bus:Bus)=>{
      const n=a.createBufferSource(),shape=a.createBiquadFilter(),out=gain(a);
      shape.type="bandpass";shape.frequency.value=hz;
      n.buffer=buffer;n.loop=true;n.connect(shape).connect(out).connect(this.buses[bus]);n.start();
      return out;
    };
    this.tyres=loop(1820,"engine");this.wind=loop(482,"ambience");
  }
  adjust(settings:Preferences){
    const now=this.audio.currentTime;
    for(const name of Object.keys(this.buses) as Bus[])follow(this.buses[name].gain,settings[name],now);
    follow(this.main.gain,this.suspended?0:settings.volume,now);
    if(this.station!==settings.station){this.station=settings.station;this.beat=0;this.next=now}
  }
  note(hz:number,duration:number,level:number,bus:Bus="ui",type:OscillatorType="sine",delay=0,bend=1){
    const a=this.audio;
    if(this.suspended||a.state==="closed"||this.notes.size>=(bus==="ui"?8:5))return;
    const source=a.createOscillator(),g=gain(a),t=a.currentTime+delay;
    source.type=type;source.frequency.value=hz;
    source.frequency.setValueAtTime(hz,t);source.frequency.exponentialRampToValueAtTime(hz*bend,t+duration);
    g.gain.setValueAtTime(0,t);g.gain.linearRampToValueAtTime(level,t+.009);
    g.gain.exponentialRampToValueAtTime(.0001,t+duration);
    const n={source,gain:g,bus};
    this.notes.add(n);
    source.onended=()=>{this.notes.delete(n);source.disconnect();g.disconnect()};
    source.connect(g).connect(this.buses[bus]);
    source.start(t);source.stop(t+duration+.01);
  }
  cue(cue:Cue,sim:Simulation){
    if(cue==="step"||cue==="water"){
      const foot=cue==="water"?385:sim.at.surface==="snow"?178:sim.at.surface==="grass"?94:151;
      this.note(foot,.094,.148,"ambience","triangle",0,.35);
    }else if(cue==="horn"){
      this.note(311,.48,.2,"ui","square");this.note(392,.51,.16,"ui","triangle");
    }else if(cue==="bell"){
      for(const delay of [0,.193]){this.note(1175,.61,.25,"ui","sine",delay);this.note(2388,.304,.092,"ui","sine",delay)}
    }else if(cue==="shutter"||cue==="click"){
      this.note(618,.045,.087,"ui","square",0,.3);if(cue==="shutter")this.note(214,.08,.13,"ui","square",.11,.41);
    }else if(cue==="brake"){
      this.note(860,.3,.08,"engine","sawtooth",0,.29);
    }else if(cue==="wave"||cue==="jump"){
      this.note(374,.24,.11,"ui","sine",0,1.9);
    }else {
      [587,740,880].forEach((f,i)=>this.note(f,.28,.21,"ui","sine",i*.073));
    }
  }
  update(sim:Simulation){
    const a=this.audio,now=a.currentTime;
    if(this.suspended||a.state!=="running"||now<this.tick)return;
    this.tick=now+.046;
    const at=sim.at,id=sim.ride?.service.line.model??at.ride,v=fleet[id],speed=Math.abs(at.speed);
    const family=v?.family??(id==="ferry"?"water":id==="funicular"?"rail":"");
    const electric=["sedan","cart","scooter","tram","funicular"].includes(id);
    const free=["","bike","board","bmx","cargo","kayak","sled","chair"].includes(id);
    const ratio=clamp(speed/(v?.max??13));
    const rpm=electric?88:family==="air"?47:family==="utility"?30:family==="wheels"?65:family==="water"?40:family==="snow"?57:39;
    const pitch=rpm*(1+ratio*2.8+(electric?0:Math.sin(now*11)*.022));
    follow(this.tone.frequency,pitch,now);follow(this.sub.frequency,pitch*(electric?2.01:.496),now);
    follow(this.filter.frequency,(electric?118:212)+ratio*403,now);
    follow(this.drive.gain,free?0:.069+.085*ratio,now);
    follow(this.tyres.gain,id?clamp(speed*.045)*(.042+sim.ground.wet*.092+Math.abs(at.slide)*.018):0,now);
    const coast=sim.region==="isles"||sim.region==="quay"||sim.region==="harbour"||family==="water";
    follow(this.wind.gain,.021+speed*.003+sim.intensity("rain")*.19+(coast?.088*(.77+.23*Math.sin(now*1.73)):0),now);
    follow(this.room.frequency,sim.ride||family==="street"||family==="utility"?1420:8900,now);
    const crossing=distance(at,{x:-12,z:286});
    if(sim.crossing&&crossing<24&&now>this.cross){this.cross=now+.41;this.note(1130,.063,.14*(1-crossing/24),"ambience","triangle")}
    if(coast&&sim.weather==="fog"&&now>this.ferry){
      this.ferry=now+11;
      const line=sim.services.find(l=>l.line.model==="ferry");
      if(line){
        const t=scheduled(line,sim.elapsed),d=distance(at,onLine(line,t.s,t.direction));
        this.note(146,2,.32*clamp(1-d/680),"ambience","triangle");
      }
    }
    const score=scores[this.station];
    const region=sim.atlas.regions.findIndex(r=>r.id===sim.region);
    if(this.area!==sim.region){
      this.area=sim.region;
      if(score.length)this.note(220*2**(region/12),.81,.163,"music","sine");
    }
    if(!score.length||now<this.next)return;
    this.next=now+[0,.228,.377,.289,.187,.246][this.station];
    const i=this.beat++%score.length,transpose=[0,2,5,7][region%4]??0;
    const note=220*2**((score[i]+transpose)/12);
    this.note(note,.53,.138,"music",i%2?"sine":"triangle");
    if(i%4===0)this.note(note/2,.84,.201,"music","sine");
    if(this.station===5&&i%3===0)this.note(note*.5,.62,.082,"music","triangle",.04);
    if(this.station===4&&sim.complete&&i%2===0)this.note(note*1.5,.44,.099,"music","sine",.09);
  }
  pause(){
    if(this.suspended||this.audio.state==="closed")return;
    this.suspended=true;this.main.gain.cancelScheduledValues(this.audio.currentTime);this.main.gain.value=0;
    for(const n of this.notes){n.source.stop();n.gain.disconnect()}
    this.notes.clear();
    void this.audio.suspend().catch(()=>{});
  }
  play(p:Preferences){
    this.suspended=false;this.adjust(p);
    void this.audio.resume().catch(()=>this.pause());
  }
  dispose(){this.pause();void this.audio.close().catch(()=>{})}
}

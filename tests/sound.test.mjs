import assert from "node:assert/strict";
import test from "node:test";
import {build} from "esbuild";
import {Car} from "../app/explore/_sound/car.ts";
import {props} from "../app/explore/_sound/cues.ts";
import {Drive} from "../app/explore/_sound/drive.ts";
import {footing} from "../app/explore/_sound/ear.ts";
import {cues,hear,stuff} from "../app/explore/_sound/events.ts";
import {parts,score,stings,tempo} from "../app/explore/_sound/groove.ts";
import {motors,passing} from "../app/explore/_sound/motors.ts";
import {Bank} from "../app/explore/_sound/bank.ts";
import {recipes,render} from "../app/explore/_sound/recipes.ts";
import {grounds} from "../app/explore/_sound/steps.ts";
import {needs,parts as phrase,sheet,songs} from "../app/explore/_sound/songs.ts";
import {cast,chant,tune,voice} from "../app/explore/_sound/talk.ts";
import {nearest,ring,round} from "../app/explore/_sound/tuning.ts";
import {bands,centroid,likeness,loudness} from "../tools/sound/analyse.ts";
import {Deaf,Hands} from "../tools/sound/deaf.ts";
import {arrange,mix as desk,rate as slow} from "../tools/sound/listen.ts";
import {carAt,steps,water} from "../tools/sound/published.ts";
import {idle} from "../city/game.ts";
import {cellSize,north,nx,nz,west} from "../city/land.ts";
import {plan,props as things} from "../city/plan.ts";
import {Pulse} from "../city/pulse.ts";
import {specs} from "../city/ride.ts";
import {Town} from "../city/town.ts";

const rate=48000,loops=/^(pass:|idle:)|^(surf|wash|wind|rustle|city|murmur|flutter|rain|roof|stands|whirr|rattle)$/;
// Sung phrases are long and all made the same way, so the slow checks hear one from each song.
const heard=Object.keys(recipes).filter((k,i,all)=>!k.startsWith("sing:")||k.split(":")[1]!==all[i-1].split(":")[1]);
const top=d=>d.reduce((m,v)=>Math.max(m,Math.abs(v)),0);
const run=(model,seconds,state)=>{
  const out=new Float32Array(rate*seconds);
  Object.assign(model,state);
  for(let i=0;i<out.length;i+=128)model.run(out.subarray(i,Math.min(i+128,out.length)));
  return out.slice(rate/2);
};
const apart=(data,target)=>{
  const got=bands(data,rate,target.at,target.width),weight=target.level.map(v=>10**(v/20)),total=weight.reduce((a,b)=>a+b);
  const shift=got.reduce((s,v,i)=>s+(v-target.level[i])*weight[i],0)/total;
  return Math.sqrt(got.reduce((s,v,i)=>s+(v-shift-target.level[i])**2,0)/got.length);
};
const shelf=new Map(),take=key=>{if(!shelf.has(key)){assert.ok(recipes[key],"nobody can draw "+key);shelf.set(key,render(key,0,32000,true)[0])}return shelf.get(key)};
// Lays sounds over each other the way the mixer does, before its limiter.
const mix=(layers,seconds)=>{
  const out=new Float32Array(Math.round(seconds*32000));
  for(const {key,level,rate=1,delay=0,hold=9} of layers){
    const src=take(key),from=Math.round(delay*32000);
    for(let i=0;i*rate<src.length-1&&from+i<out.length;i++){const p=i*rate,k=Math.floor(p),late=i/32000-hold;out[from+i]+=(src[k]+(src[k+1]-src[k])*(p-k))*level*(late>0?Math.exp(-late/.05):1)}
  }
  return out;
};

test("every sound is finite, unclipped and free of clicks at its edges",()=>{
  for(const key of heard)for(const side of [[0,rate],[1,32000]].flatMap(([take,rate])=>render(key,take,rate,true))){
    assert.ok(side.every(Number.isFinite),key+" has a broken sample");
    if(key.startsWith("hall:"))continue;
    const high=top(side);
    assert.ok(high>.0005&&high<1,key+" peaks at "+high);
    // A bowed note only ever comes back to where its loop begins.
    if(key.startsWith("bow:")){const from=Math.round(round*(side.length/(ring.bow*.72))),seam=Math.abs(side.at(-1)-side[from]);let step=0;for(let i=1;i<side.length;i++)step=Math.max(step,Math.abs(side[i]-side[i-1]));assert.ok(seam<=step*1.5&&Math.abs(side[0])<high*.03,key+" clicks where it loops");continue}
    if(loops.test(key)){
      let step=0;
      for(let i=1;i<side.length;i++)step=Math.max(step,Math.abs(side[i]-side[i-1]));
      assert.ok(Math.abs(side[0]-side.at(-1))<=step,key+" clicks where it loops");
    }else assert.ok(Math.abs(side[0])<high*.03&&Math.abs(side.at(-1))<high*.03,key+" starts or ends with a click");
  }
});
test("no two takes match, and the same take is always the same",()=>{
  for(const key of heard.filter(k=>!k.startsWith("hall:"))){
    const [a]=render(key,1,32000,true),[b]=render(key,2,32000,true);
    assert.deepEqual(a,render(key,1,32000,true)[0]);
    // One bar or string always gives nearly one wave. The player varies the rest.
    assert.ok(likeness(a,b,60)<(/^(steel|bass|tine|bar|pad|lead|brass|kit|keys|bow|sing):/.test(key)?.99999:.985),key+" repeats itself");
  }
});
test("tone follows published measurements",()=>{
  const near=(name,data,target,limit)=>{const off=apart(data,target);assert.ok(off<limit,name+" is "+off.toFixed(1)+" dB off")};
  near("harbour",render("wash",0,rate)[0],water,3.2);
  near("tyres",run(new Car(motors.hatch,rate),2.5,{speed:50/3.6}),carAt(50,"tyres"),1.5);
  near("car",run(new Car(motors.hatch,rate),2.5,{speed:50/3.6,rpm:2400,load:.35}),carAt(50),3);
  for(const name of ["pavement","wood","water"]){
    const [low,high]=steps.bright[name],takes=[0,1,2,3,4,5].map(i=>centroid(render("heel:"+name,i,rate)[0],rate)),mean=takes.reduce((a,b)=>a+b)/6;
    assert.ok(mean>low*.85&&mean<high*1.15,name+" averages "+Math.round(mean)+" Hz");
  }
});
const pitchOf=(d,rate,low,high)=>{
  let best=0,at=0;
  for(let lag=Math.floor(rate/high);lag<=rate/low;lag++){let s=0;for(let i=0;i<rate*.12;i++)s+=d[i+2000]*d[i+2000+lag];if(s>best){best=s;at=lag}}
  return rate/at;
};
test("instruments are in tune",()=>{
  for(const [key,hz] of [["bar:69",440],["steel:57",220],["bass:45",110],["brass:57",220],["tine:69",440],["lead:69",440]]){
    const got=pitchOf(render(key,0,rate)[0],rate,hz*.8,hz*1.25);
    assert.ok(Math.abs(12*Math.log2(got/hz))<.2,key+" sounds at "+got.toFixed(1)+" Hz");
  }
});
test("horns and crickets sit where they should",()=>{
  // European rules want most of a car horn's sound between 1800 and 3550 Hz.
  const [low,mid]=bands(render("honk:car",0,rate)[0],rate,[600,2528],1);
  assert.ok(mid>low,"car horn is dull");
  for(let take=0;take<3;take++){
    const d=render("cricket",take,rate)[0];let best=0,at=0;
    for(let hz=3000;hz<7000;hz*=1.002){let a=0,b=0;for(let i=0;i<d.length;i++){const w=2*Math.PI*hz*i/rate;a+=d[i]*Math.cos(w);b+=d[i]*Math.sin(w)}if(a*a+b*b>best){best=a*a+b*b;at=hz}}
    assert.ok(at>4500&&at<4900,"cricket at "+Math.round(at));
  }
});
test("a paved square sounds like paving underfoot",()=>{
  const {game}=new Town(plan([])),{zone}=game.plan,at={};for(let j=0;j<nz;j++)for(let i=0;i<nx;i++)if(zone[j*nx+i]===1){const x=west+(i+.5)*cellSize,z=north+(j+.5)*cellSize,on=footing(game,x,game.world.land(x,z),z);at[on]=(at[on]??0)+1}
  assert.ok(at.pavement>20&&!at.sand&&!at.grass,JSON.stringify(at));
});
const kinds=[["step"],["jump"],["jump","hatch"],["land"],["land","hatch"],["land","moto"],["splash"],["splash","launch"],["punch"],["swing"],["hit"],["crash","hatch"],["crash","bmx"],["crash","jetski"],["crash","plane"],["coin"],["door","hatch"],["door","bmx"],["door","launch"],["bail"],["chute"],["boost","comet"],["boost","moto"],["jump","moto"],["cheer"],["parcel"],["fail"],["win","m1"],["start"],["start","siren"],["start","firework"],["blast","board0"],["blast","safe"],["blast","sign"],["blast","duke"],...Object.keys(cues).map(k=>["cue",k]),["say","Moxie: Hi"],["rescue"],...Object.keys(specs).map(m=>["honk",m]),...Object.keys(things).map(k=>["break",k])];
test("everything that can happen makes a sound, and harder is louder",()=>{
  for(const [kind,what] of kinds)for(const seat of kind==="start"&&!what?["","hatch","plane"]:[""]){
    const [soft,hard]=[.15,1].map(force=>{
      const e={kind,x:0,y:0,z:0,force,what},{layers,sting,range,size}=hear(e,true,"sand",seat,()=>.5),out=mix(layers,1.8);
      assert.ok(layers.length&&size>0&&range>size,kind+" has nowhere to be");
      assert.ok(out.every(Number.isFinite)&&top(out)>.02,kind+" "+what+" is silent");
      // The limiter has a little to do on the worst wreck, never a lot.
      assert.ok(top(out)*.8<1.9,kind+" "+what+" peaks at "+top(out).toFixed(2));
      assert.ok(!sting||stings[sting]);
      return loudness(out,32000);
    });
    if(["crash","break","splash","punch","land","boost"].includes(kind))assert.ok(hard>soft+2,kind+" "+what+" is as loud soft as hard");
  }
  assert.deepEqual(Object.keys(stuff).sort(),Object.keys(things).sort());
  for(const ground of Object.keys(grounds))assert.ok(top(mix(hear({kind:"step",x:0,y:0,z:0,force:1},true,ground).layers,1))>.02);
});
test("the score holds together from a stroll to a chase, and gets louder, quicker and fuller on the way",()=>{
  let before=-99,few=0;
  for(const level of [0,.3,.6,1]){
    const tick=15/tempo(level),hits=[];
    for(let bar=0;bar<8;bar++)for(let i=0;i<16;i++)for(const h of score(bar,i,level))hits.push({...h,delay:(bar*16+i)*tick+h.late});
    const out=mix(hits,128*tick),loud=loudness(out,32000);
    assert.ok(top(out)<1.7,level+" peaks at "+top(out).toFixed(2));assert.ok(loud>before+1,level+" averages "+loud.toFixed(1)+" after "+before.toFixed(1));
    assert.ok(hits.length>few,level+" adds nothing");before=loud;few=hits.length;
  }
  assert.ok(tempo(1)>tempo(0)*1.2);for(const [key] of parts())take(key);
  for(const {score:notes} of Object.values(stings))for(const [,kind,note] of notes)take(kind==="kit"?"kit:"+note:nearest(kind,note).key);
});
test("the score rises within a second or so of a fast ride and settles over several on a calm walk",()=>{
  const city=plan([]),town=new Town(city),g=town.game,pulse=new Pulse(),c=g.vehicle("comet");town.step(1/60,idle);
  const play=(seconds,cmd)=>{for(let i=0;i<seconds*60;i++){g.events.length=0;town.step(1/60,{...idle,...cmd});pulse.step(1/60,town.signs)}return pulse.level};
  g.put(c,28,-440,0,1.2);g.enter(c);const still=play(1,{}),quick=play(6,{y:1,sprint:true}),top=pulse.level;assert.ok(quick>still+.3,still+" then "+quick);
  const p=new Pulse(),all={speed:1,chase:1,time:1,danger:1};p.step(1,all);assert.ok(p.level>.8,"slow to build: "+p.level);
  g.put(c,28,-440,0,1.2);g.leave(true);const soon=play(.8,{y:1,view:0});assert.ok(soon>top*.55,"dropped at once: "+soon);assert.ok(play(12,{y:1,view:0})<.12,"never settled: "+pulse.level);
});
test("the opening chase is never scored like a stroll",()=>{
  const town=new Town(plan([])),g=town.game,pulse=new Pulse(),c=g.vehicle("comet");town.step(1/60,idle);g.put(c,28,-440,0,1.2);g.enter(c);for(const c of town.missions.tail(1))g.put(c,28,-455,0,1.2);
  let low=1;for(let i=0;i<60*8;i++){g.events.length=0;town.step(1/60,{...idle,y:1});pulse.step(1/60,town.signs);if(i>90)low=Math.min(low,pulse.level)}assert.ok(low>.45,"fell to "+low.toFixed(2));
});
test("people sound like themselves and stop talking",()=>{
  for(const text of ["Hey! The parcel's here!","Which way to the pier?","Hey","I've held this since Monday, and I will hold it."]){
    const beats=tune(text);
    assert.ok(beats.length>=2&&beats.length<=8&&beats.at(-1).at<1.4,text);
    assert.ok(beats.every((b,i)=>!i||b.at>beats[i-1].at));
  }
  assert.equal(tune("...").length,0);assert.equal(tune("(leans on nothing)").length,0);
  assert.deepEqual(voice("Ruth"),voice("Ruth"));
  assert.ok(new Set(["Ruth","Omar","Pip","Lola","Gus","Bea"].map(n=>voice(n).join())).size>3);
  assert.ok(recipes["say:"+voice("Duke")[0]]);
});
test("props of the race and the desk all exist",()=>{
  for(const key of [...props,"shift","pop","boost","crash:car","pass:racer","wind"])assert.ok(recipes[key],key);
  for(const id of Object.keys(passing))assert.ok(motors[id],id);
  for(const id of Object.keys(specs))assert.ok(motors[id],id+" has no engine");
});
test("engines start, pull through every gear and settle",()=>{
  for(const [id,s] of Object.entries(specs)){
    const m=motors[id],d=new Drive(m,{max:s.top*s.boost,power:s.accel});let v=0,high=0;
    for(let i=0;i<40;i++)d.step(.02,0,true);
    assert.ok(!m.fire.length||d.rpm>m.idle*.6,id+" never caught");
    for(let i=0;i<900;i++){v=Math.min(s.top*s.boost,v+s.accel*(1-(v/(s.top*s.boost))**2*.86)*.02);d.step(.02,v,true);high=Math.max(high,d.rpm)}
    if(m.gears.length>1)assert.equal(d.gear,m.gears.length-1,id+" stops in gear "+d.gear);
    assert.ok(high<=m.top*1.001,id+" over-revs");
    for(let i=0;i<300;i++){v=Math.max(0,v-.6);d.step(.02,v,true)}
    if(m.fire.length)assert.ok(Math.abs(d.rpm-m.idle)<m.idle*.2,id+" idles at "+d.rpm);
    for(let i=0;i<200;i++)d.step(.02,0,false);
    assert.equal(d.rpm,0);
  }
});
test("the live engine stays inside its headroom",()=>{
  for(const id of Object.keys(specs)){
    const m=motors[id];
    for(const [rpm,load,speed,slip] of [[m.idle,.07,0,0],[m.top,1,24,1],[(m.idle+m.top)/2,.5,18,0]])for(const surface of rpm===m.top?["asphalt","sand","wood","water"]:["asphalt"]){
      const d=run(new Car(m,rate),1,{rpm:m.fire.length?rpm:0,load,speed,slip,work:load,surface}),high=top(d);
      assert.ok(d.every(Number.isFinite)&&high<2,id+" on "+surface+" peaks at "+high);
      if(speed||m.fire.length)assert.ok(loudness(d,rate)>-60&&loudness(d,rate)<-10,id+" on "+surface+" is "+loudness(d,rate));
    }
  }
});
test("the two scripts are small and keep inside the site's rules",async()=>{
  for(const name of ["worker","live"]){
    const out=await build({entryPoints:["app/explore/_sound/"+name+".ts"],bundle:true,minify:true,write:false,format:"esm",target:"es2022"}),{text}=out.outputFiles[0];
    assert.ok(text.length<(name==="worker"?108100:64000),name+" is "+text.length);
    assert.doesNotMatch(text,/\beval\(|new Function|blob:|importScripts|https?:/);
  }
});

const every=Object.entries(songs).flatMap(([name,s])=>Object.keys(s.parts).map(part=>[name,part]));
test("songs are written down properly: full bars, notes that fit their chords, and a hand that hardly moves",()=>{
  for(const [name,part] of every){
    const s=sheet(name,part),at=name+" "+part;assert.ok(s.bars===s.chords.length||s.bars%s.chords.length===0,at);let fit=0,all=0;
    s.chords.forEach((c,i)=>{const next=s.chords[i+1];if(next)assert.ok(c.held.reduce((n,v,k)=>n+Math.abs(v-next.held[k]),0)<=18,at+" leaps from "+c.name+" to "+next.name)});
    for(const t of s.tracks){
      for(const row of [...t.grid??[],...t.end?[t.end]:[]])assert.ok([1,8,16].includes(row.length),at+" "+t.on+" has a bar of "+row.length);
      t.lines?.forEach((bar,b)=>{
        const written=t.t.split("|")[b].match(/:\d+/g).reduce((n,v)=>n+ +v.slice(1),0);assert.equal(written,16,at+" "+t.on+" bar "+b);
        for(const o of bar)if(o.at%8===0||o.long>=6){
          // A seventh or a ninth is colour. A note pressing on a chord tone from just above is a mistake.
          const {tones,name:on}=s.chords[b%s.chords.length],p=(o.note+(t.up??0))%12;all++;if(tones.includes(p))fit++;else assert.ok(!tones.includes((p+11)%12),at+" bar "+b+" rubs against "+on);
        }
      });
    }
    assert.ok(all<3||fit/all>=.5,at+" sings against its chords: "+fit+" of "+all);
  }
});
const level=sides=>{let e=0,m=0,d=0;const [l,r]=sides;for(let i=0;i<l.length;i++){e+=(l[i]**2+r[i]**2)/2;m+=((l[i]+r[i])/2)**2;d+=((l[i]-r[i])/2)**2}return {db:10*Math.log10(e/l.length+1e-12),wide:d/(m+d),peak:Math.max(top(l),top(r))}};
test("a chorus is louder and wider than its verse, nothing clips, and a pit stop is nearly silent",()=>{
  for(const name of Object.keys(songs)){
    const part=(p,lift=0)=>{const {hits,seconds,tick}=arrange(name,[[p,p==="chorus"?.85:.5,lift,2]]);return level(desk(hits,seconds-1.5,{beat:tick,room:false}))},verse=part("verse"),chorus=part("chorus");
    assert.ok(chorus.db>verse.db+3,name+" lifts by "+(chorus.db-verse.db).toFixed(1)+" dB");assert.ok(chorus.wide>verse.wide,name+" is "+chorus.wide.toFixed(3)+" wide after "+verse.wide.toFixed(3));
    // Music plays at .42 of this at full volume, and the limiter waits at .8.
    assert.ok(chorus.peak<1.9,name+" peaks at "+chorus.peak.toFixed(2));
    if(songs[name].parts.hush){const pit=part("hush"),after=part("chorus",2);assert.ok(pit.db<chorus.db-15,name+" stops at "+pit.db.toFixed(1));assert.ok(after.db>chorus.db,name+" comes back smaller")}
  }
});
test("every beat a song plays is on the grid",()=>{
  const {hits,tick}=arrange("take",[["chorus",.85,0,2]]),kicks=hits.filter(h=>h.key==="kit:kick").map(h=>({...h,at:h.at+.05})),out=desk(kicks,32*tick+.1,{room:false})[0];
  // Heard, not read: where the energy jumps is where a step is.
  const n=64,power=Array.from({length:Math.floor(out.length/n)},(_,i)=>{let e=0;for(let k=0;k<n;k++)e+=out[i*n+k]**2;return e/n}),starts=power.flatMap((v,i)=>v>.004&&Math.max(...power.slice(Math.max(0,i-20),i),0)<v*.12?[i*n/slow]:[]);
  assert.ok(starts.length>=8,starts.length+" kicks heard");for(const t of starts){const off=(t-.05)/tick;assert.ok(Math.abs(off-Math.round(off))*tick<.012,"a kick at "+t.toFixed(3)+" is "+((off-Math.round(off))*tick*1000).toFixed(0)+" ms off")}
});
test("on a phone any song, the whole coast, the weather and the rivals fit in memory together",()=>{
  const pace=k=>Bank.prototype.pace.call({audio:{sampleRate:48000},small:true,rate:32000},k),seen=new Map();
  // One breath is drawn for real and the others are measured from their length.
  const long=k=>Math.round((phrase(k).seconds+.4)*pace(k)),one="sing:take:chorus:0",[voice,...more]=render(one,0,pace(one),true);assert.ok(!more.length&&voice.length===long(one));
  const size=(k,n=1)=>{if(!seen.has(k)){const d=k.startsWith("sing:")?[{length:long(k)}]:render(k,0,pace(k),true);seen.set(k,d.length*d[0].length*4/2**20)}return n*seen.get(k)};
  const beds=["surf","wash","wind","rustle","city","murmur","flutter","rain","roof","stands","whirr","rattle"].reduce((n,k)=>n+size(k),0),rivals=2*Math.max(...Object.keys(passing).map(k=>size("pass:"+k)+size("idle:"+k)));
  for(const name of Object.keys(songs))for(const lift of [0,2,3]){const song=needs(name,lift).reduce((n,[k])=>n+size(k,/^kit:(?!riser|swell|boom)/.test(k)?2:1),0);assert.ok(song+beds+rivals<=22,name+" "+song.toFixed(1)+" + beds "+beds.toFixed(1)+" + rivals "+rivals.toFixed(1)+" MB")}
});
test("a line without a recording is mumbled in time with its words",()=>{
  for(const [who,name] of [["khan","Khan"],["nana","Nana Bolt"],["ferro","Cap Ferro"],["gupta","Mrs. Gupta"],["zip","Zip"],["moxie","Moxie"],["","Ruth"]]){
    const [kind]=cast(who,name);assert.ok(recipes["say:"+kind],kind);
    for(const text of ["Drive.","They haven't called action.","I found this on the ground. I need whichever one of your vehicles it fell off to come forward.","What do you see?","..."]){
      const seconds=Math.min(6,Math.max(1.5,.9+text.length*.052)),beats=chant(text,seconds,kind),words=text.match(/[a-z']+/gi)?.length??0;
      assert.ok(beats.length>=Math.min(words,2)&&beats.length<=seconds*9,who+" "+text+" has "+beats.length);assert.ok(beats.every((b,i)=>b.at<seconds&&(!i||b.at>beats[i-1].at)),text);
    }
  }
  const count=k=>chant("The whole city thinks it is the new movie.",3.2,k,()=>.5).at(-1).at;assert.ok(count("khan")>count("nana")*1.15,"Khan is in no hurry");
});
// The whole mixer on a sound card nobody hears: songs change on the bar, lines stop when they are skipped, and strange names do nothing.
const booth=async(small,work)=>{
  const was=["AudioContext","Worker","fetch"].map(k=>[k,globalThis[k]]),name=c=>c.repeat(40);
  Object.assign(globalThis,{AudioContext:Deaf,Worker:Hands,fetch:async()=>({ok:true,json:async()=>({format:2,revision:"",models:"",sound:{render:name("a")+".js",live:name("b")+".js"},licences:"",voices:{said:[name("c")+".mp3",2]}}),arrayBuffer:async()=>new ArrayBuffer(2000)})});
  try{
    const {Sound}=await import("../app/explore/_city/sound.ts"),card=new Deaf(),sound=new Sound(small,card),town=new Town(plan([])),g=town.game;town.menu=undefined;sound.start();for(let i=0;i<50&&!sound.mix;i++)await new Promise(r=>setTimeout(r,4));assert.ok(sound.mix,"never started");
    // The guards in the game would hide a mistake. Here it is one.
    for(const [o,k] of [[sound.mix.groove,"update"],[sound.mix.foley,"update"],[sound.mix.beach,"update"],[sound.mix.traffic,"update"],[sound.mix.rider,"update"],[sound.mix.booth,"update"],[sound,"stakes"],[sound,"put"],[sound,"room"]]){const f=o[k];o[k]=function(...a){try{return f.apply(this,a)}catch(e){broken??=e;throw e}}}
    // `card.slip` lets the clock run on between a cue and the frame it belongs to, as it does in a browser.
    let broken;const run=async(seconds,each)=>{for(let i=0;i<seconds*60;i++){card.currentTime+=1/60;g.events.length=0;town.step(1/60,idle);each?.();for(const e of g.events)sound.play(e,g);card.currentTime+=card.slip??0;const h=g.hero;sound.update(town,{x:h.x,y:h.y+3,z:h.z-6,yaw:0},20,1/60);if(i%4===0)await new Promise(r=>setImmediate(r))}if(broken)throw broken};
    await work({sound,town,g,card,run,groove:sound.mix.groove});sound.dispose();
  }finally{for(const [k,v] of was)globalThis[k]=v}
};
test("a horn is heard across the bay, a runaway cart down the street, and nothing rolls in the sea",()=>booth(true,async({sound,g,run})=>{
  const h=g.hero,spot=away=>({x:h.x+away,y:h.y,z:h.z}),horn=away=>{let level=0;const put=sound.put;sound.put=function(sort,...rest){const p=this.ear.place(rest[0],sort.size,sort.range);level=p.level;return put.call(this,sort,...rest)};sound.play({kind:"cue",...spot(away),force:1,what:"ferry"},g);sound.put=put;return level};
  await run(1);const far=horn(700);await run(1);const near=horn(20);assert.ok(far>.1&&far<near*.4,far+" of "+near);
  const {foley}=sound.mix,cart={...spot(118),yaw:0,t:0,on:true,born:0},roll=async v=>{foley.shake=0;await run(1.5,()=>{cart.z+=v/60});return foley.shake*(foley.wheel?.level??0)};
  g.sets.set("cart",cart);assert.equal(await roll(0),0);assert.ok(await roll(4)>.1,"rolls in silence");cart.y=-.2;assert.equal(await roll(4),0);
}));
test("the ferry has an engine, a loose plate, and a place in the bay",()=>booth(true,async({sound,g,run})=>{
  const {traffic}=sound.mix,h=g.hero,on=()=>traffic.lanes.find(l=>l.who==="ferry");await run(1);assert.ok(!on());
  const f={x:h.x+20,y:0,z:h.z,yaw:0,t:0,on:true,born:0};g.sets.set("ferry",f);await run(4,()=>{f.z+=2.7/60});assert.ok(on(),"nobody hears her");assert.ok(Math.abs(traffic.hull.v-2.7)<.2,"makes "+traffic.hull.v);const [roll,idle]=on().parts;assert.ok(roll.gain.gain.value>.8&&idle.gain.gain.value<.4);
  await run(3);assert.ok(on().parts[0].gain.gain.value<.1&&on().parts[1].gain.gain.value>.8,"does not idle");f.x+=300;await run(2);assert.ok(!on(),"heard from the other side of the bay");
}));
test("one cue is one cue, however many frames ask for it",()=>booth(false,async({sound,town,g,card,run})=>{
  await run(1);const h=g.hero,cue=()=>sound.play({kind:"cue",x:h.x,y:h.y,z:h.z,force:1,what:"stamp"},g),count=()=>card.played.filter(p=>p.buffer.key==="stamp").length;
  cue();await run(.3);const one=count();assert.ok(one);await run(1.3,cue);await run(.3);assert.equal(count(),2*one);void town;
}));
test("with the music off there is no band, only a soft note",()=>booth(false,async({sound,town,card,run,groove})=>{
  sound.set({sound:2,music:0});await run(1);
  for(const name of ["win","fail","parcel","start","step","title"]){const from=card.played.length;groove.sting(name,true);await run(1.5);const heard=card.played.slice(from).filter(p=>/^(brass|bass|lead|pad|tine|kit):/.test(p.buffer.key));assert.ok(heard.length===(name==="title"?0:1)&&heard.every(p=>p.buffer.key.startsWith("tine")),name+" plays "+heard.map(p=>p.buffer.key))}
  void town;
}));
test("the city makes room for whoever is speaking, and comes back when he is done",()=>booth(false,async({sound,town,g,card,run})=>{
  await run(1);const {stage}=sound.mix,{missions}=town,from=card.played.length;missions.line={who:"khan",name:"Khan",text:"Nobody was hurt.",until:g.time+3};await run(1);
  assert.ok(stage.under.world.gain.value<1,"the street talks over him");assert.ok(card.played.slice(from).filter(p=>p.buffer.key.startsWith("say:")).length>=2);
  missions.line=undefined;await run(1);assert.equal(stage.under.world.gain.value,1);
}));
test("cues are heard, sets make their own noise, and an unknown name is silent",()=>booth(true,async({sound,town,g,run})=>{
  await run(1);const {bank}=sound.mix,h=g.hero,cue=what=>sound.play({kind:"cue",x:h.x,y:h.y,z:h.z,force:1,what},g);
  for(const name of ["nonsense","constructor","","music:nothing",undefined]){assert.deepEqual(hear({kind:"cue",x:0,y:0,z:0,force:1,what:name},true,"sand").layers,[]);cue(name)}
  for(const name of Object.keys(cues))cue(name);await run(.5);
  Object.assign(town.sky.air,{rain:1,wet:1});for(const [k,x] of [["grid",20],["dish",5],["carts",3],["light0",6]])g.sets.set(k,{x:h.x+x,y:h.y,z:h.z,yaw:0,t:0,on:true,born:0});
  await run(7,()=>{g.sets.get("carts").x+=.02});for(const k of ["rain","stands","whirr","rattle","thunder"])assert.ok(bank.shelves.get(k)?.takes.length,k+" never came");
}));
test("without a sound card, or with a sleeping one, nothing happens and nothing breaks",async()=>{
  const {Sound}=await import("../app/explore/_city/sound.ts"),was=globalThis.AudioContext,town=new Town(plan([])),h=town.game.hero,e={kind:"cue",x:0,y:0,z:0,force:1,what:"slate"};
  const all=s=>{s.start();s.play(e,town.game);s.update(town,{x:h.x,y:h.y,z:h.z,yaw:0},12,1/60);s.hit();s.cue("open");s.set({sound:1,music:1});s.pause(true);s.pause(false);s.dispose()};
  delete globalThis.AudioContext;all(new Sound(false));globalThis.AudioContext=class{constructor(){throw new Error("blocked")}};all(new Sound(true));if(was)globalThis.AudioContext=was;else delete globalThis.AudioContext;
  await booth(true,async({sound,card})=>{card.state="suspended";const n=card.played.length;for(let i=0;i<30;i++){card.currentTime+=1/60;sound.play(e,town.game);sound.update(town,{x:h.x,y:h.y,z:h.z,yaw:0},12,1/60)}assert.equal(card.played.length,n)});
});

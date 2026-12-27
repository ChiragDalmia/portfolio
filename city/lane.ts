import { alley,back,ball,frames,line,pin,pocket,rack,swing,wide,type Frame,type Phase,type Pin } from "./bowl.ts";
import type { Command } from "./game.ts";
import { cash } from "./menu.ts";
import { clamp,random } from "./spatial.ts";

export const how="{aim} to aim. Hold {act} for power, let go to throw.";
// A strike borrows the next two balls and a spare the next one. The last frame throws them itself.
export function tally(all:number[][]):Frame[]{
  const flat=all.flatMap((f,i)=>f.map(n=>({n,i})));let sum=0,at=0,open=true;
  return Array.from({length:frames},(_,i)=>{
    const rolls=all[i]??[],first=at;at+=rolls.length;if(!open||!rolls.length)return {rolls};
    const next=flat.slice(first).map(r=>r.n),strike=next[0]===10,spare=!strike&&next.length>1&&next[0]+next[1]===10,need=strike||spare?3:2;
    if(next.length<need){open=false;return {rolls}}
    sum+=next.slice(0,need).reduce((a,b)=>a+b,0);return {rolls,total:sum};
  });
}
// Whether a frame has had all the balls it is due.
export const closed=(rolls:number[],last:boolean)=>last?rolls.length===3||rolls.length===2&&rolls[0]+rolls[1]<10:rolls.length===2||rolls[0]===10;
export class Bowl {
  phase:Phase="aim";aim=0;power=0;rise=1;time=0;pins=rack();x=0;z=0;vx=0;vz=0;gutter=false;rolls:number[][]=[[]];hits:number[]=[];note="";still=0;hand=2;rng;armed=false;
  constructor(seed=1){this.rng=random(seed)}
  get frame(){return this.rolls.length-1}
  get card(){return tally(this.rolls)}
  // A duel can be over before the last frame is full, and what is on the board counts.
  get score(){return this.card.reduce((n,f)=>f.total??n,0)}
  // What is on the board already, before a strike has been paid for.
  get live(){const l=this.rolls.flat();let at=0,n=0;for(const [i,r] of this.rolls.entries()){const own=r.reduce((a,b)=>a+b,0);n+=own;if(i<frames-1&&own===10)n+=r.length===1?(l[at+1]??0)+(l[at+2]??0):l[at+2]??0;at+=r.length}return n}
  get standing(){return this.pins.filter(p=>!p.down).length}
  // His arm: 2 holds the ball before him, under 0 is behind him, and over 1 is past the line with an empty hand.
  get arm(){const {phase:p,time:t,power:w}=this;return p==="aim"?2:p==="power"?-.15-w:t<.5&&p==="roll"?Math.min(1.1,-.15-w+(1.25+w)*t/.3):undefined}
  step(dt:number,cmd:Pick<Command,"x"|"act">){
    this.time+=dt;this.hits.length=0;const {arm}=this;if(arm!==undefined)this.hand+=(arm-this.hand)*Math.min(1,dt*(this.phase==="roll"?40:12));
    if(this.phase==="aim"){
      this.aim=clamp(this.aim+cmd.x*dt*.026,-.031,.031);if(!cmd.act)this.armed=true;else if(this.armed){this.phase="power";this.power=0;this.rise=1}
    }else if(this.phase==="power"){
      this.aim=clamp(this.aim+cmd.x*dt*.012,-.031,.031);this.power+=this.rise*dt*1.15;if(this.power>=1){this.power=1;this.rise=-1}if(this.power<=0&&this.rise<0){this.power=0;this.rise=1}
      if(!cmd.act)this.throw(this.aim,this.power);
    }else if(this.phase==="settle"||this.time>swing)for(let i=0;i<8;i++)this.move(dt/8);
    if(this.phase==="settle"&&(this.still+=dt)>1.5)this.count();
  }
  // Too soft and it wanders. Too hard and it wanders further.
  throw(aim:number,power:number){
    const v=3.4+power*8.1,off=(this.rng()-.5)*(.002+.15*Math.max(0,.45-power)+.16*Math.max(0,power-.86));
    this.phase="roll";this.power=power;this.x=0;this.z=0;this.vx=Math.sin(aim+off)*v;this.vz=Math.cos(aim+off)*v;this.gutter=false;this.still=0;this.time=0;
  }
  move(dt:number){
    if(this.z<back+2){
      this.x+=this.vx*dt;this.z+=this.vz*dt;const k=Math.exp(-.06*dt);this.vx*=k;this.vz*=k;if(this.vz<1)this.vz+=(1-this.vz)*Math.min(1,dt*4);
      if(!this.gutter&&Math.abs(this.x)>wide&&this.z<back+pocket*3){this.gutter=true;this.vx=0;this.x=Math.sign(this.x)*(wide+ball.r)}
    }else this.vx=this.vz=0;
    if(!this.gutter)for(const p of this.pins)if(!p.out)this.touch(p,this,ball.r+pin.r,ball.m,dt);
    for(const p of this.pins){
      if(!p.down||p.out)continue;p.tilt=Math.min(Math.PI/2,p.tilt+dt*(4.6+p.tilt*10));
      const k=Math.exp(-1.9*dt);p.vx*=k;p.vz*=k;p.x+=p.vx*dt;p.z+=p.vz*dt;
      // Walls either side of the pit send them back across the lane.
      if(Math.abs(p.x)>wide+.17){p.x=Math.sign(p.x)*(wide+.17);p.vx*=-.55}if(p.z>back+1.5){p.z=back+1.5;p.vz*=-.2}
      // A falling pin reaches as far as it is tall.
      const reach=Math.sin(p.tilt)*pin.h*.95,tip={x:p.x+Math.sin(p.dir)*reach,z:p.z+Math.cos(p.dir)*reach,vx:p.vx,vz:p.vz};
      for(const q of this.pins)if(q!==p&&!q.down){this.touch(q,p,pin.r*2,1,dt);if(!q.down&&p.tilt<1.55)this.touch(q,tip,pin.r*2.2,1.1,dt)}
    }
    if(this.phase==="roll"&&(this.z>back+1.7||this.time>9||this.vz<.2)){this.phase="settle";this.still=0}
  }
  // Something with a speed meets a pin.
  touch(p:Pin,o:{x:number;z:number;vx:number;vz:number},r:number,m:number,dt:number){
    const dx=p.x-o.x,dz=p.z-o.z,d=Math.hypot(dx,dz);if(d>=r||d<1e-6)return;
    const nx=dx/d,nz=dz/d,into=(o.vx-p.vx)*nx+(o.vz-p.vz)*nz;if(into<=.08)return;
    const j=into*1.7*m/(m+1);p.vx+=nx*j;p.vz+=nz*j;o.vx-=nx*j/m;o.vz-=nz*j/m;
    if(!p.down&&j>.3){p.down=true;p.dir=Math.atan2(p.vx,p.vz);this.hits.push(clamp(j/7));this.still=Math.min(this.still,.7)}
    void dt;
  }
  count(){
    const now=this.rolls[this.frame],before=now.length&&this.pins.some(p=>p.out)?this.pins.filter(p=>p.out).length:0,fell=this.pins.filter(p=>p.down).length-before;now.push(fell);
    const last=this.frame===frames-1,all=this.pins.every(p=>p.down);
    this.note=all?before?"SPARE":"STRIKE":this.gutter&&!fell?"GUTTER":String(fell);
    if(closed(now,last)){if(last){this.phase="over";return}this.rolls.push([]);this.pins=rack()}
    else if(all)this.pins=rack();else for(const p of this.pins)if(p.down)p.out=true;
    this.ready();
  }
  ready(){this.phase="aim";this.armed=false;this.x=this.z=this.vx=this.vz=this.power=this.time=0}
}
alley.open=t=>{t.bowl=new Bowl(t.game.tick);t.tell(how,9)};
alley.play=(t,dt,cmd)=>{
  // Nobody strolls across the lane while somebody bowls on it.
  for(const a of t.game.actors)if(Math.abs(a.x-line.x)<3.4&&a.z<line.z+7&&a.z>line.z-back-9){a.goal=undefined;a.x+=(a.x<line.x?-1:1)*dt*5}
  const b=t.bowl!,g=t.game,h=g.hero,was=b.phase,frame=b.frame,rolls=b.rolls[frame].length,out=cmd.jump&&!t.held;t.held=cmd.jump;if(out){t.bowl=h.clip=undefined;t.show();t.note=undefined;return}
  b.step(dt,cmd);if(was==="power"&&b.phase==="roll"){g.emit("swing",h,.8);t.note=undefined}h.clip=b.arm===undefined?undefined:"bowl";for(const f of b.hits)g.emit("break",{x:line.x+b.x,y:h.y+.5,z:line.z-b.z},f,"pin");
  if(b.rolls[frame].length>rolls){g.emit(b.note==="GUTTER"?"shut":"coin",h,.4);if(b.note==="STRIKE"||b.note==="SPARE"){g.emit("cheer",h,1);g.crowd.witness("cheer",h.x,h.z,40,3)}if(b.phase!=="over")t.tell(b.note==="STRIKE"?"Strike!":b.note==="SPARE"?"Spare!":b.note==="GUTTER"?"Gutter. It happens.":b.note==="0"?"Not one. Rude.":b.note+(b.note==="1"?" pin down.":" pins down."))}
  t.show();
  if(b.phase==="over"&&was!=="over"){
    const n=b.score,old=t.games.best.bowl??0,top=n>old;t.games.record("bowl",n);const won=Math.round(n*.6+(top?20+(n-old)*1.5:0));g.cash+=won;g.emit(top?"win":"coin",h,.8,"bowl");
    t.open({title:n+" points",text:top?"A new best. The lane pays "+cash(won)+".":"Your best is "+Math.max(old,n)+". The lane pays "+cash(won)+".",rows:[{text:"Play again",act:()=>{t.close();t.lane()}},{text:"Leave the lane",act:()=>{t.close();t.bowl=undefined;t.show()}}]});
  }
};

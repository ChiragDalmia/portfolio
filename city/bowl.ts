import type { Command } from "./game.ts";
import { clamp,random } from "./spatial.ts";

// Five frames, two throws each. The ball hits pins, and pins hit pins. A little off the middle is where the strikes are.
export const line={x:96,z:-436},back=17,pocket=1.2,ball={r:.46,m:4.6},pin={r:.25,h:1.5},frames=5,wide=2.1;
export const how="Left and right to aim. Hold {act} for power, let go to throw.";
export type Pin={x:number;z:number;x0:number;z0:number;vx:number;vz:number;tilt:number;dir:number;down:boolean;out:boolean};
export type Phase="aim"|"power"|"roll"|"settle"|"over";
export type Frame={rolls:number[];total?:number};
const rack=():Pin[]=>[0,1,2,3].flatMap(r=>Array.from({length:r+1},(_,k)=>{const x=(k-r/2)*pocket,z=back+r*pocket*.866;return {x,z,x0:x,z0:z,vx:0,vz:0,tilt:0,dir:0,down:false,out:false}}));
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
// Somebody to beat. He has one ball a frame, and knows how many he will knock down before he throws it. Level with him is enough.
export type Foe={name:string;plan:number[];rolls:number[]};
// Where to send a ball, and how hard, for that many pins out of ten.
export const aims:Record<number,[number,number]>={0:[.124,.45],1:[.104,.5],3:[.085,.7],4:[-.096,.9],5:[.052,.6],6:[-.052,.9],7:[.06,.7],8:[-.022,.8],9:[.006,.7],10:[.03,.9]};
export const single=(l:number[])=>l.reduce((n,p,i)=>n+p+(p===10?(l[i+1]??0)+(l[i+2]??0):0),0);
export class Bowl {
  phase:Phase="aim";aim=0;power=0;rise=1;time=0;pins=rack();x=0;z=0;vx=0;vz=0;gutter=false;rolls:number[][]=[[]];hits:number[]=[];note="";still=0;rng;armed=false;foe?:Foe;theirs=false;wait=0;
  constructor(seed=1){this.rng=random(seed)}
  get frame(){return this.rolls.length-1}
  get card(){return tally(this.rolls)}
  // A duel can be over before the last frame is full, and what is on the board counts.
  get score(){return this.foe?this.live:this.card.reduce((n,f)=>f.total??n,0)}
  // What is on the board already, before a strike has been paid for.
  get live(){const l=this.rolls.flat();let at=0,n=0;for(const [i,r] of this.rolls.entries()){const own=r.reduce((a,b)=>a+b,0);n+=own;if(i<frames-1&&own===10)n+=r.length===1?(l[at+1]??0)+(l[at+2]??0):l[at+2]??0;at+=r.length}return n}
  get standing(){return this.pins.filter(p=>!p.down).length}
  // A duel. He goes first, so the last ball is always yours.
  against(name:string,plan:number[]){this.foe={name,plan,rolls:[]};this.hand()}
  get his(){return single(this.foe?.rolls??[])}
  hand(){this.theirs=true;this.wait=1.15;this.phase="settle";this.x=this.z=this.vx=this.vz=this.still=0}
  step(dt:number,cmd:Pick<Command,"x"|"act">){
    this.time+=dt;this.hits.length=0;
    if(this.theirs&&this.wait>0){if((this.wait-=dt)<=0){const {plan,rolls}=this.foe!,rng=this.rng;this.rng=()=>.5;this.throw(...aims[plan[rolls.length]]);this.rng=rng}return}
    if(this.phase==="aim"){
      this.aim=clamp(this.aim+cmd.x*dt*.11,-.13,.13);if(!cmd.act)this.armed=true;else if(this.armed){this.phase="power";this.power=0;this.rise=1}
    }else if(this.phase==="power"){
      this.aim=clamp(this.aim+cmd.x*dt*.05,-.13,.13);this.power+=this.rise*dt*1.15;if(this.power>=1){this.power=1;this.rise=-1}if(this.power<=0&&this.rise<0){this.power=0;this.rise=1}
      if(!cmd.act)this.throw(this.aim,this.power);
    }else if(this.phase==="roll"||this.phase==="settle")for(let i=0;i<4;i++)this.move(dt/4);
    if(this.phase==="settle"&&(this.still+=dt)>(this.theirs?.75:this.foe?1.05:1.5))this.count();
  }
  // Too soft and it wanders. Too hard and it wanders further.
  throw(aim:number,power:number){
    const v=8+power*15,off=(this.rng()-.5)*(power>.93?.05:power<.25?.03:.008);
    this.phase="roll";this.power=power;this.x=0;this.z=0;this.vx=Math.sin(aim+off)*v;this.vz=Math.cos(aim+off)*v;this.gutter=false;this.still=0;this.time=0;
  }
  move(dt:number){
    if(this.z<back+8){
      this.x+=this.vx*dt;this.z+=this.vz*dt;const k=Math.exp(-.06*dt);this.vx*=k;this.vz*=k;
      if(!this.gutter&&Math.abs(this.x)>wide&&this.z<back+pocket*3){this.gutter=true;this.vx=0;this.x=Math.sign(this.x)*(wide+ball.r)}
    }else this.vx=this.vz=0;
    if(!this.gutter)for(const p of this.pins)if(!p.out)this.touch(p,this,ball.r+pin.r,ball.m,dt);
    for(const p of this.pins){
      if(!p.down||p.out)continue;p.tilt=Math.min(Math.PI/2,p.tilt+dt*(2.2+p.tilt*5));
      const k=Math.exp(-.9*dt);p.vx*=k;p.vz*=k;p.x+=p.vx*dt;p.z+=p.vz*dt;
      // Walls either side of the pit send them back across the lane.
      if(Math.abs(p.x)>wide+.7){p.x=Math.sign(p.x)*(wide+.7);p.vx*=-.55}if(p.z>back+6){p.z=back+6;p.vz*=-.2}
      // A falling pin reaches as far as it is tall.
      const reach=Math.sin(p.tilt)*pin.h*.95,tip={x:p.x+Math.sin(p.dir)*reach,z:p.z+Math.cos(p.dir)*reach,vx:p.vx,vz:p.vz};
      for(const q of this.pins)if(q!==p&&!q.down){this.touch(q,p,pin.r*2,1,dt);if(!q.down&&p.tilt<1.55)this.touch(q,tip,pin.r*2.2,1.1,dt)}
    }
    if(this.phase==="roll"&&(this.z>back+7||this.time>9||this.vz<.4)){this.phase="settle";this.still=0}
  }
  // Something with a speed meets a pin.
  touch(p:Pin,o:{x:number;z:number;vx:number;vz:number},r:number,m:number,dt:number){
    const dx=p.x-o.x,dz=p.z-o.z,d=Math.hypot(dx,dz);if(d>=r||d<1e-6)return;
    const nx=dx/d,nz=dz/d,into=(o.vx-p.vx)*nx+(o.vz-p.vz)*nz;if(into<=.15)return;
    const j=into*1.7*m/(m+1);p.vx+=nx*j;p.vz+=nz*j;o.vx-=nx*j/m;o.vz-=nz*j/m;
    if(!p.down&&j>.35){p.down=true;p.dir=Math.atan2(p.vx,p.vz);this.hits.push(clamp(j/14));this.still=Math.min(this.still,.7)}
    void dt;
  }
  count(){
    if(this.theirs){const fell=10-this.standing;this.foe!.rolls.push(fell);this.note=fell===10?"STRIKE":fell?String(fell):"GUTTER";this.theirs=false;this.pins=rack();this.ready();return}
    const now=this.rolls[this.frame],before=now.length&&this.pins.some(p=>p.out)?this.pins.filter(p=>p.out).length:0,fell=this.pins.filter(p=>p.down).length-before;now.push(fell);
    const last=this.frame===frames-1,all=this.pins.every(p=>p.down);
    this.note=all?before?"SPARE":"STRIKE":this.gutter&&!fell?"GUTTER":String(fell);
    if(closed(now,last)||last&&this.foe&&this.live>=this.his){if(last){this.phase="over";return}this.rolls.push([]);this.pins=rack();if(this.foe){this.armed=false;this.hand();return}}
    else if(all)this.pins=rack();else for(const p of this.pins)if(p.down)p.out=true;
    this.ready();
  }
  ready(){this.phase="aim";this.armed=false;this.x=this.z=this.vx=this.vz=this.power=this.time=0}
}

import { clear,hold } from "./closed.ts";
import type { Game } from "./game.ts";
import { clamp,mix } from "./spatial.ts";
import type { Story } from "./story.ts";

// What a body can be told to do, and what it can be given to hold. The moves are in poses.ts and the props in troupe.ts.
export type Clip="sit"|"slump"|"lean"|"arms"|"shrug"|"point"|"wave"|"clap"|"bow"|"kneel"|"write"|"read"|"phone"|"push"|"carry"|"pat"|"listen"|"cheer"|"argue"|"salute"|"reach"|"look"|"up";
export type Hold="umbrella"|"folded"|"clipboard"|"bolt"|"phone"|"camera"|"envelope"|"card"|"cup"|"megaphone"|"case"|"clapper"|"pen"|"keys"|"bill"|"wrench"|"mic"|"photo"|"film"|"sleeve"|"form"|"statement"|"can"|"torch"|"account"|"pads"|"record"|"glasses"|"hat";
// Where the camera stands, what it looks at and how wide the lens is.
export type Look=[x:number,y:number,z:number,tx:number,ty:number,tz:number,fov?:number];
// One shot. It lasts as long as it says, or as long as its lines take. `from` and `to` are asked again every tick, so a shot can follow somebody.
export type Shot={
  from:(s:Story)=>Look;to?:(s:Story)=>Look;for?:number;say?:string[];
  begin?:(s:Story,g:Game)=>void;tick?:(s:Story,g:Game,t:number,dt:number)=>void;
  // A different time of day, from this shot on.
  hour?:number;
  // Hands on the camera, from still at nothing to a run at one. `clear` keeps it on this side of any wall. An upright phone may frame the shot its own way, and `k` runs from 0 to 1 over the shot.
  hand?:number;clear?:boolean;tall?:(s:Story,k:number)=>Look;
  // For somebody who asked for no moving pictures the camera stands where it starts. A shot that is only worth it from where it ends says so.
  rest?:boolean;
  // The parked car whose headlights are on whoever stands in front of it.
  lamp?:string;
  // Words on the picture: a card over black, or a line of type over the shot.
  card?:string;over?:string;
  // Somebody else filmed this one: old tape, scratched, with this written across the top.
  tape?:string;fade?:"in"|"out"|"both"|"black";
};
export class Film {
  shots:Shot[];hour?:number;i=-1;t=0;len=0;age=0;done=false;
  constructor(shots:Shot[]){this.shots=shots}
  get shot():Shot|undefined{return this.shots[this.i]}
  cut(s:Story){
    this.i++;this.t=0;const now=this.shot;if(!now){this.done=true;return}
    s.cuts++;this.hour=now.hour??this.hour;now.begin?.(s,s.game);for(const id of now.say??[])s.say(id);this.len=now.for??Math.max(1.6,s.due()+.45);
    this.aim(s);clear(s,now);
  }
  step(s:Story,dt:number){
    if(this.i<0)this.cut(s);const now=this.shot;if(!now)return;this.t+=dt;this.age+=dt;now.tick?.(s,s.game,this.t,dt);
    const k=clamp(this.t/this.len);hold(s,now,this.aim(s),k*k*(3-2*k));
    // A long line is never cut off by the next shot.
    if(this.t>=this.len&&(!now.say||s.quiet))this.cut(s);
  }
  // The city is busy where the camera is.
  aim(s:Story){const v=this.view(s)!,[x,y,z,tx,,tz]=v;s.game.focus={x,y,z,yaw:Math.atan2(tx-x,tz-z),vx:0,vz:0};return v}
  // Slow at both ends, like somebody with hands on the camera.
  view(s:Story,still=false,aspect=2):Look|undefined{
    const now=this.shot;if(!now)return;const k=still?+!!now.rest:clamp(this.t/this.len),e=k*k*(3-2*k);if(aspect<1&&now.tall)return now.tall(s,e);const a=now.from(s);if(!now.to)return a;
    const b=now.to(s);return a.map((n,i)=>mix(n as number,(b[i]??n) as number,e)) as Look;
  }
  // A film opens once its cast is dressed and its set is up. Whoever draws it may keep it black until then, and for how long that has been.
  wait=false;held=0;
  // How black the picture is, from clear at nothing.
  get dark(){
    if(this.wait)return 1;
    // It is black already in the tick before its first shot.
    const now=this.shot??(this.done?undefined:this.shots[0]);if(!now)return 0;const {fade}=now,k=.5;if(fade==="black"||now.card)return 1;
    return Math.max(fade==="in"||fade==="both"?1-this.t/k:0,fade==="out"||fade==="both"?1-(this.len-this.t)/k:0,0);
  }
}

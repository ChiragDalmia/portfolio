import type { Command } from "./game.ts";
import type { Town } from "./town.ts";

import type { Bowl as Game } from "./lane.ts";

export type Bowl=Game;
// The game itself comes with what is fetched after the first picture.
export const alley:{open?:(t:Town)=>void;play?:(t:Town,dt:number,cmd:Command)=>void}={};
// Five frames, two throws each. The ball hits pins, and pins hit pins. A little off the middle is where the strikes are.
export const line={x:96,z:-436},back=17,pocket=.288,ball={r:.11,m:4.6},pin={r:.06,h:.37},frames=5,wide=.504,swing=.15;
export type Pin={x:number;z:number;x0:number;z0:number;vx:number;vz:number;tilt:number;dir:number;down:boolean;out:boolean};
export type Phase="aim"|"power"|"roll"|"settle"|"over";
export type Frame={rolls:number[];total?:number};
export const rack=():Pin[]=>[0,1,2,3].flatMap(r=>Array.from({length:r+1},(_,k)=>{const x=(k-r/2)*pocket,z=back+r*pocket*.866;return {x,z,x0:x,z0:z,vx:0,vz:0,tilt:0,dir:0,down:false,out:false}}));

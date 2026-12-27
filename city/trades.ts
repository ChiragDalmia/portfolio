import type { Point } from "./spatial.ts";
// What is sold behind each door, and so what stands in its window.
export type Kind="records"|"food"|"cafe"|"pawn"|"salon"|"gear"|"laundry"|"hotel"|"project"|"crown"|"garage"|"villa"|"courier"|"light"|"hangar"|"park"|"school"|"yard"|"mango"|"cup"|"taco"|"raft"|"sunset"|"lift";
export const kinds:Record<string,Kind>={
  "Mango Records":"records","Needle Drop":"records","Hot Dang Dogs":"food","Taco Volcano":"food","Guava Grill":"food","Big Fish Sushi":"food","Bao Down":"food","The Pickle Bar":"food","Taco Tuesday":"food",
  "Cup O' Sun":"cafe","Dr. Donut":"cafe","Lime Lounge":"cafe","Pawn of the Tide":"pawn","Paradise Pawn":"pawn","Cash 4 Clams":"pawn","Neon Nails":"salon","Tiki Tattoo":"salon","Disco Dentist":"salon",
  "Wax & Fin":"gear","Rent-a-Raft":"gear","Snorkel Shack":"gear","Flip Flop Shop":"gear","Bongo Boards":"gear","Lucky Laundry":"laundry",
};
export const styles:Record<string,Kind>={deco:"hotel",hut:"project",crown:"crown",garage:"garage",mansion:"villa",shack:"courier",lighthouse:"light",hangar:"hangar",parking:"park",school:"school"};
// The views behind the glass, in the order they are drawn in: see tools/art/shops.mjs.
export const views:Kind[]=["records","food","cafe","pawn","salon","gear","laundry","hotel","project","crown","mango","cup","taco","raft","sunset","courier","school"];
// Businesses that can be bought look like their own room, and not like any other shop of the kind.
const own:Record<string,Kind>={"Mango Records":"mango","Cup O' Sun":"cup","Taco Volcano":"taco","Rent-a-Raft":"raft","The Sunset 8":"sunset"};
export const view=(style:string,name="")=>Math.max(0,views.indexOf(own[name]??styles[style]??kinds[name]??"gear"));
type House=Point&{style:string;w:number;d:number;yaw:number;base:number;name?:string};
// The shop glass on one side of a building: how far along the wall each pane stands, and how wide it is.
export function panes({style,w,d,name}:House,j=0):{x:number;w:number}[]{
  if(style==="tower"||style==="crown"){const wide=j%2?d:w,n=Math.floor(wide/(style==="crown"?6:5));return Array.from({length:n},(_,i)=>({x:(i+.5)/n*(wide-1)-(wide-1)/2,w:wide/n-1.2}))}
  if(j)return [];
  if(style==="deco")return [-1,1].map(s=>({x:s*(w/4+.7),w:w/2-2.2}));
  const sw=w/2+w/4-1.6;return style==="shop"&&name?[{x:w/2-sw/2-.4,w:sw}]:[];
}
// The pane a car has just been thrown back from, if the wall it met has one there.
export function smashed(list:House[],c:Point&{y:number;yaw:number;nx?:number;nz?:number},spots:number[],r:number){
  const nx=c.nx??0,nz=c.nz??0;
  for(const [id,b] of list.entries()){
    const dx=c.x-b.x,dz=c.z-b.z;if(Math.abs(dx)+Math.abs(dz)>90||Math.abs(c.y-b.base)>1.5)continue;
    const j=(Math.round((Math.atan2(nx,nz)-b.yaw)/Math.PI*2)%4+4)%4,yaw=b.yaw+j*Math.PI/2,s=Math.sin(yaw),k=Math.cos(yaw);if(nx*s+nz*k<.9)continue;
    const deep=(j%2?b.w:b.d)/2;let out=9,at=0;
    for(const e of spots){const x=dx+Math.sin(c.yaw)*e,z=dz+Math.cos(c.yaw)*e,o=x*s+z*k-deep;if(o<out){out=o;at=x*k-z*s}}
    const p=out>-1&&out<r+1&&panes(b,j).find(p=>Math.abs(at-p.x)<p.w/2+.4);if(p)return {x:b.x+at*k+deep*s,y:b.base+1.5,z:b.z-at*s+deep*k,yaw,what:String(id)};
  }
}

import type { Point } from "./spatial.ts";
// What is sold behind each door, and so what stands in its window.
export type Kind="records"|"food"|"cafe"|"pawn"|"salon"|"gear"|"laundry"|"hotel"|"project"|"crown"|"garage"|"villa"|"courier"|"light"|"hangar"|"park"|"school"|"yard"|"mango"|"cup"|"taco"|"raft"|"sunset"|"lift"|"dentist"|"tattoo";
// Every shop in town has a name of its own. They are handed out in this order, so whoever is for sale is on a street, and the last ones stand where places.ts says.
export const stock:[Kind,string[]][]=([
  ["records","Needle Drop|Low Tide Tapes|Second Groove|Mango Records|B-Side Bay|Warped & Warm|The Loud Room"],
  ["food","Big Fish Sushi|Bao Down|The Pickle Bar|Mama Fig's|Grumpy Clam|Noodle Harbour|Taco Volcano|Burger Lagoon|Pizza Pelican|Soup Dolphin|The Hungry Heron|Curry Current|Waffle Wharf|Salt & Vinny's|Chili Tide|Churro Cabana|Wok the Plank|Hot Dang Dogs|Guava Grill|Taco Tuesday"],
  ["cafe","Dr. Donut|Slow Drip|Frothy Coast|Cup O' Sun|The Daily Crumb|Juice Caboose|Lime Lounge"],
  ["pawn","Paradise Pawn|Cash 4 Clams|Second Chances|Loan Shark Lou's|Finders Keepers|Gold Fish Loans|Last Dollar Dan's|Once Loved|The Ring Cycle|Pawn of the Tide"],
  ["salon","Big Hair Day|Cuticle Cove|Flamingo Nails|Neon Nails"],
  ["gear","Rent-a-Raft|Snorkel Shack|Wax & Fin|Flip Flop Shop|Board Meeting|Salty Soles|Dry Dock Dive|Sandal Scandal|Paddle Pals|Wet Suit Yourself|Pedal Pelican|Reef Encounter|The Loose Fin|Tide & Seek|Bongo Boards"],
  ["laundry","Lucky Laundry|Suds Buddies"],
  ["tattoo","Inky Dory|Sleeve It Out|Squid Ink|Tiki Tattoo"],
  ["dentist","Disco Dentist"],
] as [Kind,string][]).map(([k,l])=>[k,l.split("|")]);
export const kinds:Record<string,Kind>=Object.fromEntries(stock.flatMap(([k,l])=>l.map(n=>[n,k])));
export const styles:Record<string,Kind>={deco:"hotel",hut:"project",crown:"crown",garage:"garage",mansion:"villa",shack:"courier",lighthouse:"light",hangar:"hangar",parking:"park",school:"school"};
// The views behind the glass, in the order they are drawn in: see tools/art/shops.mjs.
export const views:Kind[]=["records","food","cafe","pawn","salon","gear","laundry","hotel","project","crown","mango","cup","taco","raft","sunset","courier","school","dentist","tattoo"];
// Businesses that can be bought look like their own room, and not like any other shop of the kind.
const own:Record<string,Kind>={"Mango Records":"mango","Cup O' Sun":"cup","Taco Volcano":"taco","Rent-a-Raft":"raft","The Sunset 8":"sunset"};
export const view=(style:string,name="")=>Math.max(0,views.indexOf(own[name]??styles[style]??kinds[name]??"gear"));
type House=Point&{open?:number[];seed?:number;style:string;w:number;d:number;yaw:number;base:number;name?:string};
// The paint in a hotel's lobby, which the street sees through its glass.
export const lobby=(name="")=>["#ffd9c7","#bfeadf","#ffc2cf","#c9dcff"][name.length%4];
// Who has the ground floor of a building that is not one shop: next to each other they are never the same.
const lets:Kind[]=["cafe","school","gear","dentist","courier","salon","records","hotel","laundry"],bars:Kind[]=["cafe","records","food","salon","gear","tattoo","laundry"];
export const tenant=(tower:boolean,n:number)=>views.indexOf((tower?lets:bars)[n%(tower?lets:bars).length]);
// The shop glass on one side of a building: how far along the wall each pane stands, and how wide it is.
export function panes({style,w,d,name,open}:House,j=0):{x:number;w:number}[]{
  if(style==="tower"||style==="crown"){const wide=j%2?d:w,n=Math.floor(wide/(style==="crown"?6:5));return Array.from({length:n},(_,i)=>({x:(i+.5)/n*(wide-1)-(wide-1)/2,w:wide/n-1.2}))}
  if(style==="deco"){const wide=j%2?d:w;return !j||open?.includes(j)&&wide>11?[-1,1].map(s=>({x:s*(wide/4+.7),w:wide/2-2.2})):[]}
  if(j)return [];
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

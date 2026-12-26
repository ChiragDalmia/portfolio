import type { Block,Building,Plan } from "./plan.ts";
import { firms } from "./trade.ts";
import { hash,offset,type Point } from "./spatial.ts";
import { World } from "./world.ts";

// Every named building has a door, and behind it a room of its own high above the city, out of everybody's way.
export type Kind="records"|"food"|"cafe"|"pawn"|"salon"|"gear"|"laundry"|"hotel"|"project"|"crown"|"garage"|"villa"|"courier"|"light"|"hangar"|"park"|"school"|"yard"|"mango"|"cup"|"taco"|"raft"|"sunset";
export type Door=Point&{id:number;name:string;kind:Kind;firm:string;yaw:number;y:number;building:Building};
// One solid or painted box. x runs to the right of whoever walks in, z runs into the room, y is where it starts.
export type Thing={x:number;z:number;y:number;w:number;h:number;d:number;color:string;glow:number;solid:boolean;round:boolean};
export type Layout={w:number;d:number;h:number;floor:string;wall:string;trim:string;things:Thing[];desk:Point;clerk:[kind:string,x:number,z:number];marks:Record<string,Point>;labels:Label[]};
// Words for whoever stands behind the counter.
export type Label=Point&{text:string;y:number;h:number;color:string};
export const up=200;
// The cone course, in yard metres: up the near side, round the end, back through the middle and out along the far side. A pair of cones at each gate.
export const gates:[x:number,z:number][]=[[-13,6.5],[-1,10.5],[11,6],[21,8.5],[26,17],[17,25],[4,22],[-9,26],[-22.5,32.5],[-10,40]];
const line:[x:number,z:number][]=[[-27,6.5],...gates,[4,40]];
// A soft curve through all of them, for the paint on the tar and for the way each gate faces.
export function lane(t:number):[x:number,z:number]{
  const n=line.length-1,i=Math.min(n-1,Math.max(0,Math.floor(t))),k=t-i,p=[i-1,i,i+1,i+2].map(j=>line[Math.min(n,Math.max(0,j))]),at=(a:0|1)=>.5*(2*p[1][a]+(p[2][a]-p[0][a])*k+(2*p[0][a]-5*p[1][a]+4*p[2][a]-p[3][a])*k*k+(3*p[1][a]-p[0][a]-3*p[2][a]+p[3][a])*k*k*k);return [at(0),at(1)];
}
const kinds:Record<string,Kind>={
  "Mango Records":"records","Vinyl Fantasy":"records","Hot Dang Dogs":"food","Taco Volcano":"food","Guava Grill":"food","Big Fish Sushi":"food","Bao Down":"food","The Pickle Bar":"food","Taco Tuesday":"food",
  "Cup O' Sun":"cafe","Dr. Donut":"cafe","Lime Lounge":"cafe","Pawn Stars Moon":"pawn","Paradise Pawn":"pawn","Cash 4 Clams":"pawn","Neon Nails":"salon","Tiki Tattoo":"salon","Disco Dentist":"salon",
  "Wax & Fin":"gear","Rent-a-Raft":"gear","Snorkel Shack":"gear","Flip Flop Shop":"gear","Bongo Bikes":"gear","Lucky Laundry":"laundry",
};
const styles:Record<string,Kind>={deco:"hotel",hut:"project",crown:"crown",garage:"garage",mansion:"villa",shack:"courier",lighthouse:"light",hangar:"hangar",parking:"park",school:"school"};
// Where the door is drawn, from the middle of the front, and how far out its step is.
export const front=(b:Building):[x:number,step:number]=>{
  const s=b.style;return s==="shop"?[-b.w/4+.2,1.1]:s==="hut"||s==="shack"?[-b.w*.26,1.1]:s==="deco"?[0,1.9]:s==="mansion"?[2.5,1.4]:s==="garage"?[5,-18.6]:[0,1.3];
};
// How far you can walk from a door before something is in the way.
export const open=(w:World,p:Point&{y:number},yaw:number)=>{let n=1;while(n<12&&!w.hit(p.x+Math.sin(yaw)*n,p.z+Math.cos(yaw)*n,.4,p.y,1.7,.4))n+=.5;return n};
export const step=(b:Building):Point=>{const [x,out]=front(b);return offset(b,b.yaw,x,b.d/2+out)};
const made=new WeakMap<Plan,Door[]>();
export function doors(plan:Plan):Door[]{
  const old=made.get(plan);if(old)return old;
  const w=World.of(plan),out:Door[]=[];
  for(const b of plan.buildings)if(b.name){const p=step(b);out.push({id:out.length,name:b.name,kind:styles[b.style]??kinds[b.name]??"gear",firm:"",yaw:b.yaw,...p,y:w.floor(p.x,p.z,b.base+1.2,.6),building:b})}
  // A business is the nearest shop of its name that faces a street, not an alley.
  const far=(d:Door)=>Math.hypot(d.x-82,d.z+279)+(open(w,d,d.yaw)<9?400:0);
  for(const f of firms){const l=out.filter(d=>d.name===f.name).sort((p,q)=>far(p)-far(q))[0];if(l){l.firm=f.id;l.kind=f.id as Kind}}
  made.set(plan,out);return out;
}
const wood="#b98a63",dark="#24304a",milk="#fff7e8",gold="#ffc23d",red="#e8584a",teal="#2fa6a0",blue="#3a6fd0",pink="#ff7fa5",sun="#ffb52e";
export const leaf="#4f9a6c";
const many=[red,teal,sun,blue,pink,"#9a6be0","#8ccf5a"];
// A few words of furniture. Everything below is put together from these.
class Kit {
  things:Thing[]=[];marks:Record<string,Point>={};labels:Label[]=[];
  box(x:number,z:number,w:number,d:number,h:number,color:string,y=0,glow=0,solid=y<1.2&&h>.3){this.things.push({x,z,y,w,h,d,color,glow,solid,round:false});return this}
  tub(x:number,z:number,r:number,h:number,color:string,y=0,glow=0,solid=y<1.2&&h>.3){this.things.push({x,z,y,w:r*2,h,d:r*2,color,glow,solid,round:true});return this}
  // A flat circle that faces whoever walks in.
  disc(x:number,z:number,r:number,y:number,color:string,glow=0){this.things.push({x,z,y,w:r*2,h:r*2,d:.1,color,glow,solid:false,round:true});return this}
  counter(x:number,z:number,w:number,color:string,top=milk){return this.box(x,z,w,.9,1,color).box(x,z,w+.2,1.1,.1,top,1)}
  table(x:number,z:number,color:string){this.tub(x,z,.12,.75,dark).tub(x,z,.6,.08,color,.75,0,false);for(const s of [-1,1])this.tub(x+s*1,z,.28,.5,red);return this}
  shelf(x:number,z:number,w:number,seed=0,rows=3){this.box(x,z,w,.45,rows*.7+.1,wood);for(let r=0;r<rows;r++)for(let i=0;i<w/.55-.5;i++)this.box(x-w/2+.35+i*.55,z,.36,.52,.3+(i*7+r+seed)%3*.08,many[(i+r*2+seed)%7],r*.7+.14,0,false);return this}
  rack(x:number,z:number,seed=0){this.box(x,z,1.5,2.4,.8,wood);for(let i=0;i<8;i++)this.box(x,z-1+i*.28,1.2,.1,.36,many[(i+seed)%7],.8,0,false);return this}
  plant(x:number,z:number){return this.tub(x,z,.32,.5,"#c96a4a").tub(x,z,.5,1,leaf,.5,0,false)}
  lamp(x:number,z:number,y=3,color="#ffe2a0"){return this.tub(x,z,.28,.24,color,y,235,false)}
  sofa(x:number,z:number,color:string,w=2.4){return this.box(x,z,w,1,.5,color).box(x,z+.42,w,.24,.55,color,.5,0,false)}
  screen(x:number,z:number,w:number,h:number,y:number,color:string,glow=150){return this.box(x,z,w+.16,.08,h+.16,dark,y-.08,0,false).box(x,z-.06,w,.04,h,color,y,glow,false)}
  rug(x:number,z:number,w:number,d:number,color:string){return this.box(x,z,w,d,.03,color,0,0,false)}
  // A crate of records on the counter, with its one word on the inside.
  bin(x:number,z:number,text:string,color:string,tall:(i:number)=>number){this.box(x,z,1,.62,.22,color,1.1,0,false).box(x,z+.33,.84,.03,.2,milk,1.11,0,false);for(let i=0;i<7;i++)this.box(x-.4+i*.133,z-.06,.09,.36,tall(i),many[(i*3+text.length)%7],1.14,0,false);this.labels.push({text,x,z:z+.352,y:1.21,h:.15,color:dark});return this}
  mark(id:string,x:number,z:number){this.marks[id]={x,z};return this}
}
type Shell=Omit<Layout,"things"|"marks"|"labels">;
const shell=(w:number,d:number,floor:string,wall:string,trim:string,desk:Point,clerk:Layout["clerk"],h=3.8):Shell=>({w,d,h,floor,wall,trim,desk,clerk});
const plans:Record<Kind,(k:Kit,seed:number)=>Shell>={
  records(k,s){k.counter(-3,7.4,3,teal).rack(-1.2,3.6,s).rack(1.2,3.6,s+3).rack(3.6,3.6,s+5).shelf(2.6,8.6,5,s).screen(-3,8.9,2,1,1.9,pink).lamp(-3,6).lamp(2,4).rug(1.2,3.6,7,3.4,"#7a4f9e");return shell(11,9,"#8a6a52","#f7d488",red,{x:-3,z:6.2},["dancer",-3,8.3])},
  food(k,s){k.counter(0,6.6,6,red).box(0,8.7,8,.6,1.1,"#c8d2d8");for(let i=0;i<4;i++)k.tub(-2.4+i*1.6,5.5,.26,.7,dark);k.table(-3.4,2.6,sun).table(3.2,2.8,teal);for(let i=0;i<3;i++)k.screen(-2.6+i*2.6,8.95,2.1,.9,2.1,[sun,milk,pink][(i+s)%3]);return k.lamp(-3.4,2.6).lamp(3.2,2.8).lamp(0,6.4),shell(10.5,9,"#d9c3a0",["#ffe2b8","#b9e2d2","#ffb9a3"][s%3],teal,{x:0,z:5.2},["foodie",0,7.7])},
  cafe(k,s){k.counter(-2.4,6,4.4,wood).box(-2.4,8.6,5,.6,1.1,milk).tub(-3.6,6,.3,.6,"#c8d2d8",1.1,0,false).sofa(3.4,7.6,s%2?teal:pink).table(3.2,4.4,milk).table(-2.4,2.4,milk).plant(4.8,1.2).plant(-4.6,1.2).screen(-2.4,8.95,3.4,.9,2.1,sun).lamp(-2.4,5.6).lamp(3.2,4.4);return shell(10.5,9,"#b98a63","#fff0c2","#c96a4a",{x:-2.4,z:4.8},["yogi",-2.4,7.2])},
  pawn(k,s){k.counter(0,6.4,7,blue,"#8fd8ff").shelf(-4.4,3.6,1.4,s,4).shelf(4.4,3.6,1.4,s+2,4).shelf(0,8.7,8,s+4,4);for(let i=0;i<5;i++)k.box(-2.6+i*1.3,6.4,.4,.4,.3,many[(i+s)%7],1.1,60,false);return k.lamp(0,5.8,3,"#bff4ff").rug(0,3,4,3,red),shell(11,9,"#6d5a52","#c9dcff",dark,{x:0,z:5.2},["suit",0,7.6])},
  salon(k,s){for(let i=0;i<3;i++){const x=-3.4+i*3.4;k.box(x,5.6,.9,.9,.55,pink).box(x,6,.9,.2,.9,pink,.55,0,false).screen(x,8.95,1.7,1.5,1.2,"#bfeadf",60)}k.counter(3.6,2.4,2.2,"#9a6be0").plant(-4.4,1.4).lamp(-3.4,5).lamp(0,5).lamp(3.4,5);return shell(10.5,9,"#f4d9e2",s%2?"#e6cffa":"#bfeadf",pink,{x:0,z:4.4},["influencer",1.3,6.4])},
  gear(k,s){k.counter(-3.2,6.6,3,sun);for(let i=0;i<5;i++)k.box(.6+i*1,8.6,.6,.24,2.4,many[(i+s)%7],.1);k.shelf(4.4,4.6,1.4,s).box(.4,3.4,2.6,1.4,.5,wood).tub(.4,3.4,.7,.4,many[s%7],.5,0,false).tub(-4.4,2,.5,.9,teal).lamp(-3.2,6).lamp(1.6,4);return shell(11,9,"#e3c48e","#bfeadf",blue,{x:-3.2,z:5.4},["surfer",-3.2,7.8])},
  laundry(k){for(let i=0;i<6;i++)k.box(-4.2+i*1.68,8.4,1.4,1,1.5,milk).disc(-4.2+i*1.68,7.88,.42,.4,glass,40);k.box(0,4.4,5,1,.8,teal).counter(-3.8,2.2,2,blue).lamp(0,4.4,3,"#dff4ff").lamp(-3.8,2.2,3,"#dff4ff");return shell(11,9,"#c9dcff","#eaf6ff",blue,{x:-3.8,z:3.6},["retiree",-3.8,1.1])},
  hotel(k,s){const c=many[s%7];k.counter(0,8.6,5,c,gold).box(0,10.7,6,.3,2.4,wood);for(let i=0;i<9;i++)k.box(-2.4+i*.6,10.5,.3,.1,.24,gold,1.5,80,false);k.rug(0,4.6,3,7,c).sofa(-5,5,teal).sofa(5,5,teal).plant(-6.2,1.4).plant(6.2,1.4).plant(-6.2,9.6).plant(6.2,9.6);for(const x of [-3.2,3.2])k.tub(x,3,.35,4.4,milk);return k.lamp(0,8,3.4).lamp(-5,4,3.4).lamp(5,4,3.4),shell(14,11,"#e9d7b4",["#ffd9c7","#bfeadf","#ffc2cf","#c9dcff"][s%4],gold,{x:0,z:7.4},["suit",0,9.6],4.6)},
  project(k,s){const c=many[s%7];k.screen(0,5.7,5,2.2,1,c,110).box(0,4.4,2.2,.9,.9,wood).screen(0,4.7,1.2,.7,1,"#bff4ff").box(-3,3.4,.9,2.4,.5,teal).plant(3,1.2).lamp(0,3.4,3).rug(0,2.6,3,2.6,c);return shell(8,6,"#caa27a","#fff0c2",c,{x:0,z:3.3},["skater",2.4,4],4.7)},
  crown(k){for(const x of [-6,6])for(const z of [4,9,14])k.tub(x,z,.7,7,gold,0,30);k.counter(0,12,6,dark,gold).box(0,17.7,4,.3,4,gold,0,40).box(0,17.5,1.7,.12,3,"#fff1ce",0,120,false).rug(0,6.6,4,10,"#d5443c").sofa(-3.4,16,dark).sofa(3.6,16,dark).tub(0,6,1.6,.14,gold,5.6,200,false).screen(-6.4,17.7,3.4,2,1.6,red,90).screen(6.4,17.7,3.4,2,1.6,red,90).mark("lift",0,16.4);return shell(18,18,"#e9d7b4","#7b4a22",gold,{x:0,z:10.8},["suit",0,13.2],7)},
  garage(k){k.box(0,6.8,3.4,1.2,.9,wood).box(1,6.8,.6,.4,.3,milk,.9,0,false).box(-4.4,4,1.2,5,2,red);for(let i=0;i<4;i++)k.tub(4.4,3,.7,.32,dark,i*.34);k.box(0,8.8,5,.2,1.6,wood,1.2,0,false);for(let i=0;i<8;i++)k.box(-1.9+i*.55,8.66,.2,.08,.3,gold,1.9,90,false);k.lamp(0,6).lamp(-2.6,2.6).rug(0,4,4,2.4,teal).mark("wheels",3.6,6);return shell(11,9,"#5a5f75","#e8694f",sun,{x:0,z:5.6},["retiree",0,7.95])},
  villa(k){k.rug(0,7,5,11,"#8d2f3f").box(0,14.6,6,.4,4.4,gold,.4).box(0,14.35,5.4,.1,3.8,"#f1bf94",.7,60,false).box(0,14.28,2.2,.1,1.4,dark,1.4,0,false).box(-5,10,2.6,2,1.1,dark).box(-5,11.3,2.6,.5,.12,milk,.9,0,false).sofa(5,9.4,gold,3).box(5,6.8,1.6,1.2,.5,wood).tub(0,7,1.5,.14,gold,4.4,210,false);for(const x of [-6.8,6.8])for(const z of [2,6])k.tub(x,z,.5,5,milk);return k.plant(-6.6,13.6).plant(6.6,13.6).mark("piano",-5,8.4),shell(16,15,"#fff3e0","#c96a4a",gold,{x:0,z:12.8},["suit",2.4,12.6],6)},
  courier(k){k.counter(0,6,4.4,teal,sun);for(let i=0;i<7;i++)k.box(-4+i%4*1,8.4-(i>3?.1:0),.8,.7,.6,["#d9a566","#c98f4e"][i%2],i>3?.62:0);k.screen(1.8,8.95,3.4,1.8,1.4,"#bfeadf",90).box(-4.6,3.4,.6,2.4,.5,wood).box(4.4,3,.3,2.6,2.2,sun).lamp(0,5.4).lamp(-3.6,3).rug(0,3.4,3.4,2.4,pink);return shell(11,9,"#caa27a","#33a7a0","#d5443c",{x:0,z:4.8},["surfer",0,7.2])},
  light(k){k.tub(0,4.5,1.1,6,milk);for(let i=0;i<9;i++){const a=i*.62+.4;k.box(Math.sin(a)*2.1,4.5-Math.cos(a)*2.1,1.2,.5,.16,wood,i*.55,0,false)}k.box(3.2,7,1.4,.8,.9,wood).tub(-3.2,7.2,.5,1.2,red).tub(0,4.5,1.3,.5,"#ffe2a0",6,240,false).lamp(3.2,6.6).mark("stairs",-2,2.6);return shell(9.6,9,"#9a8f80","#f4efe2",red,{x:3.2,z:5.8},["lifeguard",3.2,8],6.4)},
  hangar(k){k.counter(-4.4,9.6,3.4,blue).screen(-4.4,12.9,4,2,1.4,"#8fd8ff",90).box(3.4,6.6,1.3,6,1.2,red,.7).box(3.4,6,8,1.4,.16,milk,1.7,0,false).box(3.4,9.3,2.6,.7,.1,milk,1.8,0,false).tub(3.4,3.5,.24,.3,dark,1.1,0,false);for(let i=0;i<3;i++)k.tub(-6,2+i*1.2,.5,1,[sun,teal,red][i]);return k.lamp(-4.4,9,4).lamp(3.4,6,5).mark("plane",.9,7),shell(16,13,"#8d8a92","#7a9fd6",sun,{x:-4.4,z:8.4},["lifeguard",-4.4,10.8],6)},
  park(k){k.counter(0,6.4,4,sun,dark).box(0,8.8,6,.2,1.4,dark,1.1,0,false);for(let i=0;i<10;i++)k.box(-2.5+i*.55,8.66,.2,.08,.3,gold,1.7,90,false);for(const x of [-4.2,4.2])k.box(x,4.4,.7,.7,3.8,"#c9b8a2");k.box(-4,1.8,1.6,.6,.5,blue).lamp(0,6).screen(4.4,8.95,1.6,1.6,1.4,blue,120);return shell(11,9,"#77798a","#c9b8a2",blue,{x:0,z:5.2},["gym",0,7.6])},
  // Safe Enough: a desk, a course wall, four bays and the way out to the yard.
  school(k){
    k.counter(0,5.4,3.6,"#1f6f73",milk).rug(0,3,3.2,3.4,"#1f6f73").screen(0,13.9,7,2.2,1.3,"#bfeadf",100).box(0,12,3.4,1,.9,wood).sofa(-7.6,2.4,teal).plant(-9,1).plant(9,1);for(let i=0;i<3;i++)k.screen(-1.1+i*1.1,12.1,.8,.55,1,"#bff4ff",140);
    [red,"#9a6be0","#8ccf5a",sun].forEach((c,i)=>{const z=4.6+i*2.5;k.rug(8.6,z,2.4,2.2,c).box(9.86,z,.1,2,1.4,c,1.2,70,false).mark("bay"+i,8.2,z)});
    for(let i=0;i<8;i++)k.mark("drum"+i,3+i%2*1.1,6+Math.floor(i/2)*1.7);
    k.box(-9.8,10,.12,3,2.8,"#c8d2d8",0,30,false).box(-9.7,10,.1,2.6,.3,sun,2.9,160,false);
    return k.lamp(0,5,3.6).lamp(0,11,3.6).lamp(7,8,3.6).lamp(-7,8,3.6).mark("course",0,10.8).mark("yard",-8.6,10).mark("labels",5.4,4),shell(20,14.4,"#dfe7ea","#f4f8f7","#1f6f73",{x:0,z:4.2},["suit",0,6.6],4.6);
  },
  // The yard behind it, coned off for driving tests.
  yard(k){
    for(let t=.12;t<gates.length+1;t+=.16)k.tub(...lane(t),.17,.02,milk,0,0,false);
    for(const [x,z,w,d] of [[-27,4.1,5,.16],[-27,8.9,5,.16],[-24.5,6.5,.16,4.8],[4.4,37.4,8,.16],[4.4,42.6,8,.16],[8.4,40,.16,5.2]])k.box(x,z,w,d,.02,sun,0,0,false);
    // Old tires where people used to go straight on.
    for(const [x,z] of [[30.4,8],[30.4,10],[30.4,12],[30.4,24],[30.4,26],[-30.4,30],[-30.4,34],[-30.4,36],[-30.4,38],[20,42],[22,42]])for(let i=0;i<3;i++)k.tub(x,z,.62,.32,i%2?milk:dark,i*.33);
    // Over the rail: the back of the school, somewhere to sit and be nervous, and what the harbour did not collect.
    k.box(-6,-7,46,8,4.4,milk,0,0,false).box(-6,-7,46.4,8.4,.5,teal,4.4,0,false);for(let i=0;i<9;i++)k.box(-26+i*5,-2.95,2.6,.1,1.3,glass,1.6,20,false);
    for(let i=0;i<4;i++)k.box(2,51+i*1.5,30,1.5,.6+i*.7,[teal,milk,teal,milk][i],0,0,false);
    for(let i=0;i<11;i++)k.box(i<6?40:-41,3+i%6*8,5,7.4,2.7+(i*5%3)*2.7,many[i*3%7],0,0,false);
    for(const x of [-30.8,30.8])for(const z of [1,45])k.tub(x,z,.16,9,dark).box(x,z,1.6,1.2,.5,milk,9,120,false);
    return k.mark("start",-27,6.5),shell(64,46,"#5a5f75","#8fb7b3","#ffb52e",{x:-28,z:4},["lifeguard",-29.5,4],2.4)},
  // The five you can own.
  mango(k){k.counter(-4.6,8.4,3.6,sun,dark).bin(-3.4,8.42,"SLOW",blue,()=>.2).bin(-4.6,8.42,"STEADY",sun,()=>.34).bin(-5.8,8.42,"LOUD",red,i=>.3+i*5%3*.12).box(3.6,9,5.6,3,.5,dark).box(3.6,10.9,5.6,.2,2.6,"#7a4f9e",.5).tub(2,9,.4,1.1,teal,.5).tub(5.2,9,.4,1.1,teal,.5).lamp(2.4,8,3.6,pink).lamp(4.8,8,3.6,"#4fe3ff").rack(-4,3.6).rack(-1.4,3.6,2).rack(1.2,3.6,4).rack(3.8,3.6,6).shelf(-4.4,10.7,4,3,1).lamp(-4.6,7).lamp(-1,3.6).tub(0,7,1,.06,sun,0,40,false);return shell(13,11.4,"#7b4a52","#ffb52e","#d5443c",{x:-4.6,z:7.2},["dancer",-4.6,9.6],4.4)},
  cup(k){k.counter(0,7.6,6.4,"#c96a4a",sun).disc(0,10.7,1.3,1.6,sun,170).box(0,10.9,9,.2,3,milk).tub(-2.4,7.6,.34,.7,"#c8d2d8",1.1,0,false).table(-4,3.4,sun).table(4,3.4,sun).table(0,3.2,milk).sofa(-4.6,9.4,sun).plant(5.4,9.8).plant(5.6,1).lamp(-4,3.4).lamp(4,3.4).lamp(0,7);return shell(12.6,11.4,"#e3c48e","#ffd26f","#f2a65a",{x:0,z:6.4},["yogi",0,8.8],4.7)},
  taco(k){k.counter(-3.4,7.6,4.6,red,sun).tub(3.6,8,2.2,.8,"#7b4a22").tub(3.6,8,1.6,.8,"#8f5a2c",.8).tub(3.6,8,1,.8,"#a86a34",1.6,0,false).tub(3.6,8,.7,.3,"#ff6a2c",2.4,240,false).table(-3.6,3,red).table(0,3.2,sun).table(3.8,3,teal).box(-3.4,10.6,5.4,.6,1.2,"#c8d2d8").screen(-3.4,10.95,4.6,1,2,sun).lamp(-3.6,3).lamp(3.8,3).lamp(-3.4,7);return shell(12.6,11.4,"#c9764e","#ffe08a",red,{x:-3.4,z:6.4},["foodie",-3.4,8.8],4.2)},
  raft(k){k.box(2.6,6.4,6,4,.3,milk).box(2.6,6.4,5.4,3.4,.1,"#35bfd0",.28,60,false).tub(1.6,6.2,.8,.3,sun,.38,0,false).tub(4,6.8,.8,.3,pink,.38,0,false);for(let i=0;i<5;i++)k.tub(-5,2.2,.9,.3,many[i],i*.32);k.counter(-4,7.4,3,teal).shelf(-3.6,10.6,4,2).lamp(-4,7).lamp(2.6,6,3.4,"#8fd8ff").plant(5.6,10.4);return shell(12.6,11.4,"#e3c48e","#8fd8ff",blue,{x:-4,z:6.2},["surfer",-4,8.6])},
  sunset(k){k.rug(0,5.4,4,9,"#ff7a4d").counter(0,10.4,6,"#ff7a4d",gold).disc(0,13.7,1.7,1.5,"#ffb52e",190).box(0,13.9,12,.2,4.4,"#6a3b7c").sofa(-5.6,5,pink).sofa(5.6,5,pink).tub(-5.6,3.2,.6,.4,milk).tub(5.6,3.2,.6,.4,milk).plant(-7.4,1.2).plant(7.4,1.2);for(const x of [-3.4,3.4])for(const z of [3,8])k.tub(x,z,.4,5,milk);return k.lamp(0,9.6,3.8).lamp(-5.6,4,3.8).lamp(5.6,4,3.8),shell(17,14.2,"#f7dcc0","#ff9a7a","#6a3b7c",{x:0,z:9.2},["suit",0,11.6],5.9)},
};
const glass="#8fc7d8";
const store=new Map<string,Layout>();
export function layout(kind:Kind,seed=0):Layout{
  const key=kind+seed%7;let l=store.get(key);if(!l){const k=new Kit(),r=plans[kind](k,seed%7);l={...r,things:k.things,marks:k.marks,labels:k.labels};store.set(key,l)}return l;
}
// How a story lights a room: the time of day that comes in at the door, from morning at 0 to evening at 1, and what the record does to everything else. "still" is the moment it stops. A new "cut" has its light from the first frame.
export type Mood={cut:number;day:number;tone:"house"|"slow"|"steady"|"loud"|"still"};
export class Room {
  mood?:Mood;door:Door;kind:Kind;layout:Layout;world:World;yaw:number;y=up;
  constructor(plan:Plan,door:Door,kind:Kind=door.kind){
    this.door=door;this.kind=kind;this.yaw=door.yaw+Math.PI;const l=this.layout=layout(kind,hash(door.id,door.name));
    const blocks:Block[]=[],put=(x:number,z:number,w:number,d:number,base:number,top:number,k:Block["kind"]="wall")=>{const p=this.at(x,z);blocks.push({kind:k,...p,w,d,yaw:this.yaw,base:up+base,top:up+top,rise:0})};
    put(0,l.d/2,l.w+2,l.d+2,-2,0,"deck");for(const s of [-1,1])put(s*(l.w/2+1),l.d/2,2,l.d+4,-2,l.h+4);put(0,-1,l.w+4,2,-2,l.h+4);put(0,l.d+1,l.w+4,2,-2,l.h+4);
    for(const t of l.things)if(t.solid)put(t.x,t.z,t.w,t.d,t.y,t.y+t.h);
    this.world=new World({heights:plan.heights,blocks});
  }
  at(x:number,z:number):Point{return offset(this.door,this.yaw,-x,z)}
  // Into the room and to the right, from the door.
  local(p:Point):Point{const dx=p.x-this.door.x,dz=p.z-this.door.z,s=Math.sin(this.yaw),c=Math.cos(this.yaw);return {x:-(dx*c-dz*s),z:dx*s+dz*c}}
  mark(id:string){const m=id==="desk"?this.layout.desk:this.layout.marks[id];return this.at(m.x,m.z)}
}

import { board,callers,furniture,leaf,up,type Kind,type Label,type Layout,type Thing } from "./rooms.ts";
import { hash,type Point } from "./spatial.ts";
import type { Actor } from "./game.ts";
import { lobby } from "./trades.ts";

const wood="#b98a63",dark="#24304a",milk="#fff7e8",gold="#ffc23d",red="#e8584a",teal="#2fa6a0",blue="#3a6fd0",pink="#ff7fa5",sun="#ffb52e";
const many=[red,teal,sun,blue,pink,"#9a6be0","#8ccf5a"];
// A few words of furniture. Everything below is put together from these.
class Kit {
  shown=0;things:Thing[]=[];marks:Record<string,Point>={};labels:Label[]=[];
  box(x:number,z:number,w:number,d:number,h:number,color:string,y=0,glow=0,solid=y<1.2&&h>.3){this.things.push({x,z,y,w,h,d,color,glow,solid,round:false});return this}
  tub(x:number,z:number,r:number,h:number,color:string,y=0,glow=0,solid=y<1.2&&h>.3){this.things.push({x,z,y,w:r*2,h,d:r*2,color,glow,solid,round:true});return this}
  // What the last piece really looks like, and something that is only there to be seen.
  as(name:string,more:Partial<Thing>={}){Object.assign(this.things[this.things.length-1],{as:name},more);return this}
  put(name:string,x:number,z:number,w:number,d:number,h:number,color:string,y=0,more:Partial<Thing>={}){return this.box(x,z,w,d,h,color,y,0,false).as(name,more)}
  // A flat circle that faces whoever walks in.
  disc(x:number,z:number,r:number,y:number,color:string,glow=0){this.things.push({x,z,y,w:r*2,h:r*2,d:.1,color,glow,solid:false,round:true});return this}
  counter(x:number,z:number,w:number,color:string,top=milk){return this.box(x,z,w,.9,1,color).as("counter",{top}).box(x,z,w+.2,1.1,.1,top,1).as("none")}
  // Nobody walks into a table: what stops him is as wide as its top.
  table(x:number,z:number,color:string){this.tub(x,z,.6,.79,color).as("table");for(const s of [-1,1])this.tub(x+s*1.02,z,.24,.5,red).as("stool");return this}
  low(x:number,z:number,w:number,d:number){return this.box(x,z,w,d,.42,wood).as("low")}
  shelf(x:number,z:number,w:number,seed=0,rows=3){return this.box(x,z,w,.45,rows*.7+.1,wood).as("shelf",{n:seed})}
  rack(x:number,z:number,seed=0){return this.box(x,z,1.5,2.4,.8,wood).as("rack",{n:seed})}
  plant(x:number,z:number){return this.tub(x,z,.32,.5,"#c96a4a").as("plant").tub(x,z,.5,1,leaf,.5,0,false).as("none")}
  lamp(x:number,z:number,y=3,color="#ffe2a0"){return this.tub(x,z,.28,.24,color,y,235,false).as("lamp")}
  sofa(x:number,z:number,color:string,w=2.4){return this.box(x,z,w,1,.5,color).as("sofa").box(x,z+.42,w,.24,.55,color,.5,0,false).as("none")}
  screen(x:number,z:number,w:number,h:number,y:number,color:string,glow=150){return this.box(x,z,w+.16,.08,h+.16,dark,y-.08,0,false).as("none").box(x,z-.03,w,.04,h,color,y,glow,false).as("screen",{n:this.shown++})}
  rug(x:number,z:number,w:number,d:number,color:string){return this.box(x,z,w,d,.03,color,0,0,false).as("rug")}
  // A crate of records on the counter, with its one word on the inside.
  bin(x:number,z:number,text:string,color:string,tall:(i:number)=>number){this.box(x,z,1,.62,.22,color,1.1,0,false).as("crate").box(x,z+.33,.84,.03,.2,milk,1.11,0,false);for(let i=0;i<7;i++)this.box(x-.4+i*.133,z-.06,.09,.36,tall(i),many[(i*3+text.length)%7],1.14,0,false).as(i?"none":"sleeves",i?{}:{x,h:tall(3),n:text.length});this.labels.push({text,x,z:z+.352,y:1.21,h:.15,color:dark});return this}
  // Where a piece reaches further than what stops him, for the camera: wings, hoods and stairs.
  reach(x:number,z:number,w:number,d:number,h:number,y:number){return this.put("none",x,z,w,d,h,wood,y)}
  mark(id:string,x:number,z:number){this.marks[id]={x,z};return this}
}
type Shell=Omit<Layout,"things"|"marks"|"labels">;
const shell=(w:number,d:number,floor:string,wall:string,trim:string,desk:Point,clerk:Layout["clerk"],h=3.8):Shell=>({w,d,h,floor,wall,trim,desk,clerk});
const plans:Record<Kind,(k:Kit,seed:number,name:string)=>Shell>={
  records(k,s){k.counter(-3,7.4,3,teal).rack(-1.2,3.6,s).rack(1.2,3.6,s+3).rack(3.6,3.6,s+5).shelf(2.6,8.6,5,s).screen(-3,8.9,2,1,1.9,pink).lamp(-3,6).lamp(2,4).rug(1.2,3.6,7,3.4,"#7a4f9e");return shell(11,9,"#8a6a52","#f7d488",red,{x:-3,z:6.2},["skater",-3,8.3])},
  food(k,s){k.counter(0,6.6,6,red).box(0,8.7,8,.6,1.1,"#c8d2d8").as("kitchen");for(let i=0;i<4;i++)k.tub(-2.4+i*1.6,5.5,.26,.7,dark).as("barstool");k.table(-3.4,2.6,sun).table(3.2,2.8,teal);for(const [i,x] of [-3.2,-.6,4.2].entries())k.screen(x,8.95,2.1,.9,2.1,[sun,milk,pink][(i+s)%3]);return k.lamp(-3.4,2.6).lamp(3.2,2.8).lamp(0,6.4),shell(10.5,9,"#d9c3a0",["#ffe2b8","#b9e2d2","#ffb9a3"][s%3],teal,{x:0,z:5.2},["foodie",0,7.7])},
  cafe(k,s){k.counter(-2.4,6,4.4,wood).box(-2.4,8.6,5,.6,1.1,milk).as("coffee").sofa(3.4,7.6,s%2?teal:pink).table(3.2,4.4,milk).table(-2.4,2.4,milk).plant(4.8,1.2).plant(-4.6,1.2).screen(-2.4,8.95,3.4,.9,2.1,sun).lamp(-2.4,5.6).lamp(3.2,4.4).low(3.4,6.3,1,.6);return shell(10.5,9,"#b98a63","#fff0c2","#c96a4a",{x:-2.4,z:4.8},["foodie",-2.4,7.2])},
  pawn(k,s){k.counter(0,6.4,7,many[(s+5)%7],"#8fd8ff");k.things[0].as="cased";k.shelf(-4.4,3.6,1.4,s,4).shelf(4.4,3.6,1.4,s+2,4).shelf(0,8.7,8,s+4,4);for(let i=0;i<5;i++)k.put("guitar",i<2?-5.42:5.42,i<2?5.6+i*.7:4.9+i*.7,.4,.1,1.1,many[(i+s)%7],1.2);return k.lamp(0,5.8,3,"#bff4ff").rug(0,3,4,3,many[(s+2)%7]),shell(11,9,"#6d5a52","#c9dcff",dark,{x:0,z:5.2},["suit",0,7.6])},
  salon(k,s){for(let i=0;i<3;i++){const x=-3.4+i*3.4;k.box(x,5.6,.9,.9,.55,pink).as("chair").box(x,6,.9,.2,.9,pink,.55,0,false).as("none").put("mirror",x,8.94,1.5,.05,1.4,milk,1.2)}k.counter(3.6,2.4,2.2,"#9a6be0").plant(-4.4,1.4).lamp(-3.4,5).lamp(0,5).lamp(3.4,5);return shell(10.5,9,"#f4d9e2",s%2?"#e6cffa":"#bfeadf",pink,{x:0,z:4.4},["suit",1.3,6.4])},
  dentist(k,s){k.box(0,5.4,1.6,2,.6,s%2?teal:blue).as("recliner").tub(1.25,5.9,.24,.5,dark).as("stool").box(-3.4,8.6,3.2,.6,.9,milk).as("basin").put("xray",2.6,8.94,2,.06,1,milk,1.45).counter(3.7,3,2,teal).sofa(-3.9,4.4,pink).plant(-4.6,1.2).tub(-2.7,4.6,.42,.84,milk,2.35,0,false).as("mirrorball").lamp(0,5.6,3,"#eef8ff").lamp(-3.6,7.4,3,"#eef8ff").lamp(3.6,3.4);return shell(10.5,9,"#dfe9ee","#d9f2ee","#5a4fc0",{x:1.6,z:4.3},["suit",1.2,7.1])},
  tattoo(k,s){k.box(-1.2,5.6,2.1,.8,.62,dark).as("bed").tub(-1.2,6.7,.24,.5,red).as("stool").box(-3.6,8.6,3.4,.55,.9,dark).as("inks").box(2.6,8.75,4.4,.12,1.7,wood,1.2,0,false).as("flash",{n:s}).counter(3.6,5.6,2.2,"#7a2433").sofa(-4,3,red).tub(4.6,1.4,.32,.5,"#c96a4a").as("plant").lamp(-1.2,5.4).lamp(3.6,5.2).lamp(-3.8,3).rug(.6,2.9,3,2.4,dark);return shell(10.5,9,"#6d5a52","#4f8f86",red,{x:3.6,z:4.4},["skater",3.6,6.9])},
  gear(k,s,name){
    k.counter(-3.2,6.6,3,sun).shelf(4.4,4.6,1.4,s);
    // What hangs on its wall and stands in the middle is what the name over the door promises.
    const all=[0,1,2,3,4],sort=/Pelican/.test(name)?"bike":/Sol|Sandal|Flop/.test(name)?"soles":/Snorkel|Dive|Reef|Wet/.test(name)?"tank":"board";
    if(sort==="bike")for(let i=0;i<4;i++)k.box(1.1+i%2*2.3,8.55,1.75,.5,1.05,many[(i+s)%7],i<2?0:1.45,0,i<2).as(sort,{n:i});
    else if(sort==="soles")k.box(2.4,8.7,5,.45,2.2,wood).as(sort,{n:s});
    else if(sort==="tank")for(const i of all)k.tub(.5+i*.62,8.5,.13,.86,[sun,teal,red][i%3]).as(sort).put("wetsuit",3.7+i%3*.62,8.93,.5,.06,1.5,many[(i+s)%7],.8);
    else for(const i of all)k.box(.6+i,8.6,.6,.24,2.4,many[(i+s)%7],.1).as("board",{n:i,y:0});
    if(sort==="board"&&/Bongo/.test(name))for(const i of all)k.tub(-.5+i*.46,3.1+i%2*.56,.2,i%2?.62:.76,many[(i*2+s)%7]).as("bongo");else k.box(.4,3.4,2.6,1.4,.5,wood).as("podium");
    k.tub(-4.4,2,.5,.9,teal).as("basket").lamp(-3.2,6).lamp(1.6,4);return shell(11,9,"#e3c48e","#bfeadf",blue,{x:-3.2,z:5.4},["skater",-3.2,7.8])},
  laundry(k){for(let i=0;i<6;i++)k.box(-4.2+i*1.68,8.4,1.4,1,1.5,milk).as("washer");k.box(0,4.4,5,1,.8,teal).as("folding").put("shelf",3.6,8.75,3.4,.3,.8,milk,1.9).counter(-3.8,2.2,2,blue).lamp(0,4.4,3,"#dff4ff").lamp(-3.8,2.2,3,"#dff4ff");return shell(11,9,"#c9dcff","#eaf6ff",blue,{x:-3.8,z:3.6},["retiree",-3.8,1.1])},
  hotel(k,_,name){const c=red;k.counter(0,8.6,5,c,gold).box(0,10.7,6,.3,2.4,wood).as("keys").low(-3.7,5,.7,1.2);k.rug(0,4.9,3,6.6,c).sofa(-5,5,teal).sofa(5,5,teal).plant(-6.2,1.4).plant(6.2,1.4).plant(-6.2,9.6).plant(6.2,9.6);for(const x of [-3.2,3.2])k.tub(x,3,.35,4.4,milk).as("column");return k.lamp(0,8,3.4).lamp(-5,4,3.4).lamp(5,4,3.4),shell(14,11,"#e9d7b4",lobby(name),gold,{x:0,z:7.4},["suit",0,9.6],4.6)},
  project(k,s){const c=many[s%7];k.screen(0,5.93,5,2.2,1,c,110).box(0,4.4,2.2,.9,.9,wood).as("desk").put("monitor",0,4.5,1,.05,.6,dark,1.02).box(-3,3.4,.9,2.4,.5,teal).as("bench").plant(3,1.2).lamp(0,3.4,3).rug(0,2.6,3,2.6,c);return shell(8,6,"#caa27a","#fff0c2",c,{x:0,z:3.3},["skater",2.4,4],4.7)},
  crown(k){for(const x of [-6,6])for(const z of [4,9,14])k.tub(x,z,.7,7,gold,0,30).as("column");k.counter(0,12,6,dark,gold).box(0,17.7,4,.3,4,gold,0,40).as("lift").box(0,17.5,1.7,.12,3,"#fff1ce",0,120,false).as("none").rug(0,6.6,4,10,"#d5443c").sofa(-3.4,16,dark).sofa(3.6,16,dark).tub(0,6,1.6,.14,gold,5.2,235,false).as("chandelier").screen(-6.4,17.7,3.4,2,1.6,red,90).screen(6.4,17.7,3.4,2,1.6,red,90).mark("lift",0,16.4);return shell(18,18,"#e9d7b4","#7b4a22",gold,{x:0,z:10.8},["suit",0,13.2],7)},
  garage(k){k.box(0,6.8,3.4,1.2,.9,wood).as("workbench").box(-4.4,4,1.2,5,2,red).as("lockers");for(let i=0;i<4;i++)k.tub(4.4,3,.7,.32,dark,i*.34).as("tyre");k.box(0,8.8,5,.2,1.6,wood,1.2,0,false).as("pegboard");k.lamp(0,6).lamp(-2.6,2.6).rug(0,4,4,2.4,teal).mark("wheels",3.6,6);return shell(11,9,"#5a5f75","#e8694f",sun,{x:0,z:5.6},["retiree",0,7.95])},
  villa(k){k.rug(-3.9,9.6,5.4,5,"#e3c48e").rug(0,3.4,3,4.4,"#e3c48e").put("painting",0,14.9,6.4,.2,3.8,gold,.9).box(-4.4,11,2.6,2,1.1,dark).as("piano").box(-4.4,9.4,.9,.5,.5,dark).as("bench").sofa(4.6,11.4,"#d9603f",3).low(4.6,8.8,1.6,1.2).tub(4.6,8.8,1.3,.14,gold,4.4,235,false).as("chandelier").lamp(-3.9,9,3.6).lamp(0,3,3.6);for(const x of [-2.6,2.6])k.tub(x,13.9,.4,1.7,gold).as("trophy");for(const x of [-6.9,6.9])k.plant(x,13.9).plant(x,1.2);return shell(16,15,"#7a4a30","#1f5f63","#d9b36a",{x:1.2,z:10.6},["suit",1.2,12.2],6)},
  // The cabin of the lift, just big enough to walk about in.
  lift(k){for(const x of [-1.1,1.1])for(const z of [1,3])k.put("spot",x,z,.34,.34,.04,"#ffe2b0",3.65,{glow:235});for(const s of [-1,1])k.put("handrail",s*2.02,2,.06,3,.08,gold,1);k.put("buttons",1.62,.06,.34,.06,.9,gold,1);return shell(4.2,4,"#6a5240","#e2c48e",gold,{x:0,z:2},["suit",0,3],3.7)},
  courier(k){k.counter(0,6,4.4,teal,sun);for(let i=0;i<7;i++)k.box(-4+i%4*1,8.4-(i>3?.1:0),.8,.7,.6,["#d9a566","#c98f4e"][i%2],i>3?.62:0).as("parcels",{n:i});k.screen(1.8,8.95,3.2,1.7,1.1,"#bfeadf",90).box(-4.6,3.4,.6,2.4,.5,wood).as("bench").box(5.3,3,.3,2.6,2.2,sun).as("pigeon").lamp(0,5.4).lamp(-3.6,3).rug(0,3.4,3.4,2.4,pink);return shell(11,9,"#caa27a","#33a7a0","#d5443c",{x:0,z:4.8},["skater",0,7.2])},
  light(k){k.tub(0,4.5,1.1,6,milk).as("spiral").reach(0,4.5,4,4,6,.3).box(2.4,7,1.4,.8,.9,wood).as("desk").tub(-2.7,7,.5,1.2,red).as("buoy").lamp(-2.8,3.4,3.4).lamp(2.4,6.6).mark("stairs",-2,2.6);
    // The wall goes round, and so do the first steps: a block for each piece, turned the way it stands.
    const turned=(x:number,z:number,w:number,d:number,h:number,turn:number)=>{k.put("none",x,z,w,d,h,milk);Object.assign(k.things.at(-1)!,{solid:true,turn})};
    for(let i=1;i<12;i++){const a=i*Math.PI/6;turned(-Math.sin(a)*5.4,4.5-Math.cos(a)*5.4,2.4,2,6.4,-a)}
    for(let i=1;i<6;i++){const a=.4+i*.31;turned(-Math.sin(a)*1.7,4.5-Math.cos(a)*1.7,.8,1.2,1.2,Math.PI-a)}
    return {...shell(9.6,9,"#9a8f80","#f4efe2",red,{x:2.4,z:5.9},["lifeguard",2.4,7.75],6.4),round:4.4,sign:{y:2.7,h:.36,wide:2}}},
  hangar(k){k.counter(-4.4,9.6,3.4,blue).screen(-4.4,12.9,4,2,1.4,"#8fd8ff",90).box(2.6,7.6,2.2,6.8,1.9,red).as("craft");for(let i=0;i<3;i++)k.tub(-6,2+i*1.2,.5,1,[sun,teal,red][i]).as("drum");return k.lamp(-4.4,9,4).lamp(5.6,3,5).lamp(5.6,11,5).mark("plane",.8,6),shell(16,13,"#8d8a92","#7a9fd6",sun,{x:-4.4,z:8.4},["lifeguard",-4.4,10.8],6)},
  park(k){k.counter(0,6.4,4,sun,dark).put("pegboard",0,8.92,6,.06,1.4,wood,1.1);for(const x of [-4.2,4.2])k.box(x,4.4,.7,.7,3.8,"#c9b8a2").as("pillar");k.box(-4,1.8,1.6,.6,.5,blue).as("bench").lamp(0,6).screen(4.4,8.95,1.6,1.6,1.4,blue,120);return shell(11,9,"#77798a","#c9b8a2",blue,{x:0,z:5.2},["retiree",0,7.6])},
  // Safe Enough: a desk, lockers and spare tires for whoever is learning, and the way out to the yard.
  school(k){
    k.counter(0,5.4,3.6,"#1f6f73",milk).rug(0,3,3.2,3.4,"#1f6f73").screen(0,13.9,7,2.2,1.25,"#bfeadf",100).box(0,12,3.4,1,.9,wood).as("desk").sofa(-7.6,2.4,teal).plant(-9,1).plant(9,1);for(let i=0;i<3;i++)k.put("monitor",-1.1+i*1.1,12.1,.8,.05,.55,dark,1.02);
    // What the cars have left of their tires, and somewhere to put on a brave face.
    k.box(9.4,6.6,.8,5,2,teal).as("lockers").box(7.2,6.6,.6,2.4,.5,wood).as("bench").rug(7.6,6.6,2.6,5.4,sun).table(5.4,2.6,sun);for(const [x,z,n] of [[8.9,11,4],[8.9,12.6,3],[7.4,12.8,4]])for(let i=0;i<n;i++)k.tub(x,z,.7,.32,dark,i*.34).as("tyre");
    k.box(-9.8,10,.12,3,2.8,"#c8d2d8",0,30,false).as("gate");
    return k.lamp(0,5,3.6).lamp(0,11,3.6).lamp(7,8,3.6).lamp(-7,8,3.6).mark("yard",-8.6,10),shell(20,14.4,"#dfe7ea","#f4f8f7","#1f6f73",{x:0,z:4.2},["suit",0,6.6],4.6);
  },
  // The yard behind it, coned off for learners.
  yard(k){
    for(const [x,z,w,d] of [[-27,4.1,5,.16],[-27,8.9,5,.16],[-24.5,6.5,.16,4.8],[4.4,37.4,8,.16],[4.4,42.6,8,.16],[8.4,40,.16,5.2]])k.box(x,z,w,d,.02,sun,0,0,false);
    // Old tires where people used to go straight on.
    for(const [x,z] of [[30.4,8],[30.4,10],[30.4,12],[30.4,24],[30.4,26],[-30.4,30],[-30.4,34],[-30.4,36],[-30.4,38],[20,42],[22,42]])for(let i=0;i<3;i++)k.tub(x,z,.62,.32,i%2?milk:dark,i*.33);
    // Over the rail: the back of the school, somewhere to sit and be nervous, and what the harbour did not collect.
    k.box(-6,-7,46,8,4.4,milk,0,0,false).box(-6,-7,46.4,8.4,.5,teal,4.4,0,false);for(let i=0;i<9;i++)k.box(-26+i*5,-2.95,2.6,.1,1.3,glass,1.6,20,false);
    for(let i=0;i<4;i++)k.box(2,51+i*1.5,30,1.5,.6+i*.7,[teal,milk,teal,milk][i],0,0,false);
    for(let i=0;i<11;i++)k.box(i<6?40:-41,3+i%6*8,5,7.4,2.7+(i*5%3)*2.7,many[i*3%7],0,0,false);
    for(const x of [-30.8,30.8])for(const z of [1,45])k.tub(x,z,.16,9,dark).box(x,z,1.6,1.2,.5,milk,9,120,false);
    return k.mark("start",-27,6.5),shell(64,46,"#5a5f75","#8fb7b3","#ffb52e",{x:-28,z:4},["lifeguard",-24.4,2.6],2.4)},
  // The five you can own.
  mango(k){k.counter(-4.6,8.4,3.6,sun,dark).bin(-3.4,8.42,"SLOW",blue,()=>.2).bin(-4.6,8.42,"STEADY",sun,()=>.34).bin(-5.8,8.42,"LOUD",red,i=>.3+i*5%3*.12).box(3.6,9,5.6,3,.5,dark).as("stage").box(3.6,10.9,5.6,.2,2.6,"#7a4f9e",.5).as("curtain").tub(2,9,.4,1.1,teal,.5).as("speaker").tub(5.2,9,.4,1.1,teal,.5).as("speaker").lamp(2.4,8,3.6,pink).lamp(4.8,8,3.6,"#4fe3ff").rack(-4,3.6).rack(-1.4,3.6,2).rack(1.2,3.6,4).rack(3.8,3.6,6).shelf(-4.4,10.7,4,3,1).lamp(-4.6,7).lamp(-1,3.6).rug(0,7.2,2.2,1.6,sun);return shell(13,11.4,"#7b4a52","#ffb52e","#d5443c",{x:-4.6,z:7.2},["skater",-4.6,9.6],4.4)},
  cup(k){k.counter(0,7.6,6.4,"#c96a4a",sun).disc(-5.2,11.3,.95,1.9,sun,170).as("neonsun").box(0,10.9,9,.2,3,milk).as("none").put("coffee",0,11.05,8.6,.6,1,milk).table(-4,3.4,sun).table(4,3.4,sun).table(0,3.2,milk).sofa(-4.6,9.4,sun).plant(5.4,9.8).plant(5.6,1).lamp(-4,3.4).lamp(4,3.4).lamp(0,7);return shell(12.6,11.4,"#e3c48e","#ffd26f","#f2a65a",{x:0,z:6.4},["foodie",0,8.8],4.7)},
  taco(k){k.counter(-3.4,7.6,4.6,red,sun).tub(3.6,9,2.2,.8,"#7b4a22").as("volcano").tub(3.6,9,1.6,1.7,"#8f5a2c",.8).as("none").table(-3.6,3,red).table(0,3.2,sun).table(3.8,3,teal).box(-3.4,10.6,5.4,.6,1.2,"#c8d2d8").as("kitchen").reach(-3.4,10.6,5.4,.6,1.2,1.2).screen(-4.7,10.95,2.5,1.05,2,sun).lamp(-3.6,3).lamp(3.8,3).lamp(-3.4,7);return shell(12.6,11.4,"#c9764e","#ffe08a",red,{x:-3.4,z:6.4},["foodie",-3.4,8.8],4.2)},
  raft(k){k.box(2.6,6.4,6,4,.46,milk).as("pool").put("raft",1.5,5.7,2.1,1.3,.42,sun,.36).put("raft",3.7,7.2,2.1,1.3,.42,red,.36,{n:1});for(let i=0;i<3;i++)k.box(5.1,2+i*.02,2.1,1.3,.42,many[i*2],i*.4).as("raft",{n:i});for(let i=0;i<4;i++)k.tub(-5.3,2.2,.8,.3,many[i],i*.32,0,true).as("float");k.put("oars",4.1,11.2,3,.1,1.8,wood,.9);k.counter(-4,7.4,3,teal).shelf(-3.6,10.6,4,2).lamp(-4,7).lamp(2.6,6,3.4,"#8fd8ff").plant(5.9,11);return shell(12.6,11.4,"#e3c48e","#8fd8ff",blue,{x:-4,z:6.2},["skater",-4,8.6])},
  sunset(k){k.rug(0,5.4,4,9,"#ff7a4d").counter(0,10.4,6,"#ff7a4d",gold).disc(0,13.9,1.2,2.2,"#ffb52e",190).as("neonsun").box(0,13.9,12,.2,4.4,"#6a3b7c").as("none").put("bar",0,13.85,9,.6,1,"#6a3b7c").sofa(-5.6,5,pink).sofa(5.6,5,pink).low(-5.6,3.2,1.3,.8).low(5.6,3.2,1.3,.8).plant(-7.4,1.2).plant(7.4,1.2);for(const x of [-3.4,3.4])for(const z of [3,8])k.tub(x,z,.4,5,milk).as("column");return k.lamp(0,9.6,3.8).lamp(-5.6,4,3.8).lamp(5.6,4,3.8),shell(17,14.2,"#f7dcc0","#ff9a7a","#6a3b7c",{x:0,z:9.2},["suit",0,11.6],5.9)},
};
const glass="#8fc7d8";
furniture.plan=(kind,seed,name)=>{
  const k=new Kit(),r=plans[kind](k,seed,name),b=board(r);
  if(kind!=="yard")for(const t of k.things){
    // From the door the name reads under every lamp: whatever hangs in front of it goes up until it clears the top of the board.
    if((t.as==="lamp"||t.as==="chandelier")&&Math.abs(t.x)-t.w/2-.5<b.wide/2)t.y=Math.max(t.y,Math.min(r.h-t.h-.05,2.95+(b.y+b.h*.72-2.95)*(t.z+t.w/2+2.45)/(r.d+2.45)+.06));
    // A rug begins where the mat at the door ends, and a shelf that stands free has goods on both sides.
    if(t.as==="rug"){const far=t.z+t.d/2,near=Math.max(1.42,t.z-t.d/2);t.z=(far+near)/2;t.d=far-near}
    if(t.as==="shelf"&&t.solid&&t.z<r.d-1.2)t.top="both";
  }
  return {...r,things:k.things,marks:k.marks,labels:k.labels}};
// Who comes in to look round, by what there is to see. Nobody here stretches or dances between the shelves.
furniture.trades={
  records:"skater suit tourist influencer",food:"foodie tourist suit retiree",taco:"foodie skater tourist",cafe:"influencer foodie suit tourist",cup:"suit influencer retiree foodie",mango:"influencer skater tourist",pawn:"tourist retiree skater suit",
  salon:"influencer suit tourist retiree",dentist:"retiree suit tourist",tattoo:"skater influencer tourist",gear:"tourist skater suit influencer",raft:"tourist skater suit",laundry:"retiree skater foodie",hotel:"tourist suit influencer retiree",crown:"suit influencer foodie",sunset:"influencer suit foodie",courier:"suit retiree tourist",hangar:"tourist suit retiree",
};
// How high the hips of somebody who sits on it are, over somebody who stands.
const seats:Record<string,number>={sofa:.0,stool:.03,barstool:.34,bench:.02};
// The first caller sits down where there is a seat, and the other looks round, an arm's length from the way in and from the counter.
furniture.guests=(t,r)=>{
  const g=t.game,l=r.layout,full=(o:Point,w=.5)=>r.world.hit(o.x,o.z,w,up,1.7,.2),out:Actor[]=[],free=l.things.filter(o=>o.as&&o.as in seats&&o.z>1.9&&(o.as==="sofa"||r.kind!=="dentist"&&r.kind!=="tattoo"));
  for(const [i,[id,who]] of callers(r.door,r.kind).entries()){
    const o=!i&&free.length?free[hash(r.door.id,"seat")%free.length]:undefined;let p:Actor;
    if(o){
      // On a stool he faces the table or the bar beside it, on anything else the door.
      const near=o.as==="stool"||o.as==="barstool"?l.things.filter(e=>e.as==="table"||e.as==="counter"||e.as==="recliner"||e.as==="bed").sort((a,b)=>Math.hypot(a.x-o.x,a.z-o.z)-Math.hypot(b.x-o.x,b.z-o.z))[0]:undefined,dx=near&&o.as==="stool"?near.x-o.x:0,dz=near?o.as==="stool"?near.z-o.z:1:-1,side=o.as==="sofa"?(hash(r.door.id,"side")%2-.5)*(o.w-1.2):0,q=r.at(o.x+side,o.z-(o.as==="sofa"?.12:0));
      p=g.person(id,"Guest",who,q.x,q.z,r.yaw+Math.atan2(-dx,dz),0,up+seats[o.as!]);Object.assign(p,{fixed:true,state:"still",clip:"sit"});const {x,z,y,yaw}=p;
      // Whoever sits keeps the seat and does not turn round to look, until something makes them get up.
      r.keep=()=>{if(p.state==="still")Object.assign(p,{x,z,y,yaw});else{p.clip=undefined;r.keep=undefined}};
    }else{
      const spot=()=>r.at((i?1:-1)*l.w*(.14+g.rng()*.24),2.2+g.rng()*(l.d-5.2));let q=spot();for(let n=0;n<16&&full(q);n++)q=spot();if(full(q))continue;
      p=g.person(id,"Guest",who,q.x,q.z,g.rng()*6,0,up);
    }
    p.cash=0;out.push(p);
  }
  if(r.kind!=="lift"){const [who,x,z]=l.clerk,c=r.at(x,z),to=r.at(l.desk.x,l.desk.z),a=g.person("clerk:"+r.door.id,"Clerk",who,c.x,c.z,Math.atan2(to.x-c.x,to.z-c.z),0,up);Object.assign(a,{fixed:true,state:"still",floor:undefined,cash:0});out.unshift(a)}
  return out;
};

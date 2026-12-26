// One entry for everything that moves. `fire` is each cylinder's place in the
// engine's cycle and `trim` how far it differs from its neighbours. Pipe
// lengths are in metres and set the exhaust's own notes. `gears` is engine
// speed for each km/h, and `direct` is how far road speed and throttle raise
// the revs when there is no gearbox. `tyre` is loudness and tilt against a car.
export type Extra=
  |["whine",{ratio:number;wheel:number;teeth:number;poles:number;level:number;brush?:number}]
  |["prop",{blades:number;level:number}]
  |["turbo",{hz:number;level:number}]
  |["hub",{teeth:number;links:number;wheel:number;level:number}]
  |["hull",{level:number;plane:number}]
  |["chain",{links:number;level:number}];
export type Motor={
  fire:number[];trim:number[];bank:number[];runner:[number,number];pipe:number;tail:number;muffle:number;
  open:number;intake:[number,number,number][];block:number;roar:number;idle:number;top:number;gears:number[];
  turns:number;size:number;knock:number;sunk:number;level:number;direct?:[number,number];snap:number;
  tyre?:[number,number];cry:[number,number];extra:Extra[];
};
const even=(n:number)=>Array.from({length:n},(_,i)=>i/n);
const uneven=(n:number,by:number)=>Array.from({length:n},(_,i)=>by*Math.sin(i*2.4+.7));
const base:Motor={fire:[],trim:[],bank:[],runner:[.4,.45],pipe:2.4,tail:.6,muffle:600,open:17,intake:[],block:1,roar:.8,idle:800,top:6000,gears:[],
  turns:2,size:1,knock:0,sunk:0,level:1,snap:1,tyre:[0,0],cry:[1,1],extra:[]};
const engine=(n:number,by:number,m:Partial<Motor>):Motor=>({...base,fire:even(n),trim:uneven(n,by),bank:even(n).map((_,i)=>i%2),...m});
const still=(extra:Extra[],m:Partial<Motor>={}):Motor=>({...base,extra,...m});
export const motors:Record<string,Motor>={
  hatch:{...base,fire:[0,.2515,.4985,.752],trim:[0,-.09,.07,-.04],bank:[0,1,1,0],runner:[.38,.47],pipe:2.5,tail:.62,muffle:620,
    open:17,intake:[[92,2.1,1],[228,3,.62],[455,3.4,.4],[890,2.6,.16]],idle:830,top:6100,gears:[132,76,51,38.5,31]},
  sedan:engine(6,.05,{runner:[.5,.66],pipe:2.7,tail:.7,muffle:560,open:20,intake:[[84,2,1],[200,2.8,.7],[420,3.2,.4]],block:.8,size:.9,roar:.9,level:.8,idle:700,top:6200,gears:[116,70,49,37,29]}),
  taxi:engine(8,.07,{bank:[0,0,1,0,1,1,0,1],runner:[.52,.68],pipe:2.9,tail:.75,muffle:430,open:21,intake:[[78,2,1],[172,2.6,.6],[360,3,.3]],block:.7,size:.82,roar:.6,idle:640,top:5000,gears:[105,60,39,28]}),
  convertible:engine(4,.05,{bank:[0,1,1,0],runner:[.6,.74],pipe:1.9,tail:.42,muffle:920,open:22,intake:[[118,2.4,1],[304,3.2,.9],[640,3.6,.66],[1250,2.6,.3]],roar:1.25,idle:870,top:7200,gears:[140,84,60,47,38]}),
  coupe:engine(6,.035,{runner:[.58,.61],pipe:1.35,tail:.34,muffle:1350,open:26,intake:[[165,2.6,1],[342,3.4,1.1],[720,3.8,.85],[1480,3,.42]],block:.9,roar:1.5,level:0.75,idle:900,top:8200,gears:[112,72,52,41,34,28],tyre:[1.5,.6]}),
  // A loose old eight on short pipes, and the twelve that Duke had plated.
  comet:engine(8,.24,{fire:[0,.108,.25,.372,.5,.612,.75,.878],bank:[0,0,1,0,1,1,0,1],runner:[.5,1.02],pipe:1.7,tail:.62,muffle:880,open:23,intake:[[120,2.4,1],[290,3.2,1],[610,3.4,.6]],block:.42,size:1,roar:.8,level:.95,idle:820,top:7000,gears:[104,70,52,41,33,27],snap:.5,tyre:[-3,.6],cry:[1.02,1],extra:[["turbo",{hz:7600,level:.35}]]}),
  gold:engine(12,.1,{bank:[0,1,0,1,0,1,0,1,0,1,0,1],runner:[.44,.74],pipe:1.55,tail:.3,muffle:1250,open:26,intake:[[190,2.6,1],[430,3.4,1],[880,3.4,.6]],block:.26,size:1.1,roar:.5,level:.95,idle:900,top:7800,gears:[108,72,53,42,34,28],snap:.45,tyre:[-3,.6],cry:[1.05,1]}),
  buggy:engine(4,.09,{bank:[0,1,1,0],runner:[.34,.62],pipe:.9,tail:.28,muffle:980,open:22,intake:[[130,2.2,1],[290,3,.8],[610,3,.5]],block:1.6,size:1.05,roar:1.4,level:.72,idle:900,top:6200,gears:[126,82,58,44],snap:.7,tyre:[0,1],cry:[.92,.9]}),
  wagon:engine(6,.17,{runner:[.32,.55],pipe:3.1,tail:.5,muffle:560,open:14,intake:[[70,1.8,1.2],[196,2.4,.7],[410,2.4,.5]],block:1.5,size:.88,roar:1,level:0.72,idle:610,top:4200,gears:[78,46,30],tyre:[-1,-1],cry:[.86,1]}),
  pickup:engine(8,.09,{bank:[0,1,0,1,1,0,1,0],runner:[.44,.71],pipe:3.2,tail:.9,muffle:520,open:22,intake:[[66,1.9,1.1],[150,2.4,.8],[330,2.8,.36]],block:.8,size:.78,roar:1,level:0.9,idle:600,top:5200,gears:[98,56,37,26],tyre:[2,.7],cry:[.84,1]}),
  camper:engine(5,.08,{bank:[0,1,0,1,0],runner:[.4,.52],pipe:3.3,tail:.7,muffle:480,open:16,intake:[[84,2,1],[210,2.6,.5]],block:1.2,size:.8,knock:.75,roar:.7,level:0.5,idle:790,top:4300,gears:[120,66,43,31],tyre:[1.5,-.6],cry:[.78,.9],extra:[["turbo",{hz:5200,level:.5}]]}),
  van:engine(4,.07,{bank:[0,1,1,0],runner:[.36,.48],pipe:3.4,tail:.6,muffle:470,open:16,intake:[[88,2,1],[220,2.8,.5]],block:1.25,size:.84,knock:1,roar:.7,level:0.48,idle:800,top:4300,gears:[115,64,42,31],tyre:[1.5,-.4],cry:[.8,1],extra:[["turbo",{hz:6400,level:.6}]]}),
  bus:engine(6,.05,{runner:[.7,.95],pipe:3.8,tail:1.1,muffle:360,open:15,intake:[[58,1.8,1.2],[128,2.2,.7],[285,2.6,.3]],block:1.5,size:.56,knock:.8,roar:.7,level:0.5,idle:640,top:2300,gears:[78,46,30,21],snap:1.7,tyre:[4,-1.2],cry:[.62,1],extra:[["turbo",{hz:3900,level:1}]]}),
  cart:still([["whine",{ratio:12.3,wheel:.45,teeth:15,poles:2,level:1.4,brush:1}]],{tyre:[-7,.5],cry:[1.25,.7]}),
  bmx:still([["hub",{teeth:48,links:25,wheel:.5,level:1.3}]],{tyre:[-13,2],cry:[1.6,.4]}),
  moto:engine(2,.05,{fire:[0,.375],runner:[.62,.66],pipe:.95,tail:.36,muffle:1250,open:24,intake:[[140,2.4,1],[330,3,.9],[760,3,.5]],block:1.5,size:1.25,roar:1.5,level:0.78,idle:1250,top:8800,gears:[150,100,76,61,52,46],snap:.55,tyre:[-6,1.5],cry:[1.25,.8],extra:[["chain",{links:44,level:.7}]]}),
  launch:engine(6,.09,{runner:[.45,.6],pipe:1.5,tail:.5,muffle:520,open:19,intake:[[96,2.1,1],[240,2.8,.5]],block:.7,size:.85,sunk:.7,roar:.7,level:0.8,idle:680,top:4500,direct:[.6,.34],tyre:undefined,cry:[1,0],extra:[["hull",{level:1,plane:1}]]}),
  jetski:engine(3,.05,{bank:[0,1,0],runner:[.4,.5],pipe:.8,tail:.3,muffle:980,open:24,intake:[[160,2.5,1],[380,3.2,.7]],block:.8,size:1.15,sunk:.5,roar:1.2,level:0.8,idle:1400,top:7600,direct:[.46,.5],tyre:undefined,cry:[1,0],extra:[["hull",{level:.65,plane:1.4}],["whine",{ratio:14,wheel:.9,teeth:9,poles:1,level:.5}]]}),
  tug:engine(6,.05,{runner:[1.1,1.5],pipe:5.2,tail:1.6,muffle:330,open:14,intake:[[46,1.7,1.2],[104,2,.6]],block:1.7,size:.42,knock:.85,roar:.8,level:0.45,idle:340,top:900,direct:[.36,.6],tyre:undefined,cry:[1,0],extra:[["turbo",{hz:3100,level:1.1}],["hull",{level:.7,plane:0}]]}),
  // Forty years old and in no hurry. You can count the strokes.
  ferry:engine(6,.14,{runner:[1.6,2.1],pipe:7.5,tail:2,muffle:300,open:12,intake:[[38,1.6,1.2],[88,2,.7]],block:2.2,size:.3,knock:1.1,roar:.7,level:.6,idle:150,top:330,direct:[.36,.6],tyre:undefined,cry:[1,0],extra:[["turbo",{hz:2100,level:.8}],["hull",{level:1.1,plane:0}]]}),
  plane:engine(9,.1,{bank:[0,0,0,1,1,0,0,1,1],runner:[.5,.78],pipe:.75,tail:.4,muffle:760,open:18,intake:[[90,2,1],[210,2.6,.5]],block:.9,size:.75,roar:1.1,level:0.75,idle:560,top:2300,direct:[.12,.84],tyre:undefined,cry:[1,0],extra:[["prop",{blades:3,level:.55}],["hull",{level:.45,plane:1}]]}),
  racer:engine(6,.02,{fire:[0,.125,1/3,.4583,2/3,.7917],runner:[.42,.45],pipe:1.1,tail:.45,muffle:1500,open:34,intake:[[260,2.6,1],[610,3.2,.9],[1320,3.4,.6],[2600,2.6,.35]],block:.5,size:1.3,roar:1.2,level:.76,idle:4300,top:11800,gears:[200,123,88.7,68,54,45,36.3],snap:.2,tyre:[.5,.5],cry:[1.12,1],
    extra:[["turbo",{hz:9800,level:.4}],["whine",{ratio:22,wheel:.72,teeth:11,poles:3,level:.3}]]}),
};
// Other people's vehicles, drawn once at a steady pace. `pace` is the speed in
// metres a second that the moving loop was drawn at, and `loose` how many bits
// of tin on board are shaken by every turn of the engine.
const town={pace:14,gear:2};
export const passing:Record<string,{pace:number;gear?:number;surface?:string;loose?:number}>={
  hatch:town,sedan:{pace:14},taxi:town,coupe:{pace:14,gear:1},pickup:town,wagon:{pace:14,gear:1},van:town,convertible:town,bus:{pace:13,gear:3},moto:{pace:16,gear:2},buggy:{pace:18,gear:2},comet:{pace:24,gear:2},gold:{pace:24,gear:2},racer:{pace:55,gear:4},plane:{pace:38},ferry:{pace:2.7,surface:"water",loose:3},
};

// One entry for everything that moves. `fire` is each cylinder's place in the
// engine's cycle and `trim` how far it differs from its neighbours. Pipe
// lengths are in metres and set the exhaust's own notes. `gears` is engine
// speed for each km/h, and `direct` is how far road speed and throttle raise
// the revs when there is no gearbox. `tyre` is loudness and tilt against a car.
export type Extra=
  |["whine",{ratio:number;wheel:number;teeth:number;poles:number;level:number;brush?:number}]
  |["prop",{blades:number;level:number}]
  |["turbo",{hz:number;level:number}]
  |["track",{pitch:number;level:number}]
  |["hub",{teeth:number;links:number;wheel:number;level:number}]
  |["deck",{modes:[number,number,number][];level:number;axle:number}]
  |["runner",{level:number}]
  |["hull",{level:number;plane:number}]
  |["cable",{level:number;pitch:number}]
  |["blade",{level:number}]
  |["chain",{links:number;level:number}]
  |["strip",{pitch:number;level:number}];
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
const maple:[number,number,number][]=[[165,.05,1],[338,.05,.9],[612,.04,.75],[1080,.026,.6],[1870,.016,.42],[3150,.009,.3]];
const alloy:[number,number,number][]=[[240,.05,.6],[520,.05,.8],[1010,.045,.8],[1720,.035,.7],[2840,.024,.55],[4600,.014,.4]];
export const motors:Record<string,Motor>={
  hatch:{...base,fire:[0,.2515,.4985,.752],trim:[0,-.09,.07,-.04],bank:[0,1,1,0],runner:[.38,.47],pipe:2.5,tail:.62,muffle:620,
    open:17,intake:[[92,2.1,1],[228,3,.62],[455,3.4,.4],[890,2.6,.16]],idle:830,top:6100,gears:[132,76,51,38.5,31]},
  sedan:still([["whine",{ratio:9.1,wheel:.68,teeth:23,poles:4,level:.7}]]),
  taxi:engine(8,.07,{bank:[0,0,1,0,1,1,0,1],runner:[.52,.68],pipe:2.9,tail:.75,muffle:430,open:21,intake:[[78,2,1],[172,2.6,.6],[360,3,.3]],block:.7,size:.82,roar:.6,idle:640,top:5000,gears:[105,60,39,28]}),
  convertible:engine(4,.05,{bank:[0,1,1,0],runner:[.6,.74],pipe:1.9,tail:.42,muffle:920,open:22,intake:[[118,2.4,1],[304,3.2,.9],[640,3.6,.66],[1250,2.6,.3]],roar:1.25,idle:870,top:7200,gears:[140,84,60,47,38]}),
  coupe:engine(6,.035,{runner:[.58,.61],pipe:1.35,tail:.34,muffle:1350,open:26,intake:[[165,2.6,1],[342,3.4,1.1],[720,3.8,.85],[1480,3,.42]],block:.9,roar:1.5,level:0.75,idle:900,top:8200,gears:[112,72,52,41,34,28],tyre:[1.5,.6]}),
  wagon:engine(6,.17,{runner:[.32,.55],pipe:3.1,tail:.5,muffle:560,open:14,intake:[[70,1.8,1.2],[196,2.4,.7],[410,2.4,.5]],block:1.5,size:.88,roar:1,level:0.72,idle:610,top:4200,gears:[78,46,30],tyre:[-1,-1],cry:[.86,1]}),
  pickup:engine(8,.09,{bank:[0,1,0,1,1,0,1,0],runner:[.44,.71],pipe:3.2,tail:.9,muffle:520,open:22,intake:[[66,1.9,1.1],[150,2.4,.8],[330,2.8,.36]],block:.8,size:.78,roar:1,level:0.9,idle:600,top:5200,gears:[98,56,37,26],tyre:[2,.7],cry:[.84,1]}),
  camper:engine(5,.08,{bank:[0,1,0,1,0],runner:[.4,.52],pipe:3.3,tail:.7,muffle:480,open:16,intake:[[84,2,1],[210,2.6,.5]],block:1.2,size:.8,knock:.75,roar:.7,level:0.5,idle:790,top:4300,gears:[120,66,43,31],tyre:[1.5,-.6],cry:[.78,.9],extra:[["turbo",{hz:5200,level:.5}]]}),
  van:engine(4,.07,{bank:[0,1,1,0],runner:[.36,.48],pipe:3.4,tail:.6,muffle:470,open:16,intake:[[88,2,1],[220,2.8,.5]],block:1.25,size:.84,knock:1,roar:.7,level:0.48,idle:800,top:4300,gears:[115,64,42,31],tyre:[1.5,-.4],cry:[.8,1],extra:[["turbo",{hz:6400,level:.6}]]}),
  bus:engine(6,.05,{runner:[.7,.95],pipe:3.8,tail:1.1,muffle:360,open:15,intake:[[58,1.8,1.2],[128,2.2,.7],[285,2.6,.3]],block:1.5,size:.56,knock:.8,roar:.7,level:0.5,idle:640,top:2300,gears:[78,46,30,21],snap:1.7,tyre:[4,-1.2],cry:[.62,1],extra:[["turbo",{hz:3900,level:1}]]}),
  cart:still([["whine",{ratio:12.3,wheel:.45,teeth:15,poles:2,level:1.4,brush:1}]],{tyre:[-7,.5],cry:[1.25,.7]}),
  bike:still([["hub",{teeth:22,links:38,wheel:.68,level:1}]],{tyre:[-15,1.5],cry:[1.5,.35]}),
  cargo:still([["hub",{teeth:16,links:42,wheel:.6,level:1.15}]],{tyre:[-13,1],cry:[1.35,.35]}),
  bmx:still([["hub",{teeth:48,links:25,wheel:.5,level:1.3}]],{tyre:[-13,2],cry:[1.6,.4]}),
  scooter:still([["deck",{modes:alloy,level:.85,axle:.85}]],{tyre:undefined,cry:[1.9,.25]}),
  board:still([["deck",{modes:maple,level:1.25,axle:.53}]],{tyre:undefined,cry:[1.7,.4]}),
  moto:engine(2,.05,{fire:[0,.375],runner:[.62,.66],pipe:.95,tail:.36,muffle:1250,open:24,intake:[[140,2.4,1],[330,3,.9],[760,3,.5]],block:1.5,size:1.25,roar:1.5,level:0.78,idle:1250,top:8800,gears:[150,100,76,61,52,46],snap:.55,tyre:[-6,1.5],cry:[1.25,.8],extra:[["chain",{links:44,level:.7}]]}),
  sled:still([["runner",{level:.45}]],{tyre:undefined,cry:[1,0]}),
  snowmobile:engine(2,.06,{turns:1,runner:[.36,.4],pipe:1.1,tail:.3,muffle:1150,open:30,intake:[[190,2.4,1],[420,3,.8],[900,3,.5]],block:1,size:1.3,roar:1.6,level:0.66,idle:1700,top:8000,direct:[.42,.5],tyre:undefined,cry:[1,0],extra:[["track",{pitch:.073,level:1}]]}),
  plough:engine(6,.06,{runner:[.6,.86],pipe:2.1,tail:1.3,muffle:520,open:16,intake:[[64,1.8,1.1],[150,2.4,.6]],block:1.5,size:.55,knock:1.1,roar:.9,level:0.46,idle:660,top:2500,gears:[86,52,34,24],snap:1.6,tyre:[5,-.6],cry:[.6,.9],extra:[["turbo",{hz:4300,level:1}],["blade",{level:1}]]}),
  kayak:still([["hull",{level:.45,plane:0}]],{tyre:undefined,cry:[1,0]}),
  launch:engine(6,.09,{runner:[.45,.6],pipe:1.5,tail:.5,muffle:520,open:19,intake:[[96,2.1,1],[240,2.8,.5]],block:.7,size:.85,sunk:.7,roar:.7,level:0.8,idle:680,top:4500,direct:[.6,.34],tyre:undefined,cry:[1,0],extra:[["hull",{level:1,plane:1}]]}),
  jetski:engine(3,.05,{bank:[0,1,0],runner:[.4,.5],pipe:.8,tail:.3,muffle:980,open:24,intake:[[160,2.5,1],[380,3.2,.7]],block:.8,size:1.15,sunk:.5,roar:1.2,level:0.8,idle:1400,top:7600,direct:[.46,.5],tyre:undefined,cry:[1,0],extra:[["hull",{level:.65,plane:1.4}],["whine",{ratio:14,wheel:.9,teeth:9,poles:1,level:.5}]]}),
  tug:engine(6,.05,{runner:[1.1,1.5],pipe:5.2,tail:1.6,muffle:330,open:14,intake:[[46,1.7,1.2],[104,2,.6]],block:1.7,size:.42,knock:.85,roar:.8,level:0.45,idle:340,top:900,direct:[.36,.6],tyre:undefined,cry:[1,0],extra:[["turbo",{hz:3100,level:1.1}],["hull",{level:.7,plane:0}]]}),
  plane:engine(9,.1,{bank:[0,0,0,1,1,0,0,1,1],runner:[.5,.78],pipe:.75,tail:.4,muffle:760,open:18,intake:[[90,2,1],[210,2.6,.5]],block:.9,size:.75,roar:1.1,level:0.75,idle:560,top:2300,direct:[.12,.84],tyre:undefined,cry:[1,0],extra:[["prop",{blades:3,level:.55}],["hull",{level:.45,plane:1}]]}),
  racer:engine(6,.02,{fire:[0,.125,1/3,.4583,2/3,.7917],runner:[.42,.45],pipe:.7,tail:.3,muffle:3000,open:34,intake:[[260,2.6,1],[610,3.2,.9],[1320,3.4,.6],[2600,2.6,.35]],block:.5,size:1.3,roar:1.7,level:0.45,idle:4300,top:11800,gears:[200,123,88.7,68,54,45,36.3],snap:.2,tyre:[2,.5],cry:[1.12,1],
    extra:[["turbo",{hz:9800,level:1.3}],["whine",{ratio:22,wheel:.72,teeth:11,poles:3,level:.45}],["strip",{pitch:.42,level:1}]]}),
  ferry:engine(8,.04,{runner:[1.3,1.7],pipe:6.5,tail:2,muffle:260,open:14,intake:[[40,1.7,1]],block:1.4,size:.38,knock:.6,roar:.6,level:0.5,idle:380,top:900,direct:[.5,.4],tyre:undefined,cry:[1,0],extra:[["hull",{level:1.1,plane:0}]]}),
  funicular:still([["cable",{level:1,pitch:.62}],["whine",{ratio:9,wheel:.8,teeth:14,poles:2,level:.6}]],{tyre:undefined,cry:[1,0]}),
  chair:still([["cable",{level:.55,pitch:.28}]],{tyre:undefined,cry:[1,0]}),
  wheel:still([["cable",{level:.4,pitch:1.1}]],{tyre:undefined,cry:[1,0]}),
};
// Top speed and pull of the services, which have no entry in the garage.
export const crew:Record<string,{max:number;power:number}>={ferry:{max:14,power:1},funicular:{max:7,power:1.4},chair:{max:5,power:1.4},wheel:{max:5,power:1}};
// Other people's vehicles, drawn once at a steady pace. `pace` is the speed in
// metres a second that the moving loop was drawn at.
export const passing:Record<string,{pace:number;gear?:number;surface?:string}>={
  hatch:{pace:10,gear:2},sedan:{pace:10},wagon:{pace:10,gear:2},taxi:{pace:10,gear:2},van:{pace:10,gear:2},bus:{pace:11,gear:2},ferry:{pace:12,surface:"water"},funicular:{pace:6},chair:{pace:4},racer:{pace:55,gear:4},
};

import type { XYZ } from "./mesh.ts";

// Where a driver's hips, hands and feet go, and how far the back and the steering column lean. A door has the place of its hinge along the car, and its length.
export type Mount={seat:XYZ;hands:XYZ;feet:XYZ;lean:number;rake:number;turns:number;stand?:boolean;size?:number;door?:[number,number]};
export const mounts:Record<string,Mount>={
  coupe:{seat:[.37,.39,-.13],hands:[.17,.80,.40],feet:[.1,.2,.78],lean:-.46,rake:.42,turns:4.4,door:[0.86,1.49]},
  sedan:{seat:[.37,.46,.04],hands:[.17,.865,.52],feet:[.1,.24,.92],lean:-.34,rake:.42,turns:4.4,door:[1,1.14]},
  hatch:{seat:[.35,.48,-.05],hands:[.17,.885,.39],feet:[.1,.25,.78],lean:-.34,rake:.45,turns:4.2,door:[0.89,1.1]},
  taxi:{seat:[.37,.51,.04],hands:[.18,.90,.52],feet:[.1,.25,.92],lean:-.32,rake:.52,turns:4.8,door:[1,1.1]},
  wagon:{seat:[.37,.48,.02],hands:[.18,.90,.50],feet:[.1,.25,.88],lean:-.32,rake:.52,turns:4.8,door:[1.02,1.22]},
  pickup:{seat:[.39,.67,-.02],hands:[.18,1.07,.52],feet:[.1,.42,.88],lean:-.32,rake:.49,turns:4.8,door:[1.05,1.39]},
  van:{seat:[.44,.70,.82],hands:[.18,1.12,1.34],feet:[.1,.42,1.62],lean:-.3,rake:.73,turns:4.6,door:[1.6,1.2]},
  camper:{seat:[.46,.98,1.40],hands:[.18,1.36,2.0],feet:[.1,.72,2.3],lean:-.28,rake:.73,turns:4.8,door:[2.28,1.1]},
  bus:{seat:[.62,1.18,3.70],hands:[.21,1.54,4.34],feet:[.1,.92,4.5],lean:-.2,rake:1.01,turns:5},
  comet:{seat:[.35,.29,-.06],hands:[.17,.735,.38],feet:[.1,.19,.85],lean:-.44,rake:.31,turns:3.6,door:[1.02,1.49]},
  gold:{seat:[.35,.29,-.06],hands:[.17,.735,.38],feet:[.1,.19,.85],lean:-.44,rake:.31,turns:3.6,door:[1.02,1.49]},
  convertible:{seat:[.34,.42,-.38],hands:[.17,.80,.10],feet:[.1,.34,.55],lean:-.3,rake:.49,turns:4.2,door:[0.51,1.1]},
  buggy:{seat:[.30,.52,-.32],hands:[.15,.86,.12],feet:[.1,.42,.44],lean:-.26,rake:.45,turns:3.4},
  cart:{seat:[.27,.73,-.32],hands:[.155,.86,.19],feet:[.1,.34,.36],lean:-.1,rake:.73,turns:3},
  racer:{seat:[0,.24,-.12],hands:[.12,.60,.33],feet:[.07,.28,1.0],lean:-.55,rake:.38,turns:2.4},
  moto:{seat:[0,.86,-.30],hands:[.31,1.08,.27],feet:[.2,.40,-.17],lean:.42,rake:.44,turns:1},
  bmx:{seat:[0,.76,-.24],hands:[.3,.98,.32],feet:[.13,.33,-.03],lean:.4,rake:.29,turns:1},
  jetski:{seat:[0,.73,-.34],hands:[.305,1.03,.185],feet:[.36,.30,-.1],lean:.3,rake:.5,turns:.8},
  launch:{seat:[0,1.13,-.06],hands:[.17,1.0,.28],feet:[0,0,0],lean:.06,rake:.59,turns:2.6,stand:true},
  plane:{seat:[0,1.42,.18],hands:[.14,1.66,.74],feet:[.12,1.2,.85],lean:-.2,rake:.05,turns:1.6},
};
// The speed plate on every ride: height, distance back, width, and tilt from upright.
export const badges:Record<string,[number,number,number,number]>={
  comet:[.49,-2.196,.5,0],gold:[.49,-2.196,.5,0],convertible:[.52,-2.144,.5,0],buggy:[.52,-1.712,.34,0],cart:[.44,-1.224,.34,0],racer:[.97,-2.46,.6,.3],
  moto:[.69,-1.043,.22,.196],bmx:[.66,-.385,.24,.2],jetski:[.36,-1.5,.44,0],launch:[.86,-1.82,.7,.25],plane:[2.07,-4.64,.6,0],
  coupe:[.557,-2.245,.5,0],sedan:[.842,-2.412,.5,0],hatch:[.747,-1.977,.48,0],taxi:[.73,-2.455,.5,0],wagon:[.73,-2.584,.5,0],pickup:[.565,-2.747,.44,0],camper:[.575,-3.156,.5,0],van:[.87,-2.89,.5,0],bus:[.535,-5.264,.5,0],tug:[.5,-3.752,.8,0],
};

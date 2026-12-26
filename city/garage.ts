import type { XYZ } from "./mesh.ts";

// Where a driver's hips, hands and feet go, and how far the back and the steering column lean.
export type Mount={seat:XYZ;hands:XYZ;feet:XYZ;lean:number;rake:number;turns:number;stand?:boolean;size?:number};
export const mounts:Record<string,Mount>={
  coupe:{seat:[.37,.50,-.24],hands:[.17,.80,.40],feet:[.1,.2,.78],lean:-.38,rake:.42,turns:4.4},
  moto:{seat:[0,.96,-.26],hands:[.27,1.105,.225],feet:[.22,.38,-.14],lean:.52,rake:.5,turns:1},
  bmx:{seat:[0,.9,-.24],hands:[.24,1.07,.205],feet:[.13,.33,-.03],lean:.42,rake:.35,turns:1},
  jetski:{seat:[0,.95,-.36],hands:[.27,1.03,.24],feet:[.33,.42,-.1],lean:.36,rake:.5,turns:1.2},
  launch:{seat:[0,1.18,-.3],hands:[.17,1.06,.16],feet:[0,0,0],lean:.1,rake:.8,turns:2.6,stand:true},
  convertible:{seat:[.36,.71,-.36],hands:[.17,.92,.3],feet:[.12,.46,.4],lean:-.12,rake:1.07,turns:3},
  buggy:{seat:[.3,.78,-.36],hands:[.16,.98,.26],feet:[.12,.56,.3],lean:-.08,rake:1.12,turns:3},
  cart:{seat:[.29,.86,-.3],hands:[.15,1.02,.16],feet:[.12,.46,.3],lean:.02,rake:.97,turns:3},
  racer:{seat:[0,.5,-.18],hands:[.13,.78,.42],feet:[.1,.42,.75],lean:-.3,rake:1.2,turns:2.4},
  plane:{seat:[0,1.66,.22],hands:[.13,1.86,.72],feet:[.13,1.36,.9],lean:-.04,rake:1.27,turns:2},
};
// The speed plate on every ride: height, distance back, width, and tilt from upright.
export const badges:Record<string,[number,number,number,number]>={
  comet:[.565,-2.378,.86,0],gold:[.565,-2.378,.86,0],convertible:[.67,-2.225,.88,0],buggy:[.57,-1.59,.76,0],cart:[.5,-1.235,.7,0],racer:[1.0,-2.44,.68,0],
  moto:[.783,-1.046,.46,.233],bmx:[.693,-.58,.38,.245],jetski:[.66,-1.045,.8,0],launch:[.925,-1.7,.96,.3],plane:[2.07,-4.33,1.76,0],
  coupe:[.557,-2.245,.5,0],sedan:[.493,-2.392,.78,0],hatch:[.493,-2.037,.78,0],taxi:[.493,-2.507,.78,0],wagon:[.493,-2.592,.78,0],pickup:[.607,-2.637,.84,0],camper:[.99,-3.242,.9,0],van:[.736,-3.012,.9,0],bus:[.914,-5.317,1.1,0],tug:[1.24,-1.785,1.5,0],
};

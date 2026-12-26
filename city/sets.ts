import type { Block } from "./plan.ts";
import type { Set3 } from "./story.ts";

// What the film crew builds: where it stands, and what is in the way of feet and wheels. Measured from the middle of each set with its front along +z.
// The picture of it is in _city/props.ts, drawn to the same numbers.
const wall=(x:number,z:number,w:number,d:number,top:number,base=-.8,yaw=0):Block=>({kind:"wall",x,z,w,d,yaw,base,top,rise:0});
const deck=(x:number,z:number,w:number,d:number,top:number,base=-.8):Block=>({kind:"deck",x,z,w,d,yaw:0,base,top,rise:0});
const light=(x:number,z:number):Set3=>({x,z,yaw:Math.atan2(-x,410-z),blocks:[wall(0,0,2.4,2.4,4.6,-1)]});
// Four rows of three slots on the car deck of the ferry, bow first, measured from the middle of the ship.
export const berths:[x:number,z:number][]=[13.2,7.6,2,-3.6].flatMap(z=>[-2.95,0,2.95].map(x=>[x,z] as [number,number]));

export const sets:Record<string,Set3>={
  // A rainy street that is only a street from the south side. The lane from z -1.4 to 1.5 stays open from end to end.
  lot:{x:-138,z:337,y:1.2,yaw:0,blocks:[
    wall(1.75,-4.1,20.6,1.3,6),wall(-10,-2.5,.9,.9,8),wall(13.2,-2.5,.9,.9,8),wall(-9.6,4.4,1.5,2,1.5),wall(3,3.5,1.7,1.1,1.5),
    wall(-20,4.7,.9,.9,8),wall(30,4.5,.9,.9,5),wall(28.6,-5,3.4,.8,1.15),wall(17.6,-2.9,3.4,1.1,.95),wall(-5.3,-2.5,1.1,.4,1.9),wall(24.6,-3.2,1.3,.9,1.3),wall(-4,-8.2,2.8,1.4,1.7)]},
  // He pushes from the origin, so the train is all in front of him.
  carts:{x:-155,z:152,y:1.2,yaw:-Math.PI/2,blocks:[wall(0,1.95,.62,2.45,1.05,0)]},
  // Two things that are held, and one that stands at the kerb outside Mango Records.
  pads:{x:84,z:-182,y:1.7,yaw:0},clue:{x:80,z:-180,y:2.9,yaw:0},album:{x:-101.7,z:-122.1,y:1.2,yaw:-2.75,blocks:[wall(0,0,1.7,.8,1.1,0),wall(0,-.37,1.4,.1,2,0)]},
  // Inside the shop: his album in a rack by the door and everybody else's on the walls, and the list that falls out of the sleeve.
  stock:{x:-105.6,z:-119.1,y:200,yaw:0},list:{x:-105.6,z:-119.1,y:201,yaw:0},
  cart:{x:-160,z:152,y:1.2,yaw:0,blocks:[wall(0,0,.62,1,1.05,0)]},
  yard:{x:-144,z:474,y:1.2,yaw:0,blocks:[
    // The office is a passage: in at the south end, past the table, out at the north end.
    wall(35.5,-8,.16,8.8,2.9),wall(40.8,-8,.16,8.8,2.9),wall(36.9,-12.4,2.8,.16,2.9),wall(36.1,-3.6,1.2,.16,2.9),wall(40.1,-3.6,1.4,.16,2.9),wall(38.15,-8,5.6,9.2,3.1,2.75),
    wall(36.15,-8,1.1,2.3,.82),wall(36,-11.4,.8,1.3,1.35),wall(40.35,-6.4,.7,1.9,.85),
    wall(42.4,-4.5,.12,31,2.3),wall(42.4,23,.12,16,2.3),
    wall(26.3,7.2,1.3,3.6,1.5),wall(22.5,-4,1.1,1.1,1.1),wall(22.5,-4,.4,.4,9),
    wall(-7.15,-3.5,.45,.6,3),wall(-3.85,-3.5,.45,.6,3),wall(-5.5,-3.5,1.9,4.3,3.2,1.55),wall(-2.2,-5.2,1,.5,1.15),
    wall(-12,-22,2,4.6,1.5),wall(-8.6,-22,2,4.6,1.5),wall(-5.2,-22,2,4.6,1.5)]},
  // Scene 4: what the night shift's torches light up, the meter under the sheet, and the form he is reading.
  torch0:{x:-144,z:475,y:1.2,yaw:0},torch1:{x:-144,z:475,y:1.2,yaw:0},torch2:{x:-144,z:475,y:1.2,yaw:0},torch3:{x:-144,z:475,y:1.2,yaw:0},meter:{x:-152.6,z:452,y:1.2,yaw:0},form:{x:-107.62,z:466,y:2.055,yaw:Math.PI/2},
  tarps:{x:-150.4,z:488,y:1.2,yaw:0,blocks:[wall(-3.2,0,2,4.6,1.5),wall(0,0,2,4.6,1.5),wall(3.2,0,2,4.6,1.5)]},
  // Bow to the quay: yaw -PI/2. The deck is at the height of the quay, and the bow ramp reaches four metres over it.
  ferry:{x:184,z:389,y:0,yaw:-Math.PI/2,blocks:[
    deck(0,0,10,34,1.3,-1.4),wall(-4.8,-.2,.4,33.4,2.45,-1.4),wall(4.8,-.2,.4,33.4,2.45,-1.4),wall(0,-16.8,10,.4,2.45,-1.4),wall(-4.1,16.8,1.8,.4,2.45,-1.4),wall(4.1,16.8,1.8,.4,2.45,-1.4),
    wall(-4.55,-12,.5,8,5.4,1),wall(4.55,-12,.5,8,5.4,1),wall(0,-12,9.6,8,5.6,5.1),wall(0,-11.4,6.6,4.4,8.4,5.6)],
    open:[deck(0,19.4,6.2,5,1.34,.9)],shut:[wall(0,16.9,6.4,.3,5,-1.4)]},
  light0:light(205,410),light1:light(230,430),light2:light(260,440),light3:light(262,330),light4:light(240,345),
  // The cars come from the north. Everything but paint keeps 8.4 m from the middle of the road.
  grid:{x:28,z:-455,y:1.2,yaw:0,blocks:[
    wall(-11.3,0,1,1,9),wall(11.3,0,1,1,9),deck(12.9,-4,1.7,1.7,.8),deck(12.9,-5.7,1.7,1.7,.55),deck(12.9,-2.3,1.7,1.7,.35),wall(14.6,-4,.3,6.8,3.6),wall(8.9,-.9,.8,.8,1.7),
    wall(-10.4,-7.4,.25,11.4,1.1),wall(-10.4,7.4,.25,11.4,1.1),wall(10.4,7.4,.25,11.4,1.1),wall(10.4,-11,.25,4.2,1.1)]},
  box:{x:7.5,z:-454,y:1.2,yaw:0,blocks:[
    wall(-6.2,-3.6,.16,.16,3.6),wall(-6.2,3.6,.16,.16,3.6),wall(2.9,-3.6,.16,.16,3.6),wall(2.9,3.6,.16,.16,3.6),wall(-5.1,-1.4,1,3.6,2),wall(-5.1,2.4,.8,1.7,1.2),wall(6.8,2,1.5,3.2,1.2),wall(9.2,-3,.4,.4,2.6)]},
  drivein:{x:-338,z:109,y:1.2,yaw:0,blocks:[wall(-1.9,1.2,10.2,.4,1.1),wall(4.1,1.6,.3,.3,3.4),wall(11.6,-35,.2,.2,1.4)]},
  // The lights of the parked cars along the back of the drive-in, which come on one after another as its `t` goes up. Nothing solid.
  row:{x:-328.9,z:79,y:1.2,yaw:Math.PI},
  // Scene 8: the plan, on the hood of the blue hatch.
  chart:{x:-262,z:382.55,y:2.2,yaw:0},
  // Built against the front of the shut shop, with the door on the left as you look at it.
  garage:{x:-27,z:-469.5,y:1.2,yaw:0,blocks:[wall(-7.4,1.1,1.6,2.2,5.1),wall(1.7,1.1,5.8,2.2,5.1),wall(-3.9,1.1,5.4,2.2,5.1,2.7),wall(-5.4,.5,2.1,.9,.8),wall(-2.9,.35,2.4,.6,.95)]},
  clapper:{x:-27,z:-466,y:1.2,yaw:0,blocks:[wall(0,0,1.8,.5,2.4)]},
  // The end of the car park roof, and the twelve metres the crew built on to it. Front is the way he jumps. The railing runs along the whole edge but for the way out.
  roof:{x:-116,z:287.4,y:12,yaw:Math.PI/2,blocks:[deck(0,6,9.4,12.4,0,-.35),wall(9.7,-.25,10.4,.16,1.05,-.4),wall(-12.1,-.25,15.2,.16,1.05,-.4),wall(4.6,5.9,.16,12.2,1.05,-.4),wall(-4.6,5.9,.16,12.2,1.05,-.4),wall(5.8,-2.6,.5,.5,1.9),wall(4.5,11.8,.4,.4,-.3,-10.8),wall(-4.5,11.8,.4,.4,-.3,-10.8)]},
  // Safe Enough, out on the boardwalk: the signs of the four bays, what goes in them, and the evidence. The story says where each one is.
  bays:{x:63.4,z:-203,y:1.44,yaw:-Math.PI/2,blocks:[-6.6,-2.2,2.2,6.6].map(x=>wall(x,-1.45,2.3,.24,2.8,0))},
  photos:{x:-116.95,z:340,y:1.2,yaw:-Math.PI/2,blocks:[wall(0,0,1.3,.75,.55,0)]},
  // What Moxie lands on, a wheel off the car that did not get on the ferry, her card, and the street of paint in the yard behind the school, which is two hundred metres up.
  mat:{x:55.6,z:-189.2,y:1.44,yaw:0,blocks:[deck(0,0,3,3,.75,0)]},twin:{x:-127,z:337,y:1.2,yaw:.5},pass:{x:57,z:-193.4,y:2.7,yaw:0},course:{x:52,z:-196,y:200,yaw:0},dolly:{x:52,z:-196,y:200,yaw:0},crane:{x:52,z:-196,y:200,yaw:0},
  ...Object.fromEntries(["ninth",...[0,1,2,3,4,5,6,7].map(i=>"drum"+i),...[0,1,2,3].map(i=>"cloud"+i),...[0,1,2,3,4,5,6].map(i=>"plate"+i)].map(id=>[id,{x:60,z:-198,y:1.44,yaw:0}])),
  // The can with a name on it, on top of the others, and the red smoke behind Vale's plane.
  can:{x:59.48,z:180.62,y:114.095,yaw:Math.PI+.12},smoke:{x:318,z:330,y:-40,yaw:0},
  // What Vale filmed on Monday, in the yard: the copy, burning, with a stuntman in it.
  blaze:{x:-147,z:459,y:1.2,yaw:0,blocks:[]},
  dish:{x:71,z:176,y:113.2,yaw:0,blocks:[wall(12.4,3,2.2,2.2,1.4),wall(-10.4,2,1,1.6,1.7),wall(-11.8,4.6,1.7,.8,1.1)]},
  // The top of the stairs, on the same roof. The door swings out at t 1, and somebody can stand inside.
  hatch:{x:65,z:165.4,y:113.2,yaw:0,blocks:[wall(-1.05,-1.3,.9,2.6,2.7),wall(1.05,-1.3,.9,2.6,2.7),wall(0,-2.5,3,.2,2.7)],shut:[wall(0,-.1,1.2,.2,2.7)]},
  // Three big screens on the front of Crown Tower, over the shops.
  vision:{x:53,z:176,y:1.2,yaw:-Math.PI/2,blocks:[]},
  // The last morning. The roller door is solid until it is up, and the pavement in front is as wide as Khan says.
  shutter:{x:-27,z:-469.5,y:1.2,yaw:0,blocks:[],shut:[wall(-3.9,2.06,5.4,.2,2.7)]},sign:{x:-24.25,z:-467.05,y:1.84,yaw:0},kerb:{x:-28,z:-465,y:1.2,yaw:0,blocks:[deck(-.2,0,13.2,4.6,.12)]},account:{x:-25,z:-463,y:1.3,yaw:0},load:{x:0,z:-441,y:3.2,yaw:0},
  tenth:{x:191,z:138,y:3,yaw:.4,blocks:[wall(0,0,.62,1,1.05,0)]},
  // The corners nobody is told about.
  frames:{x:-105.06,z:257,y:1.2,yaw:Math.PI/2},view:{x:430,z:62,y:31,yaw:0},cross:{x:-117,z:97,y:2.3,yaw:0},notice:{x:-194,z:338,y:1.2,yaw:-Math.PI/2,blocks:[wall(0,-.03,1.2,.24,2.1)]},
  // The roller door of Nana's garage, and how far off the floor its foot is: `y` is that much above the kerb.
  roller:{x:-262,z:392.2,y:1.2,yaw:Math.PI,blocks:[wall(0,0,24,.4,7.4,0)]},
};

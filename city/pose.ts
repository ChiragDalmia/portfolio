// What a body can be told to do, and what it can be given to hold. Whoever draws people reads these.
export type Clip="sit"|"slump"|"lean"|"arms"|"shrug"|"point"|"wave"|"clap"|"bow"|"kneel"|"write"|"read"|"phone"|"push"|"carry"|"pat"|"listen"|"cheer"|"argue"|"salute"|"reach"|"look"|"up"|"talk"|"film"|"dance"|"laugh"|"crouch"|"drink";
export type Hold="umbrella"|"folded"|"clipboard"|"bolt"|"phone"|"camera"|"envelope"|"card"|"cup"|"megaphone"|"case"|"clapper"|"pen"|"keys"|"bill"|"wrench"|"mic"|"photo"|"film"|"sleeve"|"form"|"statement"|"can"|"torch"|"account"|"pads"|"record"|"glasses"|"hat";
// Something that stands in the street for a while: where it is, and how far through its move, from 0 to 1.
export type Pose={x:number;y:number;z:number;yaw:number;t:number;on:boolean;born:number};

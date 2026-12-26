// What is sold behind each door, and so what stands in its window.
export type Kind="records"|"food"|"cafe"|"pawn"|"salon"|"gear"|"laundry"|"hotel"|"project"|"crown"|"garage"|"villa"|"courier"|"light"|"hangar"|"park"|"school"|"yard"|"mango"|"cup"|"taco"|"raft"|"sunset";
export const kinds:Record<string,Kind>={
  "Mango Records":"records","Vinyl Fantasy":"records","Hot Dang Dogs":"food","Taco Volcano":"food","Guava Grill":"food","Big Fish Sushi":"food","Bao Down":"food","The Pickle Bar":"food","Taco Tuesday":"food",
  "Cup O' Sun":"cafe","Dr. Donut":"cafe","Lime Lounge":"cafe","Pawn Stars Moon":"pawn","Paradise Pawn":"pawn","Cash 4 Clams":"pawn","Neon Nails":"salon","Tiki Tattoo":"salon","Disco Dentist":"salon",
  "Wax & Fin":"gear","Rent-a-Raft":"gear","Snorkel Shack":"gear","Flip Flop Shop":"gear","Bongo Bikes":"gear","Lucky Laundry":"laundry",
};
export const styles:Record<string,Kind>={deco:"hotel",hut:"project",crown:"crown",garage:"garage",mansion:"villa",shack:"courier",lighthouse:"light",hangar:"hangar",parking:"park",school:"school"};
// The views behind the glass, in the order they are drawn in: see tools/art/shops.mjs.
export const views:Kind[]=["records","food","cafe","pawn","salon","gear","laundry","hotel","project","crown","mango","cup","taco","raft","sunset","courier"];
// Businesses that can be bought look like their own room, and not like any other shop of the kind.
const own:Record<string,Kind>={"Mango Records":"mango","Cup O' Sun":"cup","Taco Volcano":"taco","Rent-a-Raft":"raft","The Sunset 8":"sunset"};
export const view=(style:string,name="")=>Math.max(0,views.indexOf(own[name]??styles[style]??kinds[name]??"gear"));

import {drum,tuned,type Hit,type Tuned} from "./tuning.ts";

// Seven songs, written out as patterns. Sixteen steps make a bar, and bars are parted by "|".
// A drum pattern is loud, plain and quiet: X x o. A tuned pattern counts up the notes of the chord: 1 to 4, then 5 to 8 an octave higher.
// In the bass 1 is the root, 5 the fifth, 7 the seventh, 8 the octave, and "a" leans into the next root.
// A tune is written note:length, "-" is a rest, and a small letter after the length is the vowel it is sung on.
// `second` is another verse and `thin` a verse with half the band gone. The verses take turns.
export type Part="intro"|"verse"|"second"|"thin"|"build"|"chorus"|"bridge"|"outro"|"hush";
export const verses:Part[]=["verse","second","thin"];
export type Choir="stack"|"crowd"|"solo"|"hum"|"all";
type Track={on:Tuned|"sing"|`kit:${string}`;p?:string;t?:string;v:number;
  // What it plays in the last bar of the part. How far into the stakes it joins, and from which lap. Where nobody counts laps it is how often the refrain has been round.
  end?:string;from?:number;lift?:number;
  len?:number;pan?:number;wide?:number;cut?:number;up?:number;tape?:number;choir?:Choir;late?:number};
type Section={bars:number;chords:string;gain?:number;tracks:Track[]};
export type Song={bpm:number;swing?:number;
  // Semitones from the city's own D minor, for the short phrases that answer what you do.
  key:number;
  // Tells its story in order, whatever happens outside.
  calm?:boolean;
  // Played for nerves: how close the trouble has to be before the band joins in. Speed alone does not move it.
  tense?:number;
  // It grows with the laps of the race. Any other song grows every time the refrain comes round.
  laps?:boolean;
  // Key changes, one for each size it has grown. In the last one of the race everybody sings along.
  climb?:number[];
  parts:Partial<Record<Part,Section>>&{verse:Section;chorus:Section}};

// The hook that everything comes back to.
const hook="A4:3 A4:3 G4:2 E4:6 G4:2 | B4:3 B4:3 A4:2 G4:6 A4:2 | D5:3 C5:3 B4:2 G4:4 A4:2 B4:2 | C5:6a B4:2 A4:8a | A4:3 A4:3 G4:2 E4:6 G4:2 | B4:3 B4:3 A4:2 G4:6 A4:2 | E5:6a D5:2 C5:4 B4:2 C5:2 | D5:10a -:2 B4:2 A4:2";
const riff="E1:2 -:1 E2:1 -:2 D2:1 E2:1 -:2 G1:2 A1:1 -:1 B1:1 D2:1 | E1:2 -:1 E2:1 -:2 D2:1 E2:1 -:2 A1:1 Bb1:1 B1:2 D2:2";
const strut=riff+" | A1:2 -:1 A2:1 -:2 G2:1 A2:1 -:2 C2:2 D2:1 -:1 E2:1 G2:1 | E1:2 -:1 E2:1 -:2 D2:1 E2:1 -:2 A1:1 Bb1:1 B1:2 D2:2 | E1:2 -:1 E2:1 -:2 D2:1 E2:1 -:2 G1:2 A1:1 -:1 B1:1 D2:1 | E1:2 -:1 E2:1 -:2 D2:1 E2:1 -:2 A1:1 Bb1:1 B1:2 D2:2 | A1:2 -:1 A2:1 -:2 G2:1 A2:1 -:2 C2:2 D2:1 -:1 E2:1 G2:1 | B1:2 -:1 B2:1 -:2 A2:1 B2:1 -:2 F#2:2 D#2:2 F#2:2";
const shout="E5:4 D5:2 E5:4 G5:4 E5:2 | F#5:4 D#5:2 B4:6 -:4 | E5:4 D5:2 E5:4 G5:4 A5:2 | B5:3 A5:3 G5:2 E5:6 -:2 | E5:4 D5:2 E5:4 G5:4 E5:2 | F#5:4 D#5:2 B4:4 D#5:2 F#5:4 | G5:6 F#5:2 E5:4 D5:4 | C#5:4 E5:4 G5:4 B5:4";
const beat:Track[]=[{on:"kit:kick",p:"X...X...X...X...",v:.8},{on:"kit:clap",p:"....X.......X...",v:.42,pan:.06},{on:"kit:snare",p:"....X.......X...",v:.5}];
// Two hands that have nothing to say, and one string that has.
const grief:Track[]=[{on:"keys",p:"..2...3...4...3.",v:.4,len:10,pan:-.12},{on:"keys",p:"1...............",v:.62,len:16,up:-24,pan:-.16},{on:"bow",p:"1...............",v:.3,len:16,up:-12,cut:1100,from:.02}];
export const songs:Record<string,Song>={
  // A wet night, headlights and a stranger in the passenger seat.
  take:{bpm:128,key:-5,parts:{
    intro:{bars:4,chords:"Am7 Am7 Fmaj7 G",gain:1.1,tracks:[
      {on:"steel",p:"1.3.5.3.2.4.6.4.",v:.55,wide:.6,len:1.4,tape:.5},{on:"lead",p:"5.7.6.8.5.7.6.8.",v:.3,wide:.5,len:.8,cut:2200,tape:.5},{on:"pad",p:"P",v:.9,cut:2600},
      {on:"bass",p:"1..1..1.1..1..1.",v:.62,len:1.4},{on:"kit:kick",p:"X.......X.......|X...X...X...X...",v:.62},{on:"kit:shaker",p:"o.x.o.x.o.x.o.x.",v:.24,pan:-.28},{on:"kit:riser",p:"................",end:"X...............",v:.24}]},
    verse:{bars:8,chords:"Am7 Am7 Fmaj7 Fmaj7 Dm7 Dm7 G E7",gain:1.05,tracks:[
      {on:"kit:kick",p:"X...X...X...X...",v:.72},{on:"kit:snare",p:"....X.......X...",v:.36,end:"....X.......X.ox"},{on:"kit:hat",p:"..x...x...x...x.",v:1.5,pan:.22},{on:"kit:hat",p:".o.o.o.o.o.o.o.o",v:.8,pan:.3,from:.4},{on:"kit:shaker",p:"o.x.o.x.o.x.o.x.",v:.2,pan:-.3},
      {on:"bass",p:"1.1.8.1.1.1.8.7.",v:.7,len:1.3,end:"1.1.8.1.1.1.8.a."},{on:"pad",p:"P",v:.66,cut:2400},{on:"steel",p:"3.51.35.13.51.5.",v:.42,wide:.5,len:1,tape:.35},
      {on:"lead",p:"1234321234123432",v:.24,wide:.55,len:.8,up:12,cut:2600,from:.5},
      {on:"tine",t:"-:2 E4:2 -:2 E4:2 D4:2 C4:4 -:2 | -:2 A3:2 C4:2 D4:2 E4:6 -:2 | -:2 E4:2 -:2 E4:2 D4:2 C4:4 -:2 | -:2 A3:2 C4:2 D4:2 C4:6 -:2 | -:2 F4:2 -:2 F4:2 E4:2 D4:4 -:2 | -:2 A3:2 D4:2 E4:2 F4:6 -:2 | -:2 D4:2 -:2 G4:2 F4:2 D4:4 -:2 | -:2 B3:2 D4:2 E4:2 G#4:6 -:2",v:.5,up:12,tape:.45}]},
    second:{bars:8,chords:"Fmaj7 Fmaj7 G G Am7 Am7 Dm7 E7",gain:1.05,tracks:[
      {on:"kit:kick",p:"X...X...X...X.x.",v:.74},{on:"kit:snare",p:"....X.......X...",v:.4,end:"....X..xX.xXXXxX"},{on:"kit:hat",p:"..x...x...x...x.",v:1.6,pan:.22},{on:"kit:hat",p:".o.o.o.o.o.o.o.o",v:.8,pan:.3},{on:"kit:tom",p:"................|..........x..x..",v:.34,pan:-.24},{on:"kit:shaker",p:"o.x.o.x.o.x.o.x.",v:.2,pan:-.3},
      {on:"bass",p:"1.1.8.1.5.1.8.7.|1.1.8.1.5.3.1.a.",v:.72,len:1.3},{on:"pad",p:"P",v:.7,cut:3000,wide:.5},{on:"steel",p:"5.31.53.15.31.3.",v:.4,wide:.5,len:1,tape:.35},{on:"lead",p:"5.7.6.8.5.7.6.8.",v:.24,wide:.55,len:.8,cut:3000,tape:.3},
      {on:"tine",t:"-:2 A4:2 -:2 C5:2 A4:2 F4:4 -:2 | -:2 E4:2 G4:2 A4:2 C5:6 -:2 | -:2 B4:2 -:2 D5:2 B4:2 G4:4 -:2 | -:2 G4:2 A4:2 B4:2 D5:6 -:2 | -:2 C5:2 -:2 E5:2 C5:2 A4:4 -:2 | -:2 A4:2 C5:2 D5:2 E5:6 -:2 | -:2 F5:2 -:2 E5:2 D5:2 A4:4 -:2 | -:2 B4:2 D5:2 E5:2 G#5:6 -:2",v:.56,tape:.45}]},
    build:{bars:4,chords:"Dm7 F G E7",gain:.95,tracks:[
      {on:"kit:kick",p:"X...X...X...X...|X...X...X...X...|X.x.X.x.X.x.X.x.",end:"X.x.X.x.XxXx....",v:.7},{on:"kit:snare",p:"................|....x.......x...|x.x.x.x.x.x.x.x.",end:"xxxxxxxxXXXX....",v:.34},{on:"kit:shaker",p:"oxoxoxoxoxoxoxox",v:.22,pan:-.3},{on:"kit:riser",p:"................",end:"X...............",v:.42},
      {on:"bass",p:"1.1.1.1.1.1.1.1.",end:"1.1.1.1.1.1.....",v:.7,len:1.2},{on:"pad",p:"P",v:.9,cut:5200},{on:"lead",p:"1.3.5.3.2.4.6.4.",v:.34,wide:.5,len:1,up:12,cut:4600,tape:.4},
      {on:"sing",choir:"stack",t:"D4:8 F4:8 | A4:8 C5:8 | B4:8 D5:8 | E5:12a -:4",v:.62}]},
    chorus:{bars:8,chords:"F G Em7 Am7 F G C G/B",gain:1.12,tracks:[
      ...beat,{on:"kit:open",p:"..X...X...X...X.",v:.34,pan:.2},{on:"kit:shaker",p:"oxxxoxxxoxxxoxxx",v:.22,pan:-.34},{on:"kit:tom",p:"................",end:"..........x.x.XX",v:.5,pan:-.2},{on:"kit:snare",p:".......o........|.......o.....o.o",v:.4},{on:"kit:cymbal",p:"X...............|................|................|................",v:.4,pan:.24},
      {on:"bass",p:"1.881.881.881.88|1.881.881.881.a8",v:.84,len:1.1},{on:"pad",p:"P",v:1.05,cut:7000,wide:.8},{on:"brass",p:"P",v:.32,len:14,cut:2600,lift:0,from:.55},
      {on:"lead",p:"5678765876586756",v:.3,wide:.75,len:.8,cut:7000,tape:.3},{on:"bar",t:"-:10 A5:2 G5:2 E5:2 | -:10 B5:2 G5:2 D5:2 | -:10 G5:2 E5:2 B4:2 | -:10 A5:2 E5:2 C5:2 | -:10 A5:2 G5:2 E5:2 | -:10 B5:2 G5:2 D5:2 | -:10 G5:2 E5:2 G5:2 | -:10 G5:2 A5:2 B5:2",v:.55,pan:.4,tape:.5},
      {on:"lead",t:hook,v:.36,pan:-.1,cut:5200,tape:.3},
      // Every time it returns there is more of it: strings, then drums and the tune an octave up, then horns.
      {on:"bow",p:"P",v:.32,len:16,up:12,cut:5000,wide:.8,lift:1},{on:"kit:tom",p:"X..x..x...x..x..",v:.36,pan:-.3,lift:2},{on:"lead",t:hook,v:.3,up:12,pan:.2,cut:6400,tape:.3,lift:2},{on:"brass",p:"C.....C...C.....|C.....C.....C.C.",v:.42,len:2,cut:3600,wide:.7,up:12,lift:3},{on:"kit:hat",p:"xxxxxxxxxxxxxxxx",v:1.3,pan:-.3,lift:3},
      {on:"sing",choir:"stack",t:hook,v:1}]},
    bridge:{bars:8,chords:"F C/E Dm7 Am7 F C/E G G",gain:.8,tracks:[
      {on:"kit:kick",p:"X.........x.....",v:.66,end:"X...X...X.x.X.x."},{on:"kit:clap",p:"........X.......",v:.42,end:"x...x...x.x.xxxx"},{on:"kit:shaker",p:"o.x.o.x.o.x.o.x.",v:.18,pan:-.3},{on:"kit:riser",p:"................",end:"X...............",v:.34},
      {on:"bass",p:"1.........1.....",v:.72,len:5},{on:"pad",p:"P",v:1,cut:3400,wide:.8},{on:"tine",p:"1...3...5...3...",v:.42,up:12,wide:.4,tape:.5},
      {on:"sing",choir:"solo",t:"C5:12a A4:4 | G4:12 -:4 | D5:6a C5:2 A4:8 | G4:4 E4:12 | A4:4 C5:12a | E5:12a D5:4 | D5:16a | B4:12 -:4",v:.8}]},
    outro:{bars:4,chords:"F G Am7 Am7",gain:.8,tracks:[
      {on:"kit:kick",p:"X...X...X...X...|X...X...X...X...|X...............|................",v:.66},{on:"kit:clap",p:"....X.......X...|....X.......X...|................|................",v:.36},{on:"kit:cymbal",p:"................|................|X...............|................",v:.34},
      {on:"bass",p:"1.881.881.881.88|1.881.881.881.88|1...............|................",v:.72,len:1.2},{on:"pad",p:"P",v:.95,cut:3600,wide:.8},{on:"tine",p:"5.3.1.3.5.3.1.3.",v:.36,wide:.5,tape:.5},
      {on:"sing",choir:"stack",t:"A4:3 A4:3 G4:2 E4:6 G4:2 | B4:3 B4:3 A4:2 G4:6 A4:2 | A4:16 | A4:8 -:8",v:.8}]},
  }},
  // Straight down the Strip with the windows open. One bass line, four horns and no manners.
  strip:{bpm:134,swing:.14,key:2,climb:[0,2,2,2],parts:{
    intro:{bars:2,chords:"Em7 Em7",gain:.86,tracks:[
      {on:"kit:kick",p:"X.........X.....",v:.74},{on:"kit:snare",p:"................|....X.......X.xX",v:.5},{on:"kit:hat",p:"x.x.x.x.x.x.x.x.",v:1.6,pan:.22},{on:"kit:clap",p:"................|............X.X.",v:.36},
      // The riff two octaves up on a muted guitar, for anybody listening on a telephone.
      {on:"steel",t:riff,v:.95,pan:-.38,up:24},{on:"steel",t:riff,v:.55,pan:.42,up:36,late:.012},{on:"brass",p:"................|............C.C.",v:.72,len:.9,up:12},{on:"bass",t:riff,v:.7}]},
    verse:{bars:8,chords:"Em7 Em7 A7 Em7 Em7 Em7 A7 B7",gain:.95,tracks:[
      {on:"kit:kick",p:"X.....x...X.....|X..x......X..x..",v:.78},{on:"kit:snare",p:"....X..o.o..X..o",end:"....X..oX.xXX.XX",v:.52},{on:"kit:hat",p:"x.xox.x.x.xox.xo",v:1.5,pan:.22},{on:"kit:shaker",p:"xoxoxoxoxoxoxoxo",v:.18,pan:-.32,from:.4},
      {on:"bass",t:strut,v:.68},
      {on:"steel",p:"..3.4..3.4.3..4.",v:.72,pan:.42,len:.5,up:12},{on:"tine",p:"......P..P......|................",v:.24,len:.8,pan:-.3},
      {on:"steel",t:strut,v:.88,pan:-.42,up:24},{on:"lead",t:"-:16 | -:6 B4:2 D5:2 E5:4 -:2 | G5:3 E5:3 C#5:2 A4:6 -:2 | B4:4 -:12 | -:16 | -:6 B4:2 D5:2 E5:4 -:2 | G5:3 A5:3 G5:2 E5:6 -:2 | D#5:4 F#5:4 B5:6 -:2",v:.4,pan:.12,cut:4200,tape:.3},
      {on:"brass",p:"................|......C..C......|................|..........C.C...",end:"C..C..C...C.C.CC",v:.52,len:.9,up:12,from:.3}]},
    // The riff steps out for a smoke. A bass goes for a walk, somebody leans on an organ, and the tune takes its time until the riff is back.
    second:{bars:8,chords:"Am7 D9 Am7 B7 Em7 Em7 A7 B7",gain:1,tracks:[
      {on:"kit:kick",p:"X.........x.....|X.........x..x..|X.........x.....|X.........x.x...|X.....x...X.....|X..x......X..x..|X.....x...X.....|X..x......X..x..",v:.78},
      {on:"kit:snare",p:"........X.......|........X.....o.|........X.......|........X..x.xxX|....X..o.o..X..o|....X..o.o..X..o|....X..o.o..X..o",end:"....X..oX.xXX.XX",v:.54},
      {on:"kit:hat",p:"x...x..ox...x..o",v:1.5,pan:.22},{on:"kit:shaker",p:"xoxoxoxoxoxoxoxo",v:.18,pan:-.32,from:.4},{on:"kit:tom",p:"................|................|................|............x.xX|................|................|................|................",v:.4,pan:-.24},
      {on:"bass",t:"A1:4 C2:4 E2:4 C2:3 C#2:1 | D2:4 F#2:4 A2:4 F#2:3 G#1:1 | A1:4 G1:4 E1:4 G1:3 A#1:1 | B1:4 D#2:4 F#2:4 D#2:2 F#2:2 | "+strut.split(" | ").slice(4).join(" | "),v:.72},
      {on:"tine",p:"..P...P...P...P.|..P...P...P.P...|..P...P...P...P.|..P...P...P.P.P.|................|................|................|................",v:.26,len:1.3,pan:-.3,up:12},
      {on:"steel",p:"3..5..3.4..5..3.|3..5..3.4.5...3.|3..5..3.4..5..3.|3..5..3.4.5.6.7.|..3.4..3.4.3..4.|..3.4..3.4.3..4.|..3.4..3.4.3..4.|..3.4..3.4.3..4.",v:.7,pan:.42,len:.5,up:12},
      {on:"steel",t:"-:16 | -:16 | -:16 | -:16 | "+strut.split(" | ").slice(4).join(" | "),v:.88,pan:-.42,up:24},
      {on:"lead",t:"-:2 C5:3 D5:3 E5:6 -:2 | -:2 C5:2 A4:4 F#4:6 -:2 | -:2 E5:3 G5:3 A5:6 -:2 | -:2 A5:2 F#5:4 D#5:6 -:2 | -:6 B4:2 D5:2 E5:4 -:2 | -:6 G5:2 A5:2 B5:4 -:2 | A5:3 G5:3 E5:2 C#5:6 -:2 | D#5:4 F#5:4 B5:6 -:2",v:.44,pan:.12,cut:4600,tape:.3},
      {on:"brass",p:"................|..............C.|................|..........C.C.CC|................|......C..C......|................",end:"C..C..C...C.C.CC",v:.52,len:.9,up:12,from:.3}]},
    build:{bars:4,chords:"Am7 B7 C7 B7",gain:.95,tracks:[
      {on:"kit:kick",p:"X...X...X...X...",end:"X...X...X.......",v:.76},{on:"kit:snare",p:"x...x...x...x...|x.x.x.x.x.x.x.x.",end:"xxxxxxxxX..X..X.",v:.4},{on:"kit:hat",p:"xoxoxoxoxoxoxoxo",v:1.5,pan:.22},{on:"kit:riser",p:"................",end:"X...............",v:.32},
      {on:"bass",p:"1.1.8.1.1.1.8.a.",v:.84,len:1.1},{on:"brass",p:"C.....C.....C...",end:"C..C..C...C.....",v:.5,len:1.6,up:12},{on:"lead",t:"E4:4 G4:4 A4:4 C5:4 | D#5:6 B4:2 F#4:8 | E4:4 G4:4 Bb4:4 E5:4 | F#5:6 D#5:2 F#5:4 A5:4",v:.42,pan:-.1,cut:4600,tape:.3},{on:"steel",p:"3.4.3.4.3.4.3.4.",v:.6,pan:.42,len:.5,up:12}]},
    chorus:{bars:8,chords:"C9 B7 Em7 A9 C9 B7 Em7 A9",gain:1.3,tracks:[
      {on:"kit:kick",p:"X..x..x...X..x..|X..x..x.x.X.....",v:.88},{on:"kit:snare",p:"....X..o.o..X..o",end:"....X..oX.xXXXXX",v:.62},{on:"kit:clap",p:"....X.......X...",v:.4},{on:"kit:open",p:"..X...X...X...X.",v:.26,pan:.22},{on:"kit:shaker",p:"xoxoxoxoxoxoxoxo",v:.26,pan:-.34},{on:"kit:cymbal",p:"X...............|................|................|................",v:.4,pan:.24},
      {on:"bass",p:"1..8..7.1.1.5.7.|1..8..7.1.1.5.a.",v:.76,len:1.5},{on:"steel",p:"..3.4..3.4.3..4.",v:.8,pan:.5,len:.5,up:12},{on:"steel",p:"4...3..4..3.4...",v:.6,pan:-.5,len:.5,up:12},{on:"pad",p:"P",v:.5,cut:3600,wide:.8},
      {on:"brass",t:shout,v:1.05,pan:-.14},
      // The second time round everything on the shelf comes down.
      {on:"lead",t:shout,v:.4,up:12,pan:.1,cut:5600,tape:.3,lift:1},{on:"kit:hat",p:"xxxxxxxxxxxxxxxx",v:1.4,pan:-.26,lift:1},{on:"kit:tom",p:"X..x..X..x..X.x.",v:.4,pan:-.3,lift:1},{on:"tine",p:"P..P..P...P..P..",v:.2,len:1,pan:-.3,up:12,lift:1},
      {on:"brass",t:"Bb4:4 G4:2 Bb4:4 D5:4 Bb4:2 | D#5:4 B4:2 F#4:6 -:4 | B4:4 G4:2 B4:4 D5:4 E5:2 | G5:3 E5:3 C#5:2 B4:6 -:2 | Bb4:4 G4:2 Bb4:4 D5:4 Bb4:2 | D#5:4 B4:2 F#4:4 B4:2 D#5:4 | D5:6 B4:2 G4:4 G4:4 | G4:4 C#5:4 E5:4 G5:4",v:.6,pan:.3,late:.01},
      {on:"brass",p:"................|............C.C.|................|..............C.",v:.46,len:.9,wide:.8,up:12},
      {on:"sing",choir:"crowd",t:"G4:6a -:2 G4:6a -:2 | F#4:6a -:6 B4:2a B4:2a | G4:6a -:2 B4:6a -:2 | C#5:6a -:6 E5:2a E5:2a | G4:6a -:2 G4:6a -:2 | F#4:6a -:6 B4:2a B4:2a | G4:6a -:2 B4:6a -:2 | C#5:6a -:2 E5:8a",v:.9}]},
    bridge:{bars:4,chords:"Em7 Em7 Em7 B7",gain:.84,tracks:[
      {on:"kit:kick",p:"X...X...X...X...",v:.72},{on:"kit:clap",p:"....X..X....X...",end:"X.X.X.X.XXXXXXXX",v:.5},{on:"kit:tom",p:"......x..x....x.",v:.42,pan:-.3},{on:"kit:hat",p:"xoxoxoxoxoxoxoxo",v:1.3,pan:.22},
      {on:"bass",t:"E1:2 -:1 E2:1 -:2 D2:1 E2:1 -:2 G1:2 A1:1 -:1 B1:1 D2:1 | E1:2 -:1 E2:1 -:2 D2:1 E2:1 -:2 A1:1 Bb1:1 B1:2 D2:2 | E1:2 -:1 E2:1 -:2 D2:1 E2:1 -:2 G1:2 A1:1 -:1 B1:1 D2:1 | B1:2 -:1 B1:1 -:2 B1:1 B1:1 -:2 D2:2 D#2:2 F#2:2",v:.8},
      {on:"steel",t:riff+" | "+riff.split(" | ")[0]+" | B1:2 -:1 B1:1 -:2 B1:1 B1:1 -:2 D2:2 D#2:2 F#2:2",v:.95,pan:-.4,up:24},{on:"steel",p:"..3.4..3.4.3..4.",v:.6,pan:.42,len:.5,up:12},
      {on:"sing",choir:"crowd",t:"E4:2a -:2 E4:2a -:10 | E4:2a -:2 G4:4a -:8 | E4:2a -:2 E4:2a -:10 | B4:2a -:2 B4:2a -:2 B4:6a -:2",v:.66}]},
    outro:{bars:2,chords:"Am7 Em7",gain:.9,tracks:[
      {on:"kit:kick",p:"X..x..x...X..x..|X...............",v:.8},{on:"kit:snare",p:"....X..o.o..X.XX|................",v:.5},{on:"kit:cymbal",p:"................|X...............",v:.36},
      {on:"bass",p:"1..8..7.1.1.5.a.|1...............",v:.88,len:1.5},{on:"brass",t:"E5:4 D5:2 E5:4 G5:4 A5:2 | B5:4 -:12",v:.9,pan:-.1},{on:"brass",t:"C5:4 A4:2 C5:4 E5:4 E5:2 | G5:4 -:12",v:.5,pan:.3},{on:"brass",p:"................|C...............",v:.5,len:4,pan:.2,up:12},{on:"steel",p:"................|1...............",v:.8,len:8,tape:.5}]},
  }},
  // Somebody left the meter running.
  hush:{bpm:88,key:0,tense:.36,parts:{
    verse:{bars:8,chords:"Dm9 Dm9 Gm6 A7 Dm9 Dm9 Bbmaj7 A7b9",gain:.9,tracks:[
      {on:"kit:meter",p:"X.o.x.o.X.o.x.o.",v:.42,pan:.12},{on:"bow",p:"1...............",v:.34,len:16,up:-12,cut:900},
      {on:"bass",t:"D2:7 -:3 A1:2 D2:2 E2:2 | F2:6 -:4 E2:2 C2:4 | G1:7 -:3 D2:2 E2:2 G2:2 | A1:6 -:2 E2:4 C#2:4 | D2:7 -:3 A1:2 D2:2 E2:2 | F2:6 -:2 A2:4 F2:4 | Bb1:7 -:3 F2:2 D2:2 Bb1:2 | A1:6 -:2 Bb1:4 C#2:4",v:.62},
      {on:"steel",t:"D4:2 -:4 A4:2 -:3 F4:1 E4:4 | -:6 D4:2 F4:3 E4:1 D4:4 | D4:2 -:4 Bb4:2 -:3 G4:1 E4:4 | -:6 C#4:2 E4:3 G4:1 C#5:4 | D4:2 -:4 A4:2 -:3 F4:1 E4:4 | -:6 A3:2 D4:3 F4:1 A4:4 | D4:2 -:4 A4:2 -:3 F4:1 D4:4 | -:6 C#4:2 E4:3 G4:1 Bb4:4",v:.9,pan:-.16,tape:.5},
      {on:"kit:shaker",p:"....o.......o...",v:.16,pan:-.4},{on:"kit:kick",p:"X.x.............",v:.3,cut:420,from:.3}]},
    // The guitar asks, and something small and electric answers from the other side of the fence.
    second:{bars:8,chords:"Bbmaj7 Gm6 Dm9 A7 Bbmaj7 Gm6 Dm9 A7",gain:.94,tracks:[
      {on:"kit:meter",p:"X.o.x.o.X.o.x.o.|X.o.x.o.X.x.o.xo",v:.42,pan:.12},{on:"kit:brush",p:"....x.......x...",v:.34,pan:.2},{on:"kit:kick",p:"X.......o.x.....",v:.32,cut:520},{on:"kit:tom",p:"................",end:"..........o.o.x.",v:.3,pan:-.24},{on:"bow",p:"1...............",v:.4,len:16,up:-12,cut:1100},{on:"bow",p:"P",v:.13,len:16,cut:1700,wide:.7},
      {on:"bass",t:"Bb1:5 -:3 F2:4 A1:4 | G1:5 -:3 D2:4 E2:4 | D2:5 -:3 A2:4 F2:4 | A1:5 -:3 E2:4 C#2:4 | Bb1:5 -:3 D2:4 F2:4 | G1:5 -:3 Bb1:4 D2:4 | D2:5 -:3 C2:4 B1:4 | A1:4 -:4 A1:2 C#2:2 E2:2 G2:2",v:.68},
      {on:"steel",t:"F4:2 -:4 D5:2 -:3 Bb4:1 A4:4 | -:16 | D4:2 -:4 A4:2 -:3 F4:1 E4:4 | -:16 | F4:2 -:4 D5:2 -:3 C5:1 Bb4:4 | -:16 | A4:2 -:4 E5:2 -:3 D5:1 C5:4 | -:16",v:.9,pan:-.3,tape:.5},
      {on:"tine",t:"-:16 | -:6 D5:2 E5:3 D5:1 Bb4:4 | -:16 | -:6 C#5:2 E5:3 G5:1 E5:4 | -:16 | -:6 Bb4:2 D5:3 E5:1 G5:4 | -:16 | -:6 E5:2 G5:3 F5:1 C#5:4",v:.44,pan:.4,up:12,tape:.55}]},
    // Nobody but the meter, a heartbeat and one string at a time.
    thin:{bars:4,chords:"Dm9 Dm9 Gm6 A7",gain:.86,tracks:[
      {on:"kit:meter",p:"X...o...X...o...|X.o.x.o.X...o...",v:.44,pan:.12},{on:"kit:kick",p:"X.x.............|................",v:.34,cut:420},{on:"keys",p:"1...............|................",v:.42,len:20,up:-12,pan:-.1},
      {on:"steel",t:"-:8 D4:3 E4:1 F4:4 | -:16 | -:8 D4:3 F4:1 G4:4 | -:8 C#5:4 A4:4",v:.8,pan:-.16,tape:.6}]},
    build:{bars:2,chords:"Bbmaj7 A7b9",gain:.95,tracks:[
      {on:"kit:meter",p:"X.x.x.x.X.x.x.x.|XxxxXxxxXxxxXxxx",v:.42,pan:.12},{on:"kit:kick",p:"X.x.....X.x.....",v:.42,cut:600},{on:"bow",p:"1...............",v:.6,len:16,up:-12,cut:1500},{on:"bow",p:"xxxxxxxxxxxxxxxx",v:.3,len:.8,up:12,cut:3800,wide:.4},{on:"bass",p:"1.......1.......",v:.66,len:6},{on:"kit:swell",p:"................",end:"X...............",v:.24},
      // Somebody has looked round.
      {on:"brass",p:"C...............|................",v:.3,len:5,cut:1500},{on:"steel",t:"D4:2 F4:2 A4:2 D5:2 C5:2 A4:2 F4:4 | C#4:2 E4:2 G4:2 Bb4:2 C#5:8",v:.7,pan:-.2,tape:.4}]},
    chorus:{bars:8,chords:"Dm Ebmaj7/D Dm Ebmaj7/D Gm Gm6 A7b9 A7b9",gain:1.06,tracks:[
      {on:"kit:meter",p:"XoxoXoxoXoxoXoxo",v:.4,pan:.12},{on:"kit:kick",p:"X.x...X.X.x...X.",v:.5},{on:"kit:tom",p:"......x.......x.",end:"......x...x.x.xx",v:.46,pan:-.24},{on:"kit:brush",p:"....x.......x...",v:.6,pan:.1},
      {on:"bass",p:"1.1.1.1.1.1.1.1.|1.1.1.1.1.1.8.7.",v:.5,len:1},{on:"bow",p:"xoxoxoxoxoxoxoxo",v:.8,len:.7,cut:3600,wide:.6,up:12},{on:"bow",p:"1...............",v:.7,len:15,up:-12,cut:1700},
      {on:"steel",p:"1..3..5.4..3..2.",v:.7,wide:.4,len:1.4,tape:.4},
      // The low horns come down the corridor after him.
      {on:"brass",t:"D4:6 Eb4:2 D4:4 A3:4 | Bb3:6 C4:2 D4:8 | D4:6 Eb4:2 F4:4 D4:4 | Eb4:6 D4:2 Bb3:8 | G4:6 A4:2 Bb4:8 | A4:4 G4:4 E4:8 | C#4:4 E4:4 G4:4 Bb4:4 | A4:4 C#5:4 Bb4:4 G4:4",v:.56,pan:-.2,cut:2200}]},
    outro:{bars:2,chords:"Dm9 Dm9",gain:.8,tracks:[{on:"kit:meter",p:"X.o.x.o.X.o.x.o.|X...o...x.......",v:.4,pan:.12},{on:"bass",p:"1...............|................",v:.6,len:12},{on:"steel",t:"D4:2 -:4 A4:2 -:3 F4:1 E4:4 | D4:4 -:12",v:.8,pan:-.16,tape:.5}]},
  }},
  // What he should have read before he signed it.
  rain:{bpm:66,key:5,calm:true,parts:{
    intro:{bars:1,chords:"Gm",gain:1.7,tracks:[{on:"keys",p:"1.......3...5...",v:.6,len:14},{on:"keys",p:"1...............",v:.6,len:16,up:-24}]},
    // Four bars alone at the piano, and then the strings know. It has to be said before he is out of the car.
    verse:{bars:4,chords:"Gm Eb/G Cm7 D7",gain:1.7,tracks:[...grief,{on:"keys",t:"-:4 D5:4 Bb4:6 A4:2 | G4:12 -:4 | -:4 Eb5:4 C5:6 Bb4:2 | A4:12 -:4",v:.95,pan:.12}]},
    second:{bars:4,chords:"Gm Bb/F Ebmaj7 D7",gain:1.6,tracks:[...grief,{on:"keys",t:"-:4 D5:4 G5:6 F5:2 | D5:8 F4:4 G4:4 | Bb4:6 G4:2 D5:8 | C5:4 A4:4 F#4:8",v:.95,pan:.12}]},
    chorus:{bars:8,chords:"Ebmaj7 F Gm Gm/F Ebmaj7 Cm7 D7sus D",gain:1.1,tracks:[
      {on:"keys",p:"1...3...5...3...",v:.46,len:8,pan:-.12},{on:"keys",p:"1...............",v:.7,len:16,up:-24,pan:-.16},{on:"bow",p:"1...............",v:.7,len:16,up:-24,cut:1500,pan:-.3},{on:"bow",p:"P",v:.32,len:16,cut:1900,wide:.6},
      {on:"bow",t:"G4:8 Bb4:8 | A4:12 C5:4 | D5:16 | Bb4:8 D5:8 | Eb5:12 D5:4 | C5:8 G4:8 | G4:16 | F#4:16",v:1.1,pan:.14,cut:4200},{on:"keys",t:"-:16 | -:12 C5:4 | D5:16 | -:8 D5:8 | Eb5:12 D5:4 | C5:8 G4:8 | G4:16 | F#4:16",v:.6,pan:.12}]},
    bridge:{bars:4,chords:"Cm7 Gm/Bb Ab7 D7",gain:.95,tracks:[{on:"keys",p:"1.......5.......",v:.5,len:12},{on:"keys",p:"1...............",v:.62,len:16,up:-24},{on:"bow",t:"Eb4:16 | D4:16 | C4:12 Eb4:4 | D4:8 F#4:8",v:.9,pan:-.2,cut:2200}]},
    outro:{bars:4,chords:"Gm Eb/G Gm Gm",gain:.9,tracks:[{on:"keys",p:"1.......3.......|1.......3.......|1...............|................",v:.5,len:14},{on:"keys",p:"1...............|1...............|1...............|................",v:.6,len:20,up:-24},{on:"keys",t:"-:4 D5:4 Bb4:6 A4:2 | G4:16 | -:4 G5:12 | -:16",v:.7,pan:.12},{on:"bow",p:"1...............",v:.3,len:16,up:-12,cut:1100}]},
  }},
  // Up through the weather. The sun is on top of it.
  clouds:{bpm:104,key:0,parts:{
    intro:{bars:4,chords:"Dadd9 E/D Dadd9 E/D",gain:.76,tracks:[{on:"tine",p:"1.3.5.7.5.3.1.3.",v:.34,wide:.6,up:12,tape:.5},{on:"pad",p:"P",v:.9,cut:2800,wide:.8},{on:"bow",p:"1...............",v:.5,len:16,up:-12,cut:1400}]},
    verse:{bars:8,chords:"Dadd9 E/D Dadd9 E/D G A Bm7 A/C#",gain:.82,tracks:[
      {on:"tine",p:"1.3.5.7.5.3.1.3.",v:.34,wide:.6,up:12,tape:.5},{on:"steel",p:"5.6.7.8.7.6.5.6.",v:.3,wide:-.6,len:1.2,tape:.4,from:.3},{on:"pad",p:"P",v:.9,cut:3200,wide:.8},{on:"bass",p:"1.....1...1.....",v:.62,len:4},{on:"bow",p:"1...............",v:.5,len:16,up:-12,cut:1700},
      {on:"kit:kick",p:"X.......x.......",v:.5,from:.2},{on:"kit:shaker",p:"o.x.o.x.o.x.o.x.",v:.18,pan:-.3},{on:"kit:brush",p:"........x.......",v:.5,from:.35},
      {on:"bar",t:"A4:6 E5:10 | -:4 G#4:4 B4:8 | A4:6 F#5:10 | -:4 E5:4 B4:8 | D5:6 B4:10 | C#5:6 E5:10 | F#5:6 D5:10 | E5:16",v:.6,pan:.2,tape:.5}]},
    // Higher, with the strings in front and the ground gone from under the bass.
    second:{bars:8,chords:"Gmaj7 A Bm7 F#m7 Gmaj7 D/F# Em7 A",gain:.86,tracks:[
      {on:"tine",p:"1.5.3.7.5.8.7.5.",v:.34,wide:.6,up:12,tape:.5},{on:"steel",p:"8.7.6.5.6.7.8.6.",v:.3,wide:-.6,len:1.2,tape:.4},{on:"pad",p:"P",v:.95,cut:3600,wide:.8},{on:"bow",p:"1...............",v:.5,len:16,up:-12,cut:1700},
      {on:"bass",t:"G1:6 B1:4 D2:6 | A1:6 C#2:4 E2:6 | B1:6 D2:4 F#2:6 | F#1:6 A1:4 C#2:6 | G1:6 B1:4 D2:6 | F#1:6 A1:4 D2:6 | E1:6 G1:4 B1:6 | A1:6 C#2:4 E2:6",v:.64},
      {on:"kit:kick",p:"X.....x...x.....",v:.54,from:.2},{on:"kit:shaker",p:"o.x.o.x.o.x.o.x.",v:.2,pan:-.3},{on:"kit:brush",p:"....x.......x...",v:.5,from:.35},{on:"kit:tom",p:"................",end:"......o.o.x.x.xx",v:.4,pan:-.24},
      {on:"bow",t:"B4:6 D5:10 | C#5:6 E5:6 F#5:4 | D5:12 A4:4 | C#5:16 | B4:6 D5:6 G5:4 | F#5:10 E5:6 | G5:6 F#5:4 E5:6 | E5:8 C#5:8",v:.72,pan:-.12,cut:3800},
      {on:"bar",t:"-:10 B4:2 D5:4 | -:10 C#5:2 E5:4 | -:10 F#5:2 D5:4 | -:10 A4:2 F#5:4 | -:10 D5:2 B4:4 | -:10 A4:2 F#5:4 | -:10 B4:2 G4:4 | -:16",v:.4,pan:.3,tape:.5}]},
    build:{bars:4,chords:"Em7 F#m7 G A",gain:.94,tracks:[
      {on:"kit:kick",p:"X...X...X...X...",end:"X...X...X.......",v:.6},{on:"kit:tom",p:"o.o.o.o.o.o.o.o.|x.o.x.o.x.o.x.o.|xoxoxoxoxoxoxoxo",end:"xxxxxxxxXXXXXXXX",v:.46,pan:-.2},{on:"kit:swell",p:"................",end:"X...............",v:.5},{on:"kit:riser",p:"................",end:"X...............",v:.3},
      {on:"bass",p:"1...1...1...1...",v:.7,len:3},{on:"bow",p:"P",v:.42,len:16,cut:3600,wide:.6},{on:"bow",p:"1...............",v:.7,len:16,up:-12,cut:2000},{on:"tine",p:"1.3.5.7.5.3.1.3.",v:.4,wide:.6,up:12,tape:.5},{on:"sing",choir:"stack",t:"B4:16 | C#5:16 | D5:16 | E5:16a",v:.6}]},
    chorus:{bars:8,chords:"D A/C# Bm7 G D/F# G Asus A",gain:1.12,tracks:[
      {on:"kit:kick",p:"X.........X.....|X.....x...X.....",v:.88},{on:"kit:snare",p:"........X.......",v:.56},{on:"kit:clap",p:"........X.......",v:.44},{on:"kit:cymbal",p:"X...............|................",v:.44,pan:.24},{on:"kit:open",p:"....x.......x...",v:.22,pan:.3},{on:"kit:tom",p:"................",end:"....x.x.X.X.XXXX",v:.56,pan:-.2},{on:"kit:shaker",p:"oxxxoxxxoxxxoxxx",v:.2,pan:-.34},
      {on:"bass",p:"1.1.1.1.1.1.1.8.",v:.84,len:1.7},{on:"bow",p:"P",v:.74,len:16,cut:5600,wide:1,up:12},{on:"bow",p:"1...............",v:.8,len:16,up:-12,cut:2400},{on:"pad",p:"P",v:1.4,cut:7000,wide:1},{on:"brass",p:"P",v:.36,len:12,cut:2800},
      {on:"tine",p:"5.7.8.7.6.5.6.7.",v:.46,wide:.95,up:12,tape:.5},{on:"lead",p:"5678765876586756",v:.26,wide:1,len:.8,up:12,cut:6000,from:.5},
      {on:"sing",choir:"stack",t:"A4:6a D5:10a | E5:8a C#5:8a | D5:6a F#5:10a | E5:4a D5:12a | A4:6a D5:10a | B4:4a D5:4a G5:8a | F#5:4a E5:12a | E5:8a C#5:8a",v:1}]},
    bridge:{bars:8,chords:"Bm7 G D A/C# Bm7 G Em7 A",gain:.8,tracks:[
      {on:"kit:swell",p:"................",end:"X...............",v:.4},{on:"bass",p:"1...............",v:.6,len:14},{on:"pad",p:"P",v:1,cut:3000,wide:.8},{on:"bow",p:"P",v:.32,len:16,cut:2600,wide:.7},{on:"tine",p:"1.3.5.7.5.3.1.3.",v:.34,wide:.6,up:12,tape:.5},
      {on:"sing",choir:"solo",t:"F#5:10a D5:6 | B4:16 | A4:10a F#4:6 | E4:16 | F#4:6 B4:10a | D5:16a | E5:10a D5:6 | C#5:12a -:4",v:.76}]},
    outro:{bars:4,chords:"G A Dadd9 Dadd9",gain:.8,tracks:[{on:"pad",p:"P",v:1,cut:3600,wide:.8},{on:"bow",p:"1...............",v:.6,len:16,up:-12,cut:1700},{on:"tine",p:"1.3.5.7.5.3.1.3.|1.3.5.7.5.3.1.3.|1.3.5.7.........|................",v:.36,wide:.6,up:12,tape:.5},{on:"sing",choir:"stack",t:"B4:4a D5:12a | C#5:6a E5:10a | D5:16a | D5:8 -:8",v:.7}]},
  }},
  // The whole city is watching. It grows a size with every lap.
  final:{bpm:130,key:-10,laps:true,climb:[0,0,2,4],parts:{
    intro:{bars:4,chords:"Em Em Cadd9 D",gain:.8,tracks:[
      {on:"kit:kick",p:"X...X...X...X...",v:.7},{on:"kit:tom",p:"..x..x..x..x..x.",v:.42,pan:-.24},{on:"kit:riser",p:"................",end:"X...............",v:.34},{on:"bass",p:"1.1.1.1.1.1.1.1.",v:.7,len:1.2},{on:"steel",p:"1.1.1.1.1.1.1.1.",v:.6,len:.7,pan:.4},{on:"pad",p:"P",v:.8,cut:2600},
      // Something for small speakers, then the horns say whose night it is.
      {on:"steel",p:"1.1.3.1.1.3.1.3.",v:.9,len:.7,pan:-.42,up:12},{on:"kit:clap",p:"....X.......X...",end:"....X.......X.XX",v:.4,pan:.1},{on:"brass",t:"-:16 | -:16 | E4:2 G4:2 C5:8 D5:4 | D5:4 A4:12",v:.62,pan:-.16,cut:3600}]},
    verse:{bars:8,chords:"Em Em Cadd9 D Em G/B Cadd9 D",gain:1.05,tracks:[
      {on:"kit:kick",p:"X...X...X...X...",v:.76},{on:"kit:snare",p:"....X.......X...",end:"....X...X.X.XxXX",v:.46},{on:"kit:hat",p:"x.x.x.x.x.x.x.x.",v:1.5,pan:.22},{on:"kit:shaker",p:"oxoxoxoxoxoxoxox",v:.2,pan:-.32,from:.45},{on:"kit:tom",p:"..o..x..o..x..x.",v:.36,pan:-.24,lift:1},
      {on:"bass",p:"1.1.1.1.1.1.1.1.|1.1.1.1.1.1.8.a.",v:.78,len:1.2},{on:"steel",p:"1.1.3.1.1.3.1.3.",v:.62,len:.7,pan:.45},{on:"steel",p:"3.1.1.3.1.1.3.1.",v:.5,len:.7,pan:-.45,up:12},{on:"pad",p:"P",v:.6,cut:2400},
      {on:"lead",t:"-:4 B4:2 D5:2 E5:4 D5:4 | B4:12 -:4 | -:4 G4:2 B4:2 D5:4 B4:4 | A4:12 -:4 | -:4 B4:2 D5:2 E5:4 G5:4 | D5:12 -:4 | -:4 E5:4 D5:4 C5:4 | A4:12 -:4",v:.42,pan:.1,cut:4200,tape:.4},
      {on:"brass",p:"C...............|................",v:.4,len:3,lift:1}]},
    second:{bars:8,chords:"Am7 C Em D Am7 C Bm7 D",gain:1.05,tracks:[
      {on:"kit:kick",p:"X...X...X...X...|X...X...X...X.x.",v:.78},{on:"kit:snare",p:"....X.......X..o",end:"....X..xX.xXXXXX",v:.48},{on:"kit:hat",p:"x.x.x.x.x.x.x.x.",v:1.5,pan:.22},{on:"kit:hat",p:".o.o.o.o.o.o.o.o",v:.9,pan:.3},{on:"kit:shaker",p:"oxoxoxoxoxoxoxox",v:.2,pan:-.32},{on:"kit:tom",p:"X..x..X..x..X.x.",v:.32,pan:-.24,lift:1},
      {on:"bass",p:"1.1.5.1.8.1.5.1.|1.1.5.1.8.7.5.a.",v:.8,len:1.2},{on:"steel",p:"1.3.1.5.1.3.1.5.",v:.6,len:.7,pan:.45},{on:"steel",p:"3.1.5.1.3.1.5.1.",v:.48,len:.7,pan:-.45,up:12},{on:"pad",p:"P",v:.7,cut:3200,wide:.6},
      {on:"lead",t:"-:4 C5:2 E5:2 G5:4 E5:4 | E5:8 D5:2 C5:2 G4:4 | -:4 B4:2 E5:2 G5:4 F#5:4 | D5:12 -:4 | -:4 C5:2 E5:2 A5:4 G5:4 | G5:8 E5:4 C5:4 | -:4 D5:4 F#5:4 A5:4 | A5:8 F#5:4 D5:4",v:.46,pan:.1,cut:4800,tape:.4},
      {on:"brass",t:"-:16 | -:8 E4:4 G4:4 | -:16 | -:8 F#4:4 A4:4 | -:16 | -:8 G4:4 C5:4 | B4:8 D5:8 | F#4:4 A4:4 D5:8",v:.5,pan:-.24,cut:3400,lift:1},{on:"bow",p:"P",v:.24,len:16,up:12,cut:4600,wide:.7,lift:2}]},
    build:{bars:4,chords:"C D Em D/F#",gain:.95,tracks:[
      {on:"kit:kick",p:"X...X...X...X...|X...X...X...X...|X.x.X.x.X.x.X.x.",end:"X.x.X.x.X.......",v:.74},{on:"kit:snare",p:"x...x...x...x...|x.x.x.x.x.x.x.x.",end:"xxxxxxxxXXXX....",v:.38},{on:"kit:riser",p:"................",end:"X...............",v:.42},{on:"kit:tom",p:"................",end:"........x.x.X.X.",v:.5,pan:-.2},
      {on:"bass",p:"1.1.1.1.1.1.1.1.",end:"1.1.1.1.1.......",v:.76,len:1.2},{on:"pad",p:"P",v:.9,cut:5200},{on:"steel",p:"1.3.5.3.1.3.5.3.",v:.6,len:.9,wide:.5},{on:"sing",choir:"stack",t:"E4:8 G4:8 | F#4:8 A4:8 | G4:8 B4:8 | A4:12a -:4",v:.66}]},
    chorus:{bars:8,chords:"C G/B D Em C G/B Am7 D",gain:1.1,tracks:[
      ...beat,{on:"kit:open",p:"..X...X...X...X.",v:.36,pan:.2},{on:"kit:shaker",p:"oxxxoxxxoxxxoxxx",v:.22,pan:-.34},{on:"kit:cymbal",p:"X...............|................|................|................",v:.44,pan:.24},{on:"kit:tom",p:"................",end:"........x.x.XxXX",v:.56,pan:-.2},{on:"kit:tom",p:"..x..x..x..x..x.",v:.34,pan:-.3,lift:2},{on:"kit:snare",p:"..o...o.o.o...oo",v:.4,pan:.1,lift:2},{on:"kit:hat",p:"xxxxxxxxxxxxxxxx",v:1.5,pan:-.3,lift:3},{on:"kit:kick",p:"..x...x...x...xx",v:.6,lift:3},{on:"kit:cymbal",p:"................|........X.......",v:.34,pan:-.3,lift:3},
      {on:"bass",p:"1.1.8.1.1.1.8.1.|1.1.8.1.1.1.8.a.",v:.88,len:1.3},{on:"steel",p:"P...P...P...P...",v:.36,len:3,pan:.55},{on:"steel",p:"P...P...P...P...",v:.36,len:3,pan:-.55,late:.014,up:12},{on:"pad",p:"P",v:1,cut:6400,wide:.8},{on:"lead",p:"5678765876586756",v:.22,wide:.75,len:.8,cut:6000,from:.5},
      {on:"brass",p:"C.......C.......",v:.4,len:6,cut:3400,lift:1},{on:"brass",t:"-:12 E5:2 D5:2 | -:8 G4:4 B4:4 | -:12 F#5:2 E5:2 | -:8 B4:4 E5:4 | -:12 E5:2 D5:2 | -:8 G4:4 B4:4 | -:8 E5:4 G5:4 | F#5:10 -:6",v:.7,pan:-.24,lift:1},{on:"bow",p:"P",v:.3,len:16,up:12,cut:5200,wide:.7,lift:2},
      {on:"bar",p:"5.7.8.7.6.8.7.5.",v:.42,wide:.8,up:12,tape:.4,lift:3},{on:"bow",t:"C5:8 G5:8 | B4:8 D5:8 | F#4:8 A4:8 | G4:8 B4:8 | C5:8 G5:8 | B4:8 G5:8 | A4:8 C5:8 | A4:4 D5:4 F#5:4 A5:4",v:.6,pan:.3,up:12,cut:6400,lift:3},
      {on:"lead",t:"E4:2 G4:2 C5:8 B4:4 | B4:6 A4:2 G4:8 | D4:2 F#4:2 A4:8 G4:2 F#4:2 | G4:12 -:4 | E4:2 G4:2 C5:8 D5:4 | D5:6 B4:2 G4:8 | C5:4 B4:4 C5:4 E5:4 | D5:12 -:4",v:.34,up:12,pan:.1,lift:2,tape:.3},
      {on:"sing",choir:"stack",t:"E4:2 G4:2 C5:8a B4:4 | B4:6a A4:2 G4:8 | D4:2 F#4:2 A4:8a G4:2 F#4:2 | G4:12a -:4 | E4:2 G4:2 C5:8a D5:4 | D5:6a B4:2 G4:8 | C5:4 B4:4 C5:4 E5:4a | D5:12a -:4",v:1}]},
    // The take hook comes back, quietly, in the middle of the race.
    bridge:{bars:8,chords:"C D Bm7 Em C D G D/F#",gain:.8,tracks:[
      {on:"kit:kick",p:"X.........x.....",end:"X...X...X.x.X.x.",v:.66},{on:"kit:clap",p:"........X.......",end:"x...x...x.x.xxxx",v:.4},{on:"kit:riser",p:"................",end:"X...............",v:.34},{on:"bass",p:"1.........1.....",v:.72,len:5},{on:"pad",p:"P",v:1,cut:3200,wide:.8},{on:"keys",p:"1...3...5...3...",v:.5,wide:.3,len:6},
      {on:"sing",choir:"solo",t:"E4:3 E4:3 D4:2 B3:6 D4:2 | F#4:3 F#4:3 E4:2 D4:6 E4:2 | A4:3 G4:3 F#4:2 D4:4 E4:2 F#4:2 | G4:6a F#4:2 E4:8a | E4:3 E4:3 D4:2 B3:6 D4:2 | F#4:3 F#4:3 E4:2 D4:6 E4:2 | B4:6a A4:2 G4:4 F#4:2 G4:2 | A4:12a -:4",v:.86}]},
    // Stopped in the pits. A heartbeat, a clock and one long note.
    hush:{bars:4,chords:"Em Em Cadd9 Bsus",gain:.5,tracks:[{on:"kit:kick",p:"X.x.............",v:.5,cut:420},{on:"kit:hat",p:"x...x...x...x...",v:.8,pan:.2},{on:"bow",p:"5...............",v:.34,len:16,up:12,cut:2600}]},
    outro:{bars:4,chords:"C D G G",gain:.94,tracks:[
      {on:"kit:kick",p:"X...X...X...X...|X...X...X...X...|X...............|................",v:.8},{on:"kit:snare",p:"....X.......X...|x.x.x.x.xxxxXXXX|................|................",v:.46},{on:"kit:cymbal",p:"X...............|................|X...............|................",v:.44},{on:"bass",p:"1.1.8.1.1.1.8.1.|1.1.8.1.1.1.8.1.|1...............|................",v:.84,len:1.3},{on:"pad",p:"P",v:1,cut:5200,wide:.8},{on:"brass",p:"C.......C.......|C.......C.......|C...............|................",v:.46,len:7},
      {on:"sing",choir:"stack",t:"E4:2 G4:2 C5:8a D5:4 | D5:6a E5:2 F#5:8a | G5:16a | G5:8a -:8",v:1}]},
  }},
  // The same tune with nowhere to be.
  home:{bpm:64,key:-5,calm:true,parts:{
    intro:{bars:2,chords:"Fmaj7 G6",tracks:[{on:"tine",p:"1...3...5...3...",v:.4,wide:.3,tape:.3},{on:"pad",p:"P",v:.9,cut:2000},{on:"bass",p:"1...............",v:.5,len:14}]},
    verse:{bars:8,chords:"Fmaj7 G6 Em7 Am7 Fmaj7 G6 Cmaj7 G/B",tracks:[
      {on:"tine",p:"..2...3...4...3.",v:.32,wide:.3,tape:.3},{on:"pad",p:"P",v:.8,cut:2200},{on:"bass",p:"1.........5.....",v:.56,len:6},{on:"kit:brush",p:"....x.......x...",v:.4,pan:-.1},{on:"kit:kick",p:"X.........o.....",v:.42},{on:"keys",t:hook,v:.95,pan:.1,tape:.2}]},
    // Another morning. A guitar on the step, and a tune that has time to look out of the window.
    second:{bars:8,chords:"Dm7 G7 Cmaj7 Am7 Fmaj7 E7 Am7 G/B",gain:1.14,tracks:[
      {on:"steel",p:"1.3.5.3.2.3.5.3.",v:.44,wide:.4,len:2.4,tape:.3},{on:"pad",p:"P",v:.7,cut:2100},{on:"kit:brush",p:"....x.......x...",v:.4,pan:-.1},{on:"kit:kick",p:"X.........o.....",v:.42},
      {on:"bass",t:"D2:6 -:2 A2:4 F2:4 | G1:6 -:2 D2:4 B1:4 | C2:6 -:2 G2:4 E2:4 | A1:6 -:2 E2:4 C2:4 | F1:6 -:2 C2:4 A1:4 | E1:6 -:2 B1:4 G#1:4 | A1:6 -:2 C2:4 E2:4 | B1:8 D2:4 G2:4",v:.6},
      {on:"bow",t:"F4:16 | F4:16 | E4:16 | E4:16 | A4:16 | G#4:16 | G4:16 | G4:16",v:.3,pan:-.24,cut:1900},
      {on:"keys",t:"-:4 F4:2 A4:2 C5:6 A4:2 | B4:10 G4:6 | -:4 E4:2 G4:2 B4:6 G4:2 | A4:10 -:6 | -:4 A4:2 C5:2 E5:6 D5:2 | B4:6 G#4:10 | C5:4 B4:2 C5:2 E5:8 | D5:10 -:6",v:.95,pan:.1,tape:.2}]},
    chorus:{bars:8,chords:"Fmaj7 G6 Em7 Am7 Fmaj7 G6 Cmaj7 G/B",gain:.84,tracks:[
      {on:"tine",p:"1.2.3.4.5.4.3.2.",v:.34,wide:.5,tape:.3},{on:"pad",p:"P",v:1,cut:3400,wide:.7},{on:"bow",p:"P",v:.34,len:16,cut:2600,wide:.7},{on:"bow",p:"1...............",v:.56,len:16,up:-12,cut:1500},{on:"bass",p:"1.....1...5...7.",v:.72,len:3.4},
      {on:"kit:brush",p:"....x.......x...",v:.6,pan:-.1},{on:"kit:snare",p:"....x.......x...",v:.26},{on:"kit:kick",p:"X......x..x.....",v:.6},{on:"kit:hat",p:"x.x.x.x.x.x.x.x.",v:.9,pan:.24},{on:"kit:cymbal",p:"X...............|................|................|................",v:.22,pan:.24},{on:"sing",choir:"hum",t:hook,v:.7}]},
    // The long way round, by a street he had forgotten. No drums, so that people can talk over it.
    bridge:{bars:4,chords:"Dm7 E7 Am7 G7sus",tracks:[
      {on:"steel",p:"1...3.5...3.5...",v:.44,len:3},{on:"pad",p:"P",v:.75,cut:2000},{on:"bass",p:"1.........5.....",v:.54,len:6},
      {on:"bow",t:"-:8 F5:6 E5:2 | D5:6 B4:2 G#4:8 | -:8 A5:6 G5:2 | F5:4 D5:4 C5:8",v:.64,cut:2600}]},
    outro:{bars:4,chords:"Fmaj7 G6 Cadd9 Cadd9",gain:.9,tracks:[{on:"tine",p:"1...3...5...3...|1...3...5...3...|1...3...5...7...|................",v:.36,wide:.3,tape:.4},{on:"pad",p:"P",v:.9,cut:2200},{on:"bass",p:"1...............",v:.56,len:14},{on:"keys",t:"A4:3 A4:3 G4:2 E4:6 G4:2 | B4:3 B4:3 A4:2 G4:6 A4:2 | G4:4 E5:12 | -:16",v:.8,pan:.1,tape:.2}]},
  }},
};

// Chords by name, as the notes of a held hand that moves as little as it can.
const kinds:Record<string,number[]>={"":[0,4,7],m:[0,3,7],"7":[0,4,7,10],m7:[0,3,7,10],maj7:[0,4,7,11],add9:[0,2,4,7],m9:[2,3,7,10],"9":[2,4,7,10],sus:[0,5,7],"7sus":[0,5,7,10],"6":[0,4,7,9],m6:[0,3,7,9],"7b9":[1,4,7,10]};
const steps="C D EF G A B";
const place=(name:string)=>steps.indexOf(name[0])+(name[1]==="#"?1:name[1]==="b"?-1:0);
export const note=(name:string)=>{const [,n,o]=/^([A-G][#b]?)(\d)$/.exec(name)!;return place(n)+12*(+o+1)};
export type Chord={name:string;root:number;held:number[];tones:number[]};
function chord(name:string,last:number[]):Chord{
  const [,top,kind,under]=/^([A-G][#b]?)([^/]*)(?:\/(.+))?$/.exec(name)!,at=place(top),tones=kinds[kind].map(n=>(n+at+12)%12),low=(place(under??top)+12)%12;
  let held=last,best=Infinity;
  for(let from=50;from<61;from++){
    if(!tones.includes(from%12))continue;const hand=[from];for(let n=from+1;hand.length<4;n++)if(tones.includes(n%12))hand.push(n);
    const cost=hand.reduce((s,n,i)=>s+Math.abs(n-last[i]),0)+.5*Math.abs(hand[0]-54);if(cost<best){best=cost;held=hand}
  }
  return {name,root:low<4?low+36:low+24,held,tones};
}
export type Note={at:number;long:number;note:number;vowel:string};
const line=(bar:string):Note[]=>{let at=0;return bar.trim().split(/\s+/).flatMap(w=>{const [,name,long,vowel]=/^([^:]+):(\d+)([a-z]?)$/.exec(w)!,now=at;at+=+long;return name==="-"?[]:[{at:now,long:+long,note:note(name),vowel}]})};
type Voice=Track&{grid?:string[];lines?:Note[][]};
type Sheet={bars:number;gain:number;chords:Chord[];tracks:Voice[]};
const read=new Map<string,Sheet>();
export function sheet(song:string,part:Part):Sheet|undefined{
  const id=song+":"+part,done=read.get(id),s=songs[song]?.parts[part];if(done||!s)return done;
  let last=[54,58,61,65];const chords=s.chords.split(" ").map(n=>{const c=chord(n,last);last=c.held;return c}),made={bars:s.bars,gain:s.gain??1,chords,tracks:s.tracks.map(t=>({...t,grid:t.p?.split("|").map(b=>b.trim()),lines:t.t?.split("|").map(line)}))};
  read.set(id,made);return made;
}
// Two bars are sung in one breath. The same two bars again are the same take.
export function breath(song:string,part:Part,bar:number){
  const t=sheet(song,part)!.tracks.find(o=>o.on==="sing")!,all=t.t!.split("|"),two=(n:number)=>[all[n],all[n+1]??""].join("|").trim();
  if(!/[A-G]/.test(two(bar)))return;let first=0;while(two(first)!==two(bar))first+=2;return first/2;
}
export const climb=(song:string,lift:number)=>songs[song].climb?.[Math.min(lift,3)]??0;
// The desk: how each instrument sits in a song, whatever it was set to for the city's own score.
const desk:Record<string,number>={bass:.66,"kit:kick":.8,"kit:snare":1.25,"kit:clap":1.2,"kit:hat":2.6,"kit:open":1.5,"kit:shaker":1.9,"kit:cymbal":1.3,"kit:tom":1,"kit:meter":1.2,"kit:brush":1.4,steel:2.2,tine:2,lead:1.9,pad:1.7,bar:1.7,brass:1.7,keys:1.35,bow:1.5,sing:.5};
const loud:Record<string,number>={X:1,x:.72,o:.42,C:1,P:1};
// Everything that sounds on one step of a song. `level` is how much is going on and `lift` how many laps it has grown.
export function play(name:string,part:Part,bar:number,i:number,level:number,lift=0,up=climb(name,lift)):Hit[]{
  const s=sheet(name,part),out:Hit[]=[];if(!s)return out;
  const n=bar%s.bars,last=n===s.bars-1,now=s.chords[n%s.chords.length],then=s.chords[(n+1)%s.chords.length],tick=15/songs[name].bpm,open=.72+.42*level,push=s.gain*(.9+.14*level)*(songs[name].laps?.9+.08*lift:1);
  for(const t of s.tracks){
    const near=Math.min(1,Math.max(0,(level-(t.from??-1))/.18));if(!near||(t.lift??0)>lift)continue;
    const kit=t.on.startsWith("kit:"),v=t.v*push*near*(desk[t.on]??1),more={...(t.tape?{tape:t.tape}:{}),...(!kit&&t.on!=="bass"?{soft:true}:{})},cut=t.cut?t.cut*open:undefined;
    if(t.on==="sing"){
      if(i||n%2)continue;const take=breath(name,part,n);if(take!==undefined)out.push({key:`sing:${name}${up?"^"+up:""}:${part}:${take}`,rate:1,level:v,pan:0,late:0,cut:15000,echo:.34,soft:true});continue;
    }
    const kind=t.on as Tuned,side=(k:number)=>t.pan??(t.wide?(k%2?1:-1)*t.wide:0);
    if(t.lines){for(const o of t.lines[n%t.lines.length])if(o.at===i)out.push({...tuned(kind,o.note+up+(t.up??0),v*(i%4?.88:1),side(i),Math.max(.05,o.long*tick*.94),cut),late:t.late??0,...more});continue}
    const row=last&&t.end||t.grid![n%t.grid!.length],mark=row[i]??".";if(mark===".")continue;
    if(kit){const h=drum(t.on.slice(4),v*loud[mark],t.pan??0);if(t.cut)h.cut=t.cut;if(/riser|swell/.test(t.on)){h.rate=1.9/(16*tick);h.soft=true}out.push(h);continue}
    const hold=t.len?t.len*tick:row.length===1?16*tick:undefined,shift=(t.up??0)+up,force=v*(i%4===0?1.12:.9);
    // A whole hand at once: held, or struck short.
    if(mark==="P"||mark==="C"){now.held.forEach((p,k)=>out.push({...tuned(kind,p+shift,v,t.wide?(k-1.5)/1.5*t.wide:(t.pan??0)+(k-1.5)*.12,hold,cut),late:(t.late??0)+k*(mark==="P"?.004:.002),...more}));continue}
    // The bass, the low strings and the left hand all play from the root.
    if(t.on==="bass"||mark==="1"&&(t.up??0)<0){
      const at=now.root+up,by:Record<string,number>={"1":0,"3":now.tones.includes((now.root+3)%12)?3:4,"5":now.tones.includes((now.root+7)%12)?7:12,"7":10,"8":12,a:0},p=mark==="a"?then.root+up-(then.root>now.root?1:-1):at+by[mark];
      out.push({...tuned(kind,t.on==="bass"?p:p+t.up!+24,force,t.pan??0,hold,cut),...more});continue;
    }
    // Two notes against each other, as fast as a bow will go.
    if(mark==="x"||mark==="o"){out.push({...tuned(kind,now.held[mark==="x"?1:0]+shift,force,side(i),hold,cut),fade:.03,...more});continue}
    const k=+mark-1;out.push({...tuned(kind,now.held[k%4]+(k>3?12:0)+shift,force,side(i>>(row.includes(".")?1:0)),hold,cut),late:t.late??0,...more});
  }
  return out;
}
// Who sings what in one breath: the tune, and the nearest note of the chord under it.
export function parts(key:string){
  const [,id,part,take]=key.split(":"),[song,up="0"]=id.split("^"),s=sheet(song,part as Part)!,t=s.tracks.find(o=>o.on==="sing")!,tick=15/songs[song].bpm,first=+take*2,tune:Note[]=[],under:Note[]=[];
  for(let b=0;b<2;b++)for(const o of t.lines![first+b]??[]){
    const c=s.chords[(first+b)%s.chords.length],own={at:(b*16+o.at)*tick,long:o.long*tick,note:o.note+ +up,vowel:o.vowel};tune.push(own);
    let n=o.note-3;while(!c.tones.includes(n%12))n--;under.push({...own,note:n+ +up});
  }
  const top=songs[song].laps?Math.max(...songs[song].climb!):0;return {tune,under,seconds:32*tick,choir:top&&+up===top?"all" as Choir:t.choir!};
}
// What is played when a song has no such part.
export const real=(song:string,part:Part):Part=>songs[song].parts[part]?part:part==="build"?"chorus":"verse";
// Every sound a song can call for, part by part, so the first bars can be drawn first.
// With `from` it is the two bars it opens on that come first, then the rest of that part.
const lists=new Map<string,[string,number][]>();
export function needs(name:string,lift=0,from?:Part){
  const id=name+climb(name,lift)+(from??""),done=lists.get(id);if(done)return done;const seen=new Map<string,number>(),order:Part[]=["intro","verse","build","chorus","second","thin","bridge","hush","outro"];
  const read=(part:Part,k:number,bars=99)=>{const s=sheet(name,part);if(s)for(let bar=0;bar<bars&&bar<s.bars;bar++)for(let i=0;i<16;i++)for(const h of play(name,part,bar,i,1,songs[name].laps?Math.max(lift,1):3,climb(name,lift)))if(!seen.has(h.key))seen.set(h.key,k)};
  if(from){from=real(name,from);read(from,0,2);read(from,1)}order.forEach((part,k)=>read(part,from?k+2:k));
  const list=[...seen];lists.set(id,list);return list;
}

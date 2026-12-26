// Everyone has a temper and something to say about it.
export const moods=["near","chat","bump","punch","rob","again","chase","car","honk","jump","swipe","crash","fight","cheer","hurt"] as const;
export type Mood=(typeof moods)[number];
export type Temper={react:"flee"|"fight"|"freeze"|"film";pace:number;clip:"idle"|"wave"|"walk"|"dance"|"flex"|"yoga";cash:number;look:string[]};
const t=(react:Temper["react"],pace:number,clip:Temper["clip"],cash:number,look:string[]):Temper=>({react,pace,clip,cash,look});
export const tempers:Record<string,Temper>={
  surfer:t("flee",1.4,"idle",20,["#2fa6a0","#ffb52e"]),
  influencer:t("film",1.6,"wave",60,["#ff7fa5","#f4efe2"]),
  kid:t("flee",1.6,"walk",5,["#ffb52e","#3a6fd0"]),
  gym:t("fight",1.5,"flex",30,["#24304a","#f0483e"]),
  retiree:t("fight",1.1,"idle",80,["#f4efe2","#9a6be0"]),
  lifeguard:t("fight",1.6,"idle",25,["#f0483e","#ffb52e"]),
  tourist:t("freeze",1.3,"wave",90,["#ffb52e","#8ccf5a"]),
  detector:t("flee",1.2,"walk",45,["#8ccf5a","#c07a4a"]),
  yogi:t("freeze",1.1,"yoga",15,["#9a6be0","#2fa6a0"]),
  dancer:t("flee",1.4,"dance",20,["#ff7fa5","#ffb52e"]),
  suit:t("flee",1.6,"walk",150,["#24304a","#3a6fd0"]),
  foodie:t("flee",1.4,"idle",35,["#ff8a3c","#f4efe2"]),
  skater:t("flee",3,"walk",10,["#8ccf5a","#24304a"]),
  preacher:t("freeze",1.1,"wave",12,["#f4efe2","#24304a"]),
  mime:t("film",1.1,"wave",18,["#f4efe2","#24304a"]),
  goon:t("fight",1.5,"idle",70,["#24304a","#ffc22e"]),
};
// The words themselves are in talk.ts and follow the first picture. Until they are here, nobody says a thing.
type Lines=Partial<Record<Mood,string[]>>;
export const words:{own:Record<string,Lines>;leads:Record<string,Lines>;street:Lines;chasing:string[];help:string[];replies:string[];fine:string[]}={own:{},leads:{},street:{},chasing:[],help:[],replies:[],fine:[]};
export type Said=Record<string,number>;
export const pick=(list:string[],roll:number,said:Said={},now=0)=>{const fresh=list.filter(l=>!(now-said[l]<60));return fresh[Math.floor(roll*fresh.length)%fresh.length]??""};
export const lineOf=(kind:string,mood:Mood,roll:number,said:Said={},now=0)=>pick(words.own[kind]?.[mood]??[],roll,said,now)||(kind==="mime"?"":pick(words.street[mood]??[],roll,said,now));

// What a panel says, and what each button on it does. Rules only: the page draws it.
export type Row={text:string;value?:string;note?:string;act?:()=>void;off?:boolean;href?:string};
export type Menu={title:string;text?:string;lines?:string[];facts?:[string,string][];rows:Row[];name?:(text:string)=>void};
export const cash=(n:number)=>"$"+Math.round(n).toLocaleString("en-US");
// Twelve characters at most, and never nobody.
export const usual="Max",longest=12;
export const tidy=(v:unknown)=>(typeof v==="string"?v.replace(/[^\p{L}\p{N} .'-]/gu,"").replace(/\s+/g," ").trim().slice(0,longest).trim():"")||usual;
// What is written at the top of every call sheet.
export const bar="One More Take";

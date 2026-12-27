// What a panel says, and what each button on it does. Rules only: the page draws it.
// "See" is what a row shows while it is only looked at.
export type Row={text:string;value?:string;note?:string;act?:()=>void;see?:()=>void;off?:boolean;href?:string};
export type Menu={title:string;text?:string;lines?:string[];facts?:[string,string][];rows:Row[]};
export const cash=(n:number)=>"$"+Math.round(n).toLocaleString("en-US");

// What a panel says, and what each button on it does. Rules only: the page draws it.
export type Row={text:string;value?:string;note?:string;act?:()=>void;off?:boolean;href?:string};
export type Menu={title:string;text?:string;lines?:string[];facts?:[string,string][];rows:Row[];seal?:boolean};
export const cash=(n:number)=>"$"+Math.round(n).toLocaleString("en-US");

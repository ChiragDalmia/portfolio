import type { Game } from "./game.ts";
import { cash,type Menu } from "./menu.ts";
import { clamp } from "./spatial.ts";

// Shops and hotels you can own. Buy one and it earns while the game is being played, and at no other time.
export type Firm={id:string;name:string;price:number;
  // What it takes in a minute.
  earns:number};
export const firms:Firm[]=[
  {id:"mango",name:"Mango Records",price:600,earns:60},
  {id:"cup",name:"Cup O' Sun",price:900,earns:80},
  {id:"taco",name:"Taco Volcano",price:1200,earns:100},
  {id:"raft",name:"Rent-a-Raft",price:1800,earns:140},
  {id:"sunset",name:"The Sunset 8",price:2800,earns:200},
];
// A till holds this many minutes of it. Then somebody has to come by.
export const holds=10;
export type Ledger=Record<string,{till:number}>;
export class Trade {
  game:Game;books:Ledger={};
  constructor(game:Game){this.game=game}
  owns(id:string){return id in this.books}
  step(dt:number){for(const f of firms){const b=this.books[f.id];if(b)b.till=Math.max(b.till,Math.min(f.earns*holds,b.till+f.earns*dt/60))}}
  spend(n:number){if(this.game.cash<n)return false;this.game.cash-=n;this.game.emit("coin",this.game.hero,clamp(n/400,.3),"spend");return true}
  buy(f:Firm){if(this.owns(f.id)||!this.spend(f.price))return false;this.books[f.id]={till:0};this.game.emit("win",this.game.hero,.6,"deed");return true}
  collect(f:Firm){const b=this.books[f.id],n=Math.floor(b.till);if(!n)return false;b.till-=n;this.game.cash+=n;this.game.emit("coin",this.game.hero,clamp(n/200,.3));return true}
  // The counter, before and after it is yours.
  menu(f:Firm,redo:()=>void,close:()=>void):Menu{
    const g=this.game,b=this.books[f.id],then=(ok:boolean)=>{if(!ok)g.emit("shut",g.hero);redo()},leave={text:"Leave",act:close},rate=cash(f.earns)+" a minute",facts:[string,string][]=[["You have",cash(g.cash)]],short=f.price-g.cash;
    if(!b)return {title:f.name,text:"For sale. It earns "+rate+" while you play.",facts,rows:[{text:"Buy "+f.name,value:cash(f.price),note:short>0?"You need "+cash(Math.ceil(short))+" more.":undefined,off:g.cash<f.price,act:()=>then(this.buy(f))},leave]};
    return {title:f.name,text:b.till<f.earns*holds?"Yours. It earns "+rate+" while you play.":"Yours. The till is full, so nothing more goes in.",facts,rows:[{text:"Collect the takings",note:b.till<1?"The till is empty. Come back in a while.":undefined,value:cash(Math.floor(b.till)),off:b.till<1,act:()=>then(this.collect(f))},leave]};
  }
}

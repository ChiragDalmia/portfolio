import type { Game } from "./game.ts";
import { cash,type Menu,type Row } from "./menu.ts";
import { clamp } from "./spatial.ts";

// Shops and hotels you can own. They sell while the game is being played and at no other time.
export type Firm={id:string;name:string;price:number;what:string;crate:number;hire:number;tags:[number,number,number];wants:[number,number,number]};
// Customers a minute at a low, a fair and a high price. Every street has its own idea of what is fair.
export const firms:Firm[]=[
  {id:"mango",name:"Mango Records",price:600,what:"records",crate:40,hire:60,tags:[8,12,17],wants:[13,11,4]},
  {id:"cup",name:"Cup O' Sun",price:900,what:"coffee beans",crate:50,hire:80,tags:[5,8,11],wants:[21,14,12.5]},
  {id:"taco",name:"Taco Volcano",price:1200,what:"hot sauce",crate:60,hire:100,tags:[7,10,14],wants:[27,17,9]},
  {id:"raft",name:"Rent-a-Raft",price:1800,what:"rafts",crate:80,hire:140,tags:[14,20,28],wants:[14,13,8]},
  {id:"sunset",name:"The Sunset 8",price:2800,what:"clean sheets",crate:110,hire:200,tags:[30,42,58],wants:[9,7,6.4]},
  {id:"pier",name:"Pelican Pier",price:5000,what:"prize plush",crate:140,hire:0,tags:[18,26,36],wants:[34,30,17]},
];
export const load=24,most=96,levels=["Low","Fair","High"];
export type Books={stock:number;price:0|1|2;staff:boolean;till:number;got:number};
export type Ledger=Record<string,Books>;
// One crate is always left in the back.
export const opened=():Books=>({stock:load,price:1,staff:false,till:0,got:0});
export class Trade {
  game:Game;books:Ledger={};posters=false;trained=false;due:Record<string,number>={};
  constructor(game:Game){this.game=game}
  firm(id:string){return firms.find(f=>f.id===id)!}
  owns(id:string){return id in this.books}
  // Businesses in town, without the pier.
  get count(){return Object.keys(this.books).filter(k=>k!=="pier").length}
  // What a minute behind the counter takes, before wages.
  rate(f:Firm,b:Books){return f.wants[b.price]*(this.posters?1.25:1)*(this.trained&&b.staff?1.2:1)}
  // Somebody has to serve: staff if you hired any, or you while you are in the room. You are good with people, so it sells twice as fast.
  step(dt:number,inside:string){
    for(const f of firms){
      const b=this.books[f.id];if(!b||!b.stock||!b.staff&&inside!==f.id)continue;
      this.due[f.id]=(this.due[f.id]??0)+this.rate(f,b)*(inside===f.id?2.4:1)*dt/60;
      while(this.due[f.id]>=1&&b.stock){this.due[f.id]--;b.stock--;b.till+=f.tags[b.price]*(b.staff?.8:1);if(inside===f.id)this.game.emit("coin",this.game.hero,.2,"sale")}
    }
  }
  spend(n:number){if(this.game.cash<n)return false;this.game.cash-=n;this.game.emit("coin",this.game.hero,clamp(n/400,.3),"spend");return true}
  buy(f:Firm){if(this.owns(f.id)||!this.spend(f.price))return false;// The pier comes with everybody who already works on it.
    this.books[f.id]={...opened(),staff:!f.hire};this.game.emit("win",this.game.hero,.6,"deed");return true}
  collect(f:Firm){const b=this.books[f.id],n=Math.floor(b.till);if(!n)return 0;b.till-=n;b.got+=n;this.game.cash+=n;this.game.emit("coin",this.game.hero,clamp(n/200,.3));return n}
  // The counter, before and after it is yours.
  menu(f:Firm,redo:()=>void,close:()=>void):Menu{
    const g=this.game,b=this.books[f.id],then=(ok:unknown)=>{if(!ok)g.emit("shut",g.hero);redo()},leave:Row={text:"Leave",act:close};
    if(!b)return {title:f.name,text:"For sale. Buy it, stock it, set a price and hire somebody. It earns while you play.",rows:[{text:"Buy "+f.name,value:cash(f.price),off:g.cash<f.price,act:()=>then(this.buy(f))},leave]};
    const rate=this.rate(f,b),selling=b.stock?b.staff?"Selling about "+cash(rate*f.tags[b.price]*.8)+" a minute.":"Selling while you stand here. Hire somebody and it sells without you.":"Shelves are empty.";
    return {title:f.name,text:selling,facts:[["In the till",cash(Math.floor(b.till))],["Stock",b.stock+" "+f.what]],rows:[
      {text:"Collect the till",value:cash(Math.floor(b.till)),off:b.till<1,act:()=>then(this.collect(f))},
      {text:"Order "+load+" "+f.what,value:cash(f.crate),off:b.stock+load>most||g.cash<f.crate,act:()=>{const ok=b.stock+load<=most&&this.spend(f.crate);if(ok)b.stock+=load;then(ok)}},
      {text:"Price: "+levels[b.price],value:cash(f.tags[b.price])+" each",note:"Low brings a crowd, high brings a few.",act:()=>{b.price=(b.price+1)%3 as 0|1|2;then(true)}},
      ...f.hire?[b.staff?{text:"Staff on shift",value:"20% of sales",off:true}:{text:"Hire somebody",value:cash(f.hire),off:g.cash<f.hire,act:()=>{const ok=this.spend(f.hire);if(ok)b.staff=true;then(ok)}}]:[],
      leave,
    ]};
  }
}

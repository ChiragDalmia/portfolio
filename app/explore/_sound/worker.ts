import {render} from "./recipes.ts";

export type Order={key:string;take:number;rate:number;small:boolean};
export type Parcel={key:string;take:number;sides?:Float32Array<ArrayBuffer>[]};
self.onmessage=(e:MessageEvent<Order>)=>{
  const {key,take,rate,small}=e.data;
  try{
    const sides=render(key,take,rate,small) as Float32Array<ArrayBuffer>[];
    postMessage({key,take,sides} satisfies Parcel,{transfer:sides.map(s=>s.buffer)});
  }catch{postMessage({key,take} satisfies Parcel)}
};

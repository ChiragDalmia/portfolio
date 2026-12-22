import type { CityRecord } from "./records.ts";
import type { Work, Profile } from "./content.ts";
import type { Point, Solid } from "./spatial.ts";
import handling from "./handling.json" with { type:"json" };

export type Model = keyof typeof handling;
export type Vehicle = typeof handling[Model];
export const fleet: Record<string,Vehicle> = handling;
export type Place = CityRecord & {
  label: string;
  area: string;
  tile: number;
  handle: number;
  approach: Point;
  action: string;
  automatic?: boolean;
};
export type Region = { id:string; name:string; color:string; accent:string; landmark:string; x:number; z:number; boundary:number[][] };
export type Street = {
  id:string; name:string; prefab:string; width:number; speed:number; layer:number;
  points:number[][]; modes:string[]; closed?:boolean; hours?:number[]; brief?:string; height?:number; circuit?:number;
};
export type Line = { id:string; name:string; model:string; points:number[][]; stops:string[]; speed:number };
export type Skyline = [number,number,number,number,number,string];
export type Atlas = {
  format:number; seed:number; spawn:string;
  places:Place[]; regions:Region[]; roads:Street[]; lines:Line[];
  work:Work[]; profile:Profile; skyline:Skyline[];
  aliases:Record<string,string>; blocked:string[]; barriers:Solid[];
};
export type Manifest = {
  format:number; compiler:string; revision:string; content:string; index:string;
  tiles:string[]; articles:Record<string,string>; worker:string; models:Record<string,string>;
  licences:string;sound?:{render:string;live:string};
};
export type TileHeader = { id:number; shade:number; version:number; bounds:Solid[]; refs:number[]; owned:number[]; vertices:number; indices:number; trees:number[][]; lamps?:number[][] };
export type TileData = TileHeader & { geometry:ArrayBuffer; mask:ArrayBuffer; bytes:number };
export function areaAt(areas:Region[],p:Point) {
  return areas.find(a=>contains(a.boundary,p)) ?? areas[0];
}
function contains(boundary:number[][],p:Point) {
  let inside=false;
  for(let i=0,j=boundary.length-1; i<boundary.length; j=i++) {
    const [x,z]=boundary[i],[u,v]=boundary[j];
    if ((z>p.z)!==(v>p.z) && p.x<x+(u-x)*(p.z-z)/(v-z)) inside=!inside;
  }
  return inside;
}
export const byId = (a:Atlas,id?:string) => {
  if(!id) return;
  const key=Object.hasOwn(a.aliases,id)?a.aliases[id]:id;
  return a.places.find(p=>p.id===key)??a.places.find(p=>p.primary&&p.content===key);
};
export function districtHome(a:Atlas,id:string) {
  return a.places.find(p=>p.area===id && p.prefab==="stop")??a.places.find(p=>p.area===id&&p.kind==="building");
}
export const resolvePlace=(a:Atlas,id?:string)=>byId(a,id)??(id?districtHome(a,id):undefined);

import type {Atlas,Place} from "./atlas.ts";
import {award,type Profile} from "./profile.ts";
import {cabinets,key} from "./cabinets.ts";
import {distance} from "./spatial.ts";
import release from "./release.json" with {type:"json"};

export function progression(p:Profile,a:Atlas){
  const publicPlaces=a.places.filter(x=>x.visible!=="draft");
  const residents=publicPlaces.filter(x=>x.kind==="npc"&&p.contacts.includes(x.id)&&p.outcomes.includes(x.id));
  const tickets=publicPlaces.filter(x=>x.kind==="ticket"&&p.tickets.includes(x.id));
  const work=release.works.filter(id=>p.work.includes(id));
  const machines=cabinets.map((_,i)=>key(i+1)).filter(id=>p.outcomes.includes(id));
  const districts=a.regions.filter(d=>release.districts.includes(d.id)).map(region=>{
    const places=publicPlaces.filter(x=>x.area===region.id);
    const shelter=places.filter(x=>x.prefab==="stop").sort((a,b)=>distance(a,region)-distance(b,region)||a.handle-b.handle)[0];
    const view=places.find(x=>x.prefab==="lookout"&&x.tags?.includes("postcard"));
    const route=places.find(x=>x.prefab==="route");
    const diversion=places.find(x=>x.prefab==="diversion");
    const photographed=!!view&&p.postcards.includes(region.id);
    const painted=photographed&&tickets.filter(x=>x.area===region.id).length===4;
    const medal=route?p.medals[route.id]??0:0;
    return {region,places,shelter,view,route,diversion,medal,photographed,painted};
  });
  const postcards=districts.filter(d=>d.photographed);
  const medals=districts.filter(d=>d.medal>0);
  const diversions=districts.filter(d=>d.diversion&&p.outcomes.includes(d.diversion.id));
  const complete=tickets.length===48&&postcards.length===12&&medals.length===12&&work.length===16&&
    residents.length===24&&machines.length===12&&["arcade-scarf","neon-paint"].every(k=>p.unlocks.includes(k));
  function collected(x:Place){
    if(x.kind==="ticket")return tickets.includes(x);
    if(x.kind==="npc")return residents.includes(x);
    if(x.prefab==="lookout")return postcards.some(d=>d.view===x);
    if(x.prefab==="route")return medals.some(d=>d.route===x);
    return x.content?work.includes(x.content):p.outcomes.includes(x.id);
  }
  return {districts,work,tickets,residents,postcards,medals,diversions,machines,complete,collected};
}
export function finishBook(p:Profile,a:Atlas){
  return !p.unlocks.includes("harbour-suite")&&progression(p,a).complete&&award(p.unlocks,"harbour-suite");
}

import { catalogue } from "../../../../city/catalogue";
import type {CityRecord} from "../../../../city/records";
import type {Point} from "../../../../city/spatial";

export const stamps=Object.keys(catalogue).filter(key=>!key.startsWith("district/")&&!key.startsWith("transit/")&&!key.endsWith("/course"));
export function newId(rows:CityRecord[],stem:string){
  const base=stem.slice(0,44);
  for(let i=1;i<=9999;i++){
    const id=base+"-"+i;
    if(!rows.some(r=>r.id===id))return id;
  }
  throw new Error("Choose another object name.");
}
export function stamp(rows:CityRecord[],key:string,point:Point):CityRecord{
  const kit=catalogue[key],prefab=key.split("/")[1];
  const row:CityRecord={id:newId(rows,prefab),kind:kit.kind,version:1,prefab,x:point.x,z:point.z};
  const number=row.id.split("-").at(-1);
  const name=prefab[0].toUpperCase()+prefab.slice(1)+" "+number;
  switch(row.kind){
    case "building":return {...row,name,handler:kit.handler??"visitor"};
    case "vehicle":return row;
    case "prop":return {...row,name};
    case "ticket":return {...row,name:"Transfer "+number,hint:"Find the brass stub near the path."};
    case "scatter":return {...row,radius:22,seed:Math.floor(Math.random()*99000)+1,count:prefab==="block"?3:12};
    case "npc":return {...row,name:"Nico "+number,color:"#167e8e",opening:"I left a print near the red tram. Would you ask the dispatch room to check it?",
      branch:"What does it show?",reply:"The 510 between two signals. Count the bells as the tram enters the block.",
      ending:"There’s the crossing I needed. Thanks for checking it!",after:"The dispatch crew saved your photo.",
      reward:row.id+"-print",steps:[{verb:"launch",target:"fleetview",text:"Catch the 510 at FleetView."}]};
    case "activity":return {...row,name:"Print run "+number,brief:"Collect the print and follow the striped alley to dispatch.",
      ending:"Delivered to the kiosk window. The next print is yours to keep.",reward:row.id+"-sticker",
      steps:[{verb:"pickup",target:"first-print",text:"Collect the tied print."},{verb:"reach",target:"alley",text:"Go through the arch."},
        {verb:"deliver",target:"kiosk",text:"Deliver the print to the tram kiosk."}]};
    case "road":return {...row,name,width:prefab==="path"?4:9,speed:12,
      points:[[point.x,point.z],[point.x+12,point.z],[point.x+28,point.z]]};
    default:throw new Error("Use an existing district or service.");
  }
}

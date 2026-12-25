import { words as drive } from "./words/drive.ts";
import { words as sheet } from "./words/sheet.ts";
import { words as wrecks } from "./words/wrecks.ts";
import { words as bolt } from "./words/bolt.ts";
import { words as sideb } from "./words/sideb.ts";
import { words as boat } from "./words/boat.ts";
import { words as weather } from "./words/weather.ts";
import { words as unit } from "./words/unit.ts";
import { words as take } from "./words/take.ts";
import { words as wanted } from "./words/wanted.ts";
import type { Line } from "./story.ts";

// Every word anybody says in the story, by the name of the line. That name is also the name of its recording in city/voice.
export const script:Record<string,Line>={...drive,...sheet,...wrecks,...bolt,...sideb,...boat,...weather,...unit,...take,...wanted};

// The names on the captions of everybody else.
export const people:Record<string,string>={gateman:"Walt",pip:"Pip",sandy:"Officer Sandy",heavy:"Vale's man",landlady:"Landlady",grocer:"Shopkeeper",fan:"Bystander",host:"Host",captain:"Captain",local:"Neighbour",mover:"Driver",mechanic1:"Bruno",mechanic2:"Tito",mechanic3:"Lars",otis:"Otis",rosa:"Rosa",hank:"Hank",della:"Della",lulu:"Lulu",nico:"Nico",guest1:"Guest",customer1:"Customer",customer2:"Customer",customer3:"Customer",customer4:"Customer",customer5:"Customer",customer6:"Customer"};

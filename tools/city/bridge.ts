import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { modelLibrary } from "./library.ts";
import { digest } from "./build.ts";
export function bridge(root:string) {
  mkdirSync(root+"/packs",{recursive:true});
  const models=modelLibrary(body=>{const name=digest(body)+".bin";writeFileSync(root+"/packs/"+name,body);return name});
  writeFileSync(root+"/current.json",JSON.stringify({...JSON.parse(readFileSync(root+"/current.json","utf8")),models}));
}

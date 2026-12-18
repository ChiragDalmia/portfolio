import { readdirSync, readFileSync, lstatSync } from "node:fs";
import { join, resolve } from "node:path";
import { parseRecord, kinds } from "./schema.ts";
import type { CityRecord } from "./records.ts";

export function readSource(root=resolve("city/source"), groups=kinds) {
  const records: CityRecord[]=[];
  if(lstatSync(/* turbopackIgnore: true */ root).isSymbolicLink()) throw new Error("The city source must be a real directory.");
  for (const kind of groups) {
    const dir=join(/* turbopackIgnore: true */ root,kind);
    let files:string[];
    try {files=readdirSync(/* turbopackIgnore: true */ dir).sort()} catch(e) {
      if((e as NodeJS.ErrnoException).code==="ENOENT") continue;
      throw e;
    }
    if(lstatSync(/* turbopackIgnore: true */ dir).isSymbolicLink()) throw new Error("Invalid directory "+kind);
    for (const file of files) {
      if(!file.endsWith(".json")) continue;
      const path=join(/* turbopackIgnore: true */ dir,file);
      const info=lstatSync(/* turbopackIgnore: true */ path);
      if(!info.isFile()||info.size>32768) throw new Error("Invalid city file "+file);
      try {
        const record=parseRecord(JSON.parse(readFileSync(/* turbopackIgnore: true */ path,"utf8")));
        if(record.id+".json"!==file || record.kind!==kind) throw new Error("id or kind differs from path");
        records.push(record);
      } catch(e) {throw new Error(kind+"/"+file+" · "+(e as Error).message);}
    }
  }
  return records;
}

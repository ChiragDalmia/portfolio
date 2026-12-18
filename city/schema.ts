import schema from "./record.schema.json" with { type: "json" };
import type { CityRecord } from "./records.ts";

// Small interpreter for this schema's closed subset, shared between editor
// and compiler. Only checked-in patterns are compiled, never a draft string.
type Field = {
  type: string; properties?: Record<string,Field>; required?: string[];
  enum?: string[]; const?: number; minimum?: number; maximum?: number;
  pattern?: string; minLength?: number; maxLength?: number;
  minItems?: number; maxItems?: number; items?: Field; default?: unknown;
};
export const fields: Record<string,Field> = schema.properties;
const expressions = new Map<string,RegExp>();
function check(v:unknown,s:Field,key:string):void {
  const fail = (reason:string): never => {throw new Error(key+" — "+reason)};
  if (s.const!==undefined && v!==s.const) fail("unsupported schema version");
  if (s.type==="array") {
    if (!Array.isArray(v)) return fail("expected a list");
    if (v.length > s.maxItems! || v.length<s.minItems!) fail("list length outside bounds");
    v.forEach((item,i)=>check(item,s.items!,key+"["+i+"]"));
  } else if(s.type==="object") {
    if (!v || typeof v!=="object" || Array.isArray(v)) return fail("expected a record");
    for(const name of s.required!) if(!Object.hasOwn(v,name)) fail("missing "+name);
    for(const [name,value] of Object.entries(v)) {
      if(!Object.hasOwn(s.properties!,name)) fail("unknown field "+name);
      check(value,s.properties![name],key+"."+name);
    }
  } else if(s.type==="number"||s.type==="integer") {
    if(typeof v!=="number" || !Number.isFinite(v) || v<(s.minimum??-Infinity) || v>(s.maximum??Infinity) ||
      (s.type==="integer" && !Number.isInteger(v))) fail("number outside bounds");
  } else if(s.type==="string") {
    if(typeof v!=="string") return fail("expected text");
    if(v.length<(s.minLength??0) || v.length>(s.maxLength??256)) fail("text length outside bounds");
    if(s.pattern) {
      if(!expressions.has(s.pattern)) expressions.set(s.pattern,new RegExp(s.pattern,"u"));
      if(!expressions.get(s.pattern)!.test(v)) fail("unsupported characters or format");
    }
    if(s.enum && !s.enum.includes(v)) fail("choose a registered option");
    if(/(?:https?:|javascript:|data:|file:|\/\/|\\|\.\.\/)/i.test(v)) fail("links and paths are not city values");
  } else if(s.type!=="boolean" || typeof v!=="boolean") fail("invalid flag");
}
export function parseRecord(value:unknown):CityRecord {
  check(value,schema,"record");
  return value as CityRecord;
}
export const kinds = schema.properties.kind.enum as CityRecord["kind"][];
export const verbs = schema.properties.steps.items.properties.verb.enum;

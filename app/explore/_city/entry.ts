import type { Hut } from "../../../city/guide";

export type SessionProps={works:Hut[];at?:string;scene:()=>Promise<typeof import("./scene")>;exit:(place?:string)=>void;ready:()=>void;fail:(reason:"graphics"|"network")=>void};

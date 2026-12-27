import type { Hut } from "../../../city/guide";

export type SessionProps={works:Hut[];at?:string;away?:boolean;scene:()=>Promise<Pick<typeof import("./scene"),"Scene">>;exit:(place?:string)=>void;ready:()=>void;fail:(reason:"graphics"|"network")=>void};

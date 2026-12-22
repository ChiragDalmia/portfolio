export type Work={id:string;title:string};
export type SessionProps={works:Work[];at?:string;scene:()=>Promise<typeof import("./scene")>;exit:(place?:string)=>void;ready:()=>void;fail:(reason:"graphics"|"network")=>void};

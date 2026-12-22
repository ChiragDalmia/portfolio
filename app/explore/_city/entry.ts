export type Work={id:string;title:string};
export type SessionProps={works:Work[];at?:string;exit:(place?:string)=>void;ready:()=>void;fail:(reason:"graphics"|"network")=>void};

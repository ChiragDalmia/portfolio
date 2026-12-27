import type { XYZ } from "./mesh.ts";

// What the parts of a vehicle are made of, in the order tools/art/parts.py writes them.
export const kinds=["paint","trim","gloss","rubber","chrome","alloy","glass","lens","red","head","tail","amber","reverse","leather","plastic","cloth","dial","plate","tyre","disc","under","wood","mesh","flat","screen","mirror","pane"] as const;
export type CarJoint=[name:string,parent:number,at:XYZ];
// Which stuff, the joints it is repeated on, whether the other side is its mirror image, corners, triangle corners, and whether it has a picture.
type Part=[stuff:number,joints:number[],twin:number,corners:number,indices:number,pictured?:number];
export type CarHead={name:string;joints:CarJoint[];stuff:[kind:number,r:number,g:number,b:number,rough:number][];parts:Part[]};
// A corner has a place (with its joint and, times 32, its kind), a slope folded onto a square, a colour with its shade, and a roughness with its place in a picture.
// The solid triangles come first and whatever can be seen through last. Lamps are where the left one of each pair is.
export type CarMesh={name:string;joints:CarJoint[];place:Int16Array;slope:Int16Array;ink:Uint8Array;skin:Uint8Array;index:Uint32Array|Uint16Array;solid:number;box:[XYZ,XYZ];lamps:Record<"head"|"tail",XYZ|undefined>};
export const grid=4000;
export function readHead(file:Uint8Array):[CarHead,number]{
  const n=new DataView(file.buffer,file.byteOffset).getUint32(0,true);return [JSON.parse(new TextDecoder().decode(file.subarray(4,4+n))) as CarHead,4+n];
}
// Several vehicles in one file, each with its length in front.
export function* carList(file:Uint8Array){const view=new DataView(file.buffer,file.byteOffset);for(let i=0;i<file.length;){const n=view.getUint32(i,true);yield file.slice(i+4,i+4+n);i+=4+n}}
// One wheel and one side are stored. The rest is made here, a part at a time, so a frame never waits for a whole car.
export function* readCar(file:Uint8Array):Generator<void,CarMesh>{
  const [head,at]=readHead(file),{parts,joints,stuff}=head,all=parts.reduce((n,p)=>n+p[3],0),turns=parts.reduce((n,p)=>n+p[4],0),pictured=parts.reduce((n,p)=>n+(p[5]?p[3]:0),0);
  const plane=(n:number,from:number)=>(i:number)=>file[from+i]|file[from+n+i]<<8,steps=[0,1,2,3,4].map(k=>plane(all,at+k*all*2)),turn=plane(turns,at+all*10),shades=at+all*10+turns*2,pictures=shades+all;
  if(pictures+pictured*2!==file.length)throw new Error("Unreadable vehicle "+head.name);
  let corners=0,indices=0;for(const [,on,twin,v,i] of parts){const n=on.length*(twin?2:1);corners+=v*n;indices+=i*n}
  const place=new Int16Array(corners*4),slope=new Int16Array(corners*2),ink=new Uint8Array(corners*4),skin=new Uint8Array(corners*4),index=corners>65535?new Uint32Array(indices):new Uint16Array(indices),low:XYZ=[9,9,9],high:XYZ=[-9,-9,-9];
  const other=joints.map(([n],i)=>{const o=joints.findIndex(j=>j[0]===n.slice(0,-1)+(n.endsWith("L")?"R":"L"));return o<0?i:o}),last=[0,0,0,0,0],glows:Record<string,number[]>={head:[0,0,0,0,-9],tail:[0,0,0,0,-9]};
  let shade=0,v=0,t=0,uv=0,out=0,put=0,solid=0;
  for(const [what,on,twin,n,m,has] of parts){
    const [kind,r,g,b,rough]=stuff[what],from=out,clear=kind>5&&kind<9,hub=on[0]?joints[on[0]][2]:[0,0,0],lamp=glows[kinds[kind]];
    for(let i=0;i<n;i++,v++,out++){
      for(let k=0;k<5;k++){const d=steps[k](v);last[k]=last[k]+(d>>>1^-(d&1))<<16>>16}shade=shade+(file[shades+v]>>>1^-(file[shades+v]&1))&255;
      const o=out*4;place[o]=last[0];place[o+1]=last[1];place[o+2]=last[2];place[o+3]=on[0]+kind*32;slope[out*2]=last[3];slope[out*2+1]=last[4];ink[o]=r;ink[o+1]=g;ink[o+2]=b;ink[o+3]=Math.min(255,shade*4+2);skin[o]=rough;
      if(has){skin[o+1]=file[pictures+uv];skin[o+2]=file[pictures+pictured+uv];uv++}
      for(let k=0;k<3;k++){const w=last[k]/grid+hub[k];low[k]=Math.min(low[k],w);high[k]=Math.max(high[k],w)}
      // The lamps are the ones low down at the very end. A lit sign on the roof is made of the same stuff.
      if(lamp&&last[0]>800){const far=Math.abs(last[2]/grid+hub[2])-(last[1]/grid+hub[1])*.5;if(far>lamp[4]+.6)lamp.fill(0);if(far>lamp[4]-.6||!lamp[3]){for(let k=0;k<3;k++)lamp[k]+=last[k]/grid+hub[k];lamp[4]=lamp[3]++?Math.max(lamp[4],far):far}}
    }
    const first=put;for(let i=0,top=0;i<m;i++,t++){const code=turn(t);index[put++]=from+top-code;if(!code)top++}
    // The mirror image turns the other way round, and so do its triangles. Only the first number of a slope changes sign with it.
    const again=(joint:number,flip:boolean)=>{
      const to=out;place.copyWithin(to*4,from*4,(from+n)*4);slope.copyWithin(to*2,from*2,(from+n)*2);ink.copyWithin(to*4,from*4,(from+n)*4);skin.copyWithin(to*4,from*4,(from+n)*4);
      for(let i=0;i<n;i++,out++){place[out*4+3]=joint+kind*32;if(flip){place[out*4]*=-1;slope[out*2]*=-1}}
      for(let i=0;i<m;i+=3){const [p,q]=flip?[2,1]:[1,2];index[put++]=index[first+i]-from+to;index[put++]=index[first+i+p]-from+to;index[put++]=index[first+i+q]-from+to}
    };
    for(const [i,j] of on.entries()){if(i)again(j,false);if(twin)again(j?other[j]:0,true)}
    if(!clear)solid=put;yield;
  }
  high[0]=Math.max(high[0],-low[0]);low[0]=-high[0];const mean=([x,y,z,n]:number[]):XYZ|undefined=>n?[x/n,y/n,z/n]:undefined;
  return {name:head.name,joints,place,slope,ink,skin,index,solid,box:[low,high],lamps:{head:mean(glows.head),tail:mean(glows.tail)}};
}

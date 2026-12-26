// Takes away the triangles nobody would miss, the same small error over the whole vehicle, until it fits its budget.
// In: how many pieces, the budget, then for each piece its corners, its triangles, how often it is drawn, and the numbers. Out: the triangles that stay.
import {readFileSync,writeFileSync} from "node:fs";
import {MeshoptSimplifier as S} from "three/examples/jsm/libs/meshopt_simplifier.module.js";
await S.ready;
const b=readFileSync(process.argv[2]),view=new Int32Array(b.buffer,b.byteOffset,b.length/4),real=new Float32Array(b.buffer,b.byteOffset,b.length/4);let at=2;
const pieces=Array.from({length:view[0]},()=>{const [n,t,times]=view.subarray(at,at+3);at+=3;const place=real.slice(at,at+=n*3),more=real.slice(at,at+=n*5),index=new Uint32Array(view.slice(at,at+=t*3));return {place,more,index,times}});
const cut=error=>pieces.map(p=>S.simplifyWithAttributes(p.index,p.place,3,p.more,5,[.35,.35,.35,.15,.02].map(w=>w*Math.min(1,error*90)),null,0,error,["ErrorAbsolute"])[0]),count=l=>l.reduce((n,x,i)=>n+x.length/3*pieces[i].times,0);
let low=0,high=.0002,out=cut(high);
while(count(out)>view[1]&&high<.5){low=high;high*=1.6;out=cut(high)}
for(let i=0;i<7;i++){const mid=(low+high)/2,l=cut(mid);if(count(l)>view[1])low=mid;else{high=mid;out=l}}
const flat=[Math.round(high*1e6)];for(const x of out)flat.push(x.length/3,...x);
writeFileSync(process.argv[3],new Int32Array(flat));

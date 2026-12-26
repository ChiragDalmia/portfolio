import type { PerspectiveCamera } from "three";
import type { Look,Shot } from "../../../city/film";
import type { Game } from "../../../city/game";
import { mounts } from "../../../city/garage";
import type { ModelData } from "../../../city/model";
import { specs } from "../../../city/ride";
import { clamp,mix } from "../../../city/spatial";
import type { Lens } from "./lens";
import type { Puppet } from "./rig";

// The camera operator. The story says where a shot stands and what it looks at; this gives the heads their place in it, now that everybody has taken theirs.
// `side` and `up` are where the eyes are in the picture, `top` is the highest hair, all as slopes from the middle. `aimed` is whoever the shot is about.
type Head={side:number;up:number;top:number;deep:number;size:number;aimed:boolean;above:boolean};
// How far hair and hats rise above the neck. A mohawk counts.
const crowns=new WeakMap<ModelData,number>();
function crown(d:ModelData){let n=crowns.get(d);if(n===undefined){const j=d.joints.find(k=>k.name==="Head")!,p=new Int16Array(d.geometry,0,d.vertices*3);n=.2;for(let i=j.first;i<j.first+j.count;i++)n=Math.max(n,p[i*3+1]/d.scale);crowns.set(d,n)}return n}
let last:Shot|undefined,tilt=0,back=0,near=1,within=0;
export function frame(lens:Lens,game:Game,shot:Shot,[,,,tx,ty,tz]:Look,bodies:Iterable<{p:Puppet}>,eye:PerspectiveCamera,dt:number){
  const s=Math.sin(lens.yaw),c=Math.cos(lens.yaw),f=Math.cos(lens.pitch),d=Math.sin(lens.pitch),bar=clamp((1-eye.aspect/2.1)/2,.11,.16),seen:Head[]=[];let wide=Math.tan(eye.fov*Math.PI/360),half=wide*(1-2*bar);
  const move=(n:number)=>{const x=s*f*n,y=-d*n,z=c*f*n;lens.x+=x;lens.y+=y;lens.z+=z;eye.position.x+=x;eye.position.y+=y;eye.position.z+=z};
  for(const {p} of bodies){
    // A body that was drawn this frame says where. Once read it is used up.
    const w=p.world.elements,j=p.byName.get("Head");if(!j||!w[15])continue;
    const m=j.transform.elements,at=(h:number)=>{const x=m[12]+m[4]*h,y=m[13]+m[5]*h,z=m[14]+m[6]*h;return [w[0]*x+w[4]*y+w[8]*z+w[12],w[1]*x+w[5]*y+w[9]*z+w[13],w[2]*x+w[6]*y+w[10]*z+w[14]]},see=([x,y,z]:number[])=>{x-=lens.x;y-=lens.y;z-=lens.z;const on=x*s+z*c;return [-x*c+z*s,on*d+y*f,on*f-y*d]};
    const e=at(.15),[a,b,deep]=see(e),[,h,to]=see(at(crown(p.data)));w[15]=0;if(deep<.35||deep>14||to<.2)continue;
    const off=Math.hypot(e[0]-tx,e[2]-tz),low=e[1]-ty,o={side:a/deep,up:b/deep,top:h/to,deep,size:.15/deep/half,aimed:off<.95&&Math.abs(low)<.42,above:off<.7&&low>=.42};
    if(Math.abs(o.side)<wide*eye.aspect&&o.up<half*1.15&&o.up>-half&&o.size>.08&&o.size<.8)seen.push(o);
  }
  // A picture of what is in somebody's hands is not a picture of their face.
  const main=seen.filter(o=>o.aimed),all=main.length?seen:seen.filter(o=>!o.above||o.up<half*.75);let big=Math.max(0,...main.map(o=>o.size)),turn=0,step=0,zoom=1;
  // Under a roof the faces go higher up and nearer, so that the edge of it is out of the picture.
  const slim=eye.aspect<1,inside=slim?.98:1.25,cab=big?game.cars.find(o=>(o.driver||o.mate)&&specs[o.model].kind==="car"&&!mounts[o.model]&&Math.hypot(o.x-tx,o.z-tz)<1.7):undefined,under=!!cab;
  // Seen through the windscreen, the lens goes in past it with a wider angle: the faces stay as big, and the hood and the front of the roof are behind it. While somebody stands beside the car it stays outside.
  const aim=((tx-lens.x)*s+(tz-lens.z)*c)*f-(ty-lens.y)*d;if(last!==shot)within=cab&&aim>2&&aim<6.3&&big>(slim?.085:.12)&&Math.sin(cab.yaw)*s+Math.cos(cab.yaw)*c<-.95&&!seen.some(o=>!o.aimed&&o.deep<aim+1.5)?inside+aim-Math.min(...main.map(o=>o.deep)):0;
  if(within&&aim>within){const go=aim-within,k=1+go/inside;move(go);wide*=k;half*=k;big=0;for(const o of seen){const n=o.deep/(o.deep-go);o.side*=n;o.up*=n;o.top*=n;o.deep-=go;o.size=.15/o.deep/half;if(o.aimed)big=Math.max(big,o.size)}}
  // An upright phone widens a shot made for a wide screen. Where that leaves one face alone in the middle, it comes in again, unless the long invoice is there to be read.
  const bill=game.sets.get("account");if(big&&(under||slim&&!shot.tall&&!(bill&&Math.hypot(bill.x-tx,bill.z-tz)<1.5)))zoom=clamp(Math.min((under?.32:.25)/big,(under&&slim?within?.58:.48:.62)*wide*eye.aspect/Math.max(...all.filter(o=>o.size>big*.5).map(o=>Math.abs(o.side)))),1,within&&slim?2:1.35);
  half/=zoom;
  // The eyes of a close-up lie a third of the way down, with a little air above the hair.
  if(main.length){const mid=main.reduce((n,o)=>n+o.up*o.size,0)/main.reduce((n,o)=>n+o.size,0);turn=Math.max(0,Math.atan((under?slim&&!within&&main.length>1?.36:.5:.27)*half)-Math.atan(mid))*clamp((big*zoom-.09)/.06)}
  for(const o of all)turn=Math.min(turn,Math.max(Math.atan(.93*half)-Math.atan(o.top),-.16));
  // Never so far up that the face it is about sinks below the middle. Then it takes a step back instead.
  for(const o of main)turn=Math.max(turn,Math.min(0,Math.atan(.06*half)-Math.atan(o.up)));
  for(const o of all)step=Math.max(step,o.deep*(Math.tan(Math.atan(o.top)+turn)/(.95*half)-1));
  if(step>.02){step=Math.min(step,1.1);step*=lens.open(game,lens.x,lens.y,lens.z,-s*f*step,d*step,-c*f*step)}else step=0;
  // It settles slowly, but it is quick to save a head that is about to leave.
  const soon=(rate:number)=>last===shot?1-Math.exp(-dt*rate):1;tilt=mix(tilt,turn,soon(turn<tilt?5:1.6));back=mix(back,step,soon(step>back?4:1.2));near=mix(near,zoom,soon(zoom<near?4:1.6));last=shot;
  if(!tilt&&!back&&near===1&&!within)return;
  move(-back);eye.rotation.x-=tilt;eye.fov=2*Math.atan(wide/near)*180/Math.PI;eye.updateProjectionMatrix();eye.updateMatrixWorld();
}

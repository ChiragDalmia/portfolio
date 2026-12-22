import { Mesh,type Paint,type XYZ } from "./mesh.ts";
import type { Joint,ModelData } from "./model.ts";

// The cars nobody else has, built from lofted sections instead of a download.
type Cut=[z:number,low:number,wide:number,top:number,floor:number,waist:number,roof:number];
class Kit{
  m=new Mesh({x:0,z:0},1000);dye:number[]=[];joints:Joint[]=[];
  joint(name:string,at:XYZ,make:()=>void){const first=this.count;make();this.joints.push({name,parent:this.joints.length?0:-1,offset:at,first,count:this.count-first});this.fill(0)}
  get count(){return this.m.positions.length/3}
  fill(v:number){while(this.dye.length<this.count)this.dye.push(v)}
  as(v:number,make:()=>void){this.fill(0);make();this.fill(v)}
  // Skin between cross sections, nose to tail. Each is six points round.
  loft(cuts:Cut[],c:Paint,glow=0){
    const ring=([z,low,wide,top,floor,waist,roof]:Cut):XYZ[]=>[[-low,floor,z],[-wide,waist,z],[-top,roof,z],[top,roof,z],[wide,waist,z],[low,floor,z]];
    for(let i=0;i<cuts.length-1;i++){const a=ring(cuts[i]),b=ring(cuts[i+1]);for(let k=0;k<5;k++)this.m.quad(a[k],a[k+1],b[k+1],b[k],c,k===2?1.08:k===1||k===3?1:.84,glow)}
    this.m.face(ring(cuts[0]),c,.96,glow);this.m.face(ring(cuts[cuts.length-1]).reverse(),c,.8,glow);
  }
  wheel(r:number,w:number,rim:Paint,sides=14){
    const p=(i:number,k:number,x:number):XYZ=>[x,Math.sin(i/sides*Math.PI*2)*r*k,Math.cos(i/sides*Math.PI*2)*r*k];
    for(let i=0;i<sides;i++){
      this.m.quad(p(i,1,-w/2),p(i+1,1,-w/2),p(i+1,1,w/2),p(i,1,w/2),"#20242e",.86+.1*(i%2));
      for(const s of [-1,1]){this.m.quad(p(i,1,s*w/2),p(i+1,1,s*w/2),p(i+1,.72,s*w/2),p(i,.72,s*w/2),"#171a22");
        this.m.face([p(i,.72,s*w*.42),p(i+1,.72,s*w*.42),[s*w*.5,0,0]],i%3===0?"#2b3040":rim,i%3===1?1:.86)}
    }
  }
  done(name:string,size:XYZ):ModelData{
    this.fill(0);const g=this.m.build();
    return {...g,name,lod:0,scale:1000,joints:this.joints,clips:{},size,bound:size,dye:Uint8Array.from(this.dye)};
  }
}
const four=(k:Kit,x:number,z:number,r:number,w:number,rim:Paint)=>{for(const [side,sx] of [["L",-1],["R",1]] as const)for(const [end,sz] of [["Front",1],["Back",-1]] as const)k.joint("Wheel"+end+side,[sx*x,r,sz*z],()=>k.wheel(r,w,rim))};

function comet(gold:boolean):ModelData{
  const k=new Kit(),{m}=k,dark="#1b2130",trim=gold?"#fff3cf":"#20283a",tail=gold?.12:0;
  k.joint("Root",[0,0,0],()=>{
    k.as(1,()=>{
      k.loft([[2.34,.62,.72,.5,.2,.34,.42],[2.05,.86,.96,.7,.17,.44,.55],[1.35,.8,1.02,.82,.17,.62,.74],[.75,.9,.99,.84,.17,.62,.82],[-.3,.93,.98,.86,.17,.66,.86],[-1.2,.82,1.06,.88,.18,.76,.94],[-2+-tail,.84,1.05,.86,.26,.78,.95],[-2.24-tail,.8,.98,.8,.36,.74,.9]],"#ffffff");
      // Roof spine over the glass, and swollen arches.
      k.loft([[.2,.3,.34,.3,1.12,1.14,1.18],[-.35,.36,.4,.34,1.16,1.19,1.215],[-1.15,.4,.46,.36,.98,1.05,1.1],[-1.9,.5,.56,.42,.86,.92,.96]],"#ffffff");
      for(const s of [-1,1]){for(const z of [1.36,-1.36])for(let i=0;i<6;i++){const p=(j:number,r:number,x:number):XYZ=>[s*x,.36+Math.sin(j/6*Math.PI)*r,z+Math.cos(j/6*Math.PI)*r];m.quad(p(i,.5,z>0?.98:1.02),p(i+1,.5,z>0?.98:1.02),p(i+1,.45,1.09),p(i,.45,1.09),"#ffffff",1.04);m.quad(p(i,.45,1.09),p(i+1,.45,1.09),p(i+1,.39,1.07),p(i,.39,1.07),"#ffffff",.82)}
        m.box(s*1.08,.88,.62,.2,.11,.16,"#ffffff",0)}
      if(gold)for(const s of [-1,1])m.face([[s*.86,.94,-1.1],[s*.92,.94,-2.42],[s*.98,1.24,-2.44]],"#ffffff",1.06);
    });
    // Glasshouse.
    k.loft([[.98,.72,.74,.6,.7,.74,.78],[.2,.8,.8,.56,.74,.84,1.14],[-.4,.82,.82,.56,.78,.86,1.17],[-1.3,.8,.82,.44,.84,.88,.98]],gold?"#2c2a36":"#152236",0);
    for(let i=0;i<4;i++)m.box(0,1.03-i*.06,-1.28-i*.17,.7,.02,.1,dark);
    // Splitter, skirts, intakes, diffuser and pipes.
    m.box(0,.15,2.2,1.72,.05,.42,trim);m.box(0,.29,2.28,1.05,.16,.12,dark);
    for(const s of [-1,1]){m.box(s*.99,.17,0,.1,.09,1.9,trim);m.box(s*1.0,.6,-.72,.1,.26,.62,dark);m.box(s*.74,.52,2.09,.44,.07,.16,"#fff6da",s*-.32,250);m.box(s*.62,.3,-2.26-tail,.2,.15,.12,gold?"#ffd76a":"#9aa4b8");m.cylinder(s*.62,.3,-2.3-tail,.06,.08,"#ff9a3d",7,.06,200)}
    m.box(0,.72,-2.25-tail,1.72,.075,.07,"#ff3a30",0,255);m.box(0,.36,-2.2-tail,1.3,.24,.12,dark);
    for(let i=-2;i<3;i++)m.box(i*.22,.3,-2.26-tail,.03,.22,.2,trim);
    if(!gold){k.as(1,()=>m.box(0,1.23,-2.08,1.9,.05,.38,"#ffffff",0,0,true));for(const s of [-1,1]){m.box(s*.62,1.07,-2.05,.05,.32,.22,dark);k.as(1,()=>m.box(s*.96,1.25,-2.08,.04,.2,.44,"#ffffff"))}m.box(0,.79,1.2,.34,.012,1.3,"#fff4dc");m.box(0,1.2,-.4,.34,.05,1,"#fff4dc")}
    else{m.box(0,.62,2.08,.26,.1,.1,"#fff3cf",0,120);m.box(0,.89,-1.98,1.56,.02,.03,"#fff3cf")}
  });
  four(k,.92,1.36,.37,.32,gold?"#ffe9a8":"#cfd6e4");
  k.joints.push({name:"Seat",parent:0,offset:[.36,.4,-.2],first:0,count:0});
  return k.done(gold?"gold":"comet",[2.18,1.25,4.6]);
}
function buggy():ModelData{
  const k=new Kit(),{m}=k,pipe="#f4efe2";
  k.joint("Root",[0,0,0],()=>{
    k.as(1,()=>{k.loft([[1.72,.36,.44,.3,.46,.6,.72],[1.2,.5,.6,.42,.4,.62,.84],[.55,.56,.68,.6,.38,.62,.82],[-.9,.56,.7,.62,.38,.62,.78],[-1.5,.5,.6,.5,.46,.66,.84]],"#ffffff")});
    m.box(0,.72,-.3,1.05,.12,1.3,"#24304a");
    for(const s of [-1,1]){
      const a:XYZ=[s*.6,.8,.62],b:XYZ=[s*.52,1.66,.1],c:XYZ=[s*.52,1.66,-.75],d:XYZ=[s*.58,.8,-1.4];
      m.rod(a,b,.035,pipe);m.rod(b,c,.035,pipe);m.rod(c,d,.035,pipe);m.rod([s*.6,.78,-.4],c,.028,pipe);m.rod([s*.62,.5,1.1],[s*.62,.5,-1.2],.04,"#24304a");
      m.box(s*.3,.92,-.45,.42,.5,.14,"#ff7a45");m.cylinder(s*.3,.72,1.68,.1,.1,"#fff6da",8,.1,250);m.box(s*.42,.68,-1.56,.2,.1,.08,"#ff3a30",0,255);
      m.box(s*.26,1.8,-.1,.34,.13,.2,s<0?"#ff3b3b":"#3b7bff",0,254);
    }
    m.rod([-.52,1.66,.1],[.52,1.66,.1],.035,pipe);m.rod([-.52,1.66,-.75],[.52,1.66,-.75],.035,pipe);m.box(0,1.71,-.1,1.05,.05,.24,"#24304a");
  });
  four(k,.86,1.12,.42,.34,"#ffb52e");
  k.joints.push({name:"Seat",parent:0,offset:[.3,.62,-.28],first:0,count:0});
  return k.done("buggy",[2.05,1.9,3.5]);
}
export const garage:Record<string,()=>ModelData>={comet:()=>comet(false),gold:()=>comet(true),buggy};
// Where a driver's hips go, how hands and feet reach from there, and how far the back leans.
export type Mount={seat:XYZ;hands:XYZ;feet:XYZ;lean:number;bar?:number;stand?:boolean};
export const mounts:Record<string,Mount>={
  moto:{seat:[0,.92,-.23],hands:[.29,1.03,.23],feet:[.2,.32,-.12],lean:.5,bar:.35},bmx:{seat:[0,.92,-.23],hands:[.22,1.03,.23],feet:[.13,.3,.02],lean:.4,bar:.3},
  jetski:{seat:[0,.75,-.34],hands:[.26,1.1,.2],feet:[.3,.3,-.1],lean:.35,bar:.15},launch:{seat:[0,1.3,-.34],hands:[.2,1.4,.15],feet:[.1,.4,0],lean:.1,stand:true},
  convertible:{seat:[.36,.5,-.2],hands:[.17,.92,.3],feet:[.12,.25,.75],lean:-.1},buggy:{seat:[.3,.62,-.28],hands:[.17,1,.25],feet:[.12,.4,.6],lean:-.05},
  cart:{seat:[.27,.6,-.2],hands:[.15,.98,.25],feet:[.12,.25,.5],lean:0},plane:{seat:[-.21,1.58,.4],hands:[.13,1.8,.8],feet:[.12,1.3,1.2],lean:0},racer:{seat:[0,.42,0],hands:[.14,.72,.5],feet:[.1,.4,1.1],lean:-.45},
};
// The speed plate: height, how far back, width, and tilt from upright.
export const badges:Record<string,[number,number,number,number]>={moto:[.9,-.9,.5,-.3],bmx:[.8,-.85,.4,-.3],jetski:[.6,-1.45,.6,0],launch:[.7,-2.7,1.2,0],plane:[1.7,-4.4,1,0]};

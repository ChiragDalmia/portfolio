import { Mesh,type Paint,type XYZ } from "./mesh.ts";
import type { Joint,ModelData } from "./model.ts";

// Everybody in the city, cut to fit one skeleton. Dyes: 1 top, 2 accent, 3 skin, 4 hair, 5 legs.
type Hair="none"|"short"|"long"|"bun"|"afro"|"mohawk"|"pomp"|"bob";
type Hat=""|"cap"|"back"|"sun"|"bucket"|"captain"|"visor"|"band"|"straw";
export type Outfit={top:"bare"|"tee"|"tank"|"suit"|"aloha"|"bikini"|"coat"|"overall"|"robe";legs:"shorts"|"trousers"|"bare"|"skirt"|"robe";hair:Hair;hat?:Hat;wear?:string[];big?:number;feet?:Paint};
export const outfits:Record<string,Outfit>={
  zip:{top:"tee",legs:"shorts",hair:"short",hat:"back",wear:["pack","shades","band","socks"],feet:"#ff5a3c"},
  moxie:{top:"tank",legs:"shorts",hair:"long",hat:"band",wear:["gloves","shades2"],feet:"#24304a"},
  skeet:{top:"coat",legs:"trousers",hair:"mohawk",wear:["mask","chain"],feet:"#1b2130"},
  duke:{top:"suit",legs:"trousers",hair:"pomp",wear:["shades","tie","cigar","chain","rose"],big:1.16,feet:"#c98f2e"},
  nana:{top:"overall",legs:"trousers",hair:"bun",hat:"band",wear:["goggles","gloves"],feet:"#7a4d33"},
  ferro:{top:"coat",legs:"trousers",hair:"short",hat:"captain",wear:["beard","epaulettes"],big:1.08,feet:"#1b2130"},
  surfer:{top:"bare",legs:"shorts",hair:"long",wear:["necklace"]},
  influencer:{top:"bikini",legs:"skirt",hair:"long",hat:"sun",wear:["shades","phone"]},
  kid:{top:"tee",legs:"shorts",hair:"short",hat:"cap",wear:["ring"],feet:"#f0483e"},
  gym:{top:"tank",legs:"shorts",hair:"short",hat:"band",wear:["wrist"],big:1.3,feet:"#f4efe2"},
  retiree:{top:"aloha",legs:"shorts",hair:"bob",hat:"visor",wear:["shades","socks"],feet:"#c07a4a"},
  lifeguard:{top:"tank",legs:"shorts",hair:"short",hat:"cap",wear:["whistle","float"],big:1.1},
  tourist:{top:"aloha",legs:"shorts",hair:"short",hat:"bucket",wear:["camera","socks","nose"],big:1.12,feet:"#c07a4a"},
  detector:{top:"aloha",legs:"trousers",hair:"none",hat:"straw",wear:["phones","beard","wand"],feet:"#7a4d33"},
  yogi:{top:"bikini",legs:"trousers",hair:"bun",wear:["necklace"]},
  dancer:{top:"bikini",legs:"skirt",hair:"afro",wear:["hoops","wrist"],feet:"#ffb52e"},
  suit:{top:"suit",legs:"trousers",hair:"short",wear:["tie","phone"],feet:"#1b2130"},
  foodie:{top:"tee",legs:"trousers",hair:"bob",hat:"bucket",wear:["bowl"],big:1.12,feet:"#f4efe2"},
  skater:{top:"tee",legs:"shorts",hair:"mohawk",wear:["pads","socks"],feet:"#24304a"},
  preacher:{top:"robe",legs:"robe",hair:"long",wear:["beard","board"],feet:"#7a4d33"},
  mime:{top:"tee",legs:"trousers",hair:"bob",wear:["stripes","white","gloves"],feet:"#1b2130"},
  goon:{top:"suit",legs:"trousers",hair:"none",wear:["shades","tie"],big:1.18,feet:"#1b2130"},
};
export const skins=["#f1bf94","#d9966a","#b8733f","#8a5230","#64391f","#f6cfae"],manes=["#392632","#1f1a24","#8a5230","#e8b04a","#d5563f","#f4efe2","#ff7fa5","#2fa6a0"];

export function tailor(name:string,from:ModelData):ModelData{
  const o=outfits[name],m=new Mesh({x:0,z:0},6000),dye:number[]=[],joints:Joint[]=[],big=o.big??1,has=(k:string)=>!!o.wear?.includes(k);
  const count=()=>m.positions.length/3,fill=(v:number)=>{while(dye.length<count())dye.push(v)};
  const as=(v:number,make:()=>void)=>{fill(0);make();fill(v)};
  const ring=(y:number,w:number,d:number,z=0,cut=.26,x=0):XYZ[]=>{const a=w/2,b=d/2,c=Math.min(a,b)*cut*1.4;return [[a-c,y,b],[a,y,b-c],[a,y,-b+c],[a-c,y,-b],[-a+c,y,-b],[-a,y,-b+c],[-a,y,b-c],[-a+c,y,b]].map(([p,q,r])=>[p+x,q,r+z] as XYZ)};
  const loft=(rings:XYZ[][],c:Paint="#ffffff",cap=true)=>{
    for(let i=0;i<rings.length-1;i++)for(let k=0;k<8;k++){const l=(k+1)%8;m.quad(rings[i][k],rings[i][l],rings[i+1][l],rings[i+1][k],c,[1,.94,.86,.82,.86,.94,1,1.05][k])}
    if(cap){m.face(rings[rings.length-1],c,1.1);m.face([...rings[0]].reverse(),c,.7)}
  };
  const box=(x:number,y:number,z:number,w:number,h:number,d:number,c:Paint="#ffffff",glow=0)=>m.box(x,y,z,w,h,d,c,0,glow,true);
  const limb=(y0:number,r0:number,y1:number,r1:number,c:Paint="#ffffff")=>loft([ring(y1,r1*2,r1*2,0,.42),ring(y0,r0*2,r0*2,0,.42)],c);
  const chest=()=>{
    const w=.38*big,s=.45*big,d=.24*(big>1.2?1.12:big),body=()=>loft([ring(-.02,w,d),ring(.2,s*.98,d*1.06),ring(.36,s,d),ring(.42,s*.7,d*.8)]);
    const skinTop=o.top==="bare"||o.top==="bikini";
    as(skinTop?3:1,body);
    if(o.top==="bikini"){as(1,()=>loft([ring(.2,s*1.02,d*1.1),ring(.31,s*1.02,d*1.08)]));}
    if(o.top==="tank")as(3,()=>loft([ring(.33,s*.74,d*1.02),ring(.425,s*.72,d*.84)]));
    if(o.top==="suit"||o.top==="coat"){m.quad([-.075,.42,d/2+.005],[.075,.42,d/2+.005],[.02,.12,d/2+.02],[-.02,.12,d/2+.02],"#f7f2e6");for(const k of [-1,1])as(1,()=>m.quad([k*.075,.42,d/2+.01],[k*.15,.4,d/2+.012],[k*.05,.14,d/2+.03],[k*.02,.12,d/2+.03],"#d8d8d8",.9));box(0,.05,d/2+.012,.03,.03,.02,"#ffc64a")}
    if(o.top==="aloha")as(2,()=>{for(const [x,y,z] of [[-.13,.3,1],[.1,.22,1],[-.05,.1,1],[.15,.08,1],[.12,.33,-1],[-.12,.24,-1],[.02,.1,-1],[-.16,.05,-1]] as XYZ[])m.face([[x-.045,y,z*(d/2*1.07)],[x,y+.05,z*(d/2*1.07)],[x+.045,y,z*(d/2*1.07)],[x,y-.05,z*(d/2*1.07)]],"#ffffff",1.05)});
    if(o.top==="overall"){as(5,()=>{box(0,.16,d/2+.02,.26,.24,.03);for(const k of [-1,1]){box(k*.1,.36,d/2+.01,.05,.18,.03);box(k*.1,.4,0,.05,.05,d);box(k*.1,.24,-d/2-.01,.05,.36,.03)}});box(0,.18,d/2+.04,.1,.08,.02,"#ffc64a")}
    if(o.top==="robe")m.box(0,.02,0,w*1.06,.05,d*1.1,"#c98f2e");
    if(has("stripes"))for(const y of [.04,.13,.22,.31])loft([ring(y,s*.99+.012,d*1.06+.012),ring(y+.04,s*.99+.012,d*1.06+.012)],"#24304a",false);
    if(has("tie"))as(2,()=>{box(0,.35,d/2+.025,.05,.05,.03);m.quad([-.028,.33,d/2+.036],[.028,.33,d/2+.036],[.036,.1,d/2+.042],[-.036,.1,d/2+.042],"#ffffff")});
    if(has("rose"))box(-.14,.3,d/2+.03,.06,.06,.04,"#f0483e");
    if(has("chain")||has("necklace"))for(const k of [-1,1])m.rod([k*.1,.41,d/2],[0,.25,d/2+.045],.012,has("chain")?"#ffd873":"#f4efe2",4);
    if(has("whistle")){m.rod([-.08,.41,d/2],[0,.22,d/2+.04],.008,"#f4efe2",3);m.rod([.08,.41,d/2],[0,.22,d/2+.04],.008,"#f4efe2",3);box(0,.2,d/2+.04,.05,.04,.04,"#ffc64a")}
    if(has("camera")){for(const k of [-1,1])m.rod([k*.12,.4,d/2-.02],[k*.06,.16,d/2+.06],.01,"#24304a",3);box(0,.12,d/2+.07,.17,.11,.08,"#24304a");m.cylinder(0,.12,d/2+.13,.04,.05,"#8fa3b0",6)}
    if(has("epaulettes"))for(const k of [-1,1])box(k*s*.46,.4,0,.12,.03,.16,"#ffc64a");
    if(has("ring"))for(let i=0;i<12;i++){const a=i*Math.PI/6,b=a+Math.PI/6,p=(t:number,r:number,y:number):XYZ=>[Math.sin(t)*r,y,Math.cos(t)*r];const c=i%2?"#f0483e":"#fff7e8";m.quad(p(a,.24,.02),p(b,.24,.02),p(b,.32,.1),p(a,.32,.1),c,.8);m.quad(p(a,.32,.1),p(b,.32,.1),p(b,.38,.02),p(a,.38,.02),c);m.quad(p(a,.38,.02),p(b,.38,.02),p(b,.32,-.06),p(a,.32,-.06),c,.8)}
    if(has("float")){box(-.08,.2,-d/2-.07,.13,.5,.11,"#f0483e");box(-.08,.2,-d/2-.07,.14,.08,.12,"#fff7e8")}
    if(has("pack")){
      // The courier box. Its back carries the cash counter.
      as(2,()=>loft([ring(-.12,.42,.26,-.27,.16),ring(.4,.46,.29,-.27,.16),ring(.46,.4,.23,-.27,.2)]));
      box(0,.05,-.405,.4,.05,.02,"#1b2437");box(0,.25,-.425,.37,.15,.02,"#1b2437");box(0,.44,-.27,.2,.05,.06,"#1b2437");
      for(const k of [-1,1]){box(k*.225,.1,-.27,.03,.2,.18,"#ffb52e");m.rod([k*.13,.42,-.1],[k*.14,.36,d/2+.02],.03,"#1b2437",4);m.rod([k*.14,.36,d/2+.02],[k*.17,.02,d/2],.026,"#1b2437",4)}
      box(.02,-.06,-.42,.2,.035,.015,"#ff4438",200);
    }
  };

  const head=()=>{
    const pale=has("white")?"#fff7ee":"";
    as(3,()=>loft([ring(-.08,.13,.13,0,.4),ring(.05,.14,.14,0,.4)]));
    const skull=()=>loft([ring(.02,.2,.2,.03),ring(.08,.31,.29,.02),ring(.24,.35,.33,.0),ring(.37,.31,.3,-.01)],pale||"#ffffff");
    if(pale)skull();else as(3,skull);
    if(pale)fill(0);as(pale?0:3,()=>{box(0,.17,.185,.05,.07,.05);for(const k of [-1,1])box(k*.18,.18,0,.03,.08,.07)});
    if(has("nose"))box(0,.185,.2,.06,.06,.04,"#fff7ee");
    if(has("shades")||has("shades2")){const up=has("shades2")?.2:0;for(const k of [-1,1]){box(k*.075,.225+up,.172,.115,.075,.03,"#141b2c");m.quad([k*.075-.04,.25+up,.189],[k*.075,.25+up,.189],[k*.075-.01,.205+up,.189],[k*.075-.045,.205+up,.189],"#5fd0ff");box(k*.165,.23+up,.08,.02,.03,.2,"#141b2c")}box(0,.235+up,.18,.05,.02,.02,"#141b2c")}
    if(!has("shades"))for(const k of [-1,1]){box(k*.075,.22,.166,.045,.06,.012,"#1c1622");box(k*.088,.236,.174,.014,.016,.006,"#ffffff");as(4,()=>box(k*.078,.275,.168,.08,.02,.02))}
    if(has("goggles"))for(const k of [-1,1])m.box(k*.075,.33,.165,.12,.09,.06,"#ffb52e",0),box(k*.075,.33,.2,.085,.06,.02,"#7fcfe1");
    if(has("mask"))as(2,()=>{loft([ring(.015,.24,.24,.03),ring(.09,.33,.315,.022),ring(.175,.355,.34,.01)],"#ffffff",false);m.face([[-.1,.1,-.15],[.1,.1,-.15],[.03,-.04,-.24]],"#ffffff",.9)});
    else if(!has("beard"))box(0,.095,.168,.09,.018,.012,"#7b2f33");
    if(has("beard"))as(4,()=>loft([ring(-.04,.16,.12,.11),ring(.05,.3,.22,.07),ring(.13,.36,.26,.05)]));
    if(has("cigar")){m.rod([.05,.1,.17],[.1,.11,.28],.014,"#8a5230",5);box(.103,.11,.288,.026,.026,.02,"#ff7a2e",220)}
    if(has("hoops"))for(const k of [-1,1])m.cylinder(k*.2,.1,0,.045,.012,"#ffd873",8);
    if(has("phones")){for(const k of [-1,1])m.box(k*.19,.19,0,.06,.13,.12,"#24304a",0);box(0,.4,0,.36,.03,.05,"#24304a")}
    const cap=(y=.3,w=.37,d=.36)=>loft([ring(y,w,d,-.01),ring(.42,w*.9,d*.88,-.015),ring(.455,w*.6,d*.6,-.02)]);
    as(4,()=>{
      const h=o.hair;if(h==="none")return;
      if(h==="afro"){loft([ring(.12,.4,.24,-.1,.4),ring(.3,.56,.5,-.03,.4),ring(.48,.54,.5,-.02,.4),ring(.6,.34,.32,-.02,.4)]);return}
      if(h==="mohawk"){for(let i=0;i<5;i++)box(0,.44-Math.abs(i-1.5)*.02,.14-i*.075,.07,.14,.08);box(0,.33,-.13,.31,.16,.08);return}
      cap(o.hat==="cap"||o.hat==="back"?.26:.29);box(0,.24,-.15,.33,.2,.07);
      for(const k of [-1,1])box(k*.172,.27,.02,.03,.1,.14);
      if(h==="short"&&!o.hat)for(let i=0;i<4;i++)box(-.11+i*.075,.41+(i%2)*.02,.12,.08,.09,.1);
      if(h==="long"){loft([ring(-.2,.2,.08,-.17),ring(-.05,.34,.11,-.16),ring(.3,.36,.13,-.13)]);for(const k of [-1,1])box(k*.18,.12,-.03,.05,.28,.13)}
      if(h==="bob"){for(const k of [-1,1])box(k*.185,.16,-.02,.06,.24,.22);box(0,.14,-.16,.36,.24,.07);box(0,.36,.14,.3,.07,.07)}
      if(h==="bun")m.cylinder(0,.52,-.05,.11,.14,"#ffffff",7,.07);
      if(h==="pomp"){loft([ring(.33,.34,.2,.09),ring(.45,.36,.26,.1),ring(.55,.26,.2,.06)]);box(0,.3,-.16,.32,.18,.08)}
    });
    as(2,()=>{
      const h=o.hat;if(!h)return;
      if(h==="cap"||h==="back"){const s=h==="cap"?1:-1;loft([ring(.31,.385,.375,-.005),ring(.43,.36,.35,-.01),ring(.475,.22,.22,-.01)]);m.box(0,.325,s*.25,.27,.028,.2,"#ffffff",0,0,true)}
      if(h==="visor")m.box(0,.315,.23,.33,.025,.22,"#ffffff",0,0,true),loft([ring(.29,.38,.37,-.005),ring(.34,.38,.37,-.005)],"#ffffff",false);
      if(h==="band")loft([ring(.28,.375,.36,-.005),ring(.335,.375,.36,-.005)],"#ffffff",false);
      if(h==="bucket")loft([ring(.27,.56,.54,0,.4),ring(.335,.4,.39,0,.4),ring(.48,.32,.31,0,.4)]);
      if(h==="captain"){loft([ring(.3,.38,.37,0),ring(.36,.38,.37,0)],"#ffffff");m.box(0,.31,.22,.3,.025,.14,"#1b2130",0,0,true)}
    });
    if(o.hat==="captain"){loft([ring(.36,.4,.39,0),ring(.45,.48,.46,.02),ring(.49,.4,.38,.02)],"#fff7e8");box(0,.41,.24,.08,.07,.03,"#ffc64a")}
    if(o.hat==="sun"||o.hat==="straw"){loft([ring(.33,.82,.78,0,.42),ring(.36,.42,.4,0,.4)],"#f0cf8e");loft([ring(.36,.38,.37,0,.4),ring(.5,.3,.29,0,.4)],"#f3d79c");as(2,()=>loft([ring(.365,.395,.385,0,.4),ring(.405,.385,.375,0,.4)],"#ffffff",false))}
  };
  const arm=(up:boolean)=>()=>{
    const sleeve=o.top==="suit"||o.top==="coat"||o.top==="robe"||has("stripes")?2:o.top==="tee"||o.top==="aloha"||o.top==="overall"?1:0,r=.062*(big>1.2?1.42:big);
    if(up){as(sleeve?1:3,()=>limb(.05,r*1.12,-.17,r*(sleeve?1.12:1)));as(sleeve===2?1:3,()=>limb(-.15,r*.98,-.29,r*.9))}
    else{as(sleeve===2?1:3,()=>limb(.02,r*.95,-.24,r*.82));if(has("wrist"))as(2,()=>limb(-.17,r,-.22,r));if(has("pads"))box(0,0,-.05,.11,.12,.07,"#24304a")}
  };
  const hand=(side:number)=>()=>{
    const g=has("gloves"),r=big>1.2?1.2:1;if(g)box(0,-.05,0,.1*r,.12,.1*r,name==="mime"?"#fff7ee":"#24304a");else as(3,()=>box(0,-.05,0,.09*r,.12,.1*r));
    if(side<0)return;
    if(has("phone")){box(0,-.1,.07,.08,.15,.02,"#141b2c");m.quad([-.033,-.165,.083],[.033,-.165,.083],[.033,-.035,.083],[-.033,-.035,.083],"#bff4ff",1,180)}
    if(has("bowl"))m.cylinder(0,-.06,.1,.07,.08,"#f0483e",8,.11),m.cylinder(0,-.01,.1,.11,.02,"#ffe08a",8);
    if(has("wand")){m.rod([0,-.05,0],[0,-.55,.5],.016,"#24304a",5);m.cylinder(0,-.57,.53,.15,.03,"#f0483e",9)}
    if(has("board")){m.rod([0,-.3,.06],[0,.9,.06],.02,"#8a5a3c",4);m.box(0,.72,.08,.62,.42,.03,"#fff7e8",0);m.box(0,.8,.1,.44,.05,.01,"#24304a",0);m.box(0,.7,.1,.34,.05,.01,"#f0483e",0)}
  };
  const pelvis=()=>{
    const w=.37*big,legs=o.legs,p=()=>loft([ring(-.13,w*.95,.23),ring(-.02,w,.25),ring(.09,w*.98,.24)]);
    as(legs==="bare"?1:legs==="skirt"?2:5,p);
    if(legs==="skirt")as(2,()=>loft([ring(-.32,w*1.35,.44),ring(-.02,w*1.04,.27)],"#ffffff",false));
    if(legs==="robe")as(1,()=>loft([ring(-.72,w*1.4,.5),ring(-.3,w*1.12,.32),ring(.02,w*1.02,.27)],"#ffffff",false));
    if(legs!=="bare"&&legs!=="skirt"&&legs!=="robe")loft([ring(.05,w*1.01,.26),ring(.09,w*1.01,.26)],o.top==="suit"?"#1b2130":"#c98f2e",false);
  };
  const thigh=()=>{const r=.085*(big>1.2?1.12:big),l=o.legs;as(l==="trousers"?5:3,()=>limb(.02,r,-.4,r*.8));if(l==="shorts")as(5,()=>loft([ring(-.27,r*2.35,r*2.35,0,.36),ring(.02,r*2.12,r*2.12,0,.36)]))};
  const shin=()=>{const r=.068*(big>1.2?1.12:big);as(o.legs==="trousers"?5:3,()=>limb(.02,r,-.3,r*(o.legs==="trousers"?1.05:.78)));if(has("socks"))limb(-.17,r*.9,-.33,r*.86,"#fff7e8");if(has("pads"))box(0,.02,.06,.12,.13,.05,"#24304a")};
  const foot=()=>{if(o.feet){box(0,-.02,.045,.13,.09,.27,o.feet);box(0,-.075,.045,.14,.03,.29,"#fff7e8")}else as(3,()=>box(0,-.045,.05,.1,.07,.24))};
  const parts:Record<string,()=>void>={Hips:pelvis,Chest:chest,Head:head,ThighL:thigh,ThighR:thigh,KneeL:shin,KneeR:shin,FootL:foot,FootR:foot,ArmL:arm(true),ArmR:arm(true),ElbowL:arm(false),ElbowR:arm(false),HandL:hand(-1),HandR:hand(1)};
  for(const j of from.joints){const first=count();parts[j.name]?.();fill(0);joints.push({...j,first,count:count()-first})}
  return {...m.build(),name,lod:0,scale:6000,joints,clips:from.clips,size:from.size,bound:from.bound,dye:Uint8Array.from(dye)};
}

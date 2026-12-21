import { Mesh, shade, type Paint, type XYZ } from "../../city/mesh.ts";
import type { Place } from "../../city/atlas.ts";
import { kitFor, outline } from "../../city/catalogue.ts";
import { clamp, hash, offset, rad, random, type Solid } from "../../city/spatial.ts";

const steel="#20344c",milk="#fff1ce",cream="#ffd28e",brick="#cd5041",aqua="#7fcfe1",lemon="#ffb72f";
const wood="#b55e38",ink="#25344e",glass="#24506e",red="#f33a2d";

function local(mesh:Mesh,x:number,y:number,z:number,yaw:number){
  function at(dx:number,dy:number,dz:number):XYZ{
    const p=offset({x,z},yaw,dx,dz);return [p.x,y+dy,p.z];
  }
  const box=(dx:number,dy:number,dz:number,w:number,h:number,d:number,c:Paint,glow=0,base=false)=>
    mesh.box(...at(dx,dy,dz),w,h,d,c,yaw,glow,base);
  function plane(dx:number,dy:number,dz:number,w:number,h:number,c:Paint,glow=0) {
    mesh.quad(at(dx-w/2,dy-h/2,dz),at(dx+w/2,dy-h/2,dz),at(dx+w/2,dy+h/2,dz),at(dx-w/2,dy+h/2,dz),c,.98,glow);
  }
  const shop=(dx:number,dz:number,w:number,seed=0,theme=0,sill=.53)=>mesh.window(at(dx-w/2,sill,dz),at(dx+w/2,sill,dz),at(dx+w/2,sill+2.5,dz),at(dx-w/2,sill+2.5,dz),w+seed/16,theme);
  const bar=(a:XYZ,b:XYZ,r:number,c:Paint,sides=5,glow=0)=>mesh.rod(at(...a),at(...b),r,c,sides,glow);
  function round(dx:number,dy:number,dz:number,r:number,c:Paint,glow=0,segments=18) {
    const pts:XYZ[]=[];
    for(let i=0;i<segments;i++)pts.push(at(dx+Math.sin(2*i*Math.PI/segments)*r,dy+Math.cos(2*i*Math.PI/segments)*r,dz));
    mesh.face(pts,c,1,glow);
  }
  return {at,box,plane,bar,round,shop};
}
function depot(mesh:Mesh,b:Solid,kind:string,paint:string) {
  const {w,d,h}=b,{box,plane,round,bar,at,shop}=local(mesh,b.x,b.base,b.z,b.yaw);
  const front=d*.5,loft=kind==="loft",dispatch=kind==="dispatch";
  box(0,h*.5-.35,0,w,h+.7,d,loft?"#a34952":"#e7b173");
  box(0,1.27,0,w+.18,2.58,d+.18,paint);
  box(0,.26,0,w+.38,.5,d+.38,ink);
  box(0,h+.18,0,w+.68,.52,d+.76,steel,0,true);
  box(0,h+.54,0,w+.49,.25,d+.49,milk);
  box(0,h-1.05,0,w+.27,.25,d+.29,cream);
  if(dispatch) {
    box(0,h+1.43,-.55,w*.58,1.9,d*.55,steel);
    box(0,h+1.64,-.54,w*.6,.84,d*.57,aqua,40);
    box(0,h+2.44,-.55,w*.65,.65,d*.64,"#286380",0,true);
    for(let i=-2;i<=2;i++)box(i*2,h+1.66,d*.249,.14,1.13,.18,steel);
    for(const k of [-1,1]) {
      box(7.4*k,h+1.34,.2,.93,3.6,.93,red);
      box(7.4*k,h+3.08,.2,1.12,.32,1.12,milk);
      bar([7.4*k,h+3.2,.2],[7.4*k,h+5.25,.2],.05,ink);
      plane(7.4*k+.76,h+4.85,.2,1.51,.82,red);
      plane(7.4*k+.76,h+4.85,.22,.83,.82,milk);
      round(7.4*k+.76,h+4.85,.24,.23,red);
    }
    box(-7.23,4.86,front+.31,4.9,9.92,.8,red);
    box(-7.23,9.88,front+.3,5.17,.5,1.03,ink);
    round(-7.23,7.28,front+.89,1.91,milk);round(-7.23,7.28,front+.94,1.72,red);
    // Enamel roundel with a cut-paper side view of a streetcar.
    plane(-7.23,7.35,front+1.01,2.47,1.26,milk);
    for(let i=-1;i<=1;i++)plane(-7.23+i*.72,7.55,front+1.05,.59,.58,red);
    for(let i=-1;i<=1;i+=2)round(-7.23+i*.75,6.53,front+1.06,.24,milk);
    bar([-8,8.38,front+1],[-6.65,8.38,front+1],.072,milk);
    bar([-7.69,8.38,front+1],[-7.21,7.92,front+1],.053,milk);
    for(const x of [4.25,6.6,8.95]){
      plane(x,6.68,front+.06,1.93,2.33,steel);
      plane(x,6.9,front+.081,1.71,1.66,aqua,45);
      plane(x,6.68,front+.11,.087,2.33,milk);
      box(x,5.46,front+.14,2.16,.21,.49,milk);
    }
    for(const x of [-9.69,-4.75,-2.17,2.17,10.42])box(x,2.66,front+.17,.46,5.35,.53,cream);
  } else {
    for(let j=0;j<2;j++)for(let i=-2;i<=2;i++){
      const x=i*3.36,y=6.75+j*3.88,z=front+.08,lit=(j+i)%3===0;
      round(x,y+.74,z,1.42,milk);plane(x,y-.22,z,2.85,2.16,milk);
      round(x,y+.68,z+.025,1.20,glass);plane(x,y-.12,z+.025,2.4,2.15,glass);
      if(lit)plane(x,y,z+.05,2.19,1.96,"#ffc051",210);
      plane(x,y+.22,z+.07,.13,3.03,ink);plane(x,y+.65,z+.07,2.47,.11,ink);
      box(x,y-1.32,z,3.13,.18,.58,cream);
    }
    box(5.2,h+1,0,4.28,2.7,5.4,brick);
    box(5.2,h+2.4,0,4.8,.28,5.8,ink);
    for(let i=0;i<9;i++)bar([-w/2+i*2,h+.55,front-1],[-w/2+i*2,h+1.55,front-1],.043,ink);
    box(0,h+1.55,front-1,w,.074,.074,ink);
    // Pool of amber light, salt-glass shade and articulated desk lamp.
    round(5.1,2.32,front+.52,1.53,"#ffd46c",165);
    box(5.1,1.36,front+.71,4.08,.24,.58,wood);
    bar([5.94,1.45,front+.7],[6.34,2.58,front+.7],.057,ink);
    bar([6.34,2.58,front+.7],[5.48,3.23,front+.7],.057,ink);
    mesh.face([at(5.48,3.33,front+.83),at(5.86,2.82,front+.83),at(4.72,2.56,front+.83)],steel);
    round(5.24,2.71,front+.88,.17,milk,255);
  }
  for(const sign of [-1,1]) {
    const x=(w*.25+1.17)*sign;
    plane(x,2.18,front+.38,w*.5-3.32,3.42,ink);
    plane(x,2.32,front+.43,w*.5-3.75,2.85,loft?"#694158":"#34617b",19);
    if(!loft||sign<0)shop(x,front+.44,w*.5-3.8,sign+2,3,1.08);
    for(let k=-1;k<=1;k++)plane(x+k*(w*.5-3.63)/3,2.27,front+.46,.09,3.09,ink);
  }
  plane(0,1.8,front+.24,3.03,3.64,steel);
  plane(0,1.73,front+.26,2.5,3.49,loft?"#f99542":"#59a7bc",120);
  plane(0,1.63,front+.29,.12,3.33,ink);
  for(const k of [-1,1])box(k*.21,1.4,front+.39,.089,.58,.12,milk);
  box(0,4.21,front+.67,w-.81,.32,2.21,ink,0,true);
  const sections=loft?19:21,t=(w-.85)/sections;
  for(let i=0;i<sections;i++)box((i-(sections-1)*.5)*t,4.18,front+1.79,t,.44,.15,i%2&&loft?cream:paint);
  box(0,3.91,front+1.46,4.8,.09,.18,"#fff2ad",250);
  box(0,5.38,front+1.33,loft?8.36:8.56,2.06,.53,ink);
  box(0,5.38,front+1.63,loft?8.18:8.37,1.88,.11,loft?"#653255":red,55);
  for(let i=0;i<2;i++) {
    const k=i===0?-1:1;
    box(k*1.64,1.05,front+.83,.09,2.05,.09,ink);
    box(k*1.64,1.91,front+.83,.24,.49,.24,lemon,245);
  }
}

export function building(mesh:Mesh,p:Place,base:number) {
  const b=outline(p,base)!,{w,d,h,yaw,x,z}=b,f=d/2;
  const color=kitFor(p).color;
  const {box,plane,bar,round,at,shop}=local(mesh,x,base,z,yaw);
  const type=p.prefab;
  if(["dispatch","loft"].includes(type)){depot(mesh,b,type,color);return}
  if(type==="wheel"||type==="lodge"){
    // The moving gondolas and authored lodge shell are separate hero assets.
    box(0,.32,0,w+.3,.64,d+.3,steel);
    for(const k of [-1,1])box(k*(w/2-.4),1.67,f-.44,.55,3.25,.55,color);
    if(type==="wheel"){
      for(const k of [-1,1])box(k*3.3,2.6,f+.22,.3,5.2,.3,ink);
      box(0,4.36,f+.24,7,1.7,.5,ink);box(0,5.3,f+.24,7.3,.2,.62,lemon,70);
    }
    return;
  }
  if(type==="mast"||type==="beacon"||type==="needle"||type==="clock"){
    // A porch carries the name and gives a round tower a front door.
    for(const k of [-1,1])box(k*4.7,1.9,f+.1,.34,3.8,.34,ink);
    box(0,4.36,f+.24,10,1.6,.54,ink);box(0,3.45,f+.5,10.3,.22,1.9,color,0,true);
    box(0,1.5,f+.02,3.1,3,.2,milk);plane(0,1.45,f+.14,2.5,2.75,lemon,137);plane(0,1.45,f+.15,.1,2.75,ink);
    if(type==="mast"){
      for(let i=0;i<11;i++)for(const k of [-1,1]) {
        const r=2.5-.19*i,y=h*i/11,v=h*(i+1)/11;
        bar([r*k,y,1],[k*(r-.19),v,1],.23,i%2?milk:red);
        bar([r*k,y,1],[-k*(r-.19),v,1],.08,steel);
      }
      bar([0,h-2,0],[0,h+1,0],.15,red,6,245);
    } else if(type==="clock"){
      box(0,h*.36,0,w,h*.73,d,color);
      for(const y of [.24,.42])box(0,h*y,0,w+.4,.34,d+.4,cream);
      for(let j=0;j<4;j++){
        const side=local(mesh,x,base,z,yaw+j*Math.PI/2);
        for(const k of [-1,1])for(const y of [.33,j?.15:.33])side.plane(k*w*.22,h*y,f+.04,w*.13,h*.11,(j+k)%2?cream:glass,(j+k)%2?140:15);
      }
      box(0,h*.76,0,w+1.1,4,d+1.1,cream);
      for(let j=0;j<4;j++){
        const ring=local(mesh,x,base,z,yaw+j*Math.PI/2);
        ring.round(0,h*.58,f+.1,w*.36,steel);ring.round(0,h*.58,f+.13,w*.32,milk,128);
        ring.bar([0,h*.58,f+.18],[1.23,h*.58-2,f+.18],.18,ink);
        ring.bar([0,h*.58,f+.18],[2.34,h*.58+1.46,f+.18],.13,ink);
      }
      mesh.cylinder(x,base+h*.9,z,w*.78,h*.28,steel,4,0);
    } else{
      const needle=type==="needle";
      const radius=w*.46;
      mesh.cylinder(x,base+h*.37,z,radius,h*.74,milk,12,radius*.56);
      if(!needle)for(const i of [1,3,5])mesh.cylinder(x,base+h*i*.108,z,radius*(1.05-i*.057),h*.1,red,12,radius*(1-i*.057));
      const r=needle?12:4.17;
      for(const [j,c] of [steel,aqua,milk,red].entries())mesh.cylinder(x,base+h*.72+j*1.93,z,r,1.99,c,16,r+(j===1?1:0),j===1?155:0);
      mesh.cylinder(x,base+h*.842,z,r*.6,h*.14,steel,12,.52);
      mesh.cylinder(x,base+h*.95,z,.42,h*.17,red,6,.28,175);
    }
    return;
  }
  if(type==="wall"||type==="screen"){
    box(0,h*.5,0,w,h,d,steel);
    plane(0,h*.53,f+.04,w-.84,h-.95,type==="wall"?"#43869c":"#1a2948");
    if(type==="wall")for(let i=0;i<17;i++) {
      const y=1+Math.sin(i*.75);
      plane(i-8,y+1,f+.07,.94,y+1,[cream,"#e45657",milk,"#5dd0b9"][i%4]);
    }
    for(let i=0;i<8;i++)box((i-3.5)*w/8,h+.17,0,.45,.35,.49,cream,215);
    return;
  }
  const glasshouse=type==="glasshouse"||type==="lab"||type==="tower",hi=type==="tower";
  const paint=glasshouse?glass:color;
  box(0,h*.5-.45,0,w,h+.9,d,paint);
  box(0,.44,0,w+.32,.89,d+.38,steel);
  box(0,h+.12,0,w+.64,.48,d+.74,hi?aqua:cream,60);
  box(0,h+.42,0,w+.88,.23,d+.95,ink);
  const levels=clamp(Math.floor((h-4)/3.4),0,10);
  const columns=Math.floor(w/(hi?4:3.3));
  for(let j=0;j<levels;j++){
    const y=5.48+(j+.24)*(h-6)/Math.max(levels,1);
    for(let i=0;i<columns;i++){
      const cx=(i-(columns-1)/2)*(w-1.33)/columns;
      const lit=((i+3)*(j+5)+p.handle)%4===0;
      plane(cx,y,f+.043,w/columns-.69,2.36,steel);
      plane(cx,y+.14,f+.074,w/columns-.98,1.76,lit?cream:glasshouse?aqua:"#5b9db2",lit?155:19);
      if(!hi)plane(cx,y+.14,f+.093,.089,1.87,ink);
    }
    box(0,y-1.23,0,w+.21,.19,d+.31,shade(color,1.2));
  }
  for(let j=1;j<4;j++){
    const g=local(mesh,x,base,z,yaw+j*Math.PI/2);
    const width=j===2?w:d,t=j===2?d:w;
    for(let i=0;i<Math.floor(width/3);i++){
      const dx=(i-(Math.floor(width/3)-1)/2)*3;
      g.plane(dx,h*.52,t/2+.045,hi?2.72:1.76,h*.66,glasshouse?"#71b2c3":glass,hi?11:(i+j)%4===0?88:13);
    }
  }
  const special=["arcade","stage","garage","pit","hangar","boathouse"].includes(type);
  const theme=type==="arcade"||type==="stage"?1:special?2:p.content?3:0;
  if(h>4.7)box(0,3.33,f+.47,w-.84,.39,1.51,special?lemon:cream,22,true);
  box(0,Math.min(h-.38,4.35),f+.26,Math.min(w-.25,11),1.69,.53,ink);
  for(const k of [-1,1]) {
    shop(k*(w/4+.53),f+.24,w/2-2.13,k+1,theme);
    plane(k*1.43,1.51,f+.29,.31,3,milk);
    plane(k*.62,1.42,f+.31,1.17,2.89,lemon,137);
  }
  if(special){
    for(const k of [-1,1]){
      box(k*(w/2-.46),h*.46,f+.46,.64,h*.94,.39,cream,66);
      box(k*(w/2-.46),h*.46,f+.71,.31,h*.94,.11,type==="arcade"?"#ff4c86":red,230);
    }
    if(type==="arcade"||type==="stage"){
      for(let i=0;i<=10;i++){
        const dx=(i-5)*1.42;
        box(dx,h+.6,0,.36,3.2+2*Math.cos(i),.63,i%2?lemon:"#fb70d0",233);
        round(dx,h-1.5,f+.38,.28,cream,235);
      }
    } else {
      const roof=at(0,h+2,0);
      for(const k of [-1,1])mesh.quad(at(-w*.54,h,k*(f+.51)),at(w*.54,h,k*(f+.51)),[roof[0]+Math.cos(yaw)*w*.54,roof[1],roof[2]-Math.sin(yaw)*w*.54],[roof[0]-Math.cos(yaw)*w*.54,roof[1],roof[2]+Math.sin(yaw)*w*.54],shade(color,k<0?.6:.92));
    }
  }
  if(type==="canopy"||type==="glasshouse"){
    for(let i=0;i<5;i++)box((i-2)*4.12,h+.72,0,3.88,.36,d-.41,"#24517d");
  }
  if(type==="tower")for(let i=-1;i<=1;i++)box(5*i,h+2.1,0,.32,7-2*Math.abs(i),.35,cream,207);
}

export function prop(mesh:Mesh,p:Place,y:number) {
  const {w,d,h}=kitFor(p),base=outline(p,y)??p;
  const yaw=(p.yaw??0)*rad;
  const {box,plane,bar,round,at}=local(mesh,base.x,y,base.z,yaw);
  const k=p.prefab,col=p.color??red;
  if(p.kind==="activity"){
    mesh.cylinder(base.x,y+.017,base.z,.86,.035,col,12);
    mesh.cylinder(base.x,y+.04,base.z,.68,.027,ink,12);
    for(let i=-1;i<=1;i++){
      const t=local(mesh,base.x,y,base.z,yaw+i*Math.PI*2/3);
      t.plane(0,1.22,.06,.86,1.03,ink,16);
      t.plane(0,1.24,.1,.74,.87,col,90);
      t.plane(0,1.42,.129,.14,.38,ink);
      t.plane(0,.99,.129,.14,.14,ink);
    }
    box(0,.441,0,.094,.87,.094,steel);
  }else if(k==="stop"){
    box(0,.09,0,w+.48,.18,d+.35,"#a09a90");
    for(const sign of [-1,1]){
      box(sign*(w/2-.09),1.59,0,.17,3.07,.21,ink);
      box(sign*(w/2-.09),.63,0,.24,1.23,.27,col);
    }
    box(0,3.09,0,w+.49,.29,d+.89,col,0,true);
    box(0,2.79,0,w+.3,.41,d+.71,ink,0,true);
    box(0,2.52,.79,3.91,.085,.16,milk,201);
    box(0,1.47,-d*.49,w-.26,2.4,.089,glass);
    plane(-1.62,1.53,-.722,1.17,1.92,milk);
    for(let i=0;i<8;i++)plane(-1.62,2.21-i*.18,-.69,.93,.079,[steel,col,aqua][i%3]);
    box(.44,.59,-.18,2.74,.14,.64,wood);
    for(const x of [-.72,1.6])box(x,.34,-.18,.14,.54,.45,ink);
    box(w/2-.19,3.35,.48,.16,2.33,.13,ink);
    round(w/2-.19,4.36,.5,.67,milk);
    round(w/2-.19,4.36,.53,.57,col,29);
  }else if(k==="bench"){
    for(let i=0;i<3;i++) {
      box(0,.5,.24*(i-1),w,.09,.19,p.color??wood);
      box(0,.66+i*.148,-.32,w,.123,.085,p.color??wood);
    }
    for(const s of [-1,1])box(s*w*.38,.24,0,.16,.48,.59,steel);
  }else if(k==="switch"||k==="post"||k==="flag"){
    box(0,h/2,0,.13,h,.13,steel);
    if(k==="switch"){box(0,1.22,0,.27,.48,.28,lemon);box(0,2.5,0,.52,.93,.42,ink);round(0,1.25,.147,.086,red)}
    if(k==="post")box(0,h,0,.56,.7,.56,cream,223);
    if(k==="flag")plane(.62,h-.34,0,1.23,.68,col);
  }else if(k==="rack"||k==="rail"){
    for(let i=0;i<(k==="rack"?6:3);i++)box(-w/2+w*i/(k==="rack"?5:2),h*.5,0,.088,h,.087,steel);
    box(0,h,0,w+.13,.11,.11,lemon);
  }else if(k==="ladder"||k==="lift"){
    for(const s of [-1,1])box(s*w*.48,h/2,0,.11,h,.16,lemon);
    for(let i=0;i<h;i+=.329)box(0,i,0,w,.082,.086,steel);
    box(0,h-.17,-2.33,6.64,.3,5.22,ink,0,true);
    for(const s of [-1,1])box(s*2.91,h*.5,-4.18,.25,h,.25,ink);
  }else if(k==="fountain"){
    mesh.cylinder(p.x,y+.36,p.z,3.5,.72,"#cc9a72",16);
    mesh.cylinder(p.x,y+.69,p.z,3.08,.19,aqua,16);
    mesh.cylinder(p.x,y+1.52,p.z,.8,1.55,cream,8,.37);
    mesh.cylinder(p.x,y+2.2,p.z,1.19,.22,aqua,12,1.44);
    for(let i=0;i<12;i++)box((i-5.5)*.33,.84,2.73,.299,.06,.74,i%3?milk:ink);
  }else if(k==="pier"||k==="bay"){
    if(k==="pier"){
      box(0,-.33,0,w,.54,d,wood);
      for(let i=0;i<14;i++)box(0,-.03,-d/2+(i+.5)*d/14,w,.085,d/14-.029,i%2?wood:"#bd7850");
    }
    for(const s of [-1,1])box(s*w/2,.12,0,.15,.081,d,milk);
    box(0,.12,-d/2,w,.079,.11,milk);
  }else if(k==="ramp"){
    mesh.quad(at(-w/2,0,d/2),at(w/2,0,d/2),at(w/2,h,-d/2),at(-w/2,h,-d/2),wood);
    for(const s of [-1,1])mesh.face([at(s*w/2,0,d/2),at(s*w/2,0,-d/2),at(s*w/2,h,-d/2)],col);
  }else if(k==="arch"||k==="gate"){
    for(const s of [-1,1])bar([s*w*.5,0,0],[s*w*.5,h,0],.13,col);
    box(0,h,0,w+.33,.59,.39,col,111,true);
    for(let i=0;i<9;i++)plane((i-4)*.51,h,.23,.28,.51,milk);
  }else if(k==="screen"){
    box(0,h/2,0,w,h,d,ink);plane(0,h/2,d*.51,w-.4,h-.4,glass);
  }else if(k==="parcel"||k==="cabinet"){
    box(0,h/2,0,w,h,d,wood);box(0,h/2,d*.51,w*.28,h,.05,lemon);
  }else if(k==="buoy"){
    mesh.cylinder(p.x,y+.56,p.z,.51,1.18,col,6,.23,100);
    box(0,1.38,0,.25,.44,.25,milk,218);
  }else if(k==="marker"||k==="lookout"){
    box(0,.045,0,w,.09,d,wood);
    // The sign stands beside the deck, clear of the view it recommends.
    const side=k==="lookout"?w*.5+.35:0,back=k==="lookout"?d*.3:-d*.4;
    bar([side,0,back],[side,1.56,back],.055,ink);
    round(side,1.38,back+.06,.32,lemon);
    if(k==="lookout"){round(side,1.38,back+.075,.17,ink);round(side,1.38,back+.09,.09,milk);
      for(const s of [-1,1])bar([s*w*.48,.05,d*.45],[s*w*.48,.95,d*.45],.045,ink);
      bar([-w*.48,.95,d*.45],[w*.48,.95,d*.45],.045,ink);bar([-w*.48,.55,d*.45],[w*.48,.55,d*.45],.03,ink)}
  }
}

export function block(mesh:Mesh,b:Solid,paint:string,glazed:boolean) {
  const {box,plane,shop}=local(mesh,b.x,b.base,b.z,b.yaw);
  const {w,d,h}=b,f=d/2;
  box(0,(h-1)/2,0,w,h+1,d,paint);
  const rand=random(hash(27,b.id));
  box(0,h+.11,0,w+.26,.32,d+.26,glazed?aqua:cream);
  box(0,h+.72,0,w*.48,1.22,d*.57,steel);
  box(0,.32,0,w+.18,.66,d+.18,shade(paint,.62));
  if(!glazed){
    for(let y=6.9;y<h-1;y+=3.6)box(0,y,0,w+.16,.16,d+.16,shade(paint,1.14));
    box(0,h-.35,0,w+.2,.3,d+.2,shade(paint,.86));
  }
  const top=random(hash(81,b.id));
  for(let i=0;i<3;i++){
    const u=(top()-.5)*w*.72,v=(top()<.5?-1:1)*d*.37;
    if(i===2&&top()<.5){
      mesh.cylinder(...local(mesh,b.x,b.base,b.z,b.yaw).at(u,h+1.6,v),.72,1.7,wood,9,.72);
      mesh.cylinder(...local(mesh,b.x,b.base,b.z,b.yaw).at(u,h+2.75,v),.82,.6,ink,9,.05);
    }else{box(u,h+.62,v,1.5,.8,1.1,"#aebdc6");box(u,h+.66,v+.56,1.1,.5,.06,"#54687a")}
  }
  for(let j=0;j<4;j++){
    const side=local(mesh,b.x,b.base,b.z,b.yaw+j*Math.PI/2);
    const width=j%2?d:w,depth=j%2?w:d;
    for(let i=0;i<Math.floor(width/4);i++){
      const x=(i-(Math.floor(width/4)-1)/2)*4;
      if(glazed)side.plane(x,h*.52,depth/2+.024,3.61,h*.9,rand()<.25?"#87bdce":glass,11);
      else for(let y=5;y<h-1;y+=3.6){
        const lit=rand()<.27;
        side.plane(x,y,depth/2+.016,2.5,2.57,shade(paint,1.2));
        side.plane(x,y,depth/2+.03,2.16,2.23,lit?cream:glass,lit?113:15);
        side.plane(x,y,depth/2+.045,.09,2.23,shade(paint,1.2));side.box(x,y-1.24,depth/2+.12,2.6,.14,.26,shade(paint,1.24));
      }
    }
  }
  if(!glazed){
    plane(0,1.78,f+.026,w*.88,2.7,steel);
    box(0,3.43,f+.45,w*.96,.49,1.51,rand()>.5?brick:lemon,0,true);
    plane(0,1.5,f+.081,1.9,2.6,rand()>.5?cream:aqua,72);
    for(const i of [-1,1])shop(w*.255*i,f+.081,w*.33,Math.floor(rand()*3));
    for(let j=1;j<4;j++){
      const g=local(mesh,b.x,b.base,b.z,b.yaw+j*Math.PI/2),width=j%2?d:w,depth=j%2?w:d,n=Math.floor(width/4.4);
      for(let i=0;i<n;i++){
        const x=(i-(n-1)/2)*4.4,door=(i+j)%3===0;
        g.plane(x,door?1.55:1.95,depth/2+.03,door?1.5:2.5,door?2.5:1.7,steel);
        g.plane(x,door?1.55:1.95,depth/2+.05,door?1.24:2.2,door?2.3:1.42,door?shade(paint,.7):glass,door?0:17);
        if(!door&&(i+j)%2)g.box(x,3,depth/2+.42,2.7,.16,.84,rand()>.5?brick:"#3f7f8a",0,true);
      }
    }
  }
}

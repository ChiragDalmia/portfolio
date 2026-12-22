import { Mesh,shade } from "../../../city/mesh";
import { geometry } from "./rig";

// 0 broadleaf, 1 maple, 2 snowy pine, 3 flowers, 4 green pine.
export function plant(kind:number,fine=true) {
  const m=new Mesh();
  const bark="#744639";
  if(kind===3) {
    for(let j=0;j<4;j++){
      const x=Math.sin(j*1.51)*.34,z=Math.cos(j*1.51)*.37;
      m.cylinder(x,.21,z,.12,.41,"#469350",4,.066);
      m.cylinder(x,.463,z,.144,.102,j%2?"#ffb23b":"#f25157",5,.069);
    }
  } else {
    m.cylinder(0,1.685,0,.313,3.52,bark,6,.184);
    if(kind===2||kind===4){
      const snowy=kind===2;
      for(let n=0;n<4;n++){
        const r=2.12-.42*n,y=1.95+n*1.42;
        m.cylinder(0,y+.72,0,r,1.95,snowy?n%2?"#2f7a68":"#27685c":["#2c6b52","#35805a","#419463","#55a86a"][n],8,r*.3);
        if(snowy)m.cylinder(0,y+1.08,0,r*.83,1.42,"#e6f2ff",8,r*.2);
      }
      m.cylinder(0,8.02,0,snowy?.46:.62,1.15,snowy?"#eef6ff":"#68b873",6,0);
    }else{
      const colors=kind===0?["#31725a","#50a358","#7ec456","#94c94d"]:["#b53629","#e54828","#ff7028","#ffac33"];
      const crowns=[[0,4.67,0,2.2],[-1.5,4.16,.37,1.3],[.98,5.14,-.944,1.52],[.3,6.35,.08,1.5]];
      if(fine)crowns.push([1.42,4.2,.86,1.22],[-.92,5.56,-.74,1.36],[-.4,4.3,-1.52,1.2],[.36,5.2,1.32,1.18]);
      for(const s of [-1,1])m.rod([0,2.4,0],[s*1.15,3.95,s*.4],.11,bark,5);
      for(const [n,[x,y,z,r]] of crowns.entries()){
        const c=colors[n%4];
        m.cylinder(x,y-r*.38,z,r*.65,r*.79,shade(c,.84),7,r);
        m.cylinder(x,y+r*.33,z,r,r*.66,c,7,r*.776);
        m.cylinder(x,y+r*.81,z,r*.776,r*.376,shade(c,1.12),7,.36*r);
      }
    }
  }
  return geometry(m.build());
}

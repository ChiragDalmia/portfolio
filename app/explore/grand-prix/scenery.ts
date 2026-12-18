import {
  BufferGeometry, CanvasTexture, Color, DoubleSide, Float32BufferAttribute, Mesh, MeshBasicMaterial,
  PlaneGeometry, RepeatWrapping, SRGBColorSpace,
  type Material, type Scene,
} from "three";
import type { GameHost } from "../host";
import type { Circuit } from "../circuit";
import type { Race } from "./drive";
import { Batch, gold, ink, ivory, red, type Point } from "./models";

type Mark = Circuit["samples"][number];
export function position(p: Mark, side: number, height = 0): Point {
  return [p.x - p.dz * side, p.y + height, p.z + p.dx * side];
}

const tau = Math.PI * 2;
const teal = "#1cb5ab", white = "#f7faff";

function ribbon(batch: Batch, a: Mark, b: Mark, color: string, l: number, r: number, h: number, top = h) {
  batch.quad(color, position(a,l,h), position(a,r,top), position(b,r,top), position(b,l,h));
}

// A single tiled surface. Rubber follows the racing line, with baked shadows
// from the bridge cables and pools of light under the harbour lamps.
function asphalt(track: Circuit, line: Race["line"]) {
  const tile = document.createElement("canvas");
  tile.width = tile.height = 512;
  const ctx = tile.getContext("2d")!;
  const pixels = ctx.createImageData(512,512);
  let seed = 83;
  for (let i=0; i<pixels.data.length; i+=4) {
    seed = seed*16807 % 2147483647;
    const grey = 216 + seed%40;
    pixels.data.set([grey,grey,grey,255],i);
  }
  ctx.putImageData(pixels,0,0);
  const edge = ctx.createLinearGradient(0,0,512,0);
  for (const stop of [0,.12,.88,1]) edge.addColorStop(stop,stop===0 || stop===1 ? "#11122950" : "#16183000");
  ctx.fillStyle = edge;
  ctx.fillRect(0,0,512,512);
  for (let i=0; i<90; i++) {
    ctx.fillStyle = i%3 ? "#14162811" : "#ffffff45";
    ctx.fillRect(i*143%511,i*87%512,1+i%3,3+i*7%48);
  }
  const map = new CanvasTexture(tile);
  map.wrapT = RepeatWrapping;
  map.colorSpace = SRGBColorSpace;
  map.anisotropy = 4;
  const geo = new BufferGeometry();
  const pos: number[] = [], uv: number[] = [], colors: number[] = [], indices: number[] = [];
  const base = new Color(["#626b7e","#74636b","#454975"][track.index]);
  const n = track.samples.length;
  for (let i=0; i<=n; i++) {
    const p = track.samples[i%n], s = i*track.step;
    const { lane, speed } = line(s);
    for (let j=0; j<=8; j++) {
      const x = j*2-8;
      const rubber = Math.exp(-((x-lane)**2)/6) * (1-speed/85);
      const light = track.index === 2 ? .79+.22*Math.cos(i*Math.PI/8) :
        !track.index && Math.min(i,n-i)<45 ? (i%9 < 2 ? .82 : 1) : 1;
      const shade = light - rubber*.36;
      pos.push(...position(p,x));
      uv.push(j/8,i/n*Math.round(track.length/16));
      colors.push(base.r*shade,base.g*shade,base.b*shade);
      if (i<n && j<8) {
        const k = i*9+j;
        indices.push(k,k+1,k+9,k+1,k+10,k+9);
      }
    }
  }
  geo.setIndex(indices);
  geo.setAttribute("position",new Float32BufferAttribute(pos,3));
  geo.setAttribute("uv",new Float32BufferAttribute(uv,2));
  geo.setAttribute("color",new Float32BufferAttribute(colors,3));
  return new Mesh(geo,new MeshBasicMaterial({ map,vertexColors:true,side:DoubleSide }));
}

function roadway(track: Circuit, flat: Batch, line: Race["line"]) {
  const { index, samples } = track;
  const night = index === 2;
  const edge = ["#e4b66e", "#c28e46", "#464865"][index];
  const paint = [red, "#ec672b", "#25d9dc"][index];
  const grass = ["#99c744", "#dc993b", "#334471"][index];
  for (let i = 0; i < samples.length; i++) {
    const a = samples[i], b = samples[(i+1) % samples.length];
    const bridge = !index && (i < 56 || i > samples.length - 56);
    const odd = i % 4 < 2;
    const s = i*track.step, path = line(s);
    for (const k of [-1, 1]) {
      const outside = k*a.bend < -.012;
      ribbon(flat, a,b,white,7.68*k,7.89*k,.022);
      ribbon(flat, a,b,odd ? paint : ivory,7.95*k,8.8*k,0,.082);
      ribbon(flat, a,b,edge,8.8*k,10.6*k,.08);
      ribbon(flat, a,b,night ? "#141c36" : ink,10.55*k,10.55*k,0,.26);
      const rail = night ? "#363265" : odd ? "#d5dce7" : white;
      ribbon(flat, a,b,rail,10.55*k,10.55*k,.26,.6);
      ribbon(flat, a,b,outside ? paint : night ? "#4fbcfa" : "#a2afce",10.55*k,10.55*k,.6,.92);
      ribbon(flat, a,b,rail,10.55*k,10.55*k,.92,1.22);
      ribbon(flat, a,b,night ? "#eb99ef" : ivory,10.55*k,10.88*k,1.22);
      const far = bridge ? 11 : 18;
      ribbon(flat, a,b,bridge ? ink : grass,10.55*k,far*k,-.05,-.5);
      ribbon(flat, a,b,index === 1 ? "#95482c" : "#637186",far*k,far*k,-.5,-24);
      if (i%5 < 2 && Math.abs(a.bend)<.006) ribbon(flat, a,b,ivory,k*4.65,k*4.77,.019);
      if (path.speed - line(s+15).speed > 6) {
        const x = path.lane + k*.96, y = line(s+track.step).lane + k*.96;
        flat.quad(night ? "#222b4a" : "#43475a",position(a,x,.017),position(a,x+.22,.017),
          position(b,y+.22,.017),position(b,y,.017));
        if (i%3 === 0) ribbon(flat,a,b,gold,k*7.19,k*7.62,.023);
      }
      if (outside && i%7 === 0) {
        const face = (s: number, h: number, offset = 0): Point => [
          a.x + a.dx*s - a.dz*k*(10.48-offset),
          a.y + h,
          a.z + a.dz*s + a.dx*k*(10.48-offset),
        ];
        flat.quad(ink,face(-2,1.2),face(2,1.2),face(2,3.9),face(-2,3.9));
        for (const j of [-1, .55]) {
          flat.quad(gold,face(j-.62,1.45,.035),face(j+.2,1.45,.035),face(j+1.2,2.55,.035),face(j+.45,2.55,.035));
          flat.quad(gold,face(j-.62,3.65,.035),face(j+.2,3.65,.035),face(j+1.2,2.55,.035),face(j+.45,2.55,.035));
        }
      }
    }
  }
  for (let i = 0; i < 3; i++) {
    for (let j = -11; j < 11; j++) {
      ribbon(flat, track.sample(i*.69),track.sample((i+1)*.69),(j+i)%2 ? ink : white,j*.69,(j+1)*.69,.04);
    }
  }
  for (let slot = 0; slot < 6; slot++) {
    const x = slot%2 ? 2.4 : -2.4, s = -slot*6 + 2.4;
    ribbon(flat,track.sample(s),track.sample(s+.18),white,x-1.6,x+1.6,.04);
    for (const k of [-1,1]) ribbon(flat,track.sample(s-1),track.sample(s),white,x+k*1.47,x+k*1.6,.04);
  }
}

function gantry(scene: Scene, track: Circuit, batch: Batch) {
  const p = track.sample(10);
  for (const k of [-1,1]) {
    batch.shape("box", ink, position(p, k*10.2,4), [.8,8,.8]);
    batch.shape("box", red, position(p, k*10.2,3.5), [1,3,1]);
  }
  batch.shape("box", ink, position(p,0,7.8), [.7,2.45,21.2]);
  const sign = document.createElement("canvas");
  sign.width = 1024;
  sign.height = 120;
  const ctx = sign.getContext("2d")!;
  ctx.fillStyle = ink;
  ctx.fillRect(0,0,1024,120);
  ctx.fillStyle = ivory;
  ctx.textAlign = "center";
  ctx.font = "italic 900 77px Arial, sans-serif";
  ctx.fillText(track.name.toUpperCase(),512,89,690);
  for (let i=0; i<5; i++) for (let j=0; j<4; j++) {
    ctx.fillStyle = (i+j)%2 ? ivory : red;
    ctx.fillRect(30*i,30*j,30,30);
    ctx.fillRect(874+30*i,30*j,30,30);
  }
  const map = new CanvasTexture(sign);
  map.colorSpace = SRGBColorSpace;
  const plate = new Mesh(new PlaneGeometry(20.8,2.4), new MeshBasicMaterial({map,side:DoubleSide}));
  plate.position.set(p.x-.38,p.y+7.8,p.z);
  plate.rotation.y = -Math.PI/2;
  scene.add(plate);
}

function bridge(track: Circuit, batch: Batch) {
  const orange = "#e74427";
  for (const s of [-74,74]) {
    const p = track.sample(s);
    for (const k of [-1,1]) {
      batch.shape("box", orange, position(p,k*12,7), [2.6,46,2.6]);
      batch.shape("box", ivory, position(p,k*12,29), [2.8,1,2.8]);
      batch.shape("box", ink, position(p,k*12,-8.4), [6,16.8,6]);
      batch.beam(orange,position(p,12*k,24),position(p,0,14),1.05);
    }
    for (const h of [14,24]) batch.beam(orange,position(p,-12,h),position(p,12,h),1.55);
  }
  for (const k of [-1,1]) {
    const rope = (s: number) => position(track.sample(s), k*12, 7 + 21*(s/74)**2);
    for (let s = -74; s < 74; s += 4) {
      batch.beam(orange,rope(s),rope(s+4),.62);
      batch.beam(orange,rope(s),position(track.sample(s),k*10.9,.7),.2);
    }
    for (const end of [-1,1]) batch.beam(orange,rope(end*74),position(track.sample(end*125),k*12,1),.58);
  }
}

function wheel(batch: Batch) {
  const point = (angle: number, radius = 40): Point =>
    [255 + Math.sin(angle)*radius, 43 + Math.cos(angle)*radius, 222];
  for (let i=0; i<24; i++) {
    const a = tau*i/24, b = tau*(i+1)/24;
    batch.beam("#fa90be",point(a),point(b),1);
    batch.beam("#e1ebff",point(a,0),point(a),.27);
    batch.shape("box", [gold,red,teal,ivory][i%4], point(a), [4,4,4]);
  }
  for(const k of [-1,1]) batch.beam(white,point(0,0),[255+k*18,-12,222],2);
}

function tower(batch: Batch, flat: Batch, x: number, z: number, h: number, night: boolean, rand: () => number) {
  const paint = night ? ["#38306f","#37295e","#242f5c"] : ["#fff2d5","#f1c8a5","#d6e5f1"];
  const windows = night ? ["#594e9a","#7f9dfa","#ffd788","#564573"] : ["#5199b5","#73c0df","#4f7698"];
  const trim = night ? rand() > .5 ? "#ff7d9f" : "#50e1e3" : ivory;
  batch.shape("box",paint[Math.floor(rand()*3)],[x,h/2-11,z],[22,h+22,22]);
  flat.shape("box",trim,[x,h+.2,z],[22.7,.42,22.7]);
  batch.shape("box",paint[0],[x,h+1.65,z],[12,3,9]);
  if (rand() > .5) {
    batch.shape("box",ink,[x,h+6,z],[.35,10,.35]);
    flat.shape("box",red,[x,h+11,z],[.74,.74,.74]);
  }
  // Broken window bands keep the skyline legible even with no texture maps.
  for (let y = 1; y < h-2.2; y += 4) {
    for (let side = 0; side < 4; side++) {
      const sign = side < 2 ? 1 : -1;
      const point = (u: number, v: number): Point => side%2
        ? [x+u, y+v, z+sign*11.06] : [x+sign*11.06, y+v, z+u];
      for (let j=-10; j<10; j+=4) {
        const c = windows[Math.floor(rand()*windows.length)];
        flat.quad(c,point(j,0),point(j+3.1,0),point(j+3.1,2.05),point(j,2.05));
      }
    }
  }
}

function mountain(batch: Batch, x: number, z: number, h: number, snow: boolean, rand: () => number) {
  const ridge = Array.from({ length: 10 }, (_, i): Point => [
    x + Math.cos(i*tau/10)*(68+rand()*38), -30, z + Math.sin(i*tau/10)*(62+rand()*29),
  ]);
  const peak: Point = [x+rand()*50-25, h-30, z];
  const caps = ridge.map(([bx,,bz]): Point => {
    const t = .14+rand()*.27;
    return [peak[0]+(bx-peak[0])*t,peak[1]-t*h,z+(bz-z)*t];
  });
  for (let j=0; j<ridge.length; j++) {
    const k = (j+1)%ridge.length;
    batch.quad(snow ? "#716282" : "#387b99",ridge[j],ridge[k],caps[k],caps[j]);
    batch.quad(snow ? ivory : "#4397a7",caps[j],caps[k],peak,peak);
  }
}

function neighbourhood(track:Circuit,batch:Batch,flat:Batch,host:GameHost){
  const r=host.roads.find(road=>road.circuit===track.index)!;
  const x0=r.points[0][0]-track.samples[0].x,z0=r.points[0][1]-track.samples[0].z,h=r.height??0;
  const sky=track.index===2;
  const rand=()=>.3;
  const corner=(x:number,z:number):Point=>{
    const y=host.terrain(x+x0,z+z0);
    return [x,Math.max(0,y)-h-1.7,z];
  };
  const tint=sky?"#4e586c":track.index===1?"#b78460":"#85ab82";
  for(let x=-600;x<600;x+=20)for(let z=-480;z<720;z+=20){
    const wet=host.terrain(x+x0+10,z+z0+10)<0;
    const paint=wet?(sky?"#22385e":"#319ec2"):tint;
    flat.quad(paint,corner(x,z),corner(x+20,z),corner(x+20,z+20),corner(x,z+20));
  }
  for(const [x,z,w,d,height,color] of host.skyline){
    const dx=x-x0,dz=z-z0;
    if(Math.abs(dx)>545||Math.abs(dz-112)>480||track.samples.some(p=>(p.x-dx)**2+(p.z-dz)**2<(23+Math.max(w,d)*.6)**2))continue;
    const base=host.terrain(x,z)-h;
    batch.shape("box",sky?"#393759":color,[dx,base+height*.5-2,dz],[w,height+4,d]);
    flat.shape("box",sky?"#9e72b6":"#c2ccde",[dx,base+height,dz],[w+1,.86,d+1]);
    if(sky&&height>18)for(let y=5;y<height;y+=7)flat.shape("box","#e5ac77",[dx,base+y,dz],[w+.3,1.37,d+.3]);
  }
  if(track.index===1)for(let k=0;k<13;k++){
    const x=-270+45*k;
    if(host.terrain(x0+x,z0-191)>32)mountain(batch,x,-197,90+31*Math.cos(k*3),true,rand);
  }
}
function landscape(track: Circuit, batch: Batch, flat: Batch,host?:GameHost) {
  const night = track.index === 2, autumn = track.index === 1;
  let seed = 131 + track.index;
  const rand = () => ((seed = seed * 16807 % 2147483647) / 2147483647);
  const horizon = ["#3ba5c9", "#905436", "#255382"][track.index];
  if(host)neighbourhood(track,batch,flat,host);
  else flat.shape("box", horizon, [0,-22,100], [2000,1,2000]);
  for (let i = 0; i < 52; i++) {
    const angle = i * tau / 52;
    const x = Math.cos(angle)*425, z = 108+Math.sin(angle)*320;
    const h = 44 + rand() * (autumn ? 139 : 60);
    if(host){/* The world owns the skyline. Only the moving cloud layer is shared. */}
    else if (!night) mountain(batch,x,z,h,autumn,rand);
    else if (i % 3 === 0) tower(batch,flat,x,z,80+rand()*60,true,rand);
    if (i%2) continue;
    const y = 64 + rand()*98;
    for (let j=0; j<6; j++) {
      const w = 22 + rand()*46;
      const top = night ? "#6f518e" : autumn ? "#ffe6c1" : "#fffdfa";
      const shadow = night ? "#49447f" : autumn ? "#edabba" : "#addbf7";
      flat.shape("ball",top,[x+j*18,y+w*.14,z+j*12],[w*1.6,w*.67,w]);
      flat.shape("ball",shadow,[x+j*18,y-w*.1,z+j*12],[w*1.59,w*.3,w]);
    }
  }
  if (!track.index) bridge(track,batch);
  if (night) wheel(flat);
  for (let i = 0; i < track.samples.length; i += 4) {
    const p = track.samples[i], s = i*track.step;
    const yaw = Math.atan2(-p.dx,-p.dz);
    const onBridge = !track.index && Math.min(s,track.length-s)<110;
    for (const side of [-1,1]) {
      const edge = (x: number,y: number) => position(p,side*x,y);
      if (!(i%16)) {
        batch.shape("box", ink, edge(11.25,4), [.22,8,.22]);
        if (night) {
          batch.beam(ink, edge(11.25,8),edge(8.1,8.6),.23);
          flat.shape("box", ivory, edge(8.7,8.55), [2.6,.21,.8],yaw);
        } else {
          const a = track.sample(s-4);
          const flag = i%32 ? red : "#008cba";
          for (const [bottom, top, fabric] of [[6,7,flag],[7,7.4,ivory],[7.4,8,flag]] as const) {
            flat.quad(fabric,edge(11.25,top),edge(11.25,bottom),position(a,11.25*side,bottom-.45),position(a,11.25*side,top-.45));
          }
        }
      }
      if (onBridge || rand() < .16) continue;
      const distance = 13 + rand()*4;
      const [x,,z] = edge(distance,0);
      if (track.samples.some(q=>(q.x-x)**2+(q.z-z)**2<12**2)) continue;
      if ((night && i%16 === 0) || (!night && !autumn && i%48 === 0 && side === 1)) {
        const [bx,,bz] = edge(32+rand()*33,0);
        if (track.samples.some(q=>(q.x-bx)**2+(q.z-bz)**2<31**2)) continue;
        const h = 18+rand()*(night ? 68 : 13);
        if (!night || bx < 120 || bz < 105) tower(batch,flat,bx,bz,h,night,rand);
      } else if (!night || rand() < .35) {
        const h = 4 + rand()*10;
        batch.shape("box", "#563533", edge(distance,h*.16-1), [.7,h*.58+2,.7]);
        if (autumn) {
          const leaves = ["#e64a2c","#ff922c","#ffbc33","#b82929"][i/4%4];
          batch.shape("rock",leaves,edge(distance,h*.62),[h*.7,h*.8,h*.7],rand());
          batch.shape("rock",leaves,edge(distance-1.5,h*.55),[h*.54,h*.54,h*.56],rand());
          batch.shape("rock",gold,edge(distance+1,h*.88),[h*.49,h*.48,h*.49],rand());
          batch.shape("rock","#bd4924",edge(distance+2,h*.45),[h*.7,h*.48,h*.61],rand());
        } else {
          batch.shape("cone",night ? "#124461" : "#174756",edge(distance,h*.45),[h*.56,h*.52,h*.56]);
          batch.shape("cone",night ? "#185576" : "#188569",edge(distance,h*.62),[h*.51,h*.55,h*.51]);
          batch.shape("cone",night ? "#137180" : "#56b862",edge(distance-.1,h*.84),[h*.39,h*.58,h*.39]);
        }
      }
    }
  }
}

export function makeScenery(scene: Scene, track: Circuit, paint: Material, unlit: Material, line: Race["line"],host?:GameHost) {
  const batch = new Batch(), flat = new Batch();
  roadway(track,flat,line);
  landscape(track,batch,flat,host);
  gantry(scene,track,batch);
  scene.add(asphalt(track,line),batch.mesh(paint),flat.mesh(unlit));
}

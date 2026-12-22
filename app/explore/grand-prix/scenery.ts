import {
  CanvasTexture, Color, Float32BufferAttribute, InstancedMesh, Matrix4, Mesh, PlaneGeometry, SRGBColorSpace, BufferGeometry,
  Vector2, Vector3, type IUniform, type Object3D, type Scene, type ShaderMaterial, type Texture,
} from "three";
import type { GameHost } from "../host";
import type { Circuit } from "../circuit";
import type { Race } from "./drive";
import { MIRROR, STILL, type Caster, type Light } from "../_city/daylight";
import { plant } from "../_city/flora";
import { castMaterial, geometry, paintMaterial } from "../_city/rig";
import { Mesh as Model } from "../../../city/mesh";
import { Batch, gold, ink, ivory, red, type Point } from "./models";
import { printMaterial, surface, surfaceMaterial, type Mirrored } from "./ground";

type Mark = Circuit["samples"][number];
export function position(p: Mark, side: number, height = 0): Point {
  return [p.x - p.dz * side, p.y + height, p.z + p.dx * side];
}

const tau = Math.PI * 2;
const teal = "#1cb5ab", white = "#f7faff";
const smooth = (t: number) => { const u = Math.min(1,Math.max(0,t)); return u*u*(3-2*u); };
const mix = (a: number, b: number, t: number) => a+(b-a)*t;
const lanterns = ["#ff8f2e","#ff4f4a","#ffcf5e","#3fd6c4","#ff6fae"];
// Lantern Harbour hangs its lights across the road, one string every 32 m.
const string = 16;

function ribbon(batch: Batch, a: Mark, b: Mark, color: string, l: number, r: number, h: number, top = h) {
  batch.quad(color, position(a,l,h), position(a,r,top), position(b,r,top), position(b,l,h));
}

function asphalt(track: Circuit, line: Race["line"], material: ShaderMaterial) {
  const pos: number[] = [], paint: number[] = [], wear: number[] = [], index: number[] = [];
  const base = new Color(["#6b7282","#7a6d72","#4c5272"][track.index]).getHex();
  const tint = [base >> 16, base >> 8 & 255, base & 255, 1], n = track.samples.length;
  for (let i=0; i<=n; i++) {
    const p = track.samples[i%n], s = i*track.step, { lane, speed } = line(s);
    const under = Math.abs((i+string/2)%string-string/2)*track.step;
    for (let j=0; j<=10; j++) {
      const x = j*1.6-8;
      const rubber = (Math.exp(-((x-lane-.9)**2)/.9)+Math.exp(-((x-lane+.9)**2)/.9)) * (1.12-speed/85);
      const light = track.index === 2 ? .95*Math.exp(-((under/7)**2)) : 0;
      pos.push(...position(p,x));
      paint.push(...tint);
      wear.push(x,s,Math.min(1,rubber),light);
      if (i<n && j<10) {
        const k = i*11+j;
        index.push(k,k+1,k+11,k+1,k+12,k+11);
      }
    }
  }
  const mesh = new Mesh(surface(pos,paint,wear,index),material);
  mesh.renderOrder = -1;
  return mesh;
}

// Everything within reach of the barriers: kerbs, paint, rails and signs.
function roadway(track: Circuit, flat: Batch, line: Race["line"]) {
  const { index, samples } = track;
  const night = index === 2;
  const edge = ["#dcb16c", "#b98a4c", "#4d5272"][index];
  const paint = [red, "#ec672b", "#25d9dc"][index];
  const grass = ["#7fb84e", "#c79a45", "#41506e"][index];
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
      const rail = night ? "#565b8c" : odd ? "#d5dce7" : white;
      ribbon(flat, a,b,rail,10.55*k,10.55*k,.26,.6);
      flat.mark = night && !outside ? 120 : 0;
      ribbon(flat, a,b,outside ? paint : night ? "#4fbcfa" : "#a2afce",10.55*k,10.55*k,.6,.92);
      flat.mark = 0;
      ribbon(flat, a,b,rail,10.55*k,10.55*k,.92,1.22);
      ribbon(flat, a,b,night ? "#b6a4e0" : ivory,10.55*k,10.88*k,1.22);
      ribbon(flat, a,b,night ? "#3a4066" : "#8b96ab",10.88*k,10.88*k,1.22,-.3);
      const far = bridge ? 11 : 18;
      ribbon(flat, a,b,bridge ? ink : grass,10.85*k,far*k,-.05,bridge ? -.05 : -.6);
      ribbon(flat, a,b,bridge ? "#c73c22" : grass,far*k,far*k,bridge ? -.05 : -.6,bridge ? -2.2 : -4);
      if (i%5 < 2 && Math.abs(a.bend)<.006) ribbon(flat, a,b,ivory,k*4.65,k*4.77,.019);
      if (path.speed - line(s+15).speed > 6 && i%3 === 0) ribbon(flat,a,b,gold,k*7.19,k*7.62,.023);
      if (outside && i%7 === 0) {
        const face = (s: number, h: number, offset = 0): Point => [
          a.x + a.dx*s - a.dz*k*(10.48-offset),
          a.y + h,
          a.z + a.dz*s + a.dx*k*(10.48-offset),
        ];
        flat.quad(ink,face(-2,1.2),face(2,1.2),face(2,3.9),face(-2,3.9));
        flat.mark = 70;
        for (const j of [-1, .55]) {
          flat.quad(gold,face(j-.62,1.45,.035),face(j+.2,1.45,.035),face(j+1.2,2.55,.035),face(j+.45,2.55,.035));
          flat.quad(gold,face(j-.62,3.65,.035),face(j+.2,3.65,.035),face(j+1.2,2.55,.035),face(j+.45,2.55,.035));
        }
        flat.mark = 0;
      }
    }
    if (bridge) ribbon(flat,a,b,"#7b2616",-11,11,-2.2);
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

function sheet(width: number, height: number, draw: (ctx: CanvasRenderingContext2D) => void) {
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  draw(canvas.getContext("2d")!);
  const map = new CanvasTexture(canvas);
  map.colorSpace = SRGBColorSpace;
  map.anisotropy = 8;
  return map;
}
const lettering = () => "italic 800 SIZEpx "+(getComputedStyle(document.querySelector(".game") ?? document.body).getPropertyValue("--display").trim() || "Arial, sans-serif");

function gantry(track: Circuit, batch: Batch, light: Light, fine: boolean) {
  const p = track.sample(10);
  for (const k of [-1,1]) {
    batch.shape("box", ink, position(p, k*10.2,4), [.8,8,.8]);
    batch.shape("box", red, position(p, k*10.2,3.5), [1,3,1]);
  }
  batch.shape("box", ink, position(p,0,7.8), [.7,2.45,21.2]);
  const map = sheet(1024,120,ctx => {
    ctx.fillStyle = ink;
    ctx.fillRect(0,0,1024,120);
    ctx.fillStyle = ivory;
    ctx.textAlign = "center";
    ctx.font = lettering().replace("SIZE","84");
    ctx.fillText(track.name.toUpperCase(),512,90,690);
    for (let i=0; i<5; i++) for (let j=0; j<4; j++) {
      ctx.fillStyle = (i+j)%2 ? ivory : red;
      ctx.fillRect(30*i,30*j,30,30);
      ctx.fillRect(874+30*i,30*j,30,30);
    }
  });
  const plate = new Mesh(new PlaneGeometry(20.8,2.4), printMaterial(light,map,fine));
  plate.position.set(p.x-.38,p.y+7.8,p.z);
  plate.rotation.y = -Math.PI/2;
  plate.layers.enable(MIRROR);
  return { plate, map };
}

// Sponsors from around Port 510 line the quicker stretches.
const sponsors: [string,string,string][] = [
  ["PORT 510","#122447","#ffd042"],["FLEETVIEW","#c8252b","#fff4cf"],["QUICTURE","#0f7d78","#fff9dd"],
  ["510 STREETCAR","#fff4cf","#a51f2b"],["HARBOUR RADIO","#5b3a92","#ffd9f0"],["BAY FERRIES","#e8f3ff","#134f8c"],
];
function hoardings(track: Circuit, light: Light, fine: boolean) {
  const map = sheet(1024,512,ctx => sponsors.forEach(([name,back,front],i) => {
    const x = i%2*512, y = Math.floor(i/2)*170;
    ctx.fillStyle = back;
    ctx.fillRect(x,y,512,170);
    ctx.fillStyle = front;
    ctx.fillRect(x,y+150,512,8);
    ctx.textAlign = "center";
    ctx.font = lettering().replace("SIZE","112");
    ctx.fillText(name,x+256,y+118,460);
  }));
  const pos: number[] = [], uv: number[] = [], index: number[] = [], n = track.samples.length;
  let which = track.index;
  for (let i=9; i<n-14; i+=14) for (const side of [-1,1]) {
    const marks = Array.from({ length: 7 },(_,j) => track.samples[(i+j)%n]);
    if (marks.some(p => side*p.bend < -.01)) continue;
    const slot = which++%6;
    marks.forEach((p,j) => {
      const u = (side > 0 ? 6-j : j)/6;
      for (const top of [0,1]) {
        pos.push(...position(p,side*10.5,.2+top*1.02));
        uv.push((slot%2+u)*.5,1-(Math.floor(slot/2)*170+(1-top)*168+1)/512);
      }
      if (j<6) { const k = pos.length/3-2; index.push(k,k+2,k+1,k+1,k+2,k+3); }
    });
  }
  const geo = new BufferGeometry();
  geo.setAttribute("position",new Float32BufferAttribute(pos,3));
  geo.setAttribute("uv",new Float32BufferAttribute(uv,2));
  geo.setIndex(index);
  const boards = new Mesh(geo,printMaterial(light,map,fine));
  boards.layers.enable(MIRROR);
  return { boards, map };
}

function bridge(track: Circuit, batch: Batch, floor: number) {
  const orange = "#d8411f";
  for (const s of [-74,74]) {
    const p = track.sample(s);
    for (const k of [-1,1]) {
      batch.shape("box", orange, position(p,k*12.6,7), [2.6,46,2.6]);
      batch.shape("box", ivory, position(p,k*12.6,29.8), [2.8,1,2.8]);
      batch.shape("box", "#4a5068", [position(p,k*12.6)[0],(p.y-8+floor)/2,position(p,k*12.6)[2]], [6,p.y-8-floor,6]);
      batch.beam(orange,position(p,12.6*k,24),position(p,0,14),1.05);
      batch.mark = 210;
      batch.shape("ball","#ff3b30",position(p,k*12.6,30.9),[.9,.9,.9]);
      batch.mark = 0;
    }
    for (const h of [14,24]) batch.beam(orange,position(p,-12.6,h),position(p,12.6,h),1.55);
  }
  for (const k of [-1,1]) {
    const rope = (s: number) => position(track.sample(s), k*12.6, 7 + 21*(s/74)**2);
    for (let s = -74; s < 74; s += 4) {
      batch.beam(orange,rope(s),rope(s+4),.62);
      batch.beam(orange,rope(s),position(track.sample(s),k*11,.7),.2);
    }
    for (const end of [-1,1]) batch.beam(orange,rope(end*74),position(track.sample(end*125),k*12.6,1),.58);
  }
}

function ferris(material: ShaderMaterial) {
  const batch = new Batch();
  const point = (angle: number, radius = 40): Point => [Math.sin(angle)*radius,Math.cos(angle)*radius,0];
  for (let i=0; i<24; i++) {
    const a = tau*i/24, b = tau*(i+1)/24;
    batch.mark = 190;
    batch.beam("#ff6fb0",point(a),point(b),1);
    batch.mark = 90;
    batch.beam("#8fa8ff",point(a,0),point(a),.3);
    batch.mark = 130;
    batch.shape("box", [gold,red,teal,ivory][i%4], point(a), [4,4,4]);
  }
  const wheel = batch.mesh(material);
  wheel.position.set(262,40,226);
  return wheel;
}

function tower(batch: Batch, x: number, z: number, base: number, h: number, night: boolean, rand: () => number) {
  const paint = night ? ["#3c3a74","#45386e","#2f3f72"] : ["#f3e3c4","#e6b893","#c9dbe8"];
  const w = 15+rand()*9, d = 15+rand()*9;
  batch.shape("box",paint[Math.floor(rand()*3)],[x,base+h/2-3,z],[w,h+6,d]);
  batch.mark = night ? 150 : 0;
  batch.shape("box",night ? rand() > .5 ? "#ff7d9f" : "#50e1e3" : ivory,[x,base+h+.2,z],[w+.7,.42,d+.7]);
  batch.mark = 0;
  batch.shape("box",paint[0],[x,base+h+1.65,z],[w*.55,3,d*.4]);
  if (rand() > .5) {
    batch.shape("box",ink,[x,base+h+6,z],[.35,10,.35]);
    batch.mark = 220;
    batch.shape("box",red,[x,base+h+11,z],[.74,.74,.74]);
    batch.mark = 0;
  }
  for (let y = base+1.4; y < base+h-2.2; y += 3.6) for (let side = 0; side < 4; side++) {
    const sign = side < 2 ? 1 : -1, wide = side%2 ? w : d, cells = Math.floor(wide/3.4), cw = wide/cells;
    const point = (u: number, v: number): Point => side%2 ? [x+u,y+v,z+sign*(d/2+.06)] : [x+sign*(w/2+.06),y+v,z+u];
    for (let j=0; j<cells; j++) {
      const on = rand() < (night ? .5 : .06), l = -wide/2+j*cw+.35, r = l+cw-.7;
      batch.mark = on ? 70+Math.floor(rand()*60) : 16;
      batch.quad(on ? rand() > .25 ? "#ffcf86" : "#9fc4ff" : night ? "#4a5f96" : "#5d9db8",point(l,0),point(r,0),point(r,2.1),point(l,2.1));
    }
  }
  batch.mark = 0;
}

function mountain(batch: Batch, x: number, z: number, base: number, h: number, palette: string[], snow: number, rand: () => number) {
  const spokes = 15, rings = 6, radius = h*(1.05+rand()*.4), lean = rand()*tau, points: Point[][] = [];
  for (let j=0; j<=rings; j++) {
    const t = j/rings;
    points.push(Array.from({ length: spokes },(_,i) => {
      const a = (i+j*.5)/spokes*tau, ridge = 1+.24*Math.sin(a*3+lean)+.13*Math.sin(a*7+lean*2);
      const r = radius*t*ridge*(.92+rand()*.16);
      return [x+Math.cos(a)*r,base+h*(1-t)**1.3*(j ? .9+rand()*.2 : 1),z+Math.sin(a)*r];
    }));
  }
  const face = (a: Point, b: Point, c: Point) => {
    const y = ((a[1]+b[1]+c[1])/3-base)/h, k = y+rand()*.09-.045;
    batch.triangle(k > snow ? "#fbf7f2" : palette[Math.min(palette.length-1,Math.floor(Math.max(0,k)*palette.length*1.5))],a,b,c);
  };
  for (let j=0; j<rings; j++) for (let i=0; i<spokes; i++) {
    const k = (i+1)%spokes, [a,b] = [points[j],points[j+1]];
    if (j) face(a[i],a[k],b[i]);
    face(j ? a[k] : a[0],b[k],b[i]);
  }
}

// The land under the circuit: infield, verges, beach and hills.
function landform(track: Circuit, host?: GameHost) {
  const { index, samples, step, rise } = track;
  const count = samples.length, coarse = samples.filter((_,i) => i%3 === 0);
  const start = host?.roads.find(road => road.circuit === index)?.points[0];
  const x0 = start ? start[0]-samples[0].x : 0, z0 = start ? start[1]-samples[0].z : 0;
  const deck = start ? host!.roads.find(road => road.circuit === index)!.height ?? 0 : 0;
  const water = host ? -deck-1.7 : -rise*1.32-(index === 1 ? 9 : 3.2);
  const inside = (x: number, z: number) => {
    let odd = false;
    for (let i=0,j=coarse.length-1; i<coarse.length; j=i++) {
      const a = coarse[i], b = coarse[j];
      if (a.z > z !== b.z > z && x < (b.x-a.x)*(z-a.z)/(b.z-a.z)+a.x) odd = !odd;
    }
    return odd;
  };
  const nearest = (x: number, z: number) => {
    let best = Infinity, at = 0;
    for (let i=0; i<count; i+=2) {
      const p = samples[i], q = (p.x-x)**2+(p.z-z)**2;
      if (q<best) { best = q; at = i; }
    }
    return { d: Math.sqrt(best), y: samples[at].y, along: Math.min(at,count-at)*step };
  };
  const wave = (x: number, z: number) => Math.sin(x*.021+1.3)*Math.cos(z*.027)+.5*Math.sin(x*.053+z*.041)+.25*Math.sin(z*.11-x*.07);
  const height = (x: number, z: number, near = nearest(x,z)) => {
    const { d, y, along } = near, verge = y-1.4;
    if (host) return d < 24 ? mix(Math.min(verge,host.terrain(x+x0,z+z0)-deck-1.7),verge,smooth((24-d)/7)) : host.terrain(x+x0,z+z0)-deck-1.7;
    const hill = wave(x,z), away = smooth((d-19)/42);
    let h: number;
    if (inside(x,z)) h = verge+away*(index === 1 ? 7+hill*6 : index === 2 ? .6 : 1.4+hill*3.4);
    else if (index === 1) h = verge+away*(hill*7-2)+smooth((d-95)/150)*46;
    else if (index === 2) h = d < 46 ? verge : mix(verge,water-7,smooth((d-46)/7));
    else h = mix(verge+hill*away*2,water-6,smooth((d-24)/58));
    // The bay runs under the bridge.
    return index ? h : mix(water-6,h,smooth((along-92)/30));
  };
  return { water, height, nearest, x0, z0, deck };
}
type Land = ReturnType<typeof landform>;

function terrain(track: Circuit, land: Land, material: ShaderMaterial, small: boolean) {
  const cell = small ? 15 : 10, x0 = -560, z0 = -390, nx = Math.ceil(1120/cell), nz = Math.ceil(1010/cell);
  const pos: number[] = [], paint: number[] = [], extra: number[] = [], index: number[] = [];
  const lawn = [["#8cc25b","#6fb050","#a5cb62"],["#c9a44c","#b98a3f","#d9b45a"],["#4b5b78","#44546f","#53637f"]][track.index].map(c => new Color(c));
  const sand = new Color(track.index === 2 ? "#59607e" : "#efd9a4"), rock = new Color(["#9a9f93","#8a6c5c","#4a5270"][track.index]), tint = new Color();
  for (let j=0; j<=nz; j++) for (let i=0; i<=nx; i++) {
    const x = x0+i*cell, z = z0+j*cell, y = land.height(x,z);
    pos.push(x,y,z);
    tint.copy(lawn[(i*7+j*13)%3]);
    const steep = Math.abs(land.height(x+3,z)-y)+Math.abs(land.height(x,z+3)-y);
    tint.lerp(rock,smooth((steep-2)/2.6)).lerp(sand,smooth((land.water+3.4-y)/2));
    const hex = tint.getHex();
    paint.push(hex >> 16,hex >> 8 & 255,hex & 255,0);
    extra.push(0,0,0,0);
    if (i<nx && j<nz) {
      const k = j*(nx+1)+i;
      if ((i+j)%2) index.push(k,k+nx+1,k+1,k+1,k+nx+1,k+nx+2);
      else index.push(k,k+nx+1,k+nx+2,k,k+nx+2,k+1);
    }
  }
  const mesh = new Mesh(surface(pos,paint,extra,index),material);
  mesh.layers.enable(MIRROR);
  return mesh;
}

type Seat = { at: Point; yaw: number };
// Terraces go where there is room, just before the big stops.
function stands(track: Circuit, batch: Batch, seats: Seat[][], line: Race["line"], land: Land) {
  const { samples, step } = track, n = samples.length, taken: number[] = [];
  const colors = [["#d9e2ee","#ef4a3c"],["#efe3cf","#d9672d"],["#39406b","#46c9d6"]][track.index];
  const spots = samples.map((_,i) => ({ i, stop: line(i*step).speed-line((i+34)%n*step).speed })).sort((a,b) => b.stop-a.stop);
  for (const { i } of spots) {
    if (taken.length === 4) break;
    const s = i*step, long = 17;
    if (!track.index && (s<150 || s>track.length-190) || taken.some(t => Math.min(Math.abs(t-s),track.length-Math.abs(t-s))<190)) continue;
    const side = samples[(i+44)%n].bend > 0 ? -1 : 1;
    const marks = Array.from({ length: long },(_,j) => samples[(i+j)%n]);
    if (marks.some(p => { const [x,,z] = position(p,side*27); return land.nearest(x,z).d < 24.5 || Math.abs(p.bend)>.013 || land.height(x,z)<land.water+1; })) continue;
    taken.push(s);
    const crowd: Seat[] = [];
    for (let j=0; j<long-1; j++) {
      const a = marks[j], b = marks[j+1];
      for (let t=0; t<7; t++) {
        const near = side*(14.6+t*1.45), far = side*(16.05+t*1.45), h = 1.2+t*.95;
        ribbon(batch,a,b,"#8d97ab",near,near,h-(t ? .95 : 3.6),h);
        ribbon(batch,a,b,colors[(t+(j>>2))%2],near,far,h);
        for (const u of [.13,.38,.63,.88]) {
          if (((j*4+u*4+t*7)*13.7+s)%1 > .16+.72*Math.abs(Math.sin(j*1.9+t*2.3+u*9))) {
            const p = track.sample((i+j+u)*step);
            crowd.push({ at: position(p,side*(15.5+t*1.45),h), yaw: Math.atan2(p.dz*side,-p.dx*side)+Math.PI/2 });
          }
        }
      }
      ribbon(batch,a,b,colors[1],side*24.8,side*24.8,-3,11.6);
      ribbon(batch,a,b,j%2 ? ivory : colors[1],side*13.2,side*25.2,10.6,11.6);
      if (j%5 === 0) batch.beam(ink,position(a,side*14,-1),position(a,side*14,10.6),.24);
    }
    seats.push(crowd);
  }
}

function fan() {
  const m = new Model();
  m.box(0,.34,0,.4,.66,.27,"#ffffff");
  m.box(0,.8,.02,.24,.26,.24,"#fff1df");
  for (const k of [-1,1]) m.rod([k*.2,.58,0],[k*.31,.98,.1],.055,"#ffffff",4);
  return geometry(m.build());
}

function neighbourhood(track: Circuit, batch: Batch, host: GameHost, land: Land) {
  const night = track.index === 2;
  for (const [x,z,w,d,height,color] of host.skyline) {
    const dx = x-land.x0, dz = z-land.z0;
    if (Math.abs(dx)>545 || Math.abs(dz-112)>480 || land.nearest(dx,dz).d < 23+Math.max(w,d)*.6) continue;
    const base = host.terrain(x,z)-land.deck;
    batch.shape("box",night ? "#403d68" : color,[dx,base+height*.5-2,dz],[w,height+4,d]);
    batch.shape("box",night ? "#9e72b6" : "#c2ccde",[dx,base+height,dz],[w+1,.86,d+1]);
    batch.mark = 11;
    batch.shape("box","#4d8096",[dx,base+height*.5,dz],[w+.2,height*.86,d*.86]);
    batch.shape("box","#4d8096",[dx,base+height*.5,dz],[w*.86,height*.86,d+.2]);
    batch.mark = 0;
  }
}

function backdrop(track: Circuit, batch: Batch, land: Land, rand: () => number, host?: GameHost) {
  const { index } = track, night = index === 2;
  if (host) neighbourhood(track,batch,host,land);
  const palette = [["#3f7f5c","#4f8f6a","#6c9c86","#8aa9ad"],["#7a6a3a","#96683f","#8c6257","#9a8894"]][index] ?? [];
  if (!host || index) for (let i=0; i<26; i++) {
    const a = i*tau/26+rand()*.12, far = host ? 520 : 560+rand()*120;
    const x = Math.cos(a)*far, z = 112+Math.sin(a)*far*.86;
    if (host && !night && host.terrain(land.x0+x,land.z0+z)<20) continue;
    if (night) {
      for (let k=0; k<4; k++) tower(batch,x+(rand()-.5)*110,z+(rand()-.5)*110,land.water+2,30+rand()**2*120,true,rand);
      batch.shape("box","#2b3154",[x,land.water,z],[170,4,170],a);
    } else mountain(batch,x,z,land.water-4,(index ? 150 : 90)+rand()*(index ? 120 : 90),palette,index ? .56 : .82,rand);
  }
  if (night && !host) {
    const spots: [number,number][] = [];
    for (let k=0; k<900 && spots.length<34; k++) {
      const x = -330+rand()*680, z = -120+rand()*480, { d } = land.nearest(x,z);
      if (d<31 || land.height(x,z)<land.water+1 || spots.some(([a,b]) => Math.hypot(a-x,b-z)<27)) continue;
      spots.push([x,z]);
      tower(batch,x,z,land.height(x,z),13+rand()*(d>60 ? 62 : 30),true,rand);
    }
  }
  if (!index && !host) for (const [x,z,s] of [[70,58,24],[-112,86,20],[128,96,22]]) {
    // Harbour houses and a lighthouse give the infield somewhere to look.
    const y = land.height(x,z);
    if (land.nearest(x,z).d < 30) continue;
    batch.shape("round",ivory,[x,y+s*.45,z],[s*.24,s*.9,s*.24]);
    for (const h of [.22,.58]) batch.shape("round",red,[x,y+s*h,z],[s*.252,s*.16,s*.252]);
    batch.shape("round",ink,[x,y+s*.92,z],[s*.32,s*.03,s*.32]);
    batch.mark = 170;
    batch.shape("round","#ffe9a8",[x,y+s*1,z],[s*.15,s*.14,s*.15]);
    batch.mark = 0;
    batch.shape("cone",red,[x,y+s*1.12,z],[s*.24,s*.12,s*.24]);
    break;
  }
}

function furniture(track: Circuit, batch: Batch, lamps: Point[]) {
  const { index, samples } = track, night = index === 2;
  for (let i=0; i<samples.length; i+=string) {
    const p = samples[i], edge = (side: number, y: number) => position(p,side,y);
    if (!night) {
      const a = track.sample(i*track.step-4), flag = i%32 ? red : index ? "#e07a1f" : "#008cba";
      for (const side of [-11.25,11.25]) {
        batch.shape("box",ink,edge(side,4),[.22,8,.22]);
        for (const [bottom,top,fabric] of [[6,7,flag],[7,7.4,ivory],[7.4,8,flag]] as const)
          batch.quad(fabric,edge(side,top),edge(side,bottom),position(a,side,bottom-.45),position(a,side,top-.45));
      }
      continue;
    }
    const drop = (u: number) => 8.6-2.1*(1-u*u);
    for (const side of [-1,1]) {
      batch.shape("box",ink,edge(side*11.3,4.3),[.26,8.9,.26]);
      batch.beam(ink,edge(side*11.3,3.1),edge(side*12.2,-.6),.12);
    }
    for (let k=0; k<9; k++) {
      const u = -1+k*2/9, v = u+2/9;
      batch.beam("#23294a",edge(u*11.3,drop(u)),edge(v*11.3,drop(v)),.05);
      if (!k) continue;
      const color = lanterns[(k+i/string)%5], y = drop(u)-.62;
      batch.mark = 235;
      batch.shape("ball",color,edge(u*11.3,y),[.86,.98,.86]);
      batch.mark = 0;
      batch.shape("box",ink,edge(u*11.3,y+.52),[.3,.1,.3]);
      batch.shape("box",ink,edge(u*11.3,y-.52),[.3,.1,.3]);
    }
    lamps.push(edge(0,5.6));
  }
}

function forest(track: Circuit, land: Land, leaves: ShaderMaterial, shade: ShaderMaterial, small: boolean, rand: () => number, seats: Seat[][]) {
  const { index, samples, step } = track, cells = new Map<string, { kind: number; fine: boolean; trees: number[][] }>();
  const clear = seats.map(s => s[Math.floor(s.length/2)]?.at).filter(Boolean);
  const kinds = [[4,4,0],[1,1,4],[0,0,4]][index];
  const add = (x: number, z: number, near: number) => {
    const y = land.height(x,z);
    if (y < land.water+1.6 || clear.some(p => (p[0]-x)**2+(p[2]-z)**2<36**2)) return;
    const kind = kinds[Math.floor(rand()*3)], fine = !small && near<30, key = [Math.floor(x/150),Math.floor(z/150),kind,fine].join();
    let cell = cells.get(key);
    if (!cell) cells.set(key,cell = { kind, fine, trees: [] });
    cell.trees.push([x,y-.25,z,(kind === 4 ? .85 : .95)+rand()*(near>40 ? 1.2 : .6)]);
  };
  for (let i=0; i<samples.length; i+=small ? 6 : 4) for (const side of [-1,1]) {
    if (rand()<(index === 2 ? .72 : .3) || !index && Math.min(i,samples.length-i)*step<118) continue;
    const [x,,z] = position(samples[i],side*(15.2+rand()*7));
    const { d } = land.nearest(x,z);
    if (d>14.4) add(x,z,d);
  }
  const wanted = (small ? 260 : 820)*(index === 2 ? .12 : 1);
  for (let k=0, n=0; k<wanted*6 && n<wanted; k++) {
    const x = -400+rand()*800, z = -230+rand()*690;
    if (Math.sin(x*.031+2)*Math.cos(z*.036)+Math.sin(x*.011-z*.017)*.7+rand()*.9 < .35) continue;
    const { d } = land.nearest(x,z);
    if (d>21 && d<230) { add(x,z,d); n++; }
  }
  const plants = new Map<string,ReturnType<typeof plant>>(), matrix = new Matrix4(), size = new Vector3();
  const groups = [...cells.values()].map(({ kind, fine, trees }) => {
    const key = kind+"/"+fine;
    if (!plants.has(key)) plants.set(key,plant(kind,fine));
    const mesh = new InstancedMesh(plants.get(key)!,leaves,trees.length) as InstancedMesh & Caster;
    trees.forEach(([x,y,z,s],i) => {
      matrix.makeRotationY(x*7.3+z*3.1).scale(size.set(s*.01,s*.01*(.92+(x*13&15)/90),s*.01)).setPosition(x,y,z);
      mesh.setMatrixAt(i,matrix);
    });
    mesh.computeBoundingSphere();
    mesh.shade = shade;
    mesh.layers.enable(STILL);
    mesh.layers.enable(MIRROR);
    return mesh;
  });
  return groups;
}

export function makeScenery(scene: Scene, track: Circuit, line: Race["line"], light: Light & Mirrored, plane: IUniform<number>, small: boolean, host?: GameHost) {
  let seed = 131 + track.index;
  const rand = () => ((seed = seed * 16807 % 2147483647) / 2147483647);
  const fine = !small, batch = new Batch(), land = landform(track,host), lamps: Point[] = [], seats: Seat[][] = [];
  const paint = paintMaterial(light,{},fine), shade = castMaterial(light), textures: Texture[] = [];
  const reach = { value: small ? 260 : 430 };
  const crown = { ...light, reach, leaf: { value: new Vector2(1,430) } }, crowd = { ...light, reach: { value: small ? 110 : 190 }, leaf: { value: new Vector2(.5,0) } };
  const leaves = paintMaterial(crown,{ SWAY: 1, RAMP: "70." },fine), leafShade = castMaterial(crown,{ SWAY: 1, RAMP: "70." });
  const cloth = paintMaterial(crowd,{ SWAY: 1, GRASS: 1, RAMP: "30." },fine);
  roadway(track,batch,line);
  stands(track,batch,seats,line,land);
  furniture(track,batch,lamps);
  backdrop(track,batch,land,rand,host);
  if (!track.index) bridge(track,batch,land.water-7);
  const { plate, map } = gantry(track,batch,light,fine), signs = hoardings(track,light,fine);
  textures.push(map,signs.map);
  const still: Caster[] = [...batch.sectors(paint,shade),...forest(track,land,leaves,leafShade,small,rand,seats)];
  const parts: Object3D[] = [...still,plate,signs.boards,
    asphalt(track,line,surfaceMaterial(light,plane,true,fine)),terrain(track,land,surfaceMaterial(light,plane,false,fine),small)];
  const wheel = track.index === 2 ? ferris(paint) : undefined;
  if (wheel) parts.push(wheel);
  if (seats.length) {
    const body = fan(), matrix = new Matrix4(), tint = new Color();
    const shirts = ["#ef4a3c","#ffd042","#fff4dd","#2d9cdb","#ff8a3a","#3bbf8f","#8f6be8","#f7a4c0"];
    for (const crowd of seats) {
      const people = new InstancedMesh(body,cloth,crowd.length);
      crowd.forEach(({ at, yaw },i) => {
        matrix.makeRotationY(yaw).scale(new Vector3(.0125,.0125*(.9+rand()*.25),.0125)).setPosition(...at);
        people.setMatrixAt(i,matrix);
        people.setColorAt(i,tint.set(shirts[Math.floor(rand()*shirts.length)]));
      });
      people.computeBoundingSphere();
      parts.push(people);
    }
  }
  scene.add(...parts);
  return { still, lamps, wheel, water: land.water, textures };
}

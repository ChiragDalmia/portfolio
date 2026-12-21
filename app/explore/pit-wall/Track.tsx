import { useEffect, useEffectEvent, useRef } from "react";
import { clamp, drivers, type Circuit } from "../circuit";
import { pitExit, rounds, type Timing } from "./strategy";

const width = 360, height = 220;
const ink = "#0a1734", paper = "#fff9dd";
const tau = Math.PI * 2;
type Brush = CanvasRenderingContext2D;

function rect(ctx: Brush, color: string, x: number, y: number, w: number, h: number) {
  ctx.fillStyle = color;
  ctx.fillRect(x,y,w,h);
}

// Paint the miniature once per circuit. The animation only moves the field and rain.
function landscape(ctx: Brush, track: Circuit, scale: number) {
  const road = new Path2D(track.path);
  const autumn = track.index === 1, city = track.index === 2;
  const water = city ? "#24306c" : "#167c9c";
  const green = city ? "#39528a" : autumn ? "#c06b44" : "#78b875";
  let seed = track.index + 76;
  function random() {
    seed = seed * 16807 % 2147483647;
    return seed / 2147483647;
  }
  function stroke(color: string, size: number) {
    ctx.lineWidth = size;
    ctx.strokeStyle = color;
    ctx.stroke(road);
  }

  ctx.lineJoin = "round";
  const sea = ctx.createLinearGradient(0,0,0,height);
  sea.addColorStop(0,autumn ? "#733f57" : city ? "#30337c" : "#106687");
  sea.addColorStop(1,autumn ? "#b74e42" : city ? "#141f48" : "#29abc0");
  ctx.fillStyle = sea;
  ctx.fillRect(0,0,width,height);
  for (let i=0; i<425; i++) {
    const x = random()*width, y = random()*height;
    rect(ctx,i%2 ? "#fff4bb35" : "#06204733",x,y,3 + random()*13,1);
  }
  if (autumn) {
    for (let i=0; i<44; i++) {
      const x = random()*width, y = random()*height, r = 9 + random()*23;
      ctx.fillStyle = "#793f5a";
      ctx.beginPath(); ctx.moveTo(x-r,y); ctx.lineTo(x,y-r); ctx.lineTo(x+r,y); ctx.fill();
      ctx.fillStyle = "#b85a54";
      ctx.beginPath(); ctx.moveTo(x-r,y); ctx.lineTo(x,y-r); ctx.lineTo(x+3,y); ctx.fill();
      ctx.fillStyle = "#ffd7a5";
      ctx.beginPath(); ctx.moveTo(x-4,y-r+4); ctx.lineTo(x,y-r); ctx.lineTo(x+4,y-r+4); ctx.fill();
    }
  }
  stroke(autumn ? "#66334f" : "#adf6ef38",56);
  stroke(autumn ? "#66334f" : "#adf6ef78",46);
  stroke(ink,39);
  stroke(city ? "#bb75c5" : "#ffd68b",36);
  stroke(green,31);
  ctx.fillStyle = green;
  ctx.fill(road);
  ctx.lineWidth = 26;
  ctx.save();
  ctx.clip(road);
  for (let i=0; i<23; i++) {
    ctx.fillStyle = city ? "#1a204340" : "#12494924";
    ctx.beginPath(); ctx.arc(random()*width,random()*height,random()*25,0,tau); ctx.fill();
  }
  ctx.restore();
  for (let i=0; i<500; i++) {
    const x = random()*width, y = random()*height;
    if (!ctx.isPointInPath(road,x*scale,y*scale) || ctx.isPointInStroke(road,x*scale,y*scale)) continue;
    if (city) {
      const h = 4 + random()*9;
      rect(ctx,"#20224c",x-3,y-2,9,h);
      rect(ctx,"#6862ac",x-3,y-3,7,5);
      rect(ctx,"#a395e3",x-3,y-3,7,1);
      for (let n=3; n<h-3; n+=2) rect(ctx,i%2 ? "#67e5fa" : "#ffcf73",x-2,y+n,5,.8);
    } else {
      const r = 2 + random()*3;
      ctx.fillStyle = "#201c414d";
      ctx.beginPath(); ctx.ellipse(x+2,y+2,r+1,r*.6,0,0,tau); ctx.fill();
      ctx.beginPath(); ctx.moveTo(x-r,y); ctx.lineTo(x,y-r*2); ctx.lineTo(x+r,y);
      ctx.fillStyle = autumn ? (i%2 ? "#ed632f" : "#ffca3a") : (i%2 ? "#025a54" : "#29865c");
      ctx.fill();
      ctx.fillStyle = "#21153a44";
      ctx.beginPath(); ctx.moveTo(x,y); ctx.lineTo(x,y-r*2); ctx.lineTo(x+r,y); ctx.fill();
    }
  }
  const [x,y] = track.map(0);
  if (!track.index) {
    ctx.beginPath();
    ctx.moveTo(x+9,0); ctx.lineTo(x+61,0); ctx.lineTo(x+61,y+16);
    ctx.bezierCurveTo(x+63,y+52,x-8,y+79,x+9,y+16); ctx.closePath();
    ctx.strokeStyle = "#ffdc89"; ctx.lineWidth = 4; ctx.stroke();
    ctx.fillStyle = water; ctx.fill();
    for (let i=0; i<15; i++) rect(ctx,"#8fe2ee",x+10+random()*36,y+random()*36,8,.8);
    for (const side of [-1,1]) rect(ctx,"#f04830",x+5,y+side*8-1,60,2);
  }
  const lane = new Path2D();
  for (let n=0; n<=36; n++) {
    const { x, y } = point(track, pitExit*n/36, pitOffset(n/36));
    if (!n) lane.moveTo(x,y);
    else lane.lineTo(x,y);
  }
  ctx.strokeStyle = ink; ctx.lineWidth = 10; ctx.stroke(lane);
  ctx.strokeStyle = "#8291a1"; ctx.lineWidth = 7.4; ctx.stroke(lane);
  ctx.setLineDash([2,2]); ctx.strokeStyle = paper; ctx.lineWidth = .6; ctx.stroke(lane); ctx.setLineDash([]);
  const box = point(track,pitExit/2,16);
  rect(ctx,ink,box.x-11,box.y+4,22,6);
  for (let i=0;i<5;i++) rect(ctx,i%2 ? "#fb7053" : paper,box.x-10+4*i,box.y+4,3.5,4);
  stroke(ink,17);
  stroke(paper,13);
  ctx.setLineDash([4,4]);
  stroke(city ? "#13beef" : "#ff5742",13);
  ctx.setLineDash([]);
  stroke("#28354f",10.5);
  ctx.setLineDash([4,6]); stroke("#f5eabc80",.65); ctx.setLineDash([]);
  if (!track.index) {
    for (const dx of [9,60]) for (const side of [-1,1]) {
      rect(ctx,ink,x+dx-2,y+side*8-3,5,6);
      rect(ctx,"#ff6744",x+dx-1,y+side*8-2,3,4);
    }
  }
  rect(ctx,ink,x-23,y-17,44,9);
  for (let n=0; n<6; n++) rect(ctx,n%2 ? "#c4d4e4" : "#fff8da",x-22+7*n,y-16,6,4);
  for (let i=0; i<2; i++) for (let j=0; j<7; j++) {
    rect(ctx,(i+j)%2 ? paper : ink,x+i*1.5,y-5+j*1.5,1.5,1.5);
  }
}

// What moves around the race: boats on the bay, leaves over the pass and
// lit windows in the harbour, then cloud shadows over everything.
function ambience(ctx: Brush, track: Circuit, time: number, water: number) {
  if (!track.index) {
    const [x,y] = track.map(0);
    for (const [i,[bx,by]] of [[x+24,y+37],[139,182],[277,17],[316,199]].entries()) {
      const sx = bx+Math.sin(time*.23+i*2)*(i ? 7 : 3), sy = by+Math.sin(time*1.1+i)*.7;
      rect(ctx,"#145075",sx-9,sy,18,2);
      rect(ctx,paper,sx-7,sy-2,14,2);
      ctx.fillStyle = "#ffe197";
      ctx.beginPath(); ctx.moveTo(sx-6,sy-4); ctx.lineTo(sx,sy-15); ctx.lineTo(sx,sy-4); ctx.fill();
      ctx.fillStyle = "#fc7647";
      ctx.beginPath(); ctx.moveTo(sx+1,sy-13); ctx.lineTo(sx+6,sy-4); ctx.lineTo(sx+1,sy-4); ctx.fill();
    }
  } else for (let i=0; i<(track.index === 1 ? 26 : 18); i++) {
    const x = (i*61.7+time*(track.index === 1 ? 9+i%5 : 0))%width, y = (i*37.3+(track.index === 1 ? time*6+Math.sin(time+i)*5 : 0))%height;
    if (track.index === 1) rect(ctx,["#ffca3a","#ed632f","#ffe2a0"][i%3],x,y,2,1.3);
    else if (Math.sin(time*1.3+i*2.1)>.2) rect(ctx,i%2 ? "#ffd98a" : "#7ff0ff",x,y,1.4,1.4);
  }
  if (water<21) for (let i=0; i<3; i++) {
    const x = (i*150+time*5)%(width+120)-60, y = 40+i*62;
    ctx.fillStyle = "#061a3a17";
    for (const [dx,dy,r] of [[0,0,22],[21,5,17],[-20,6,15]]) { ctx.beginPath(); ctx.ellipse(x+dx,y+dy,r,r*.55,0,0,tau); ctx.fill(); }
  }
}

const pitOffset = (u: number) => 16*Math.min(1,u*4,(1-u)*4);

function point(track: Circuit, fraction: number, lane: number) {
  const s = track.length*fraction;
  const p = track.sample(s), [x,y] = track.map(s);
  return { x:x-lane*p.dz, y:y+lane*p.dx, angle:Math.atan2(p.dz,p.dx) };
}

function tag(ctx: Brush,x: number,y: number,text: string,preview = false) {
  const above = y > 31;
  const top = above ? y-27 : y+11;
  const left = clamp(x - 15,1,width-31);
  ctx.fillStyle = preview ? "#ffdc65" : ink;
  ctx.beginPath(); ctx.roundRect(left,top,30,16,3); ctx.fill();
  ctx.fillStyle = preview ? ink : "white";
  ctx.textAlign = "center";
  ctx.font = "bold 10px Arial, sans-serif";
  ctx.fillText(text,left+15,top+11.5);
}

function car(ctx: Brush, track: Circuit, id: number, fraction: number, lane: number, pitting: boolean) {
  const { x,y,angle } = point(track,fraction,lane);
  ctx.save();
  ctx.translate(x,y);
  ctx.rotate(angle);
  if (!id) {
    ctx.strokeStyle = paper;
    ctx.fillStyle = "#091323aa";
    ctx.lineWidth = 1.6;
    ctx.beginPath(); ctx.arc(0,0,9,0,tau); ctx.fill(); ctx.stroke();
  }
  const color = drivers[id].color;
  rect(ctx,ink,-5,-3.5,9.5,7);
  rect(ctx,color,-5.5,-3,2,6);
  rect(ctx,color,-3.5,-2,6,4);
  rect(ctx,color,2,-1,3,2);
  rect(ctx,color,4,-2.5,1.5,5);
  rect(ctx,ink,-1,-1,2,2);
  rect(ctx,paper,-2,-1,1,2);
  ctx.restore();
  if (!id) tag(ctx,x,y,pitting ? "PIT" : "YOU");
}

export type Phase = "racing" | "pit" | "service" | "exit" | "warming";
type Props = {
  track: Circuit;
  water: number;
  field: Timing[];
  target?: Timing[];
  preview?: number;
  replay: boolean;
  moving: boolean;
  onFinish: () => void;
  onSplit: (rank: number, phase: Phase, running: Running[]) => void;
};
export type Running = { id: number; gap: number; pit: boolean };

// Map gaps to track distance. Compress only large gaps so lapped cars don't
// jump in front of the leader. Every stop reaches the same timed exit line.
function phases(field: Timing[], next: Timing[], base: number) {
  const start = Math.min(...field.map(c=>c.total)), end = Math.min(...next.map(c=>c.total));
  const span = Math.max(end-start,(Math.max(...next.map(c=>c.exitTime))-start)/.68);
  const lag = (gap: number) => gap/(base+gap);
  return next.map((c,i) => ({
    from: -lag(field[i].total-start), to: 1-lag(c.total-end),
    entry: (field[i].total-start)/span, exit: (c.exitTime-start)/span,
    stop: c.pitLoss>0, lane: (i%2 ? 1 : -1)*2,
  }));
}

export default function Track({ track,water,field,target,preview,replay,moving,onFinish,onSplit }: Props) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const map = useRef<HTMLCanvasElement | null>(null);
  const finish = useEffectEvent(onFinish), split = useEffectEvent(onSplit);
  const playhead = useRef({ field,elapsed:0 });

  useEffect(() => {
    const layer = document.createElement("canvas");
    const scale = clamp(Math.ceil((canvas.current!.clientWidth || width)*devicePixelRatio/width),2,4);
    layer.width = canvas.current!.width = width*scale;
    layer.height = canvas.current!.height = height*scale;
    const ctx = layer.getContext("2d");
    if (!ctx) return;
    ctx.scale(scale,scale);
    landscape(ctx,track,scale);
    map.current = layer;
    return () => { map.current = null; };
  }, [track]);

  useEffect(() => {
    const ctx = canvas.current?.getContext("2d"), layer = map.current;
    const motion = matchMedia("(prefers-reduced-motion: reduce)");
    if (playhead.current.field !== field) playhead.current = { field,elapsed:0 };
    if (!target) playhead.current.elapsed = 0;
    const cars = phases(field,target ?? field,rounds[track.index].base);
    const positions = cars.map(()=>0);
    let frame = 0, last = 0, told = -1, prevOrder = "", prevPhase = "";
    function draw(now: number) {
      if (!ctx || !layer) { if (target && moving) finish(); return; }
      if (last && !document.hidden) playhead.current.elapsed += Math.min(80,now-last);
      last = now;
      const t = !target ? 0 : moving && motion.matches ? 1 : Math.min(1,playhead.current.elapsed/(replay ? 2400 : 4600));
      const scale = layer.width/width;
      ctx.setTransform(scale,0,0,scale,0,0);
      ctx.drawImage(layer,0,0,width,height);
      ambience(ctx,track,motion.matches ? 0 : now/1000,water);
      if (water > 20) {
        rect(ctx,"#07143d55",0,0,width,height);
        ctx.fillStyle = "#c4eaff85";
        for (let i=0; i<water*1.9; i++) {
          const x = (i*43.2 + (1-t)*86) % width, y = (i*17.7+t*height*2) % height;
          ctx.fillRect(x,y,.65,4);
        }
      }

      let phase: Phase = "racing";
      const stopped = cars.map(a => a.stop && t>=a.entry && t<a.exit);
      for (let i=cars.length-1; i>=0; i--) {
        const a = cars[i];
        let s = a.from, lane = a.lane;
        const pit = a.stop && t>=a.entry && t<a.exit;
        if (t>0 && t<a.entry) s = a.from*(1-t/a.entry);
        else if (t>0 && t<a.exit) {
          const u = (t-a.entry)/(a.exit-a.entry);
          const run = pit ? clamp(u*1.5,0,.5) + clamp((u-2/3)*1.5,0,.5) : u;
          s = run*pitExit;
          if (pit) {
            lane = pitOffset(run);
            if (!i) phase = run===.5 ? "service" : "pit";
          }
        } else if (t>0) {
          s = pitExit + (a.to-pitExit)*(t-a.exit)/(1-a.exit);
          if (!i && a.stop && t<a.exit+.38) phase = t<a.exit+.18 ? "exit" : "warming";
        }
        positions[i] = s;
        if (t>0 && t<1 && !pit) for (let k=1; k<9; k++) {
          const p = point(track,s-k*.0032,lane);
          ctx.fillStyle = (water>20 ? "#dff2ff" : drivers[i].color)+(48-k*5).toString(16).padStart(2,"0");
          ctx.beginPath(); ctx.arc(p.x,p.y,(water>20 ? 1.3+k*.34 : 2.1-k*.14),0,tau); ctx.fill();
        }
        if (pit && lane>14) for (let k=0; k<3; k++) {
          const p = point(track,s,lane+3), u = (now/420+k/3)%1;
          ctx.fillStyle = "#ffffff"+Math.round((1-u)*110).toString(16).padStart(2,"0");
          ctx.beginPath(); ctx.arc(p.x+(k-1)*4,p.y-u*9,1.5+u*3,0,tau); ctx.fill();
        }
        car(ctx,track,i,s,lane,pit);
      }
      if (preview) {
        const {x,y} = point(track,pitExit,0);
        ctx.lineWidth = 2; ctx.strokeStyle = "#ffdc65"; ctx.setLineDash([3,2]);
        ctx.beginPath(); ctx.arc(x,y,9,0,tau); ctx.stroke(); ctx.setLineDash([]);
        tag(ctx,x,y,`P${preview}`,true);
      }
      if (!target || !moving) return;
      if (t === 1) { finish(); return; }
      const running = positions.map((_,i)=>i).sort((a,b)=>positions[b]-positions[a]);
      const order = running.join(""), beat = Math.floor(t*18);
      if (order!==prevOrder || phase!==prevPhase || beat!==told) {
        prevPhase = phase; prevOrder = order; told = beat;
        const base = rounds[track.index].base;
        split(1+running.indexOf(0),phase,running.map(id=>({ id,gap:(positions[running[0]]-positions[id])*base,pit:stopped[id] })));
      }
      frame = requestAnimationFrame(draw);
    }
    frame = requestAnimationFrame(draw);
    return () => cancelAnimationFrame(frame);
  }, [track,water,field,target,preview,replay,moving]);

  return <canvas ref={canvas} role="img" aria-label={`Live circuit at ${track.name}. Your car is red.${preview ? " Projected pit exit P"+preview+"." : ""}`} />;
}

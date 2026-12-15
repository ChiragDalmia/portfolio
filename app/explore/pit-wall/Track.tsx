import { useEffect, useEffectEvent, useRef } from "react";
import { drivers, type Circuit } from "../circuit";
import { ranking, rounds, type Timing } from "./strategy";

const scale = 3, width = 360, height = 220;
const ink = "#0a1734", paper = "#fff9dd";
const tau = Math.PI * 2;
type Brush = CanvasRenderingContext2D;

function rect(ctx: Brush, color: string, x: number, y: number, w: number, h: number) {
  ctx.fillStyle = color;
  ctx.fillRect(x,y,w,h);
}

// Paint the miniature once per circuit. The animation only moves the field and rain.
function landscape(ctx: Brush, track: Circuit) {
  const road = new Path2D(track.path);
  const autumn = track.index === 1, city = track.index === 2;
  const water = city ? "#24306c" : "#267eaf";
  const green = city ? "#39528a" : autumn ? "#c06b44" : "#70b36c";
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
  rect(ctx,autumn ? "#974e57" : water,0,0,width,height);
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
  stroke(autumn ? "#66334f" : "#adf6ef88",44);
  stroke(ink,39);
  stroke(city ? "#bb75c5" : "#ffd68b",36);
  stroke(green,31);
  ctx.fillStyle = green;
  ctx.fill(road);
  ctx.lineWidth = 14;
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
    for (const [sx,sy] of [[x+24,y+37],[139,182],[277,17],[316,199]]) {
      rect(ctx,"#145075",sx-9,sy,18,2);
      rect(ctx,paper,sx-7,sy-2,14,2);
      ctx.fillStyle = "#ffe197";
      ctx.beginPath(); ctx.moveTo(sx-6,sy-4); ctx.lineTo(sx,sy-15); ctx.lineTo(sx,sy-4); ctx.fill();
      ctx.fillStyle = "#fc7647";
      ctx.beginPath(); ctx.moveTo(sx+1,sy-13); ctx.lineTo(sx+6,sy-4); ctx.lineTo(sx+1,sy-4); ctx.fill();
    }
    for (const side of [-1,1]) rect(ctx,"#f04830",x+5,y+side*8-1,60,2);
  }
  stroke(ink,16);
  stroke(paper,13);
  ctx.setLineDash([4,4]);
  stroke(city ? "#13beef" : "#ff5742",13);
  ctx.setLineDash([]);
  stroke("#364063",9.5);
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

function car(ctx: Brush, track: Circuit, id: number, fraction: number, lane: number, pitting: boolean) {
  const s = track.length*fraction;
  const p = track.sample(s), [mx,my] = track.map(s);
  const x = mx - lane*p.dz, y = my + lane*p.dx;
  ctx.save();
  ctx.translate(x,y);
  ctx.rotate(Math.atan2(p.dz,p.dx));
  if (!id) {
    ctx.strokeStyle = paper;
    ctx.lineWidth = 1.4;
    ctx.beginPath(); ctx.arc(0,0,8,0,tau); ctx.stroke();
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
  if (id) return;
  const top = y < 29 ? y + 11 : y - 24;
  rect(ctx,ink,x-13,top,26,13);
  rect(ctx,"#f74338",x-12,top+1,24,11);
  ctx.textAlign = "center";
  ctx.fillStyle = "white";
  ctx.font = "bold 9px sans-serif";
  ctx.fillText(pitting ? "PIT" : "YOU",x,top+10);
}

type Props = {
  track: Circuit;
  water: number;
  field: Timing[];
  target?: Timing[];
  replay: boolean;
  moving: boolean;
  onFinish: () => void;
};

export default function Track({ track, water, field, target, replay, moving, onFinish }: Props) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const map = useRef<HTMLCanvasElement | null>(null);
  const finish = useEffectEvent(onFinish);
  const playhead = useRef({ field, elapsed: 0 });

  useEffect(() => {
    const layer = document.createElement("canvas");
    layer.width = width * scale;
    layer.height = height * scale;
    const ctx = layer.getContext("2d");
    if (!ctx) return;
    ctx.scale(scale,scale);
    landscape(ctx,track);
    map.current = layer;
    return () => { map.current = null; };
  }, [track]);

  useEffect(() => {
    const ctx = canvas.current?.getContext("2d"), layer = map.current;
    const motion = matchMedia("(prefers-reduced-motion: reduce)");
    if (playhead.current.field !== field) playhead.current = { field, elapsed: 0 };
    let frame = 0, last = 0;

    function positions(cars: Timing[]) {
      const sorted = ranking(cars);
      return cars.map(c => ({
        lag: (c.total-sorted[0].total)/rounds[track.index].base + sorted.indexOf(c)*.008,
        side: sorted.indexOf(c)%2 ? 2 : -2,
      }));
    }
    const start = positions(field), end = target ? positions(target) : start;
    function draw(now: number) {
      if (!ctx || !layer) {
        if (target && moving) finish();
        return;
      }
      if (last && !document.hidden) playhead.current.elapsed += Math.min(60,now-last);
      last = now;
      const t = !target ? 0 : moving && motion.matches ? 1 : Math.min(1,playhead.current.elapsed/(replay ? 1750 : 2650));
      ctx.setTransform(scale,0,0,scale,0,0);
      ctx.drawImage(layer,0,0,width,height);
      if (water > 20) {
        rect(ctx,"#0a1b5255",0,0,width,height);
        ctx.fillStyle = "#c4eaff8c";
        for (let i=0; i<water*1.6; i++) {
          const x = (i*43.2 + (1-t)*86) % width;
          const y = (i*17.7 + t*height*2) % height;
          ctx.fillRect(x,y,.7,4);
        }
      }
      for (let i=field.length-1; i>=0; i--) {
        const a = start[i], b = end[i];
        const stop = target && target[i].stops > field[i].stops;
        const delay = stop ? rounds[track.index].pit / target[i].last : 0;
        const progress = Math.max(0,(t-delay)/(1-delay));
        const lane = a.side + (b.side-a.side)*progress;
        car(ctx,track,i,progress*(1+a.lag-b.lag)-a.lag,lane,t<delay);
      }
      if (!target || !moving) return;
      if (t === 1) finish();
      else frame = requestAnimationFrame(draw);
    }
    frame = requestAnimationFrame(draw);
    return () => cancelAnimationFrame(frame);
  }, [track,water,field,target,replay,moving]);

  return <canvas ref={canvas} width={width*scale} height={height*scale} role="img"
    aria-label={`Overhead view of ${track.name}. Your car is red.`} />;
}

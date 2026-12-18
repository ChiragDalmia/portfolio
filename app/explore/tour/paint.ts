import { clamp, type Box, type Play } from "./play";

export type Brush = CanvasRenderingContext2D;
export type Ink = string | CanvasGradient;
export type View = { w:number; h:number; pixel:number; small:boolean; reduced:boolean;layers?:number };
export type Scene = {
  draw: (c:Brush, state:Play)=>void;
  // Object bounds double as camera destinations and input targets.
  source?: Box;
  target?: Box;
};
export type Build = (view:View,photo?:HTMLCanvasElement) => Scene;
export const tau = Math.PI*2;

export function seed(n: number) {
  return () => (n = n*16807%2147483647)/2147483647;
}

export function rect(c:Brush, ink:Ink, x:number,y:number,w:number,h:number,r=0) {
  c.fillStyle = ink;
  if (!r) { c.fillRect(x,y,w,h); return; }
  c.beginPath(); c.roundRect(x,y,w,h,r); c.fill();
}

export function oval(c:Brush, ink:Ink, x:number,y:number,w:number,h=w) {
  c.fillStyle = ink;
  c.beginPath(); c.ellipse(x,y,w,h,0,0,tau); c.fill();
}

export function shape(c:Brush,ink:Ink,points:number[]) {
  c.fillStyle = ink;
  c.beginPath();
  for (let i=0;i<points.length;i+=2) c.lineTo(points[i],points[i+1]);
  c.closePath(); c.fill();
}

export function line(c:Brush,ink:Ink,width:number,points:number[]) {
  c.strokeStyle = ink; c.lineWidth = width;
  c.beginPath();
  for (let i=0;i<points.length;i+=2) c.lineTo(points[i],points[i+1]);
  c.stroke();
}

export function path(c:Brush, ink:Ink, d:string, stroke=0) {
  const p = new Path2D(d);
  if (stroke) { c.lineWidth = stroke; c.strokeStyle = ink; c.stroke(p); }
  else { c.fillStyle = ink; c.fill(p); }
}

export function grad(c:Brush,y:number,end:number,...stops:string[]) {
  const g = c.createLinearGradient(0,y,0,end);
  stops.forEach((color,i)=>g.addColorStop(i/(stops.length-1),color));
  return g;
}

export function glow(c:Brush,x:number,y:number,r:number,color:string,stretch=1) {
  c.save();
  c.translate(x,y);
  c.scale(1,stretch);
  const g = c.createRadialGradient(0,0,0,0,0,r);
  g.addColorStop(0,color); g.addColorStop(1,color.slice(0,7)+"00");
  rect(c,g,-r,-r,r*2,r*2);
  c.restore();
}

export function type(c:Brush,text:string,x:number,y:number,px:number,color:string,align:CanvasTextAlign="left",weight=700) {
  c.textAlign = align;
  c.textBaseline = "middle";
  c.fillStyle = color;
  c.font = weight+" "+px+"px Arial, sans-serif";
  c.fillText(text,x,y);
}

// Only the visible world is attached to the page. Repaint expensive
// scenery once on resize or a quality change, then composite at native scale.
export function layer(width:number,height:number,pixel:number,paint:(c:Brush)=>void) {
  const bitmap = document.createElement("canvas");
  bitmap.width = Math.ceil(width*pixel);
  bitmap.height = Math.ceil(height*pixel);
  const c = bitmap.getContext("2d")!;
  c.scale(pixel,pixel);
  paint(c);
  return bitmap;
}

export function cover(c:Brush,bitmap:HTMLCanvasElement,{ x,y,w,h }:Box) {
  const zoom = Math.max(w/bitmap.width,h/bitmap.height);
  const sw = w/zoom, sh = h/zoom;
  c.drawImage(bitmap,(bitmap.width-sw)/2,(bitmap.height-sh)/2,sw,sh,x,y,w,h);
}

export function motes(c:Brush,v:View,t:number,color:string,density:number,fall:number) {
  const {w,h,small} = v;
  for (let i=1;i<=(small?density*.5:density);i++) {
    const depth = .3 + (i*37%100)/100;
    const x = ((i*113.38+w*2+t*depth*18 + 14*Math.sin(t*.8+i))%(w+12))-6;
    const y = ((i*629.2 + t*depth*fall)%(h+12))-6;
    const r = depth*depth*1.9;
    c.globalAlpha = clamp(.64+.22*Math.cos(i+t));
    oval(c,color,x,y,r);
  }
  c.globalAlpha = 1;
}

export function burst(c:Brush,x:number,y:number,t:number,color:string) {
  if (t>=1 || t<0) return;
  c.save();
  c.globalAlpha = 1-t;
  c.lineCap = "round";
  for (let i=0;i<24;i++) {
    const a = i*2.39996, r = 22+(1-(1-t)**3)*(48+(i*13%73));
    const dx = Math.cos(a), dy = Math.sin(a);
    line(c,i%3 ? color : "#fffef4",3*(1-t),[x+dx*r,y+dy*r+28*t*t,x+dx*(r+11),y+dy*(r+11)+28*t*t]);
  }
  c.restore();
}

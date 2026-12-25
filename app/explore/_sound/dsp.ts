// Signal maths shared by the render worker, the live worklet and the tests.
import {random} from "../../../city/spatial.ts";
export {random};
export type Rng=()=>number;
export type Kind="low"|"high"|"band"|"peak"|"shelf";
export const TAU=Math.PI*2;
export const between=(r:Rng,a:number,b:number)=>a+(b-a)*r();
// Even spacing in pitch rather than in hertz.
export const scaled=(r:Rng,a:number,b:number)=>a*(b/a)**r();
export const gauss=(r:Rng)=>Math.sqrt(-2*Math.log(1-r()))*Math.cos(TAU*r());
export const db=(v:number)=>10**(v/20);
// Crackling and crushing: many small events, few big ones, falling as 1/a².
export const crackle=(r:Rng,least=.04)=>least/(1-r()*(1-least));

export class Filter {
  a=1;b=0;c=0;d=0;e=0;u=0;v=0;
  constructor(kind?:Kind,hz=1000,q=.707,rate=48000,gain=0){if(kind)this.set(kind,hz,q,rate,gain)}
  set(kind:Kind,hz:number,q:number,rate:number,gain=0){
    const w=TAU*Math.min(hz,rate*.47)/rate,cos=Math.cos(w),alpha=Math.sin(w)/(2*q);
    let a=0,b=0,c=0,n=1+alpha,d=-2*cos,e=1-alpha;
    if(kind==="low"){b=1-cos;a=c=b/2}
    else if(kind==="high"){b=-1-cos;a=c=-b/2}
    else if(kind==="band"){a=alpha;c=-alpha}
    else{
      const A=10**(gain/40);
      if(kind==="peak"){a=1+alpha*A;b=d;c=1-alpha*A;n=1+alpha/A;e=1-alpha/A}
      else{
        const s=2*Math.sqrt(A)*alpha;
        a=A*(A+1+(A-1)*cos+s);b=-2*A*(A-1+(A+1)*cos);c=A*(A+1+(A-1)*cos-s);
        n=A+1-(A-1)*cos+s;d=2*(A-1-(A+1)*cos);e=A+1-(A-1)*cos-s;
      }
    }
    this.a=a/n;this.b=b/n;this.c=c/n;this.d=d/n;this.e=e/n;
    return this;
  }
  run(x:number){
    const y=this.a*x+this.u;
    this.u=this.b*x-this.d*y+this.v;this.v=this.c*x-this.e*y;
    return y;
  }
  at(hz:number,rate:number):[number,number]{
    const w=TAU*hz/rate,c=Math.cos(w),s=-Math.sin(w),c2=Math.cos(2*w),s2=-Math.sin(2*w);
    const x=this.a+this.b*c+this.c*c2,y=this.b*s+this.c*s2,p=1+this.d*c+this.e*c2,q=this.d*s+this.e*s2,n=p*p+q*q;
    return [(x*p+y*q)/n,(y*p-x*q)/n];
  }
  over(data:Float32Array){for(let i=0;i<data.length;i++)data[i]=this.run(data[i]);return data}
}
// Gains that make a bank of overlapping filters add up to `goal` in dB per
// band of white noise. `before` is whatever the noise passed through first.
export function match(bank:Filter[],centres:number[],goal:number[],rate:number,before?:Filter){
  const spots=centres.flatMap(f=>[f*.92,f,f*1.09]);
  const seen=spots.map(f=>{const [a,b]=before?.at(f,rate)??[1,0];return bank.map(k=>{const [x,y]=k.at(f,rate);return [x*a-y*b,x*b+y*a]})});
  const gains=goal.map((v,i)=>db(v)/Math.sqrt(centres[i]));
  for(let round=0;round<24;round++){
    const got=centres.map((_,i)=>{
      let sum=0;
      for(let j=0;j<3;j++){let x=0,y=0;seen[i*3+j].forEach(([p,q],k)=>{x+=p*gains[k];y+=q*gains[k]});sum+=x*x+y*y}
      return Math.sqrt(sum/3*centres[i]);
    });
    got.forEach((v,i)=>gains[i]*=Math.min(2,Math.max(.4,db(goal[i])/(v+1e-12)))**.6);
  }
  return gains;
}
// One natural resonance of a struck object. A unit push rings at `gain`.
export class Mode {
  p=0;q=0;g=0;y=0;z=0;
  constructor(hz:number,t60:number,gain:number,rate:number){this.tune(hz,t60,gain,rate)}
  tune(hz:number,t60:number,gain:number,rate:number){
    const r=10**(-3/(t60*rate)),w=TAU*Math.min(hz,rate*.46)/rate;
    this.p=2*r*Math.cos(w);this.q=-r*r;this.g=gain*Math.sin(w);this.y=this.z=0;
  }
  run(x:number){
    const y=this.g*x+this.p*this.y+this.q*this.z;
    this.z=this.y;this.y=y;
    return y;
  }
}
// The push of two surfaces meeting for `ms`, with a total of one.
export function press(out:Float32Array,at:number,ms:number,amount:number,rate:number){
  const n=Math.max(3,Math.round(ms*rate/1000)),start=Math.round(at);
  let sum=0;
  for(let i=0;i<n;i++){const t=(i+.5)/n;sum+=Math.sin(Math.PI*t**.75)**1.5}
  for(let i=0;i<n&&start+i<out.length;i++){const t=(i+.5)/n;out[start+i]+=amount*Math.sin(Math.PI*t**.75)**1.5/sum}
}
// Adds a decaying tone. `bend` is the fractional pitch rise each second and
// `soft` how many cycles it takes to speak.
export function ping(out:Float32Array,at:number,hz:number,decay:number,amp:number,rate:number,bend=0,wrap=false,soft=0){
  const n=out.length,k=Math.exp(-decay/rate),w=TAU*hz/rate,dw=w*bend/rate;
  if(hz>rate*.46)return;
  let i=Math.floor(at),c=1,s=0,wr=Math.cos(w),wi=Math.sin(w),level=amp;
  let quiet=soft?1:0;
  const wake=soft?Math.exp(-hz/(soft*rate)):0;
  const dr=Math.cos(dw),di=Math.sin(dw),stop=Math.abs(amp)*.0012+1e-7;
  while(Math.abs(level)>stop){
    if(i>=n){if(!wrap)return;i-=n}
    if(i>=0)out[i]+=level*(1-quiet)*s;
    quiet*=wake;
    const next=c*wr-s*wi;s=c*wi+s*wr;c=next;
    if(bend){const r=wr*dr-wi*di;wi=wr*di+wi*dr;wr=r}
    level*=k;i++;
  }
}
// A bubble closing under water (Minnaert pitch, van den Doel damping). Its
// pitch climbs as it nears the surface.
export function bubble(out:Float32Array,at:number,radius:number,amp:number,rate:number,rise=.1,wrap=false){
  const decay=.13/radius+.0072*radius**-1.5;
  ping(out,at,3/radius,decay,amp*1.35,rate,rise*decay,wrap,1.3);
}
// Bubble sizes under broken water: many small ones, and a steeper fall above
// about a millimetre (Deane and Stokes 2002).
export function bubbleSize(r:Rng,least=.0005,most=.009,knee=.0011){
  for(;;){
    const x=scaled(r,least,most),weight=x<knee?(x/knee)**-.5:(x/knee)**-2.3;
    if(r()*(least/knee)**-.5<weight)return x;
  }
}
// A ramp with its corner rounded, so it never whistles.
export const saw=(p:number,step:number)=>{let y=2*p-1;if(p<step){const t=p/step;y-=t+t-t*t-1}else if(p>1-step){const t=(p-1)/step;y-=t*t+t+t+1}return y};
export function noise(n:number,r:Rng){
  const out=new Float32Array(n);
  for(let i=0;i<n;i++)out[i]=r()*2-1;
  return out;
}
export function fade(out:Float32Array,rate:number,head=.0004,tail=.012){
  const a=Math.max(1,Math.round(head*rate)),b=Math.max(1,Math.round(tail*rate)),n=out.length;
  for(let i=0;i<a&&i<n;i++)out[i]*=i/a;
  for(let i=0;i<b&&i<n;i++)out[n-1-i]*=.5-.5*Math.cos(Math.PI*i/b);
  return out;
}
// Runs filters twice round a looping buffer so its start matches its end.
export function settle(data:Float32Array,chain:Filter[]){
  for(const f of chain){for(let i=Math.max(0,data.length-9000);i<data.length;i++)f.run(data[i]);f.over(data)}
  return data;
}
export const peak=(d:Float32Array)=>d.reduce((m,v)=>Math.max(m,Math.abs(v)),0);
export const vary=(by:number)=>1+by*(Math.random()*2-1);
export function level(d:Float32Array,top:number){const k=top/(peak(d)||1);for(let i=0;i<d.length;i++)d[i]*=k;return d}

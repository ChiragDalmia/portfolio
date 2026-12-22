import type {Target} from "../published.ts";

export type Side="old"|"new";
const names={old:"Old",new:"New"},strokes={old:"now-old",new:"now-new"},thirds=Array.from({length:24},(_,i)=>50*2**(i/3));
let W=760;
const NS="http://www.w3.org/2000/svg",H=260,left=34,right=8,top=10,bottom=26,span=48;
const x=(hz:number)=>left+(W-left-right)*Math.log2(hz/45)/Math.log2(11500/45),y=(db:number)=>top+(H-top-bottom)*-db/span;
const draw=(tag:string,at:Record<string,string|number>,text="")=>{
  const e=document.createElementNS(NS,tag);
  for(const [k,v] of Object.entries(at))e.setAttribute(k,String(v));
  if(text)e.textContent=text;
  return e;
};
// Averages what is actually playing and lays it over the published figure.
export class Chart {
  power:Record<Side,Float64Array>={old:new Float64Array(4097),new:new Float64Array(4097)};
  frames={old:0,new:0};rate=48000;wait=0;bins=new Float32Array(4096);
  svg=draw("svg",{viewBox:`0 0 ${W} ${H}`,role:"img"}) as SVGSVGElement;table=document.createElement("table");tip=document.createElement("p");said="";legend=document.createElement("span");
  rows:{hz:number;real?:number;old?:number;new?:number}[]=[];
  constructor(){
    this.tip.className="tip";
    this.svg.addEventListener("pointermove",e=>this.point(e));this.svg.addEventListener("pointerleave",()=>{this.svg.querySelector(".cross")?.remove();this.tip.textContent=this.said});
  }
  clear(side?:Side){for(const s of side?[side]:["old","new"] as Side[]){this.power[s].fill(0);this.frames[s]=0}this.wait=performance.now()+260}
  listen(side:Side,tap:AnalyserNode){
    if(performance.now()<this.wait)return;
    tap.getFloatFrequencyData(this.bins);this.rate=tap.context.sampleRate;
    let sum=0;
    for(const v of this.bins)sum+=10**(v/10);
    if(sum<1e-9)return;
    const p=this.power[side];
    this.frames[side]++;
    for(let i=0;i<this.bins.length;i++)p[i]+=10**(this.bins[i]/10);
  }
  bands(side:Side,at:number[],width:number){
    const n=this.frames[side],p=this.power[side],edge=2**(.5/width),step=this.rate/8192;
    if(n<14)return;
    return at.map(f=>{
      const lo=f/edge/step,hi=f*edge/step;
      let s=0;
      for(let i=Math.max(1,Math.floor(lo));i<=Math.min(4095,Math.ceil(hi));i++)s+=p[i]*Math.max(0,Math.min(i+.5,hi)-Math.max(i-.5,lo));
      return 10*Math.log10(s/n+1e-14);
    });
  }
  bright(side:Side){
    if(this.frames[side]<14)return;
    let a=0,b=0;
    for(let i=1;i<4096;i++){const v=Math.sqrt(this.power[side][i]);a+=v*i*this.rate/8192;b+=v}
    return a/b;
  }
  draw(target?:Target,band?:[number,number]){
    this.legend.hidden=!target;
    const hover=!!this.svg.querySelector(".cross");
    this.said=this.plot(target,band);
    if(!hover)this.tip.textContent=this.said;
  }
  plot(target?:Target,band?:[number,number]){
    const at=target?.at??thirds,width=target?.width??3,sides={old:this.bands("old",at,width),new:this.bands("new",at,width)},{svg}=this,off:Partial<Record<Side,number>>={};
    W=Math.max(280,Math.min(900,svg.clientWidth||W));svg.setAttribute("viewBox",`0 0 ${W} ${H}`);svg.replaceChildren();
    for(let d=0;d>=-40;d-=10)svg.append(draw("line",{x1:left,x2:W-right,y1:y(d),y2:y(d),class:"grid"}),draw("text",{x:left-8,y:y(d)+4,"text-anchor":"end"},String(d)));
    for(const [hz,label] of [[63,"63"],[250,"250"],[1000,"1k"],[4000,"4k"],[10000,"10k Hz"]] as const)if(hz!==4000||W>420)svg.append(draw("text",{x:x(hz),y:H-6,"text-anchor":hz>9000?"end":"middle"},label));
    if(band)svg.append(draw("rect",{x:x(band[0]),width:x(band[1])-x(band[0]),y:top,height:H-top-bottom,class:"band"}));
    const peak=target?Math.max(...target.level):0,level=target?.level.map(v=>v-peak-4),weight=target?.level.map(v=>10**(v/20)),total=weight?.reduce((a,b)=>a+b)??1;
    const trace=(v:number[],name:string)=>svg.append(draw("path",{class:"line "+name,d:v.map((d,i)=>(i?"L":"M")+x(at[i]).toFixed(1)+" "+y(Math.max(-44,Math.min(0,d))).toFixed(1)).join("")}));
    if(level)trace(level,"real");
    const lines:Partial<Record<Side,number[]>>={};
    for(const s of ["old","new"] as Side[]){
      const v=sides[s];
      if(!v)continue;
      // Shapes are compared, not loudness, so each sits on the same average.
      const shift=level&&weight?v.reduce((a,b,i)=>a+(b-level[i])*weight[i],0)/total:Math.max(...v)+4,moved=lines[s]=v.map(b=>b-shift);
      trace(moved,strokes[s]);
      if(level)off[s]=Math.sqrt(moved.reduce((a,b,i)=>a+(b-level[i])**2,0)/moved.length);
    }
    this.rows=at.map((hz,i)=>({hz,real:level?.[i],old:lines.old?.[i],new:lines.new?.[i]}));this.fill();
    svg.setAttribute("aria-label","Loudness by pitch"+(target?", measured and played":""));
    if(level){
      const said=(["new","old"] as Side[]).filter(s=>off[s]!==undefined).map(s=>names[s]+" is "+off[s]!.toFixed(1)+" dB off the real thing on average");
      return said.length?said.join(". ")+".":"";
    }
    if(band){
      const said=(["new","old"] as Side[]).map(s=>[s,this.bright(s)] as const).filter(v=>v[1]).map(([s,v])=>names[s]+" averages "+Math.round(v!)+" Hz");
      return "Published brightness: "+band[0]+" to "+band[1]+" Hz (shaded)."+(said.length?" "+said.join(". ")+".":"");
    }
    return "No published figure for this setting.";
  }
  fill(){
    const say=(v?:number)=>v===undefined?"":v.toFixed(1),cell=(tag:string,text:string)=>Object.assign(document.createElement(tag),{textContent:text});
    const line=(tag:string,texts:string[])=>{const r=document.createElement("tr");r.append(...texts.map(t=>cell(tag,t)));return r};
    this.table.replaceChildren(line("th",["Hz","Real","Old","New"]),...this.rows.map(r=>line("td",[String(Math.round(r.hz)),say(r.real),say(r.old),say(r.new)])));
  }
  point(e:PointerEvent){
    const box=this.svg.getBoundingClientRect(),px=(e.clientX-box.left)/box.width*W,row=this.rows.reduce((a,b)=>Math.abs(x(b.hz)-px)<Math.abs(x(a.hz)-px)?b:a,this.rows[0]);
    if(!row)return;
    this.svg.querySelector(".cross")?.remove();this.svg.append(draw("line",{class:"cross",x1:x(row.hz),x2:x(row.hz),y1:top,y2:H-bottom}));
    this.tip.textContent=Math.round(row.hz)+" Hz: "+(["real","old","new"] as const).filter(k=>row[k]!==undefined).map(k=>k+" "+row[k]!.toFixed(0)+" dB").join(", ");
  }
  figure(source:{text:string;link:string}){
    const f=document.createElement("figure"),c=document.createElement("figcaption"),more=document.createElement("details"),s=document.createElement("summary"),from=document.createElement("p"),a=document.createElement("a");
    for(const [text,color,dash] of [["Real, measured","var(--ink)","real"],["New","var(--new)",""],["Old","var(--old)","dash"]]){const k=dash==="real"?this.legend:document.createElement("span"),i=document.createElement("i");i.style.setProperty("--line",color);i.className=dash;k.replaceChildren(i,text);c.append(k)}
    s.textContent="Numbers and source";a.href=source.link;a.textContent=source.text;a.target="_blank";a.rel="noreferrer";from.append(a);more.append(s,from,this.table);
    f.append(c,this.svg,this.tip,more);return f;
  }
}

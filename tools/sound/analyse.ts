// Measures a sound the way the published figures do. Windows overlap past
// both ends, so a hit at the very start counts in full.
export function spectrum(data:Float32Array,size=8192){
  const power=new Float64Array(size/2+1),re=new Float64Array(size),im=new Float64Array(size),hop=size/4;
  for(let at=hop-size;at<data.length;at+=hop){
    for(let i=0;i<size;i++){re[i]=(data[at+i]??0)*(.5-.5*Math.cos(2*Math.PI*i/size));im[i]=0}
    fft(re,im);
    for(let i=0;i<=size/2;i++)power[i]+=re[i]**2+im[i]**2;
  }
  return power.map(v=>v*hop/data.length);
}
export function fft(re:Float64Array,im:Float64Array){
  const n=re.length;
  for(let i=1,j=0;i<n;i++){
    let bit=n>>1;
    for(;j&bit;bit>>=1)j^=bit;
    j^=bit;
    if(i<j){[re[i],re[j]]=[re[j],re[i]];[im[i],im[j]]=[im[j],im[i]]}
  }
  for(let len=2;len<=n;len<<=1){
    const a=-2*Math.PI/len,half=len>>1;
    for(let k=0;k<half;k++){
      const c=Math.cos(a*k),s=Math.sin(a*k);
      for(let i=k;i<n;i+=len){
        const j=i+half,x=re[j]*c-im[j]*s,y=re[j]*s+im[j]*c;
        re[j]=re[i]-x;im[j]=im[i]-y;re[i]+=x;im[i]+=y;
      }
    }
  }
}
export function bands(data:Float32Array,rate:number,centres:number[],width=3){
  const size=data.length>=65536?32768:data.length>=16384?16384:8192,p=spectrum(data,size),edge=2**(.5/width);
  return centres.map(f=>{
    const lo=f/edge*size/rate,hi=f*edge*size/rate;
    let sum=0;
    for(let i=Math.max(1,Math.floor(lo));i<=Math.min(size/2,Math.ceil(hi));i++)sum+=p[i]*Math.max(0,Math.min(i+.5,hi)-Math.max(i-.5,lo));
    return 10*Math.log10(sum+1e-12);
  });
}
export function centroid(data:Float32Array,rate:number){
  const size=16384,p=spectrum(data,size);
  let top=0,sum=0;
  for(let i=1;i<=size/2;i++){const a=Math.sqrt(p[i]);top+=a*i*rate/size;sum+=a}
  return top/sum;
}
// Millisecond envelope, then the time to rise and the time to fall 20 dB.
export function shape(data:Float32Array,rate:number){
  const hop=Math.round(rate/1000),env:number[]=[];
  for(let i=0;i<data.length;i+=hop){let s=0;for(let j=i;j<i+hop&&j<data.length;j++)s+=data[j]**2;env.push(Math.sqrt(s/hop))}
  const top=Math.max(...env),at=env.indexOf(top);
  let from=at,to=at;
  while(from>0&&env[from]>top*.1)from--;
  for(let i=at;i<env.length;i++)if(env[i]>top*.1)to=i;
  return {attack:at-from,fall:to-at};
}
// How alike two takes are at their best alignment, from 0 to 1.
export function likeness(a:Float32Array,b:Float32Array,reach=240){
  const energy=(d:Float32Array)=>Math.sqrt(d.reduce((s,v)=>s+v*v,0)),n=Math.min(a.length,b.length),scale=energy(a)*energy(b)||1;
  let best=0;
  for(let lag=-reach;lag<=reach;lag+=1){
    let s=0;
    for(let i=Math.max(0,-lag);i<n&&i+lag<n;i++)s+=a[i]*b[i+lag];
    best=Math.max(best,Math.abs(s)/scale);
  }
  return best;
}
// Loudness with the ear's A weighting, in dB below full scale.
export function loudness(data:Float32Array,rate:number){
  const size=8192,p=spectrum(data,size);
  let sum=0;
  for(let i=1;i<=size/2;i++){
    const f=(i*rate/size)**2,a=f*f*12194**2/((f+20.6**2)*Math.sqrt((f+107.7**2)*(f+737.9**2))*(f+12194**2))*1.2589;
    sum+=p[i]*a*a;
  }
  return 10*Math.log10(sum*2/(size*size*.375)+1e-12);
}

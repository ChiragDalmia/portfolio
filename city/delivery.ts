// Everything the game fetches comes through here. A line that goes quiet is hung up and tried again, a page that is offline waits, and progress is counted in bytes that have really arrived.
export type Parcel={key:string;bytes:number};
type Options={fetch?:typeof fetch;wait?:(ms:number)=>Promise<void>;quiet?:number;tries?:number;online?:()=>boolean;back?:()=>Promise<void>};
const pause=(ms:number)=>new Promise<void>(done=>setTimeout(done,ms));
const connected=()=>globalThis.navigator?.onLine!==false,returned=()=>new Promise<void>(done=>addEventListener("online",()=>done(),{once:true}));
// The server said no, and will say it again.
class Refused extends Error{}
export class Delivery {
  due=0;got=0;stuck=false;lanes=[0,0,0];held:(()=>void)[]=[];heard?:()=>void;fetch;wait;quiet;tries;online;back;
  constructor({fetch:get=(...a)=>fetch(...a),wait=pause,quiet=9000,tries=5,online=connected,back=returned}:Options={}){this.fetch=get;this.wait=wait;this.quiet=quiet;this.tries=tries;this.online=online;this.back=back}
  // How much of what has been asked for is here, from 0 to 1.
  get part(){return this.due?Math.min(1,this.got/this.due):0}
  // Nothing sets off while something that matters more is still on the road: first what the first look shows, then who is near, then the finer things.
  async turn<T>(lane:number,work:()=>Promise<T>):Promise<T>{
    this.lanes[lane]++;while(this.lanes.some((n,i)=>i<lane&&n>0))await new Promise<void>(done=>this.held.push(done));
    try{return await work()}finally{this.lanes[lane]--;for(const go of this.held.splice(0))go()}
  }
  bring<T>(url:string,bytes:number,open:(body:Response)=>Promise<T>,lane=0):Promise<T>{return this.turn(lane,()=>this.carry(url,bytes,open))}
  private async carry<T>(url:string,bytes:number,open:(body:Response)=>Promise<T>):Promise<T>{
    this.due+=bytes;let counted=0;const count=(n:number)=>{const next=Math.min(bytes,n);this.got+=next-counted;counted=next;this.heard?.()};
    for(let turn=1;;turn++){
      try{
        const made=await this.once(url,turn>1,count,open);count(bytes);this.calm(false);return made;
      }catch(error){
        count(0);if(error instanceof Refused&&turn>1||turn>=this.tries&&this.online())throw error;this.calm(true);
        // Being offline is not a failed try.
        if(!this.online()){await this.back();turn--}else await this.wait(Math.min(6000,350*2**(turn-1)));
      }
    }
  }
  private calm(stuck:boolean){if(this.stuck!==stuck){this.stuck=stuck;this.heard?.()}}
  private async once<T>(url:string,again:boolean,count:(n:number)=>void,open:(body:Response)=>Promise<T>){
    const cut=new AbortController();let timer=setTimeout(()=>cut.abort(),this.quiet);const alive=()=>{clearTimeout(timer);timer=setTimeout(()=>cut.abort(),this.quiet)};
    try{
      const r=await this.fetch(url,{signal:cut.signal,cache:again?"reload":"default"});if(!r.ok||!r.body)throw r.status>=400&&r.status<500&&r.status!==408&&r.status!==429?new Refused(url+" "+r.status):new Error(url+" "+r.status);
      let n=0;const seen=r.body.pipeThrough(new TransformStream<Uint8Array<ArrayBuffer>,Uint8Array<ArrayBuffer>>({transform(part,line){n+=part.length;alive();count(n);line.enqueue(part)}}));
      return await open(new Response(seen,{headers:r.headers}));
    }finally{clearTimeout(timer)}
  }
}

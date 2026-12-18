"use client";

import { useMemo, useState, useSyncExternalStore } from "react";
import type { CSSProperties } from "react";

// Every LikeButton mounting in the same render pass shares one
// GET /api/likes request instead of firing one request per button.
let pending: Map<string, ((count: number | null) => void)[]> | null = null;

function getCount(slug: string): Promise<number | null> {
  return new Promise((resolve) => {
    if (!pending) {
      pending = new Map();
      queueMicrotask(flushCounts);
    }
    const resolvers = pending.get(slug);
    if (resolvers) resolvers.push(resolve);
    else pending.set(slug, [resolve]);
  });
}

// Matches MAX_SLUGS_PER_QUERY in app/api/likes/route.ts — the API silently
// drops slugs beyond it, so bigger batches must be split.
const MAX_SLUGS_PER_REQUEST = 100;

async function flushCounts() {
  const batch = pending;
  pending = null;
  if (!batch) return;
  const slugs = [...batch.keys()];
  const counts: Record<string, number> = {};
  const chunks: string[][] = [];
  for (let i = 0; i < slugs.length; i += MAX_SLUGS_PER_REQUEST) {
    chunks.push(slugs.slice(i, i + MAX_SLUGS_PER_REQUEST));
  }
  await Promise.all(
    chunks.map(async (chunk) => {
      try {
        const res = await fetch(
          `/api/likes?slugs=${encodeURIComponent(chunk.join(","))}`
        );
        if (res.ok) Object.assign(counts, (await res.json()).counts ?? {});
      } catch {
        // Leave this batch unknown. Zero is a real, distinct count.
      }
    })
  );
  for (const [slug, resolvers] of batch) {
    for (const resolve of resolvers) resolve(counts[slug] ?? null);
  }
}

type LikeState = { liked:boolean; count:number|null; unavailable:boolean; failure:string };
const blank: LikeState = {liked:false,count:null,unavailable:false,failure:""};
const initial = () => blank;
const visible = new Map<string,Counter>();

// Share one mutation queue across every surface showing a slug. A reader
// arriving during a POST observes the same pending intent as the first view.
class Counter {
  value=blank;
  watchers=new Set<()=>void>();
  sending=false;
  confirmed=false;
  count:number|null=null;
  epoch=0;
  timer?:ReturnType<typeof setTimeout>;
  slug:string;
  constructor(slug:string){this.slug=slug}
  notify(failure=""){
    const liked=this.value.liked;
    const count=this.count===null?null:Math.max(0,this.count+Number(liked)-Number(this.confirmed));
    this.value={...this.value,liked,count,failure};
    for(const watch of this.watchers)watch();
  }
  store(liked:boolean){
    this.value={...this.value,liked};
    try {
      if(liked)localStorage.setItem("liked:"+this.slug,"1");
      else localStorage.removeItem("liked:"+this.slug);
    } catch {}
  }
  release(){
    if(this.watchers.size||this.sending)return;
    clearTimeout(this.timer);
    visible.delete(this.slug);
  }
  attach(watch:()=>void){
    this.watchers.add(watch);
    if(!this.epoch){
      try{this.confirmed=localStorage.getItem("liked:"+this.slug)==="1"}catch{}
      this.value={...blank,liked:this.confirmed};
      const requested=++this.epoch;
      void getCount(this.slug).then(count=>{
        if(this.epoch!==requested)return;
        this.count=count;
        this.value={...this.value,unavailable:count===null};
        this.notify();
      });
    }
    return ()=>{this.watchers.delete(watch);queueMicrotask(()=>this.release())};
  }
  toggle(){
    ++this.epoch;
    clearTimeout(this.timer);
    this.store(!this.value.liked);
    this.notify();
    if(!this.sending)void this.sync();
  }
  async sync(){
    this.sending=true;
    try{
      while(this.confirmed!==this.value.liked){
        const target:boolean=this.value.liked;
        const res=await fetch("/api/likes",{
          method:"POST",headers:{"Content-Type":"application/json"},
          body:JSON.stringify({slug:this.slug,action:target?"like":"unlike"}),
        });
        if(!res.ok)throw new Error(String(res.status));
        const data=await res.json();
        if(!Number.isSafeInteger(data.count)||data.count<0)throw new Error("count");
        this.confirmed=target;
        this.count=data.count;
        this.value={...this.value,unavailable:false};
        this.notify();
      }
    }catch(error){
      this.store(this.confirmed);
      this.value={...this.value,unavailable:this.count===null};
      this.notify(error instanceof Error&&error.message==="429"
        ?"Too many changes. Try again in a minute."
        :"Couldn’t save your like. Please try again.");
      this.timer=setTimeout(()=>this.notify(),4500);
    }finally{
      this.sending=false;
      this.release();
    }
  }
}
function counter(slug:string){
  let entry=visible.get(slug);
  if(!entry){entry=new Counter(slug);visible.set(slug,entry)}
  return entry;
}

const HEART = "#ff3040";

// Burst dots radiate from the heart's center; alternating radii and sizes
// keep the spray from reading as a rigid geometric ring.
const PARTICLES = [
  { x: 0, y: -13, s: 2.5 },
  { x: 9, y: -9, s: 2 },
  { x: 13, y: 0, s: 2.5 },
  { x: 9, y: 9, s: 2 },
  { x: 0, y: 13, s: 2.5 },
  { x: -9, y: 9, s: 2 },
  { x: -13, y: 0, s: 2.5 },
  { x: -9, y: -9, s: 2 },
];

// Rolls the old digit out and the new one in, upward on increment and
// downward on decrement. The first resolved count only rolls in.
function RollingCount({ value }: { value: number | null }) {
  // Previous value and roll direction are tracked as state adjusted during
  // render so the outgoing digit starts rolling in the same render. The
  // direction is stored (not re-derived) so clearing `prev` after the roll
  // can't flip the incoming digit's animation class and restart it.
  const [display, setDisplay] = useState<{
    value: number | null;
    prev: number | null;
    dir: 1 | -1 | 0;
  }>({ value, prev: null, dir: 0 });
  if (display.value !== value) {
    setDisplay({
      value,
      prev: display.value,
      dir:
        value === null
          ? 0
          : display.value === null || value > display.value
            ? 1
            : -1,
    });
  }
  const { prev, dir } = display;

  return (
    <span className="like-count">
      <span
        key={value ?? "pending"}
        className={
          dir === 1
            ? "motion-safe:animate-roll-up-in"
            : dir === -1
              ? "motion-safe:animate-roll-down-in"
              : ""
        }
      >
        {value ?? <span className="invisible">0</span>}
      </span>
      {dir !== 0 && prev !== null && (
        <span
          key={`${prev}-${value}`}
          aria-hidden="true"
          // Unmount once rolled out; otherwise the invisible old digit stays
          // in the DOM forever and pollutes the button's text content.
          onAnimationEnd={() =>
            setDisplay((d) => (d.prev === null ? d : { ...d, prev: null }))
          }
          className={`absolute inset-x-0 top-0 py-px motion-reduce:hidden ${
            dir === 1
              ? "motion-safe:animate-roll-up-out"
              : "motion-safe:animate-roll-down-out"
          }`}
        >
          {prev}
        </span>
      )}
    </span>
  );
}

export default function LikeButton({
  slug,
  label = slug === "site" ? "this site" : slug.replace("project:", ""),
  className = "",
}: {
  slug: string;
  label?: string;
  className?: string;
}) {
  const subscribe=useMemo(()=>(watch:()=>void)=>counter(slug).attach(watch),[slug]);
  const {count,unavailable,failure,liked}=useSyncExternalStore(subscribe,()=>visible.get(slug)?.value??blank,initial);
  const [anim,setAnim]=useState<"pop"|"unpop"|null>(null);
  const [burstKey,setBurstKey]=useState(0);
  function handleToggle(){
    const entry=counter(slug);
    setAnim(entry.value.liked?"unpop":"pop");
    if(!entry.value.liked)setBurstKey(k=>k+1);
    entry.toggle();
  }
  const unknown = unavailable && count === null;
  return (
    <>
      <button
        type="button"
        onClick={handleToggle}
        aria-pressed={liked}
        title={unknown ? "Like count unavailable" : undefined}
        aria-label={`${liked ? "Unlike" : "Like"} ${label}${
          unknown ? ", count unavailable" : count === null ? "" : `, ${count} ${count === 1 ? "like" : "likes"}`
        }`}
        className={`like ${className}`}
      >
        <span className="relative inline-flex" aria-hidden="true">
          {burstKey > 0 && (
            <span key={burstKey} className="pointer-events-none absolute inset-0">
              <span
                className="absolute inset-0 rounded-full border opacity-0 motion-safe:animate-like-ring"
                style={{ borderColor: HEART }}
              />
              {PARTICLES.map((p, i) => (
                <span
                  key={i}
                  className="absolute left-1/2 top-1/2 rounded-full opacity-0 motion-safe:animate-like-particle"
                  style={
                    {
                      width: p.s,
                      height: p.s,
                      marginLeft: -p.s / 2,
                      marginTop: -p.s / 2,
                      backgroundColor: HEART,
                      "--tx": `${p.x}px`,
                      "--ty": `${p.y}px`,
                    } as CSSProperties
                  }
                />
              ))}
            </span>
          )}
          <svg
            viewBox="0 0 24 24"
            strokeWidth="2"
            strokeLinecap="round"
            strokeLinejoin="round"
            onAnimationEnd={() => setAnim(null)}
            className={anim === "pop" ? "motion-safe:animate-heart-pop" :
              anim === "unpop" ? "motion-safe:animate-heart-unpop" : undefined}
          >
            <path d="M20.84 4.61a5.5 5.5 0 0 0-7.78 0L12 5.67l-1.06-1.06a5.5 5.5 0 0 0-7.78 7.78l1.06 1.06L12 21.23l7.78-7.78 1.06-1.06a5.5 5.5 0 0 0 0-7.78z" />
          </svg>
        </span>
        {unknown ? "–" : <RollingCount value={count} />}
      </button>
      {failure && (
        <span role="alert" className="fixed z-20 bottom-24 left-1/2 -translate-x-1/2 bg-foreground text-background text-sm rounded-lg px-4 py-2 w-max max-w-[90vw]">
          {failure}
        </span>
      )}
    </>
  );
}

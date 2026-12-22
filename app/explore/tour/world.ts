import { chime } from "../sound";
import { act, cleared, ease, mix, slugs, start, tick, type Action, type Box, type Play, type Point } from "./play";
import { cover, layer, type Brush, type Build, type Scene, type View } from "./paint";

const scenes = [()=>import("./fleet"),()=>import("./quicture"),()=>import("./winter"),()=>import("./work")];
const hashChapter = () => Math.max(0,slugs.indexOf(location.hash.slice(1).replace(/^detail-/,"")));
const inside = (p:Point,b:Box,pad:number) => p.x>b.x-pad && p.y>b.y-pad && p.x<b.x+b.w+pad && p.y<b.y+b.h+pad;
type Cut = { frame:HTMLCanvasElement; next:HTMLCanvasElement; box:Box; zoomIn:boolean; elapsed:number };

export type Status = Pick<Play,"chapter"|"step"|"wrong"|"lift"|"reduced"> & {
  loading:boolean; failed:boolean; crossing:boolean;
};

// Moving into the laptop and pulling back from a photo use reciprocal
// camera paths. Crop with the aperture so the image is never stretched.
function camera(c:Brush,view:View,cut:Cut) {
  const { w,h }=view, { frame,next,box,zoomIn,elapsed }=cut;
  const amount=ease(elapsed/1.24);
  const f=zoomIn?1-amount:amount;
  const aperture = { x:box.x*f,y:box.y*f,w:mix(w,box.w,f),h:mix(h,box.h,f) };
  const scale=Math.min(aperture.w/box.w,aperture.h/box.h);
  c.save();
  c.translate(aperture.x+aperture.w/2,aperture.y+aperture.h/2);
  c.scale(scale,scale); c.translate(-box.x-box.w/2,-box.y-box.h/2);
  c.drawImage(zoomIn?frame:next,0,0,w,h);
  c.restore();
  c.save();
  c.beginPath(); c.rect(aperture.x,aperture.y,aperture.w,aperture.h); c.clip();
  if (zoomIn) {
    c.globalAlpha=ease(amount*1.52);
    c.drawImage(next,0,0,w,h);
  } else {
    c.globalAlpha=1-ease((amount-.76)*4.2);
    cover(c,frame,aperture);
  }
  c.restore();
}

export type ChapterHost={chapter:number;photo?:HTMLCanvasElement;reduced:boolean};
export async function crossingPhoto(seed=.92) {
  const fleet=(await scenes[0]()).default;
  const trip={...start(0),value:seed,step:1,age:1};
  return layer(900,620,1,c=>fleet({w:900,h:620,small:true,pixel:1,reduced:false}).draw(c,trip));
}

export function createWorld(canvas:HTMLCanvasElement,update:(s:Status)=>void,range:()=>HTMLInputElement|null,audio:()=>AudioContext|null,host?:ChapterHost) {
  const context=canvas.getContext("2d",{alpha:false});
  const motion=matchMedia("(prefers-reduced-motion: reduce)");
  let state=start(host?.chapter??hashChapter(),(host?.reduced??motion.matches));
  let view:View, build:Build|undefined, scene:Scene|undefined;
  let photo:HTMLCanvasElement|undefined=host?.photo, cut:Cut|undefined;
  let paused=false;
  let ticket=0, disposed=false, loading=true, failed=false;
  let raf=0, timer=0, last=0, drawn=0, slow=0, samples=0, low=navigator.hardwareConcurrency<=4;
  let pointer=-1, origin:Point|null=null, base=0, pressTime=0, stepAtPress=0, oldStatus="";
  let oldStep=0, prepared=false;

  function signal() {
    const {chapter,step,wrong,lift,reduced}=state;
    const id=[chapter,step,+wrong,+lift,+reduced,+loading,+failed,+!!cut].join();
    if (oldStatus===id) return;
    oldStatus=id;
    update({chapter,step,wrong,lift,reduced,loading,failed,crossing:!!cut});
  }

  function resize() {
    const w=canvas.clientWidth, h=canvas.clientHeight;
    if (!w || !h) return;
    const scale=Math.min(w/640,h/760,Math.max(w/1360,h/960));
    const dpr=Math.min(devicePixelRatio,2,Math.sqrt((low?940000:2340000)/(w*h)));
    // The observer also fires on mount. Avoid rasterizing every layer twice.
    if (view?.w===w/scale && view.h===h/scale && view.pixel===dpr*scale &&
        view.small===low && view.reduced===(host?.reduced??motion.matches)) return;
    canvas.width=Math.round(w*dpr);
    canvas.height=Math.round(h*dpr);
    view={layers:view?.layers,w:w/scale,h:h/scale,pixel:dpr*scale,small:low,reduced:(host?.reduced??motion.matches)};
    cut=undefined;
    if (build) {
      mount(build);
      if (context) {
        context.setTransform(canvas.width/view.w,0,0,canvas.height/view.h,0,0);
        scene?.draw(context,state);
      }
    }
    wake();
  }

  function mount(factory:Build) {
    build=factory;
    scene=factory(view,photo);
    if (scene.target) {
      const {x,y,w,h}=scene.target;
      const style=canvas.parentElement!.style;
      style.setProperty("--hit-x",((x+w/2)/view.w*100)+"%");
      style.setProperty("--hit-y",((y+h/2)/view.h*100)+"%");
      style.setProperty("--hit-w",(w/view.w*100)+"%");
      style.setProperty("--hit-h",(h/view.h*100)+"%");
    }
  }

  async function open(chapter:number,follow=false) {
    const id=++ticket;
    const previous=state.chapter;
    pointer=-1; origin=null; cut=undefined;
    loading=true; failed=false;
    if (!follow) {
      state=start(chapter,(host?.reduced??motion.matches));
      scene=build=undefined;
      signal();
    }
    if (context) {
      try {
        const factory=(await scenes[chapter]()).default;
        // A cached scene can arrive before its dialog has a size.
        while (!view && !disposed && id===ticket) await new Promise(requestAnimationFrame);
        if (disposed || id!==ticket) return;
        const target=scene?.target;
        let frame:HTMLCanvasElement|undefined;
        if (follow && (!(host?.reduced??motion.matches) || previous===0)) {
          frame=layer(view.w,view.h,view.pixel,c=>c.drawImage(canvas,0,0,view.w,view.h));
          if (!previous) photo=frame;
        }
        // A shared link to Quicture has no earlier frame to carry in.
        if (chapter===1 && !photo) {
          photo=await crossingPhoto();
          if (disposed || id!==ticket) return;
        }
        if (!chapter || chapter>1) photo=undefined;
        state=start(chapter,(host?.reduced??motion.matches));
        mount(factory);
        const box=previous===1 ? target : (scene as Scene|undefined)?.source;
        // The scene clock starts after the camera move. Composite its
        // opening frame once, so opacity applies to the whole image.
        if (frame && box && !(host?.reduced??motion.matches)) {
          const next=layer(view.w,view.h,view.pixel,c=>scene!.draw(c,state));
          cut={frame,next,box,elapsed:0,zoomIn:previous===1};
        }
      } catch {
        if (disposed || id!==ticket) return;
        // Navigation and case studies stay available if a scene chunk fails.
        state=start(chapter,(host?.reduced??motion.matches));
        scene=build=undefined;
        failed=true;
      }
    } else failed=true;
    oldStep=0; prepared=false;
    loading=false; last=drawn=0;
    if (!host && (chapter || location.hash)&&location.hash!=="#detail-"+slugs[chapter]) history.replaceState(history.state,"","#"+slugs[chapter]);
    signal(); wake();
  }

  function wake() {
    if (disposed || paused || document.hidden || raf) return;
    clearTimeout(timer);
    raf=requestAnimationFrame(render);
  }

  function render(now:number) {
    raf=0;
    if (!scene || !context || document.hidden || !view) return;
    const delta=last?now-last:0;
    last=now;
    const dt=Math.min(.05,delta/1000);
    if (cut) {
      cut.elapsed+=dt;
      if (cut.elapsed>=1.24) { cut=undefined; state.age=0; }
    } else if (!loading) tick(state,dt);
    if (oldStep!==state.step) {
      if (oldStep<state.step) {
        const root=[392,494,587,740][Math.min(3,state.step-1)];
        chime(audio(),cleared(state)?[root,root*1.25,root*1.5]:[root,root*1.5]);
      }
      oldStep=state.step;
    }
    if (!host && !prepared && state.chapter<3 && (state.value>.16 || state.step)) {
      prepared=true;
      void scenes[state.chapter+1]().catch(()=>{});
    }
    signal();
    const slider=range();
    if (slider && slider.valueAsNumber!==Math.round(state.value*100)) slider.valueAsNumber=Math.round(state.value*100);
    const active=!!cut || state.auto || pointer!==-1 || state.drag || state.age<1.95;
    if (active || state.reduced || !drawn || now-drawn>31) {
      context.setTransform(canvas.width/view.w,0,0,canvas.height/view.h,0,0);
      if (cut) camera(context,view,cut);
      else scene.draw(context,state);
      drawn=now;
    }
    if (!host && cleared(state) && state.chapter<3 && !loading && state.age>.94) {
      void open(state.chapter+1,true); return;
    }
    if (host && cleared(state)) return;
    if (state.reduced) {
      const delay=state.settled ? 760 : cleared(state) && state.chapter<3 ? 990 : state.chapter===3 && (state.step===3 || state.step===5) ? 1950 : 0;
      if (delay) timer=window.setTimeout(()=>{state.age=delay/1000;wake();},delay);
      return;
    }
    if (!low && !cut && delta>0) {
      if (delta>24) slow++;
      if (++samples===90) {
        if (slow>=22) { low=true; resize(); }
        samples=slow=0;
      }
    }
    wake();
  }

  function send(input:Action) {
    if (loading || failed || cut) return;
    act(state,input);
    drawn=0; wake();
  }

  function point(e:PointerEvent) {
    const r=canvas.getBoundingClientRect();
    return {x:(e.clientX-r.left)*view.w/r.width,y:(e.clientY-r.top)*view.h/r.height};
  }
  function press(e:PointerEvent) {
    if (!scene || cut || loading || pointer!==-1 || e.button!==0 || cleared(state) || state.settled) return;
    const p=point(e);
    if (state.chapter===1) {
      if (state.step===1 && inside(p,scene.target!,42)) { send("activate"); return; }
      if (!inside(p,scene.source!,72)) return;
      if (!state.step) send("activate");
    }
    if (state.chapter===2 && !state.reduced) send(state.lift ? "drop" : "lift");
    pointer=e.pointerId;
    if (e.isTrusted) canvas.setPointerCapture(pointer);
    origin=p; base=state.value; pressTime=e.timeStamp; stepAtPress=state.step;
  }
  function move(e:PointerEvent) {
    if (!origin || e.pointerId!==pointer || !scene) return;
    const p=point(e), dx=(p.x-origin.x)/view.w;
    if (!state.chapter) send(base+dx/.38);
    if (state.chapter===1 && state.step===1) { state.drag=p; drawn=0; wake(); }
    if (state.chapter===3 && scene.source && state.step===stepAtPress) {
      const screen=scene.source;
      if (state.step===0) {
        const direction=origin.x < screen.x+screen.w/2 ? 1 : -1;
        send(base + direction*(p.x-origin.x)/(.28*screen.w));
      }
      if (state.step===1) send(base+(p.x-origin.x)/(.58*screen.w));
    }
  }
  function release(e:PointerEvent) {
    if (!origin || e.pointerId!==pointer) return;
    pointer=-1;
    const p=point(e),tap=Math.hypot(p.x-origin.x,p.y-origin.y)<14;
    origin=null;
    if (state.chapter===2 && !state.reduced && (e.timeStamp-pressTime>380 || e.type==="pointercancel")) send("drop");
    if (e.type==="pointercancel" || !scene) { state.drag=null; wake(); return; }
    if (state.chapter===1 && state.step===1 && inside(p,scene.target!,52)) send("activate");
    else if (state.chapter===2 && state.reduced) send("activate");
    else if (tap && (!state.chapter || (state.chapter===3 && state.step===stepAtPress && state.step<2))) send("activate");
    state.drag=null; wake();
  }

  function change() {
    state.reduced=(host?.reduced??motion.matches);
    if ((host?.reduced??motion.matches)) { state.lift=false; state.auto=false; }
    resize();
  }
  function visibility() {
    if (document.hidden||paused) {
      cancelAnimationFrame(raf); clearTimeout(timer);
      raf=0; last=0;
    } else wake();
  }
  function hash(event?:HashChangeEvent) {
    // WebKit can deliver a pending router update between popstate and
    // hashchange. Read the destination captured by the navigation itself.
    if(event){
      const url=new URL(event.newURL);
      if(url.origin!==location.origin||url.pathname!==location.pathname)return;
      if(url.hash!==location.hash&&/^#(?:detail-)?(?:fleetview|quicture|hackcanada|now)$/.test(url.hash))
        history.replaceState(history.state,"",url.hash);
    }
    void open(hashChapter());
  }

  const observer=new ResizeObserver(resize);
  observer.observe(canvas);
  canvas.addEventListener("pointerdown",press);
  canvas.addEventListener("pointermove",move);
  canvas.addEventListener("pointerup",release);
  canvas.addEventListener("pointercancel",release);
  motion.addEventListener("change",change);
  document.addEventListener("visibilitychange",visibility);
  if (!host) window.addEventListener("hashchange",hash);
  resize();
  if (host) void open(host.chapter); else hash();
  return {
    pause(value:boolean){paused=value;visibility()},
    layers(mask:number){if(view){view.layers=mask;drawn=0;wake()}},
    picture:()=>photo,
    position:()=>state.value,
    send, jump: (chapter:number) => { void open(chapter); },
    skip() {
      if (state.chapter<3) void open(state.chapter+1);
      else {
        // A late scene import must never take the visitor back to the task.
        ticket++; loading=failed=false; cut=undefined;
        pointer=-1; origin=null;
        state={...start(3,(host?.reduced??motion.matches)),step:6};
        wake(); signal();
      }
    },
    destroy() {
      disposed=true;
      clearTimeout(timer); cancelAnimationFrame(raf);
      observer.disconnect();
      motion.removeEventListener("change",change);
      document.removeEventListener("visibilitychange",visibility);
      window.removeEventListener("hashchange",hash);
      canvas.removeEventListener("pointerdown",press);
      canvas.removeEventListener("pointermove",move);
      canvas.removeEventListener("pointerup",release);
      canvas.removeEventListener("pointercancel",release);
    },
  };
}

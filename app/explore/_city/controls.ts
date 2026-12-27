import type { Command } from "../../../city/game";
import type { Settings } from "../../../city/save";
import { clamp } from "../../../city/spatial";
import type { Go } from "./hud";

export type Hand="keys"|"pad"|"touch";
type Host={
  settings:()=>Settings;live:()=>boolean;riding:()=>string|undefined;room:()=>unknown;offered:()=>boolean;view:()=>number;reading:()=>boolean;panel:()=>boolean;menu:(go:Go)=>void;
  look:(x:number,y:number)=>void;map:(on?:boolean)=>void;job:()=>void;aim:(x:number,y:number)=>void;nudge:(x:number,y:number)=>void;spread:(dx:number,dy:number,by?:number,x?:number,y?:number)=>boolean;turn:(n:number)=>void;off:()=>boolean;press:()=>void;wake:()=>void;
  // The next station on the car radio.
  tune:()=>void;
};
type Finger={side:"move"|"look";x:number;y:number;x0:number;y0:number;far:number;turned?:boolean};
const arrows:Record<string,string>={ArrowUp:"up",ArrowDown:"down",ArrowLeft:"left",ArrowRight:"right",ShiftRight:"run",KeyF:"door"},air=["veer","slow"];
const steers=["up","down","left","right","run"];
// What a key does while a panel is up.
const picks:Record<string,Go>={up:"up",left:"left",down:"down",right:"right",act:"press"},codes:Record<string,Go>={Enter:"press",NumpadEnter:"press",Escape:"close"};
const typing=(t:EventTarget|null)=>t instanceof HTMLElement&&!!t.closest('input,select,textarea,[contenteditable="true"],[role="textbox"]');
// Keys and mouse, thumbs on glass, or a pad. Whatever was touched last is the hand in use.
export class Controls {
  el:HTMLCanvasElement;host:Host;using:Hand=matchMedia("(pointer: coarse)").matches?"touch":"keys";
  down=new Set<string>();fingers=new Map<number,Finger>();pad=new Set<number>();buttons:number[]=[];stick:{x:number;y:number;run:boolean;push?:boolean}={x:0,y:0,run:false};axes=[0,0,0,0];controller?:number;
  taps=new Set<string>();stale=true;rode?:string;turned=0;latch=false;pressed=false;way:"act"|"jump"|"drift"="act";spent=new Set<number>();tilt=-1;took=false;lean=[0,0];wing:{yaw:number;throttle?:number}={yaw:0};paper?:{id:number;x:number;y:number};papers=new Map<number,readonly [number,number]>();buzzed=0;pinched=-1e4;power=0;letters?:Map<string,string>;drag?:{x:number;y:number};asked=false;off=new AbortController();
  constructor(el:HTMLCanvasElement,host:Host){
    this.el=el;this.host=host;const o={signal:this.off.signal};
    addEventListener("keydown",this.key,o);addEventListener("keyup",this.up,o);addEventListener("blur",this.clear,o);
    // The glass turned under a thumb that never let go, so only the numbers moved: its next move says how far. Until then the ring stays where it can be seen.
    const show=()=>{for(const f of this.fingers.values())if(f.turned){const x=clamp(f.x0,84,innerWidth-84)-f.x0,y=clamp(f.y0,84,innerHeight-84)-f.y0;f.x0+=x;f.x+=x;f.y0+=y;f.y+=y}};
    matchMedia("(orientation:portrait)").addEventListener("change",()=>{for(const f of this.fingers.values())f.turned=true;show();setTimeout(show,250)},o);
    el.addEventListener("pointerdown",this.press,o);addEventListener("pointermove",this.move,o);addEventListener("pointerup",this.lift,o);addEventListener("pointercancel",this.cancel,o);
    document.addEventListener("pointerlockchange",this.lock,o);document.addEventListener("visibilitychange",()=>{if(document.hidden)this.clear()},o);
    addEventListener("pointerup",e=>{if(e.pointerType!=="touch")this.down.delete("click")},o);addEventListener("gamepaddisconnected",()=>{this.pad.clear();this.axes=[0,0,0,0];this.buttons=[]},o);el.addEventListener("contextmenu",e=>e.preventDefault(),o);
    el.addEventListener("wheel",this.wheel,{...o,passive:false});
    void (navigator as {keyboard?:{getLayoutMap?:()=>Promise<Map<string,string>>}}).keyboard?.getLayoutMap?.().then(m=>{this.letters=m}).catch(()=>{});
  }
  get locked(){return document.pointerLockElement===this.el}
  // A key with no job of its own does what the letter printed on it says. The rudder and the throttle lever only have jobs in a plane.
  name(code:string,key="",all=this.host.riding()==="plane"){const {keys}=this.host.settings();return Object.keys(keys).find(k=>keys[k]===code&&(all||!air.includes(k)))??arrows[code]??Object.keys(keys).find(k=>keys[k]==="Key"+key.toUpperCase())}
  // What is printed on the key.
  label(name:string){
    const {keys}=this.host.settings(),code=keys[name]??(name==="door"?"KeyF":""),plain=code.replace(/^Key|^Digit|^Arrow/,"").replace(/(Left|Right)$/,"").replace("Control","Ctrl"),own=this.letters?.get(code);
    if(!own||["map","act"].includes(name)&&![...this.letters!].some(([c,l])=>l.toUpperCase()===plain&&this.name(c)!==undefined&&this.name(c)!==name))return plain;return own.toUpperCase();
  }
  // Down until it is let go, and never missed however short the press.
  hold(name:string,on=true){if(on){this.down.add(name);this.taps.add(name)}else this.down.delete(name)}
  key=(e:KeyboardEvent)=>{
    if(e.defaultPrevented||e.metaKey||e.ctrlKey||e.altKey||e.isComposing)return;
    const text=typing(e.target),panel=this.host.panel();if(panel?e.code==="Tab"||text&&!codes[e.code]:text)return;
    const link=e.target instanceof HTMLElement&&e.target.closest("a,button"),reading=this.host.reading(),name=e.code==="Escape"?"map":this.name(e.code,e.key),steer=!!name&&(steers.includes(name)||air.includes(name));
    if(panel){
      const go=codes[e.code]??(e.code==="Space"?"press":picks[name??""]);if(!text)this.using="keys";if(!go)return;e.preventDefault();if(e.repeat&&(go==="press"||go==="close"))return;this.host.wake();this.host.menu(go);return;
    }
    // Held through the loading screen, a key counts from the first frame.
    if(!this.host.live()){if(steer)this.down.add(name);return}
    if(reading&&(e.code==="Tab"||e.code==="Enter"||name==="act"||name==="hop")){e.preventDefault();if(e.code==="Tab")this.host.turn(e.shiftKey?-1:1);else if(!e.repeat){this.host.wake();this.host.press()}return}
    if(!name&&e.code==="KeyT"&&!e.repeat&&!reading&&this.host.riding()){this.host.wake();this.host.tune();return}
    if(!name||e.code==="Tab")return;e.preventDefault();this.host.wake();if(link)this.el.focus({preventScroll:true});if(e.repeat&&!steer)return;this.using="keys";
    if(name==="map")this.host.map();else if(name==="job")this.host.job();else if(reading&&e.code.startsWith("Arrow"))this.down.add("point:"+name);else if(steer)this.down.add(name);else this.hold(name);
  };
  // A Mac never says that a key went up while Cmd was down.
  up=(e:KeyboardEvent)=>{if(e.key==="Meta"){this.down.clear();return}for(const all of [true,false]){const name=this.name(e.code,e.key,all);if(!name)continue;this.down.delete(name);this.down.delete("point:"+name)}};
  lock=()=>{if(!this.locked&&this.asked&&this.host.live()&&document.hasFocus()&&!this.host.reading()&&!this.host.panel())this.host.map(true);this.asked=this.locked};
  // A panel needs a pointer that can be seen. Closing it hides the pointer again.
  free(on:boolean){
    if(on){this.clear();if(this.locked){this.asked=false;this.took=true;document.exitPointerLock()}}
    else{for(const [i,b] of this.buttons.entries())if(b)this.spent.add(i);if(this.took){this.took=false;this.grab()}}
  }
  grab(){try{const p=this.el.requestPointerLock() as Promise<void>|undefined;p?.catch?.(()=>{})}catch{}}
  at(e:MouseEvent){const b=this.el.getBoundingClientRect();return [(e.clientX-b.left)/b.width*2-1,1-(e.clientY-b.top)/b.height*2] as const}
  // One side of the glass walks and the other looks. The map has a stamp that swaps them.
  rest(e:PointerEvent){
    const b=this.el.getBoundingClientRect(),walking=[...this.fingers.values()].some(f=>f.side==="move"),side=!walking&&e.clientX-b.left<b.width*.46!==this.host.settings().leftHand?"move":"look";
    this.fingers.set(e.pointerId,{side,x:e.clientX,y:e.clientY,x0:e.clientX,y0:e.clientY,far:0});
  }
  press=(e:PointerEvent)=>{
    const live=this.host.live();if(this.host.panel()){e.preventDefault();return}if(live){this.host.wake();this.el.focus({preventScroll:true})}
    if(e.pointerType==="touch"){
      e.preventDefault();this.using="touch";
      // Paper answers when the finger lifts. A touch beside it puts the map away and walks on.
      if(live&&this.host.reading()){this.host.aim(...this.at(e));if(!this.host.off()){this.paper=this.paper?{...this.paper,x:1e9}:{id:e.pointerId,x:e.clientX,y:e.clientY};this.papers.set(e.pointerId,this.at(e));if(this.papers.size>1)this.pinched=e.timeStamp;return}this.host.map(false);this.rest(e);return}
      this.rest(e);return;
    }
    if(!live)return;this.using="keys";
    // The mouse marks the map as it lets go, unless it has dragged the sheet about.
    if(this.host.reading()){if(!this.locked)this.host.aim(...this.at(e));this.paper={id:e.pointerId,x:0,y:0};return}
    // The first click only takes the pointer. From then on a click is a punch, on foot.
    if(!this.locked){this.drag={x:e.clientX,y:e.clientY};this.grab();return}
    if(!this.host.riding())this.hold("click");
  };
  // The wheel brings the map closer, right where the cursor is.
  wheel=(e:WheelEvent)=>{if(!this.host.live()||!this.host.reading())return;e.preventDefault();this.using="keys";this.host.spread(0,0,Math.exp(-clamp(e.deltaY*(e.deltaMode?30:1),-240,240)*.0016),...(this.locked?[]:this.at(e)))};
  move=(e:PointerEvent)=>{
    const s=this.host.settings(),flip=s.invert?-1:1;
    if(e.pointerType==="touch"){
      const from=this.papers.get(e.pointerId);
      if(from){
        // One finger moves a sheet that has been spread, or points. Two spread it.
        const to=this.at(e),other=[...this.papers].find(([id])=>id!==e.pointerId)?.[1],w=this.el.clientWidth,h=this.el.clientHeight,far=(a:readonly number[],b:readonly number[])=>Math.max(24,Math.hypot((a[0]-b[0])*w,(a[1]-b[1])*h));this.papers.set(e.pointerId,to);
        if(other)this.host.spread((to[0]-from[0])/2,(to[1]-from[1])/2,far(to,other)/far(from,other),(to[0]+other[0])/2,(to[1]+other[1])/2);else if(!this.host.spread(to[0]-from[0],to[1]-from[1]))this.host.aim(...to);return;
      }
      const f=this.fingers.get(e.pointerId);if(!f){if(e.target===this.el&&!this.host.reading()&&!this.host.panel())this.rest(e);return}if(f.turned){f.x0+=e.clientX-f.x;f.y0+=e.clientY-f.y;f.x=e.clientX;f.y=e.clientY;f.turned=false}const dx=e.clientX-f.x,dy=e.clientY-f.y;f.x=e.clientX;f.y=e.clientY;f.far=Math.max(f.far,Math.hypot(e.clientX-f.x0,e.clientY-f.y0));
      if(f.side==="look"){if(f.far>9)this.host.look(-dx*.0062*s.look,dy*.0042*s.look*flip);return}
      // The stick floats under the thumb and follows it past the rim.
      const r=52,x=e.clientX-f.x0,y=e.clientY-f.y0,d=Math.hypot(x,y);this.stick={x:clamp(x/r,-1,1),y:clamp(-y/r,-1,1),run:d>r*.97,push:-y>r*.97};if(d>r*1.8){f.x0+=x*(1-r*1.8/d);f.y0+=y*(1-r*1.8/d)}return;
    }
    if(!this.host.live())return;
    if(this.paper&&e.buttons&&this.host.reading()){const {paper}=this,{movementX:x,movementY:y}=e;paper.x+=x;paper.y+=y;if(this.host.spread(x/this.el.clientWidth*2,-y/this.el.clientHeight*2))return}
    if(this.locked){if(Math.abs(e.movementX)+Math.abs(e.movementY)>400)return;if(this.host.reading())this.host.nudge(e.movementX*1.5,e.movementY*1.5);else this.host.look(-e.movementX*.0023*s.look,e.movementY*.0019*s.look*flip)}
    else if(this.host.reading())this.host.aim(...this.at(e));
    else if(this.drag&&e.buttons){this.host.look(-(e.clientX-this.drag.x)*.0046*s.look,(e.clientY-this.drag.y)*.0034*s.look*flip);this.drag={x:e.clientX,y:e.clientY}}
  };
  lift=(e:PointerEvent)=>{
    this.papers.delete(e.pointerId);
    // On a phone sound may only start as a finger lifts.
    if(this.host.live())this.host.wake();this.drag=undefined;const paper=this.paper;
    // Only a tap marks the paper. A drag or a pinch is somebody looking around.
    if(paper&&e.pointerType!=="touch"){this.paper=undefined;if(this.host.live()&&this.host.reading()&&Math.hypot(paper.x,paper.y)<7)this.host.press();return}
    if(this.papers.size)this.pinched=e.timeStamp;if(paper?.id===e.pointerId){this.paper=undefined;if(e.timeStamp-this.pinched>450&&this.host.live()&&this.host.reading()&&Math.hypot(e.clientX-paper.x,e.clientY-paper.y)<14){this.host.aim(...this.at(e));this.host.press()}return}
    const f=this.fingers.get(e.pointerId);if(!f)return;this.fingers.delete(e.pointerId);if(f.side==="move")this.stick={x:0,y:0,run:false};
  };
  get thumb(){const f=[...this.fingers.values()].find(f=>f.side==="move");if(!f)return;const {x,y,run}=this.stick;return {x:f.x0,y:f.y0,dx:x*52,dy:-y*52,run}}
  cancel=(e:PointerEvent)=>{this.papers.delete(e.pointerId);if(this.paper?.id===e.pointerId)this.paper=undefined;const f=this.fingers.get(e.pointerId);this.fingers.delete(e.pointerId);if(f?.side==="move")this.stick={x:0,y:0,run:false}};
  poll(dt:number){
    if(this.host.reading()){const on=(k:string)=>+this.down.has("point:"+k),x=on("right")-on("left"),y=on("down")-on("up");if(x||y)this.host.nudge(x*660*dt,y*660*dt)}
    let list:(Gamepad|null)[]=[];try{list=navigator.getGamepads?[...navigator.getGamepads()]:[]}catch{}
    // With several pads plugged in, the one being pressed is the one in use.
    const pads=list.filter((o):o is Gamepad=>!!o?.connected&&o.mapping==="standard"),busy=(o?:Gamepad)=>!!o&&(o.buttons.some(b=>b.pressed)||o.axes.some(n=>Math.abs(n)>.4)),same=pads.find(o=>o.index===this.controller),p=busy(same)?same:pads.find(busy)??same??pads[0];
    if(!p)return;if(p.index!==this.controller){this.controller=p.index;this.pad.clear()}const s=this.host.settings(),z=s.deadzone;
    this.buttons=p.buttons.map(b=>clamp((b.value-.08)/.92));const b=(i:number)=>this.buttons[i]??0;for(const i of this.spent)if(!b(i))this.spent.delete(i);
    this.axes=[0,1,2,3].map(i=>{const n=p.axes[i]??0;return clamp(Math.sign(n)*clamp((Math.abs(n)-z)/(1-z))+(i?i===1?b(13)-b(12):0:b(15)-b(14)),-1,1)});
    if(this.axes.some(n=>Math.abs(n)>.1))this.using="pad";const live=this.host.live(),panel=this.host.panel();
    p.buttons.forEach((b,i)=>{
      if(b.pressed&&(this.stale||panel||this.host.reading()))this.spent.add(i);const fresh=b.pressed&&!this.pad.has(i)&&!this.stale;if(b.pressed)this.pad.add(i);else this.pad.delete(i);if(!fresh||!live)return;this.using="pad";this.host.wake();
      if(panel){const go=({0:"press",1:"close",2:"press",12:"up",13:"down",14:"left",15:"right"} as Record<number,Go>)[i];if(go)this.host.menu(go)}
      else if(i===3||i===9)this.host.map();else if(i===4&&this.host.riding()!=="plane"&&!this.host.reading())this.host.job();else if(i===15&&this.host.riding()&&!this.host.reading())this.host.tune();else if(this.host.reading()){if(i===0||i===2)this.host.press();if(i===1)this.host.map(false)}
      else{const k=({0:"hop",1:"act",2:"act",8:"reset"} as Record<number,string>)[i];if(k)this.taps.add(k)}
    });
    this.stale=false;if(!live)return;
    const curve=(n:number)=>n*(.3+.7*Math.abs(n)),[lx,ly,rx,ry]=this.axes;
    // On a panel the stick steps from row to row.
    if(panel){const far=Math.abs(lx)>.55||Math.abs(ly)>.55;if(!far||b(12)+b(13)+b(14)+b(15)>0)this.tilt=-1;else if(this.tilt===-1||(this.tilt-=dt)<=0){this.host.menu(Math.abs(ly)>=Math.abs(lx)?ly<0?"up":"down":lx<0?"left":"right");this.tilt=this.tilt===-1?.38:.17}return}
    if(this.host.reading())this.host.nudge((lx+rx)*620*dt,(ly+ry)*620*dt);else if(rx||ry)this.host.look(-curve(rx)*3*dt*s.look,curve(ry)*1.7*dt*s.look*(s.invert?-1:1));
  }
  sample():Command{
    const {taps}=this,on=(k:string)=>+(this.down.has(k)||taps.has(k)),b=(i:number)=>this.spent.has(i)?0:this.buttons[i]??0,riding=this.host.riding(),shut=this.host.reading()||this.host.panel(),place=riding+" "+this.host.room();
    // Two quick taps on one button never undo what the first one did, because by then the button means something else.
    if(this.rode!==place){if(this.rode)this.turned=36;this.rode=place;this.latch=true}
    const [px,py]=shut?[0,0]:[this.axes[0],-this.axes[1]];
    const x=on("right")-on("left")+px+this.stick.x,y=on("up")-on("down")+(riding&&(b(7)||b(6))?b(7)-b(6):py)+this.stick.y;
    if(riding==="plane"){const cmd=this.fly(on,b,shut);if(this.held(!!cmd.act||!!cmd.jump))cmd.act=cmd.jump=false;taps.clear();return cmd}
    const click=!!on("click"),act=!shut&&(!!on("act")||click||!!on("door")||b(1)>0||b(2)>0),hop=!shut&&(!!on("hop")||b(0)>0),out={x:clamp(x,-1,1),y:clamp(y,-1,1),click:click&&!on("act"),talk:!!on("act")&&this.using==="keys"||b(2)>0,sprint:!!on("run")||b(10)>0||b(5)>0||!!(riding?this.stick.push:this.stick.run),reset:!shut&&(!!on("reset")||b(8)>0),view:this.host.view(),...this.wheels(riding,act,hop,!!on("door"))};
    taps.clear();return out;
  }
  // Counted in steps of the game, so a slow machine holds a press no longer than a fast one.
  held(any:boolean){if(this.turned>0)this.turned--;if(!any&&!this.turned)this.latch=false;return this.latch}
  // The key that got him in gets him out again, and the one that jumps slides the back round. On glass each button says what it does.
  // A press belongs to whatever it meant when it went down, so the one that opened the door does not also shut it.
  wheels(riding:string|undefined,act:boolean,hop:boolean,door:boolean){
    const held=this.held(act||hop);
    if(act&&!this.pressed)this.way=door?"jump":this.host.offered()?"act":this.using==="touch"?"drift":"jump";this.pressed=act;
    if(held)return {act:false,jump:false,drift:false};if(!riding)return {act,jump:hop};
    const on=(way:string)=>act&&this.way===way;return this.using==="touch"?{act:on("act"),jump:hop||on("jump"),drift:on("drift")}:{act:on("act"),jump:on("jump"),drift:hop};
  }
  // Stick, rudder and throttle. A key eases in, so a tap trims, and a hold banks it for a turn and no further. Pulling back climbs unless the camera is inverted too.
  fly(on:(k:string)=>number,b:(i:number)=>number,shut:boolean):Command{
    const soft=(n:number)=>n*(.45+.55*Math.abs(n)),key=(i:number,a:number)=>{const l=this.lean;return l[i]=a?a*Math.min(1,l[i]*a>0?Math.abs(l[i])+.06:.4):0},pad=shut?[0,0]:this.axes,{x:sx,y:sy}=this.stick;
    // Whoever still has the throttle key down as he pulls back means the pull. Such a pair is no throttle either way.
    const {invert}=this.host.settings(),both=on("up")&&on("down"),nose=key(1,both?invert?1:-1:on("up")-on("down")),hand=soft(sy)-soft(pad[1]),y=clamp((both?0:nose)+hand,-1,1),tip=clamp(nose+hand,-1,1),x=clamp(key(0,on("right")-on("left"))*.78+soft(pad[0])+soft(sx)*(this.stick.run?1:.6),-1,1);
    return {x,y,pitch:invert?tip:-tip,yaw:clamp(+this.down.has("act")-on("veer")+b(5)-b(4)+this.wing.yaw,-1,1),power:clamp(on("run")-on("slow")+b(7)-b(6),-1,1),throttle:this.wing.throttle,
      sprint:!!on("run")||b(7)>.5,jump:!shut&&(!!on("hop")||!!on("door")||b(0)>0),act:!shut&&(!!on("act")||b(1)>0||b(2)>0),reset:!shut&&(!!on("reset")||b(8)>0),view:this.host.view()};
  }
  rumble(strong:number,weak:number,ms:number){
    const now=performance.now(),power=strong+weak;if(now<this.buzzed&&power<=this.power)return;this.buzzed=now+ms*.5;this.power=power;
    try{
      if(this.using==="pad"&&this.controller!==undefined)void navigator.getGamepads()[this.controller]?.vibrationActuator?.playEffect("dual-rumble",{duration:ms,strongMagnitude:clamp(strong),weakMagnitude:clamp(weak)}).catch(()=>{});
      else if(this.using==="touch")navigator.vibrate?.(Math.round(clamp(ms*Math.max(strong,weak*.6)*.4,5,55)));
    }catch{}
  }
  clear=()=>{this.wing={yaw:0};this.down.clear();this.fingers.clear();this.stick={x:0,y:0,run:false};this.axes=[0,0,0,0];this.taps.clear();this.stale=true;this.drag=this.paper=undefined};
  dispose(){this.off.abort();this.clear();if(this.locked){this.asked=false;document.exitPointerLock()}}
}

import type { Command } from "../../../city/game";
import type { Settings } from "../../../city/save";
import { clamp } from "../../../city/spatial";

export type Hand="keys"|"pad"|"touch";
type Host={
  settings:()=>Settings;live:()=>boolean;riding:()=>string|undefined;fresh:()=>boolean;slow:()=>boolean;near:()=>boolean;view:()=>number;reading:()=>boolean;
  look:(x:number,y:number)=>void;map:(on?:boolean)=>void;aim:(x:number,y:number)=>void;nudge:(x:number,y:number)=>void;turn:(n:number)=>void;off:()=>boolean;press:()=>void;wake:()=>void;self:(x:number,y:number)=>boolean;
};
type Finger={side:"move"|"look";x:number;y:number;x0:number;y0:number;at:number;far:number;id:number};
const arrows:Record<string,string>={ArrowUp:"up",ArrowDown:"down",ArrowLeft:"left",ArrowRight:"right",ShiftRight:"run"};
const held=["up","down","left","right","run","hop"];
const typing=(t:EventTarget|null)=>t instanceof HTMLElement&&!!t.closest('input,select,textarea,[contenteditable="true"],[role="textbox"]');
// Keys and mouse, thumbs on glass, or a pad. Whatever was touched last is the hand in use.
export class Controls {
  el:HTMLCanvasElement;host:Host;using:Hand=matchMedia("(pointer: coarse)").matches?"touch":"keys";
  down=new Set<string>();fingers=new Map<number,Finger>();pad=new Set<number>();buttons:number[]=[];stick:{x:number;y:number;run:boolean;push?:boolean}={x:0,y:0,run:false};axes=[0,0,0,0];controller?:number;
  act=0;hop=0;stale=true;spent=false;tapped=0;paper?:{id:number;x:number;y:number};buzzed=0;power=0;letters?:Map<string,string>;drag?:{x:number;y:number};asked=false;off=new AbortController();
  constructor(el:HTMLCanvasElement,host:Host){
    this.el=el;this.host=host;const o={signal:this.off.signal};
    addEventListener("keydown",this.key,o);addEventListener("keyup",this.up,o);addEventListener("blur",this.clear,o);
    el.addEventListener("pointerdown",this.press,o);addEventListener("pointermove",this.move,o);addEventListener("pointerup",this.lift,o);addEventListener("pointercancel",this.cancel,o);
    document.addEventListener("pointerlockchange",this.lock,o);document.addEventListener("visibilitychange",()=>{if(document.hidden)this.clear()},o);
    addEventListener("gamepaddisconnected",()=>{this.pad.clear();this.axes=[0,0,0,0];this.buttons=[]},o);el.addEventListener("contextmenu",e=>e.preventDefault(),o);
    void (navigator as {keyboard?:{getLayoutMap?:()=>Promise<Map<string,string>>}}).keyboard?.getLayoutMap?.().then(m=>{this.letters=m}).catch(()=>{});
  }
  get locked(){return document.pointerLockElement===this.el}
  // A key with no job of its own does what the letter printed on it says.
  name(code:string,key=""){const {keys}=this.host.settings();return Object.keys(keys).find(k=>keys[k]===code)??arrows[code]??Object.keys(keys).find(k=>keys[k]==="Key"+key.toUpperCase())}
  // What is printed on the key.
  label(name:string){
    const {keys}=this.host.settings(),code=keys[name]??"",plain=code.replace(/^Key|^Digit|^Arrow/,"").replace(/(Left|Right)$/,"").replace("Control","Ctrl"),own=this.letters?.get(code);
    if(!own||["map","act"].includes(name)&&![...this.letters!].some(([c,l])=>l.toUpperCase()===plain&&this.name(c)!==undefined&&this.name(c)!==name))return plain;return own.toUpperCase();
  }
  key=(e:KeyboardEvent)=>{
    if(e.defaultPrevented||e.metaKey||e.ctrlKey||e.altKey||e.isComposing||typing(e.target))return;
    const link=e.target instanceof HTMLElement&&e.target.closest("a,button"),reading=this.host.reading(),name=e.code==="Escape"?"map":this.name(e.code,e.key),steer=!!name&&name!=="hop"&&held.includes(name);
    // Held through the loading screen, a key counts from the first frame.
    if(!this.host.live()){if(steer)this.down.add(name);return}
    if(reading&&(e.code==="Tab"||e.code==="Enter"||name==="act"||name==="hop")){e.preventDefault();if(e.code==="Tab")this.host.turn(e.shiftKey?-1:1);else if(!e.repeat){this.host.wake();this.host.press()}return}
    if(!name||e.code==="Tab")return;e.preventDefault();this.host.wake();if(link)this.el.focus({preventScroll:true});if(e.repeat&&!steer)return;this.using="keys";
    if(name==="map")this.host.map();else if(name==="act")this.act=1;else{if(name==="hop")this.hop=performance.now()+130;this.down.add(reading&&e.code.startsWith("Arrow")?"point:"+name:name)}
  };
  // A Mac never says that a key went up while Cmd was down.
  up=(e:KeyboardEvent)=>{if(e.key==="Meta"){this.down.clear();return}const name=this.name(e.code,e.key);if(name){this.down.delete(name);this.down.delete("point:"+name)}};
  lock=()=>{if(!this.locked&&this.asked&&this.host.live()&&document.hasFocus()&&!this.host.reading())this.host.map(true);this.asked=this.locked};
  at(e:PointerEvent){const b=this.el.getBoundingClientRect();return [(e.clientX-b.left)/b.width*2-1,1-(e.clientY-b.top)/b.height*2] as const}
  // One thumb walks and any other looks. The first to walk may land on either side, and keeps that side.
  hold(e:PointerEvent){
    const b=this.el.getBoundingClientRect(),walking=[...this.fingers.values()].some(f=>f.side==="move"),side=!walking&&(this.host.fresh()||e.clientX-b.left<b.width*.46!==this.host.settings().leftHand)?"move":"look";
    this.fingers.set(e.pointerId,{side,x:e.clientX,y:e.clientY,x0:e.clientX,y0:e.clientY,at:performance.now(),far:0,id:e.pointerId});
  }
  press=(e:PointerEvent)=>{
    const live=this.host.live();if(live){this.host.wake();this.el.focus({preventScroll:true})}
    if(e.pointerType==="touch"){
      e.preventDefault();this.using="touch";
      // Paper answers when the finger lifts. A touch beside it puts the map away and walks on.
      if(live&&this.host.reading()){this.host.aim(...this.at(e));if(!this.host.off()){this.paper=this.paper?{...this.paper,x:1e9}:{id:e.pointerId,x:e.clientX,y:e.clientY};return}this.host.map(false);this.hold(e);this.fingers.get(e.pointerId)!.far=99;return}
      this.hold(e);return;
    }
    if(!live)return;this.using="keys";
    if(this.host.reading()){if(!this.locked)this.host.aim(...this.at(e));this.host.press();return}
    if(!this.locked){this.drag={x:e.clientX,y:e.clientY};try{const p=this.el.requestPointerLock() as Promise<void>|undefined;p?.catch?.(()=>{})}catch{}}
    if(!this.host.riding())this.act=1;
  };
  move=(e:PointerEvent)=>{
    const s=this.host.settings(),flip=s.invert?-1:1;
    if(e.pointerType==="touch"){
      if(this.paper?.id===e.pointerId){this.host.aim(...this.at(e));return}
      const f=this.fingers.get(e.pointerId);if(!f){if(e.target===this.el&&!this.host.reading())this.hold(e);return}const dx=e.clientX-f.x,dy=e.clientY-f.y;f.far=Math.max(f.far,Math.hypot(e.clientX-f.x0,e.clientY-f.y0));
      if(f.side==="look"){
        // A flick is a jump, so a fast stroke up or down leaves the camera alone.
        if(performance.now()-f.at<170&&Math.abs(e.clientY-f.y0)>Math.abs(e.clientX-f.x0)*1.4)return;
        f.x=e.clientX;f.y=e.clientY;if(f.far>9)this.host.look(-dx*.0062*s.look,dy*.0042*s.look*flip);return;
      }
      // The stick floats under the thumb and follows it past the rim.
      const r=52,x=e.clientX-f.x0,y=e.clientY-f.y0,d=Math.hypot(x,y);if(d>24&&this.host.fresh())s.leftHand=f.x0>innerWidth/2;this.stick={x:clamp(x/r,-1,1),y:clamp(-y/r,-1,1),run:d>r*1.35,push:-y>r*1.35};if(d>r*1.8){f.x0+=x*(1-r*1.8/d);f.y0+=y*(1-r*1.8/d)}return;
    }
    if(!this.host.live())return;
    if(this.locked){if(Math.abs(e.movementX)+Math.abs(e.movementY)>400)return;if(this.host.reading())this.host.nudge(e.movementX*1.5,e.movementY*1.5);else this.host.look(-e.movementX*.0023*s.look,e.movementY*.0019*s.look*flip)}
    else if(this.host.reading())this.host.aim(...this.at(e));
    else if(this.drag&&e.buttons){this.host.look(-(e.clientX-this.drag.x)*.0046*s.look,(e.clientY-this.drag.y)*.0034*s.look*flip);this.drag={x:e.clientX,y:e.clientY}}
  };
  // A tap acts and a flick up jumps, on foot and at the wheel. At speed it takes two taps to bail out.
  lift=(e:PointerEvent)=>{
    // On a phone sound may only start as a finger lifts.
    if(this.host.live())this.host.wake();this.drag=undefined;const paper=this.paper;
    // Only a tap marks the paper. A drag or a pinch is somebody looking around.
    if(paper?.id===e.pointerId){this.paper=undefined;if(this.host.live()&&this.host.reading()&&Math.hypot(e.clientX-paper.x,e.clientY-paper.y)<14){this.host.aim(...this.at(e));this.host.press()}return}
    const f=this.fingers.get(e.pointerId);if(!f)return;this.fingers.delete(e.pointerId);if(f.side==="move")this.stick={x:0,y:0,run:false};
    const now=performance.now(),dx=e.clientX-f.x0,dy=e.clientY-f.y0;if(now-f.at>280||!this.host.live())return;
    if(f.side==="look"&&dy<-34&&Math.abs(dx)<-dy){this.hop=now+130;return}
    if(f.far>12)return;const riding=this.host.riding(),near=!riding&&this.host.near();
    const bag=this.host.self(...this.at(e));if(riding?now-this.tapped<380||this.host.slow()&&!bag&&f.side==="look":near)this.act=1;else if(bag)this.host.map(true);else if(!riding&&f.side==="look")this.act=1;
    this.tapped=now;
  };
  cancel=(e:PointerEvent)=>{if(this.paper?.id===e.pointerId)this.paper=undefined;const f=this.fingers.get(e.pointerId);this.fingers.delete(e.pointerId);if(f?.side==="move")this.stick={x:0,y:0,run:false}};
  poll(dt:number){
    if(this.host.reading()){const on=(k:string)=>+this.down.has("point:"+k),x=on("right")-on("left"),y=on("down")-on("up");if(x||y)this.host.nudge(x*660*dt,y*660*dt)}
    let list:(Gamepad|null)[]=[];try{list=navigator.getGamepads?[...navigator.getGamepads()]:[]}catch{}
    // With several pads plugged in, the one being pressed is the one in use.
    const pads=list.filter((o):o is Gamepad=>!!o?.connected&&o.mapping==="standard"),busy=(o?:Gamepad)=>!!o&&(o.buttons.some(b=>b.pressed)||o.axes.some(n=>Math.abs(n)>.4)),same=pads.find(o=>o.index===this.controller),p=busy(same)?same:pads.find(busy)??same??pads[0];
    if(!p)return;if(p.index!==this.controller){this.controller=p.index;this.pad.clear()}const s=this.host.settings(),z=s.deadzone;
    this.buttons=p.buttons.map(b=>clamp((b.value-.08)/.92));const b=(i:number)=>this.buttons[i]??0;if(!b(0))this.spent=false;
    this.axes=[0,1,2,3].map(i=>{const n=p.axes[i]??0;return clamp(Math.sign(n)*clamp((Math.abs(n)-z)/(1-z))+(i?i===1?b(13)-b(12):0:b(15)-b(14)),-1,1)});
    if(this.axes.some(n=>Math.abs(n)>.1))this.using="pad";const live=this.host.live();
    p.buttons.forEach((b,i)=>{
      if(b.pressed&&!i&&(this.stale||this.host.reading()))this.spent=true;const fresh=b.pressed&&!this.pad.has(i)&&!this.stale;if(b.pressed)this.pad.add(i);else this.pad.delete(i);if(!fresh||!live)return;this.using="pad";this.host.wake();
      if(i===3||i===8||i===9)this.host.map();else if(this.host.reading()){if(i===0||i===2)this.host.press();if(i===1)this.host.map(false)}else if(i===1||i===2)this.act=1;
    });
    this.stale=false;if(!live)return;
    const curve=(n:number)=>n*(.3+.7*Math.abs(n)),[lx,ly,rx,ry]=this.axes;
    if(this.host.reading())this.host.nudge((lx+rx)*620*dt,(ly+ry)*620*dt);else if(rx||ry)this.host.look(-curve(rx)*3*dt*s.look,curve(ry)*1.7*dt*s.look*(s.invert?-1:1));
  }
  sample():Command{
    const on=(k:string)=>+this.down.has(k),b=(i:number)=>this.buttons[i]??0,riding=this.host.riding(),reading=this.host.reading(),now=performance.now();
    const [px,py]=reading?[0,0]:[this.axes[0],-this.axes[1]];
    const x=on("right")-on("left")+px+this.stick.x,y=on("up")-on("down")+(riding&&(b(7)||b(6))?b(7)-b(6):py)+this.stick.y;
    const still=!!riding&&[...this.fingers.values()].some(f=>f.side==="look"&&f.far<14&&now-f.at>170)&&(riding==="plane"||Math.abs(x)>.3);
    // A second thumb at rest climbs in a plane and slides on wheels. Only a flick or a button hops.
    const act=this.act>0;this.act=0;
    return {x:clamp(x,-1,1),y:clamp(y,-1,1),sprint:!!on("run")||b(10)>0||b(5)>0||!!(riding?this.stick.push:this.stick.run),jump:!reading&&(!!on("hop")||b(0)>0&&!this.spent||this.hop>now||still&&riding==="plane"),slide:still&&riding!=="plane",act:act&&!reading,view:this.host.view()};
  }
  rumble(strong:number,weak:number,ms:number){
    const now=performance.now(),power=strong+weak;if(now<this.buzzed&&power<=this.power)return;this.buzzed=now+ms*.5;this.power=power;
    try{
      if(this.using==="pad"&&this.controller!==undefined)void navigator.getGamepads()[this.controller]?.vibrationActuator?.playEffect("dual-rumble",{duration:ms,strongMagnitude:clamp(strong),weakMagnitude:clamp(weak)}).catch(()=>{});
      else if(this.using==="touch")navigator.vibrate?.(Math.round(clamp(ms*Math.max(strong,weak*.6)*.4,5,55)));
    }catch{}
  }
  clear=()=>{this.down.clear();this.fingers.clear();this.stick={x:0,y:0,run:false};this.axes=[0,0,0,0];this.buttons=[];this.act=0;this.stale=true;this.drag=this.paper=undefined};
  dispose(){this.off.abort();this.clear();if(this.locked){this.asked=false;document.exitPointerLock()}}
}

import type { Command } from "../../../city/game";
import type { Settings } from "../../../city/save";
import { clamp } from "../../../city/spatial";

export type Hand="keys"|"pad"|"touch";
type Host={
  settings:()=>Settings;live:()=>boolean;riding:()=>boolean;view:()=>number;reading:()=>boolean;
  look:(x:number,y:number)=>void;map:(on?:boolean)=>void;aim:(x:number,y:number)=>void;nudge:(x:number,y:number)=>void;press:()=>void;wake:()=>void;self:(x:number,y:number)=>boolean;
};
type Finger={side:"move"|"look";x:number;y:number;x0:number;y0:number;at:number;far:number;id:number};
const arrows:Record<string,string>={ArrowUp:"up",ArrowDown:"down",ArrowLeft:"left",ArrowRight:"right",ShiftRight:"run"};
const held=["up","down","left","right","run","hop"];
const typing=(t:EventTarget|null)=>t instanceof HTMLElement&&!!t.closest('input,select,textarea,[contenteditable="true"],[role="textbox"]');
// Keys and mouse, thumbs on glass, or a pad. Whatever was touched last is the hand in use.
export class Controls {
  el:HTMLCanvasElement;host:Host;using:Hand=matchMedia("(pointer: coarse)").matches?"touch":"keys";
  down=new Set<string>();fingers=new Map<number,Finger>();pad=new Set<number>();buttons:number[]=[];stick={x:0,y:0,run:false};axes=[0,0,0,0];controller?:number;
  act=0;hop=0;stale=true;buzzed=0;drag?:{x:number;y:number};asked=false;off=new AbortController();
  constructor(el:HTMLCanvasElement,host:Host){
    this.el=el;this.host=host;const o={signal:this.off.signal};
    addEventListener("keydown",this.key,o);addEventListener("keyup",this.up,o);addEventListener("blur",this.clear,o);
    el.addEventListener("pointerdown",this.press,o);addEventListener("pointermove",this.move,o);addEventListener("pointerup",this.lift,o);addEventListener("pointercancel",this.cancel,o);
    document.addEventListener("pointerlockchange",this.lock,o);document.addEventListener("visibilitychange",()=>{if(document.hidden)this.clear()},o);
    addEventListener("gamepaddisconnected",()=>{this.pad.clear();this.axes=[0,0,0,0];this.buttons=[]},o);el.addEventListener("contextmenu",e=>e.preventDefault(),o);
  }
  get locked(){return document.pointerLockElement===this.el}
  name(code:string){const {keys}=this.host.settings();return Object.keys(keys).find(k=>keys[k]===code)??arrows[code]}
  key=(e:KeyboardEvent)=>{
    if(!this.host.live()||e.defaultPrevented||e.metaKey||e.ctrlKey||e.altKey||e.isComposing||typing(e.target))return;
    const button=e.target instanceof HTMLElement&&e.target.closest("a,button"),reading=this.host.reading(),name=e.code==="Escape"?"map":this.name(e.code);
    if(button&&(e.code==="Enter"||e.code==="Space"))return;
    if(e.code==="Tab"&&!reading)return;
    if(reading&&(e.code==="Enter"||name==="act"||name==="hop")){e.preventDefault();if(!e.repeat){this.host.wake();this.host.press()}return}
    if(!name)return;e.preventDefault();this.host.wake();if(e.repeat)return;this.using="keys";
    if(name==="map")this.host.map();else if(name==="act")this.act=1;else if(held.includes(name))this.down.add(reading&&e.code.startsWith("Arrow")?"point:"+name:name);
  };
  up=(e:KeyboardEvent)=>{const name=this.name(e.code);if(name){this.down.delete(name);this.down.delete("point:"+name)}};
  lock=()=>{if(!this.locked&&this.asked&&this.host.live()&&document.hasFocus()&&!this.host.reading())this.host.map(true);this.asked=this.locked};
  at(e:PointerEvent){const b=this.el.getBoundingClientRect();return [(e.clientX-b.left)/b.width*2-1,1-(e.clientY-b.top)/b.height*2] as const}
  press=(e:PointerEvent)=>{
    if(!this.host.live())return;this.host.wake();this.el.focus({preventScroll:true});
    if(e.pointerType==="touch"){
      e.preventDefault();this.using="touch";const now=performance.now(),b=this.el.getBoundingClientRect();
      if(this.host.reading()){this.host.aim(...this.at(e));this.host.press();return}
      const side=e.clientX-b.left<b.width*.46!==this.host.settings().leftHand?"move":"look";if([...this.fingers.values()].some(f=>f.side===side&&f.side==="move"))return;
      this.fingers.set(e.pointerId,{side,x:e.clientX,y:e.clientY,x0:e.clientX,y0:e.clientY,at:now,far:0,id:e.pointerId});return;
    }
    this.using="keys";
    if(this.host.reading()){if(!this.locked)this.host.aim(...this.at(e));this.host.press();return}
    if(!this.locked){this.drag={x:e.clientX,y:e.clientY};try{const p=this.el.requestPointerLock() as Promise<void>|undefined;p?.catch?.(()=>{})}catch{}}
    if(!this.host.riding())this.act=1;
  };
  move=(e:PointerEvent)=>{
    if(!this.host.live())return;const s=this.host.settings(),flip=s.invert?-1:1;
    if(e.pointerType==="touch"){
      const f=this.fingers.get(e.pointerId);if(!f)return;const dx=e.clientX-f.x,dy=e.clientY-f.y;f.far=Math.max(f.far,Math.hypot(e.clientX-f.x0,e.clientY-f.y0));
      if(f.side==="look"){
        // A flick is a jump, so a fast stroke up or down leaves the camera alone.
        if(performance.now()-f.at<170&&Math.abs(e.clientY-f.y0)>Math.abs(e.clientX-f.x0)*1.4)return;
        f.x=e.clientX;f.y=e.clientY;if(f.far>9)this.host.look(-dx*.0062*s.look,dy*.0042*s.look*flip);return;
      }
      // The stick floats under the thumb and follows it past the rim.
      const r=52,x=e.clientX-f.x0,y=e.clientY-f.y0,d=Math.hypot(x,y);this.stick={x:clamp(x/r,-1,1),y:clamp(-y/r,-1,1),run:d>r*1.35};if(d>r*1.8){f.x0+=x*(1-r*1.8/d);f.y0+=y*(1-r*1.8/d)}return;
    }
    if(this.locked){if(Math.abs(e.movementX)+Math.abs(e.movementY)>400)return;if(this.host.reading())this.host.nudge(e.movementX*1.5,e.movementY*1.5);else this.host.look(-e.movementX*.0023*s.look,e.movementY*.0019*s.look*flip)}
    else if(this.host.reading())this.host.aim(...this.at(e));
    else if(this.drag&&e.buttons){this.host.look(-(e.clientX-this.drag.x)*.0046*s.look,(e.clientY-this.drag.y)*.0034*s.look*flip);this.drag={x:e.clientX,y:e.clientY}}
  };
  lift=(e:PointerEvent)=>{
    this.drag=undefined;const f=this.fingers.get(e.pointerId);if(!f)return;this.fingers.delete(e.pointerId);
    const now=performance.now(),quick=now-f.at<280,dx=e.clientX-f.x0,dy=e.clientY-f.y0;
    if(f.side==="move"){this.stick={x:0,y:0,run:false};if(quick&&f.far<10&&this.host.self(...this.at(e)))this.host.map(true);return}
    if(quick&&dy<-34&&Math.abs(dx)<-dy){if(this.host.riding())this.act=1;else this.hop=performance.now()+130;return}
    if(quick&&dy>46&&Math.abs(dx)<dy){this.host.map(true);return}
    if(quick&&f.far<12){if(this.host.self(...this.at(e)))this.host.map(true);else if(!this.host.riding())this.act=1}
  };
  cancel=(e:PointerEvent)=>{const f=this.fingers.get(e.pointerId);this.fingers.delete(e.pointerId);if(f?.side==="move")this.stick={x:0,y:0,run:false}};
  poll(dt:number){
    let list:(Gamepad|null)[]=[];try{list=navigator.getGamepads?[...navigator.getGamepads()]:[]}catch{}
    const p=list.find(o=>o?.connected&&o.mapping==="standard");if(!p)return;this.controller=p.index;const s=this.host.settings(),z=s.deadzone;
    this.axes=[0,1,2,3].map(i=>{const n=p.axes[i]??0;return Math.sign(n)*clamp((Math.abs(n)-z)/(1-z))});this.buttons=p.buttons.map(b=>b.value);
    if(this.axes.some(n=>Math.abs(n)>.1))this.using="pad";const live=this.host.live();
    p.buttons.forEach((b,i)=>{
      const fresh=b.pressed&&!this.pad.has(i)&&!this.stale;if(b.pressed)this.pad.add(i);else this.pad.delete(i);if(!fresh||!live)return;this.using="pad";this.host.wake();
      if(i===3||i===8||i===9)this.host.map();else if(this.host.reading()){if(i===0||i===2)this.host.press();if(i===1)this.host.map(false)}else if(i===1||i===2)this.act=1;
    });
    this.stale=false;if(!live)return;
    const curve=(n:number)=>n*(.3+.7*Math.abs(n)),[lx,ly,rx,ry]=this.axes;
    if(this.host.reading())this.host.nudge((lx+rx)*620*dt,(ly+ry)*620*dt);else if(rx||ry)this.host.look(-curve(rx)*3*dt*s.look,curve(ry)*1.7*dt*s.look*(s.invert?-1:1));
  }
  sample():Command{
    const on=(k:string)=>+this.down.has(k),b=(i:number)=>this.buttons[i]??0,riding=this.host.riding(),reading=this.host.reading(),now=performance.now();
    if(reading){const x=on("point:right")-on("point:left"),y=on("point:down")-on("point:up");if(x||y)this.host.nudge(x*11,y*11)}
    const [px,py]=reading?[0,0]:[this.axes[0],-this.axes[1]];
    const x=on("right")-on("left")+px+this.stick.x,y=on("up")-on("down")+(riding&&(b(7)||b(6))?b(7)-b(6):py)+this.stick.y;
    const still=riding&&[...this.fingers.values()].some(f=>f.side==="look"&&f.far<14&&now-f.at>170);
    const act=this.act>0;this.act=0;
    return {x:clamp(x,-1,1),y:clamp(y,-1,1),sprint:!!on("run")||b(10)>0||b(5)>0||this.stick.run,jump:!reading&&(!!on("hop")||b(0)>0||this.hop>now||still),act:act&&!reading,view:this.host.view()};
  }
  rumble(strong:number,weak:number,ms:number){
    const now=performance.now();if(now<this.buzzed)return;this.buzzed=now+ms*.5;
    try{
      if(this.using==="pad"&&this.controller!==undefined)void navigator.getGamepads()[this.controller]?.vibrationActuator?.playEffect("dual-rumble",{duration:ms,strongMagnitude:clamp(strong),weakMagnitude:clamp(weak)}).catch(()=>{});
      else if(this.using==="touch")navigator.vibrate?.(Math.round(clamp(ms*Math.max(strong,weak*.6)*.4,5,55)));
    }catch{}
  }
  clear=()=>{this.down.clear();this.fingers.clear();this.stick={x:0,y:0,run:false};this.axes=[0,0,0,0];this.buttons=[];this.act=0;this.stale=true;this.drag=undefined};
  dispose(){this.off.abort();this.clear();if(this.locked){this.asked=false;document.exitPointerLock()}}
}

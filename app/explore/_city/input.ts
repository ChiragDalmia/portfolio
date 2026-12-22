import { clamp,wrap } from "../../../city/spatial";
import { controls,type Action } from "../../../city/profile";
import { neutral,type Command } from "../../../city/motion";
import type { Simulation } from "../../../city/sim";

const keys=Object.keys(controls) as Action[];
const continuous:Action[]=["up","down","left","right","run","hop","orbitL","orbitR","orbitU","orbitD","lift","dive"];
const arrows:Record<string,Action>={ArrowUp:"up",ArrowDown:"down",ArrowLeft:"left",ArrowRight:"right",ShiftRight:"run"};
const padActions:Record<number,Action>={0:"hop",1:"pause",2:"act",3:"special",4:"lift",5:"next",8:"map",9:"pause",10:"run",11:"centre",12:"phone",15:"photo"};
const typing=(target:EventTarget|null)=>target instanceof HTMLElement&&
  (target.closest('input,select,textarea,[contenteditable="true"],[role="textbox"]')!==null);
export type TouchAxis="stick"|"pedals"|"steer"|"orbit";
type Touch={axis:TouchAxis;node:HTMLElement;x:number;y:number;u:number;v:number};
export class Input {
  sim:Simulation;
  canvas:HTMLCanvasElement;
  send:(a:Action)=>void;
  active:()=>boolean;
  interrupt:()=>void;
  using:"keys"|"pad"|"touch"="keys";
  held=new Set<Action>();
  consumed=new Set<string>();
  pad=new Set<number>();stale=false;
  touches=new Map<number,Touch>();
  toggled=false;
  stick={x:0,y:0};
  gamepad=neutral();
  controller?:number;
  buzzed=0;
  pan=0;
  pitch=0;
  tracking=0;
  nextGesture=0;
  listeners=new AbortController();
  constructor(el:HTMLCanvasElement,sim:Simulation,send:(a:Action)=>void,active:()=>boolean,stop:()=>void){
    this.canvas=el;this.sim=sim;this.send=send;this.active=active;this.interrupt=stop;
    this.using=matchMedia("(pointer: coarse)").matches?"touch":"keys";
    const opts={signal:this.listeners.signal};
    window.addEventListener("keydown",this.key,opts);window.addEventListener("keyup",this.up,opts);
    window.addEventListener("pointermove",this.move,opts);
    window.addEventListener("pointerup",this.end,opts);window.addEventListener("pointercancel",this.end,opts);
    window.addEventListener("lostpointercapture",this.end,opts);
    window.addEventListener("gamepaddisconnected",this.disconnect,opts);
    window.addEventListener("blur",this.lost,opts);
    document.addEventListener("visibilitychange",this.visibility,opts);
    el.addEventListener("pointerdown",this.orbit,opts);
  }
  action(code:string) {return keys.find(k=>this.sim.settings.keys[k]===code)??arrows[code]}
  key=(event:KeyboardEvent)=>{
    if(!this.active()||event.defaultPrevented||event.metaKey||event.ctrlKey||event.altKey||event.isComposing||typing(event.target))return;
    const act=event.code==="Escape"?"pause":this.action(event.code);
    if(!act||this.consumed.has(event.code))return;
    if(event.target instanceof HTMLElement&&event.target.closest("a,button,summary")&&
      (event.code==="Space"||event.code==="Enter"||event.code.startsWith("Arrow")))return;
    event.preventDefault();
    if(event.repeat)return;
    this.using="keys";
    if(continuous.includes(act)){
      if(act==="run"&&this.sim.settings.toggleRun)this.toggled=!this.toggled;
      else this.held.add(act);
    }else this.send(act);
    if(this.active()&&!this.held.has(act))this.consumed.add(event.code);
  };
  up=(event:KeyboardEvent)=>{
    this.consumed.delete(event.code);
    const action=this.action(event.code);
    if(action)this.held.delete(action);
  };
  orbit=(e:PointerEvent)=>this.start("orbit",e,this.canvas);
  start(axis:TouchAxis,e:PointerEvent,node:HTMLElement){
    if(!this.active()||e.button>0)return;
    if(e.pointerType==="touch")this.using="touch";
    if(axis==="orbit"&&Array.from(this.touches.values()).some(t=>t.axis===axis))return;
    node.setPointerCapture(e.pointerId);
    const point={axis,node,x:e.clientX,y:e.clientY,u:0,v:0};
    this.touches.set(e.pointerId,point);
    this.move(e);
  }
  move=(e:PointerEvent)=>{
    const t=this.touches.get(e.pointerId);if(!t)return;
    if(t.axis==="orbit"){
      this.look((e.clientX-t.x)*.0056,(e.clientY-t.y)*.0037);
      t.x=e.clientX;t.y=e.clientY;
    }else{
      const {left,top,width,height}=t.node.getBoundingClientRect();
      const dx=(e.clientX-left-width*.5)/(width*.5),dy=(top+height*.5-e.clientY)/(height*.5);
      if(t.axis==="stick"){
        const divisor=Math.max(1,Math.hypot(dx,dy));
        t.u=dx/divisor;t.v=dy/divisor;
        t.node.style.setProperty("--joy-x",t.u*36+"%");
        t.node.style.setProperty("--joy-y",-t.v*36+"%");
      } else {
        t.u=clamp(dx*3,-1,1);t.v=clamp(dy*3,-1,1);
        t.node.dataset.press=t.u>0?"right":"left";
      }
    }
  };
  end=(event:PointerEvent)=>{
    const t=this.touches.get(event.pointerId);
    if(!t)return;
    this.touches.delete(event.pointerId);this.release(t,event.pointerId);
  };
  release(t:Touch,id:number){
    if(t.node.hasPointerCapture(id))t.node.releasePointerCapture(id);
    t.node.style.removeProperty("--joy-x");t.node.style.removeProperty("--joy-y");
    delete t.node.dataset.press;
  }
  look(x:number,y:number){
    if(this.sim.settings.lock)return;
    this.pan+=x;this.pitch+=y;this.tracking=this.sim.elapsed+2.35;
  }
  poll(){
    let list:(Gamepad|null)[]=[];
    try{list=navigator.getGamepads?Array.from(navigator.getGamepads()):[]}catch{}
    const pad=list.find(p=>p&&p.connected&&p.mapping==="standard");
    if(!pad)return;
    this.controller=pad.index;
    const dz=(x:number)=>{
      const a=this.sim.settings.deadzone;
      return Math.sign(x)*clamp((Math.abs(x)-a)/(1-a));
    };
    const pressed=(i:number)=>!!pad.buttons[i]?.pressed;
    const active=this.active();
    // A button still held from another screen is not a new press here.
    if(this.stale){this.stale=false;pad.buttons.forEach(({pressed},i)=>{if(pressed)this.pad.add(i)})}
    pad.buttons.forEach(({pressed},i)=>{
      if(pressed&&!this.pad.has(i)){
        this.using="pad";
        const act=padActions[i];
        if(!active)this.menu(i);
        else if(act&&!continuous.includes(act))this.send(act);
        else if(act==="run"&&this.sim.settings.toggleRun)this.toggled=!this.toggled;
      }
      if(pressed)this.pad.add(i);else this.pad.delete(i);
    });
    const axes=pad.axes.map(dz);
    if(!active||!this.active())return;
    if(axes.some(x=>Math.abs(x)>.05))this.using="pad";
    this.gamepad={
      forward:this.sim.at.ride?(pad.buttons[7]?.value??0)-(pad.buttons[6]?.value??0):-(axes[1]??0),
      right:axes[0]??0,run:pressed(10)&&!this.sim.settings.toggleRun,brake:pressed(0),hop:pressed(0),
      lift:+pressed(4)-+pressed(13),view:0,
    };
    // A gentle curve near the centre, full speed at the rim.
    const curve=(n:number)=>n*(.35+.65*Math.abs(n));
    this.lookPad(curve(axes[2]??0),curve(axes[3]??0));
  }
  // A short knock through whichever hand is playing. Off with reduced motion.
  rumble(strong:number,weak:number,ms:number){
    const {reduced,steady}=this.sim.settings,now=performance.now();
    if(reduced||steady||now<this.buzzed)return;
    this.buzzed=now+ms*.6;
    try{
      if(this.using==="pad"&&this.controller!==undefined)
        void navigator.getGamepads()[this.controller]?.vibrationActuator?.playEffect("dual-rumble",{duration:ms,strongMagnitude:clamp(strong),weakMagnitude:clamp(weak)}).catch(()=>{});
      else if(this.using==="touch")navigator.vibrate?.(Math.round(clamp(ms*Math.max(strong,weak*.6),6,60)));
    }catch{}
  }
  lookPad(x:number,y:number){this.stick.x=x;this.stick.y=y}
  menu(index:number){
    const top=document.querySelector<HTMLElement>(".p-world dialog[open],.p-world [data-panel]");
    if(!top)return;
    if(index===1||index===9){this.send("pause");return}
    const nodes=Array.from(top.querySelectorAll<HTMLElement>("button:not(:disabled),a[href],input,select,[tabindex='0']")).filter(n=>n.getClientRects().length);
    if(!nodes.length)return;
    const pos=nodes.indexOf(document.activeElement as HTMLElement);
    if(index===0){nodes[Math.max(0,pos)].click();return}
    const step=index===12||index===14?-1:index===13||index===15?1:0;
    if(step)nodes[(pos+step+nodes.length)%nodes.length].focus();
  }
  sample():Command{
    const sim=this.sim,down=(s:Action)=>+this.held.has(s);
    const pad=this.gamepad;
    let forward=down("up")-down("down")+pad.forward,right=down("right")-down("left")+pad.right;
    if(this.stick.x||this.stick.y)this.look(this.stick.x*.043,this.stick.y*.022);
    const h=down("orbitR")-down("orbitL"),v=down("orbitU")-down("orbitD");
    if(h||v)this.look(-h*.042,v*.019);
    for(const t of this.touches.values()){
      if(t.axis==="stick"){forward+=t.v;right+=t.u}
      if(t.axis==="steer")right+=t.u;
      if(t.axis==="pedals")forward+=t.u;
    }
    sim.camera=wrap(sim.camera+this.pan);sim.tilt=clamp(sim.tilt+this.pitch,-.32,1.03);
    this.pan=this.pitch=0;
    if((sim.at.ride||sim.ride)&&!sim.settings.reduced && sim.elapsed>this.tracking){
      // Swing in behind, a little toward where the car is really going.
      const {speed,slide}=sim.at,flow=sim.at.ride&&speed>3?clamp(Math.atan2(slide,speed)*.55,-.42,.42):0;
      const aim=sim.at.yaw+flow+(speed< -1&&sim.settings.steering?Math.PI:0);
      const pull=sim.settings.lock?.26:sim.ride?.086:.03+.05*clamp(Math.abs(speed)/11);
      sim.camera=wrap(sim.camera+wrap(aim-sim.camera)*pull);
    }else if(sim.onFoot&&!sim.arrival&&!sim.seat&&!sim.settings.reduced&&!sim.settings.lock&&sim.at.speed>.6&&sim.elapsed>this.tracking){
      // On foot the lens drifts round only while walking across it.
      const off=wrap(sim.at.yaw-sim.camera);
      sim.camera=wrap(sim.camera+(sim.guided?.length?off*.05:Math.sin(off)*.0105*Math.min(1,sim.at.speed/2.2)));
    }
    const handbrake=!!down("hop")||pad.brake;
    return {forward:clamp(forward,-1,1),right:clamp(right,-1,1),run:!!down("run")||pad.run||this.toggled||sim.settings.autoRun,
      brake:handbrake,hop:handbrake,lift:down("lift")-down("dive")+pad.lift,view:sim.camera};
  }
  clear(){
    for(const [id,t] of this.touches)this.release(t,id);
    this.touches.clear();this.held.clear();
    this.pan=this.pitch=this.stick.x=this.stick.y=0;this.gamepad=neutral();
    this.consumed.clear();this.toggled=false;this.stale=true;
  }
  disconnect=(e:GamepadEvent)=>{if(e.gamepad.index===this.controller){this.controller=undefined;this.pad.clear();this.lost()}};
  lost=()=>{this.clear();if(this.active())this.interrupt()};
  visibility=()=>{if(document.hidden)this.lost()};
  dispose(){this.listeners.abort();this.clear()}
}

import { devices,type Page } from "@playwright/test";
import type { Play } from "../app/explore/_city/play";
import { expect,test } from "./driver";
declare global {interface Window {port510:Play;pad:{axes:number[];buttons:{pressed:boolean;value:number}[]}}}

const enter=async(page:Page,path="/explore?qa")=>{await page.goto(path);await page.waitForFunction(()=>window.port510?.ready,null,{timeout:45000})};
// The world is stepped by hand, so a slow graphics card cannot change the result.
const run=(page:Page,seconds:number)=>page.evaluate(n=>{for(let i=0;i<n;i++)window.port510.step()},Math.round(seconds*60));
const peek=(page:Page)=>page.evaluate(()=>{const p=window.port510,{x,y,z,state,swing}=p.game.hero,c=p.scene.chart;return {x,y,z,state,swing,mission:p.story.index,count:p.story.count,cash:p.game.cash,map:c.open,pin:c.pin&&{x:c.pin.x,z:c.pin.z},settings:{...p.settings},yaw:p.scene.lens.yaw}});
const put=(page:Page,x:number,z:number,yaw=0)=>page.evaluate(([x,z,yaw])=>{const g=window.port510.game;Object.assign(g.hero,{x,z,yaw,vx:0,vz:0,y:g.world.floor(x,z,9)})},[x,z,yaw]);
const hut=(page:Page,i:number)=>page.evaluate(i=>{const {id,x,z}=window.port510.game.plan.works[i];return {id,x,z}},i);
const moved=(a:{x:number;z:number},b:{x:number;z:number})=>Math.hypot(b.x-a.x,b.z-a.z);
const stamp=(page:Page,name:string)=>page.evaluate(name=>{
  const {s,box:b}=window.port510.scene.chart,q=s.box(["sound","music","captions","motion","graphics","text","look","invert","exit"].indexOf(name));
  return [(b.x+q.x/s.W*b.z+1)/2*innerWidth,(1-(b.y-q.y/s.H*b.w))/2*innerHeight,q.r*b.z/s.W*innerWidth] as const;
},name);
const cursor=(page:Page)=>page.evaluate(()=>{const {s,box:b,cursor:c}=window.port510.scene.chart;return [(b.x+c.x/s.W*b.z+1)/2*innerWidth,(1-(b.y-c.y/s.H*b.w))/2*innerHeight] as const});
const touch=(page:Page,type:"down"|"move"|"up",id:number,x:number,y:number)=>page.evaluate(([type,id,x,y])=>{(type==="down"?document.querySelector("canvas")!:window).dispatchEvent(new PointerEvent("pointer"+type,{pointerId:id as number,pointerType:"touch",clientX:x as number,clientY:y as number,bubbles:true,cancelable:true}))},[type,id,x,y] as const);
// Down and up go together: a slow machine would otherwise turn a tap into a hold.
const tap=(page:Page,x:number,y:number)=>page.evaluate(([x,y])=>{const o={pointerId:9,pointerType:"touch",clientX:x,clientY:y,bubbles:true,cancelable:true};document.querySelector("canvas")!.dispatchEvent(new PointerEvent("pointerdown",o));dispatchEvent(new PointerEvent("pointerup",o))},[x,y] as const);
const drawn=(page:Page)=>page.evaluate(()=>new Promise<void>(done=>{let n=0;const f=()=>{if(++n>5)done();else requestAnimationFrame(f)};f()}));
const where=(page:Page,y:number)=>page.evaluate(y=>{const p=window.port510,h=p.game.hero,[u,v]=p.scene.where(h.x,h.y+y,h.z);return [(u+1)/2*innerWidth,(1-v)/2*innerHeight] as const},y);
const thumbs=(name:string)=>name==="touch"||name==="webkit";

test("loading ends in play, and holding one key is enough to steal the show",async({page,city})=>{
  void city;await enter(page);
  await expect(page.locator(".p-poster")).toHaveAttribute("data-gone",/.*/);
  await expect(page.locator("canvas.p-canvas")).toBeFocused();
  expect(await page.locator("dialog,[role=dialog],.p-stage button").count()).toBe(0);
  await page.keyboard.down("KeyW");let on=0;
  for(;on<8;on+=.25){await run(page,.25);if((await peek(page)).state==="ride")break}
  await page.keyboard.up("KeyW");expect(on).toBeLessThan(4);
  await expect(page.locator("#p-live")).not.toBeEmpty();
});
test("the map rises with one key, one click sets the way and stamps change settings",async({page,city},info)=>{
  test.skip(thumbs(info.project.name));void city;await enter(page);
  const before=await peek(page),click=async(name:string)=>{const [x,y]=await stamp(page,name);await page.mouse.click(x,y)};
  await put(page,140,-120);await page.keyboard.press("KeyM");await expect.poll(async()=>(await peek(page)).map).toBe(true);await page.waitForTimeout(700);
  const here=await cursor(page);await put(page,93,-352);
  await click("motion");await expect.poll(async()=>(await peek(page)).settings.motion).toBe(1-before.settings.motion);
  await page.mouse.click(...here);
  await expect.poll(async()=>(await peek(page)).pin).toBeTruthy();await expect.poll(async()=>(await peek(page)).map).toBe(false);
  const {x,z}=(await peek(page)).pin!;expect(moved({x,z},{x:140,z:-120})).toBeLessThan(9);await put(page,x,z);await run(page,.1);expect((await peek(page)).pin).toBeUndefined();
  await page.keyboard.press("KeyM");await page.waitForTimeout(700);await click("exit");
  await expect(page).toHaveURL(/#directory$/);await expect(page.locator(".p-guide")).toBeVisible();await expect(page.locator("canvas.p-canvas")).toHaveCount(0);
  await page.goBack();await page.waitForFunction(()=>window.port510?.ready&&!window.port510.gone);
  expect((await peek(page)).settings.motion).toBe(1-before.settings.motion);
});
test("a hut opens to someone facing it, and coming back carries on at its door",async({page,city})=>{
  void city;await enter(page);const w=await hut(page,2);
  await page.evaluate(()=>{const p=window.port510;p.story.index=2;p.story.resume();p.story.begin();p.story.count=3});
  await put(page,w.x+9,w.z);await run(page,.2);await put(page,w.x+.5,w.z,0);await run(page,1.4);expect(await page.evaluate(()=>window.port510.leaving)).toBe(false);
  await put(page,w.x+.5,w.z,-Math.PI/2);await run(page,1.4);
  await expect(page).toHaveURL(new RegExp("#"+w.id+"$"));await expect(page.locator("#"+w.id)).toBeInViewport();
  await page.locator(".p-play").click();await page.waitForFunction(()=>window.port510?.ready&&!window.port510.gone);
  const back=await peek(page);expect(back.count).toBe(3);expect(moved(back,w)).toBeLessThan(9);
  await page.goto("about:blank");await enter(page,"/explore?qa#place/"+w.id);expect(moved(await peek(page),w)).toBeLessThan(9);
});
test("progress and settings survive a reload",async({page,city})=>{
  void city;await enter(page);
  await page.evaluate(async()=>{const p=window.port510;p.story.index=3;p.story.resume();p.game.cash=1234;p.settings.text=2;p.keep(true);await p.store.chain});
  await enter(page);const now=await peek(page);expect(now.mission).toBe(3);expect(now.cash).toBeGreaterThanOrEqual(1234);expect(now.settings.text).toBe(2);
});
test("two thumbs are enough",async({page,city},info)=>{
  test.skip(!thumbs(info.project.name));void city;await enter(page);
  const {width:w,height:h}=page.viewportSize()!,a=await peek(page);
  await touch(page,"down",1,w*.2,h*.75);await touch(page,"move",1,w*.2,h*.75-90);await run(page,.8);const b=await peek(page);expect(moved(a,b)).toBeGreaterThan(4);
  await touch(page,"up",1,w*.2,h*.75-90);
  await touch(page,"down",2,w*.8,h*.5);await page.waitForTimeout(240);for(let i=1;i<8;i++)await touch(page,"move",2,w*.8-i*14,h*.5);await touch(page,"up",2,w*.5,h*.5);
  expect(Math.abs((await peek(page)).yaw-b.yaw)).toBeGreaterThan(.2);
});
test("a tap hits whoever is in a fight with Zip, and a tap on the bag raises a map big enough for thumbs",async({page,city},info)=>{
  test.skip(!thumbs(info.project.name));void city;await enter(page);
  const mate=await page.evaluate(()=>{const p=window.port510,g=p.game,h=g.hero,y=g.world.floor(90,-300,9);p.roamed=9;Object.assign(h,{x:90,y,z:-300,yaw:Math.PI,vx:0,vz:0,state:"foot"});const a=g.actors.find(a=>a.state==="stroll"&&!a.fixed)!;Object.assign(a,{x:90,y,z:-301.4,vx:0,vz:0});p.scene.lens.yaw=Math.PI;p.scene.lens.snap(g);return a.id});
  await page.waitForTimeout(200);
  const poke=(state:"greet"|"fight")=>page.evaluate(([id,state])=>{
    const p=window.port510,h=p.game.hero,a=p.game.actor(id)!;p.map(false);Object.assign(h,{x:90,z:-300,yaw:Math.PI,vx:0,vz:0,swing:0});Object.assign(a,{x:90,z:-301.4,vx:0,vz:0,state,until:1e9,wait:1e9});
    const [u,v]=p.scene.where(a.x,a.y+1.1,a.z),o={pointerId:9,pointerType:"touch",clientX:(u+1)/2*innerWidth,clientY:(1-v)/2*innerHeight,bubbles:true,cancelable:true};
    p.canvas.dispatchEvent(new PointerEvent("pointerdown",o));p.canvas.dispatchEvent(new PointerEvent("pointerup",o));for(let i=0;i<3;i++)p.step();return {map:p.scene.chart.open,swing:h.swing};
  },[mate,state] as const);
  expect(await poke("greet")).toEqual({map:true,swing:0});const hit=await poke("fight");expect(hit.map).toBe(false);expect(hit.swing).toBeGreaterThan(0);
  await put(page,140,-120,Math.PI);await page.evaluate(()=>{const p=window.port510;p.scene.lens.yaw=Math.PI;p.scene.lens.snap(p.game)});await drawn(page);
  await tap(page,...await where(page,1.15));await expect.poll(async()=>(await peek(page)).map).toBe(true);await page.waitForTimeout(700);await drawn(page);
  const [x,y,wide]=await stamp(page,"text"),text=(await peek(page)).settings.text;expect(wide).toBeGreaterThan(44);await tap(page,x,y);await expect.poll(async()=>(await peek(page)).settings.text).not.toBe(text);
});
test("with the city won the way leads to a ride, then to the next record, and from buoy to buoy in a boat",async({page,city},info)=>{
  test.skip(info.project.name==="touch");void city;await enter(page);
  await page.evaluate(()=>{const p=window.port510;p.story.index=6;p.story.resume();p.story.done=true;Object.assign(p.games.best,{air:40,box:4,flat:20})});
  const way=(x:number,z:number,model="")=>page.evaluate(([x,z,model])=>{
    const p=window.port510,g=p.game,y=g.world.floor(+x,+z,9);if(g.riding)g.leave(true);Object.assign(g.hero,{x,y,z,vx:0,vy:0,vz:0,state:"foot"});
    if(model){const c=g.cars.find(c=>c.model===model&&!c.driver)!;Object.assign(c,{x,y,z,vx:0,vz:0});g.enter(c)}
    const {goal}=p,{bowling:b}=g.plan.spots;return goal&&{ride:g.cars.some(c=>c===goal&&!c.driver),lane:goal.x===b.x&&goal.z===b.z,buoy:p.games.buoys.indexOf(goal as never)};
  },[x,z,model]);
  expect(await way(96,-420)).toMatchObject({ride:true});expect(await way(80,-400,"sedan")).toMatchObject({lane:true});
  const first=(await way(170,-300,"launch"))!.buoy;expect(first).toBeGreaterThanOrEqual(0);
  await page.evaluate(i=>{const p=window.port510;p.game.gone.add(p.games.buoys[i])},first);const next=(await way(170,-300,"launch"))!.buoy;expect(next).toBeGreaterThanOrEqual(0);expect(next).not.toBe(first);
  // A pin beside the ring or the boats lands on their own doorstep.
  for(const spot of ["ring","buoys"])expect(await page.evaluate(spot=>{const p=window.port510,s=p.game.plan.spots[spot];if(p.game.riding)p.game.leave(true);Object.assign(p.game.hero,{x:s.x+5,z:s.z-6});p.map(true);p.press();const {x,z}=p.scene.chart.pin!;p.scene.chart.pin=undefined;p.map(false);return Math.hypot(x-s.x,z-s.z)},spot)).toBe(0);
});
test("a gamepad walks, hits and reads the map",async({page,city},info)=>{
  test.skip(info.project.name!=="chromium");void city;
  await page.addInitScript(()=>{const pad={index:0,connected:true,mapping:"standard",axes:[0,0,0,0],buttons:Array.from({length:17},()=>({pressed:false,value:0}))};Object.assign(window,{pad});navigator.getGamepads=()=>[pad] as never});
  await enter(page);const a=await peek(page),set=(i:number,on:boolean)=>page.evaluate(([i,on])=>{window.pad.buttons[i as number]={pressed:!!on,value:+on}},[i,on] as const);
  await page.evaluate(()=>{window.pad.axes[1]=-1});await page.waitForTimeout(600);await run(page,.8);expect(moved(a,await peek(page))).toBeGreaterThan(3);
  await page.evaluate(()=>{window.pad.axes[1]=0});await set(3,true);await expect.poll(async()=>(await peek(page)).map).toBe(true);await set(3,false);
  const from=(await cursor(page))[1];await page.evaluate(()=>{window.pad.axes[1]=1});await expect.poll(async()=>(await cursor(page))[1]-from).toBeGreaterThan(40);await page.evaluate(()=>{window.pad.axes[1]=0});
  await page.waitForTimeout(200);await set(0,true);await expect.poll(async()=>(await peek(page)).pin).toBeTruthy();
});
test("quiet motion follows the system, and the list needs no script or graphics",async({browser,baseURL},info)=>{
  test.skip(info.project.name!=="chromium");
  const calm=await browser.newContext({baseURL,reducedMotion:"reduce"}),page=await calm.newPage();await enter(page);expect((await peek(page)).settings.motion).toBe(0);
  // A save follows the system too, until the stamp on the map says otherwise.
  await page.emulateMedia({reducedMotion:"no-preference"});await enter(page);expect((await peek(page)).settings.motion).toBe(1);
  await page.evaluate(()=>window.port510.stamp("motion",window.port510.settings));await enter(page);expect((await peek(page)).settings.motion).toBe(0);await calm.close();
  const plain=await browser.newContext({baseURL,javaScriptEnabled:false}),list=await plain.newPage();await list.goto("/explore");await expect(list.locator(".p-huts article")).toHaveCount(16);await expect(list.locator(".p-huts article h3").first()).toBeVisible();await plain.close();
  const blind=await browser.newContext({baseURL,...devices["Desktop Chrome"]}),p=await blind.newPage();
  await p.addInitScript(()=>{const real=HTMLCanvasElement.prototype.getContext;HTMLCanvasElement.prototype.getContext=function(this:HTMLCanvasElement,kind:string,...rest:unknown[]){return kind.startsWith("webgl")?null:Reflect.apply(real,this,[kind,...rest])} as never});
  await p.goto("/explore");await expect(p.getByRole("alert").filter({hasText:/WebGL/})).toBeVisible();await expect(p.locator(".p-huts article").first()).toBeVisible();await blind.close();
});

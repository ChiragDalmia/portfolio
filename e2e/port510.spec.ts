import { devices,type Page } from "@playwright/test";
import { expect,test } from "./driver";

type Peek={hero:{x:number;y:number;z:number;state:string;ride:string};mission:number;step:number;cash:number;map:boolean;pin?:{x:number;z:number};settings:Record<string,number>;yaw:number;swing:number};
// The world is stepped by hand, so a slow graphics card cannot change the result.
const enter=async(page:Page,path="/explore?qa")=>{await page.goto(path);await page.waitForFunction(()=>(window as never as {port510?:{ready:boolean}}).port510?.ready,null,{timeout:45000})};
const run=(page:Page,seconds:number)=>page.evaluate(n=>{const p=(window as never as {port510:{step:()=>void}}).port510;for(let i=0;i<n;i++)p.step()},Math.round(seconds*60));
const peek=(page:Page)=>page.evaluate(()=>{const p=(window as never as {port510:Record<string,never>}).port510 as never as {game:{hero:Peek["hero"]&{swing:number};cash:number};story:{index:number;step:number};scene:{chart:{open:boolean;pin?:{x:number;z:number}};lens:{yaw:number}};settings:Record<string,number>},{x,y,z,state,ride,swing}=p.game.hero;
  return {hero:{x,y,z,state,ride},swing,mission:p.story.index,step:p.story.step,cash:p.game.cash,map:p.scene.chart.open,pin:p.scene.chart.pin,settings:{...p.settings},yaw:p.scene.lens.yaw} as Peek});
const put=(page:Page,x:number,z:number,yaw=0)=>page.evaluate(([x,z,yaw])=>{const p=(window as never as {port510:{game:{hero:Record<string,number>;world:{floor:(x:number,z:number,y:number)=>number}}}}).port510,h=p.game.hero;Object.assign(h,{x,z,yaw,vx:0,vz:0,y:p.game.world.floor(x,z,9)})},[x,z,yaw]);
const hut=(page:Page,i:number)=>page.evaluate(i=>(window as never as {port510:{game:{plan:{works:{id:string;x:number;z:number}[]}}}}).port510.game.plan.works[i],i);
const stamp=async(page:Page,name:string)=>{
  const at=await page.evaluate(name=>{const c=(window as never as {port510:{scene:{chart:{stampBox:(i:number)=>{x:number;y:number};box:{x:number;y:number;z:number;w:number}}}}}).port510.scene.chart,i=["sound","music","captions","motion","graphics","text","exit"].indexOf(name),s=c.stampBox(i),b=c.box;
    return {x:(b.x+s.x/1536*b.z+1)/2*innerWidth,y:(1-(b.y-s.y/1280*b.w))/2*innerHeight}},name);
  await page.mouse.click(at.x,at.y);
};

test("loading ends in play, and holding one key is enough to steal the show",async({page,city})=>{
  void city;await enter(page);
  await expect(page.locator(".p-poster")).toHaveAttribute("data-gone",/.*/);
  await expect(page.locator("canvas.p-canvas")).toBeFocused();
  expect(await page.locator("dialog,[role=dialog],.p-stage button").count()).toBe(0);
  await page.keyboard.down("KeyW");let on=0;
  for(;on<8;on+=.25){await run(page,.25);if((await peek(page)).hero.state==="ride")break}
  await page.keyboard.up("KeyW");expect(on).toBeLessThan(4);
  await expect(page.locator("#p-live")).not.toBeEmpty();
});
test("the map rises with one key, one click sets the way and stamps change settings",async({page,city},info)=>{
  test.skip(info.project.name==="touch"||info.project.name==="webkit");void city;await enter(page);
  const before=await peek(page);await page.keyboard.press("KeyM");await expect.poll(async()=>(await peek(page)).map).toBe(true);await page.waitForTimeout(700);
  await stamp(page,"motion");await expect.poll(async()=>(await peek(page)).settings.motion).toBe(1-before.settings.motion);
  const {width,height}=page.viewportSize()!;await page.mouse.click(width*.42,height*.6);
  await expect.poll(async()=>(await peek(page)).pin).toBeTruthy();await expect.poll(async()=>(await peek(page)).map).toBe(false);
  await page.keyboard.press("KeyM");await page.waitForTimeout(700);await stamp(page,"exit");
  await expect(page).toHaveURL(/#directory$/);await expect(page.locator(".p-guide")).toBeVisible();await expect(page.locator("canvas.p-canvas")).toHaveCount(0);
  await page.goBack();await page.waitForFunction(()=>(window as never as {port510?:{ready:boolean;gone:boolean}}).port510?.ready&&!(window as never as {port510:{gone:boolean}}).port510.gone);
  expect((await peek(page)).settings.motion).toBe(1-before.settings.motion);
});
test("a hut opens its project, and coming back lands at its door",async({page,city})=>{
  void city;await enter(page);const w=await hut(page,2);await put(page,w.x+9,w.z);await run(page,.2);await put(page,w.x+.5,w.z);await run(page,1.4);
  await expect(page).toHaveURL(new RegExp("#"+w.id+"$"));await expect(page.locator("#"+w.id)).toBeInViewport();
  await page.goto("/explore?qa#place/"+w.id);await page.reload();await page.waitForFunction(()=>(window as never as {port510?:{ready:boolean}}).port510?.ready,null,{timeout:45000});
  const h=(await peek(page)).hero;expect(Math.hypot(h.x-w.x,h.z-w.z)).toBeLessThan(9);
});
test("progress and settings survive a reload",async({page,city})=>{
  void city;await enter(page);
  await page.evaluate(async()=>{const p=(window as never as {port510:{story:{index:number;resume:()=>void};game:{cash:number};settings:{text:number};keep:(now:boolean)=>void}}).port510;p.story.index=3;p.story.resume();p.game.cash=1234;p.settings.text=2;p.keep(true);await new Promise(done=>setTimeout(done,900))});
  await enter(page);const now=await peek(page);expect(now.mission).toBe(3);expect(now.cash).toBeGreaterThanOrEqual(1234);expect(now.settings.text).toBe(2);
});
test("two thumbs are enough",async({page,city},info)=>{
  test.skip(info.project.name!=="touch"&&info.project.name!=="webkit");void city;await enter(page);
  const {width:w,height:h}=page.viewportSize()!,fire=(type:string,id:number,x:number,y:number)=>page.evaluate(([type,id,x,y])=>{(type==="pointerdown"?document.querySelector("canvas")!:window).dispatchEvent(new PointerEvent(type as string,{pointerId:id as number,pointerType:"touch",clientX:x as number,clientY:y as number,bubbles:true,cancelable:true}))},[type,id,x,y] as const);
  const a=await peek(page);await fire("pointerdown",1,w*.2,h*.75);await fire("pointermove",1,w*.2,h*.75-90);await run(page,.8);const b=await peek(page);
  expect(Math.hypot(b.hero.x-a.hero.x,b.hero.z-a.hero.z)).toBeGreaterThan(4);await fire("pointerup",1,w*.2,h*.75-90);
  await fire("pointerdown",2,w*.8,h*.5);await page.waitForTimeout(240);for(let i=1;i<8;i++)await fire("pointermove",2,w*.8-i*14,h*.5);await fire("pointerup",2,w*.5,h*.5);
  expect(Math.abs((await peek(page)).yaw-b.yaw)).toBeGreaterThan(.2);
});
test("a gamepad walks, hits and reads the map",async({page,city},info)=>{
  test.skip(info.project.name!=="chromium");void city;
  await page.addInitScript(()=>{const pad={index:0,connected:true,mapping:"standard",axes:[0,0,0,0],buttons:Array.from({length:17},()=>({pressed:false,value:0}))};Object.assign(window,{pad});navigator.getGamepads=()=>[pad] as never});
  await enter(page);const a=await peek(page),set=(i:number,on:boolean)=>page.evaluate(([i,on])=>{(window as never as {pad:{buttons:object[]}}).pad.buttons[i as number]={pressed:on,value:+on}},[i,on] as const);
  await page.evaluate(()=>{(window as never as {pad:{axes:number[]}}).pad.axes[1]=-1});await page.waitForTimeout(600);await run(page,.8);const b=await peek(page);
  expect(Math.hypot(b.hero.x-a.hero.x,b.hero.z-a.hero.z)).toBeGreaterThan(3);
  await set(3,true);await expect.poll(async()=>(await peek(page)).map).toBe(true);await set(3,false);await page.waitForTimeout(400);await set(0,true);await expect.poll(async()=>(await peek(page)).pin).toBeTruthy();
});
test("quiet motion follows the system, and the list needs no script or graphics",async({browser,baseURL},info)=>{
  test.skip(info.project.name!=="chromium");
  const calm=await browser.newContext({baseURL,reducedMotion:"reduce"}),page=await calm.newPage();await enter(page);expect((await peek(page)).settings.motion).toBe(0);await calm.close();
  const plain=await browser.newContext({baseURL,javaScriptEnabled:false}),list=await plain.newPage();await list.goto("/explore");await expect(list.locator(".p-huts article")).toHaveCount(16);await expect(list.locator(".p-huts article h3").first()).toBeVisible();await plain.close();
  const blind=await browser.newContext({baseURL,...devices["Desktop Chrome"]}),p=await blind.newPage();
  await p.addInitScript(()=>{const real=HTMLCanvasElement.prototype.getContext;HTMLCanvasElement.prototype.getContext=function(this:HTMLCanvasElement,kind:string,...rest:unknown[]){return kind.startsWith("webgl")?null:Reflect.apply(real,this,[kind,...rest])} as never});
  await p.goto("/explore");await expect(p.getByRole("alert").filter({hasText:/WebGL/})).toBeVisible();await expect(p.locator(".p-huts article").first()).toBeVisible();await blind.close();
});

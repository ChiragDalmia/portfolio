import type { Page } from "@playwright/test";
import { answer,enter,expect,frames,isStory,ready,reels,run,skip,test } from "./driver";

// How the story behaves on a real visit. Most of these put a short mission of their own in place of the first one,
// so they hold whatever the ten missions come to contain.
const film=async(page:Page)=>{
  await page.evaluate(()=>{const s=window.port510.story;s.missions[0]={id:"drive",title:"Drive",hour:20,pay:0,at:[93,-352,0],steps:[
    {film:[{from:()=>[90,3,-340,93,1,-352,45],to:()=>[70,8,-320,93,1,-352,45],for:600,over:"Port 510"}]},{todo:"Go",tick:()=>false}]};Object.assign(s,{index:0,from:0,prompt:false,film:undefined});s.start(0,false)});
  await frames(page,90,true);
};
const now=(page:Page)=>page.evaluate(()=>{const p=window.port510,s=p.story,h=p.game.hero;return {ready:s.ready,started:s.started,film:!!s.film,index:s.index,step:s.step,holding:p.town.holding,menu:p.town.menu?.title,x:h.x,z:h.z}});
const walk=async(page:Page,seconds=1)=>{const a=await now(page);await page.keyboard.down("KeyW");await run(page,seconds);await page.keyboard.up("KeyW");const b=await now(page);return Math.hypot(b.x-a.x,b.z-a.z)};
// A first visit while the story is still on its way.
const early=async(page:Page)=>{await page.goto("/explore?qa");await ready(page);await frames(page,2);await page.evaluate(()=>window.port510.town.menu!.name!("Max"));await frames(page,2)};

test("a slow story is waited for behind black, and starts when it lands",async({page})=>{
  let land!:()=>void;const gate=new Promise<void>(r=>{land=r});await page.route(isStory,async route=>{await gate;await route.continue()});
  await early(page);await run(page,3);expect(await now(page)).toMatchObject({ready:false,holding:true,started:false});
  await expect(page.getByText("The crew is on its way.")).toBeVisible();
  land();await reels(page);await run(page,.5);expect(await now(page)).toMatchObject({ready:true,holding:false,started:true});
});
test("a story ten seconds late leaves him the city, and never snatches him off it",async({page})=>{
  let land!:()=>void;const gate=new Promise<void>(r=>{land=r});await page.route(isStory,async route=>{await gate;await route.continue()});
  await early(page);await run(page,10);expect(await now(page)).toMatchObject({ready:false,holding:false});expect(await walk(page)).toBeGreaterThan(2);
  const before=await now(page);land();await reels(page);await run(page,1);const after=await now(page);
  expect(after).toMatchObject({ready:true,started:false,film:false});expect(Math.hypot(after.x-before.x,after.z-before.z)).toBeLessThan(1);
});
test("a story that does not download leaves the city open, and arrives on a later try",async({page})=>{
  let tries=0;await page.route(isStory,route=>++tries>1?route.continue():route.abort());
  await early(page);await run(page,10);expect(tries).toBeGreaterThan(0);expect(await walk(page)).toBeGreaterThan(2);
  // The game asks again by itself, on the real clock.
  await reels(page);expect(tries).toBeGreaterThan(1);await run(page,.5);expect((await now(page)).ready).toBe(true);
});

test("a reload in the middle of a mission comes back to the same mark",async({page})=>{
  await enter(page);
  const at=await page.evaluate(()=>{for(const [index,m] of window.port510.story.missions.entries())for(const [step,s] of m.steps.entries())if(step&&s.mark)return {index,step,x:s.mark[0],z:s.mark[1]}});
  // TODO(drive): this runs by itself as soon as any mission has a mark after its first step.
  test.skip(!at,"No mission has a mark yet. Waiting for drive.");
  await page.evaluate(async at=>{const p=window.port510,s=p.story;Object.assign(s,{index:at!.index,from:at!.step,prompt:false});s.start(at!.step);p.keep(true);await p.store.chain},at);
  await page.reload();await ready(page);await reels(page);await run(page,.5);const back=await now(page);
  expect(back).toMatchObject({index:at!.index,step:at!.step,started:true});expect(Math.hypot(back.x-at!.x,back.z-at!.z)).toBeLessThan(4);
});
test("the first visit opens with a film of under forty seconds that can be skipped",async({page})=>{
  await enter(page,"/explore?qa","");
  const stub=await page.evaluate(()=>{const s=window.port510.story.missions[0].steps;return s.length===1&&!s[0].film});
  // TODO(drive): mission 1 is still a stub. This starts running when it has its film.
  test.skip(stub,"Waiting for the drive mission.");
  await page.evaluate(()=>window.port510.town.menu!.name!("Max"));await frames(page,2);expect((await now(page)).film).toBe(true);
  const seconds=await page.evaluate(()=>{const p=window.port510;let t=0;for(p.last||=performance.now();p.story.film&&t<60*60;t++){const d=p.scene.draw;p.scene.draw=()=>{};p.frame(p.last+1000/60);cancelAnimationFrame(p.raf);p.scene.draw=d}return t/60});
  expect(seconds).toBeLessThan(40);
});

for(const [width,height] of [[1440,900],[390,844]] as const)test.describe(width+" by "+height,()=>{
  const phone=width<500;test.use({viewport:{width,height},hasTouch:phone,isMobile:phone});
  test("the question, the film and the street all fit the glass",async({page})=>{
    await enter(page,"/explore?qa","");const inside=async(css:string)=>{const b=(await page.locator(css).boundingBox())!;expect(b.x,css).toBeGreaterThanOrEqual(0);expect(b.y,css).toBeGreaterThanOrEqual(0);expect(b.x+b.width,css).toBeLessThanOrEqual(width+1);expect(b.y+b.height,css).toBeLessThanOrEqual(height+1)};
    await inside(".p-sheet");await inside(".p-go");await answer(page,"Max");
    await film(page);await expect(page.locator(".p-hud")).toHaveAttribute("data-film","true");await inside(".p-film p:nth-of-type(2)");await expect(page.locator(".p-thumbs")).toBeHidden();
    await skip(page);await expect(page.locator(".p-hud")).toHaveAttribute("data-film","false");await inside(".p-docket");if(phone){await inside(".p-thumbs")}
    expect(await page.evaluate(()=>document.documentElement.scrollWidth)).toBeLessThanOrEqual(width);
  });
});

test("the way to skip a film is written where it can be read",async({page})=>{
  // BUG: guide.css gives every .p-skip a clip-path until it is focused, and the film's hint has that class too.
  test.fail();
  await enter(page);await film(page);await run(page,2,true);const hint=page.locator(".p-film .p-skip");await expect(hint).toContainText("Skip");
  expect(await hint.evaluate(n=>getComputedStyle(n).clipPath)).toBe("none");
});
test.describe("on a phone",()=>{
  test.use({viewport:{width:390,height:844},hasTouch:true,isMobile:true,deviceScaleFactor:3});
  test("a tap skips a film",async({page})=>{
    // BUG: during a film the thumb buttons are hidden and a tap on the picture presses nothing.
    test.fail();
    await enter(page);await film(page);await run(page,2,true);await expect(page.locator(".p-film .p-skip")).toContainText("Tap to skip");
    await page.touchscreen.tap(195,300);await frames(page,3);expect((await now(page)).film).toBe(false);
  });
  test("after the film a thumb walks him straight away",async({page})=>{
    await enter(page);await film(page);await skip(page);const a=await now(page);
    const thumb=(type:string,y:number)=>page.evaluate(([type,y])=>{(type==="pointerdown"?document.querySelector("canvas")!:window).dispatchEvent(new PointerEvent(type as string,{pointerId:1,pointerType:"touch",clientX:80,clientY:y as number,bubbles:true,cancelable:true}))},[type,y] as const);
    await thumb("pointerdown",600);await thumb("pointermove",510);await run(page,1);await thumb("pointerup",510);const b=await now(page);expect(Math.hypot(b.x-a.x,b.z-a.z)).toBeGreaterThan(2);
  });
});
test.describe("with reduced motion",()=>{
  test.use({contextOptions:{reducedMotion:"reduce"}});
  test("a film holds its camera still",async({page})=>{
    await enter(page);await film(page);const where=()=>page.evaluate(()=>window.port510.scene.shot!.slice(0,3));
    const a=await where();await run(page,3,true);expect(await where()).toEqual(a);expect(a).toEqual([90,3,-340]);
  });
});

test("the picture can be lost and given back in the middle of a film",{annotation:{type:"context-lost"}},async({page})=>{
  await enter(page);await film(page);
  await page.evaluate(()=>{const p=window.port510;Object.assign(window,{ext:p.gl.getExtension("WEBGL_lose_context")});(window as unknown as {ext:WEBGL_lose_context}).ext.loseContext()});
  await page.waitForFunction(()=>window.port510.lost);await frames(page,30);
  await page.evaluate(()=>(window as unknown as {ext:WEBGL_lose_context}).ext.restoreContext());
  await page.waitForFunction(()=>!window.port510.lost,null,{timeout:30000});await page.evaluate(()=>cancelAnimationFrame(window.port510.raf));
  await frames(page,30,true);expect((await now(page)).film).toBe(true);await expect(page.locator(".p-guide")).not.toBeInViewport();
  // A lost context gives back an empty picture. A drawn one has plenty in it.
  expect((await page.locator("canvas.p-canvas").screenshot()).length).toBeGreaterThan(60000);
  await skip(page);expect((await now(page)).film).toBe(false);
});
test("a visit with storage refused starts the story and plays on",async({page})=>{
  await page.addInitScript(()=>{indexedDB.open=()=>{throw new DOMException("Refused","SecurityError")};for(const k of ["getItem","setItem","removeItem"] as const)Storage.prototype[k]=()=>{throw new DOMException("Refused","SecurityError")}});
  await enter(page,"/explore?qa","Max",true);expect(await page.evaluate(()=>window.port510.store.state)).toBe("visit");expect(await now(page)).toMatchObject({ready:true,started:true,index:0});
  await run(page,2,true);
});

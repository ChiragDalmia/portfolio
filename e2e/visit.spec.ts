import type { Page } from "@playwright/test";
import { enter,expect,frames,run,test } from "./driver";

// What a visit has to survive, and what has to fit on the glass.
const spot=(page:Page)=>page.evaluate(()=>{const {x,z}=window.port510.game.hero;return {x,z}});
const walk=async(page:Page,seconds=1)=>{const a=await spot(page);await page.keyboard.down("KeyW");await run(page,seconds);await page.keyboard.up("KeyW");const b=await spot(page);return Math.hypot(b.x-a.x,b.z-a.z)};

for(const [width,height] of [[1440,900],[390,844]] as const)test.describe(width+" by "+height,()=>{
  const phone=width<500;test.use({viewport:{width,height},hasTouch:phone,isMobile:phone});
  test("everything on the glass is inside it, and big enough to read",async({page})=>{
    await enter(page);await page.evaluate(()=>window.port510.town.missions.read());await run(page,1);
    const bad=await page.evaluate(([w,h])=>[...document.querySelectorAll<HTMLElement>(".p-hud *")].filter(n=>n.checkVisibility({opacityProperty:true,visibilityProperty:true})&&[...n.childNodes].some(c=>c.nodeType===3&&c.textContent!.trim())&&getComputedStyle(n).clipPath==="none").flatMap(n=>{
      const b=n.getBoundingClientRect(),size=parseFloat(getComputedStyle(n).fontSize);return b.width&&(b.left<0||b.top<0||b.right>w+1||b.bottom>h+1||size<12)?[n.className+" "+n.textContent+" "+[b.left,b.top,b.right,b.bottom,size].map(Math.round)]:[]}),[width,height]);
    expect(bad).toEqual([]);expect(await page.evaluate(()=>document.documentElement.scrollWidth)).toBeLessThanOrEqual(width);
  });
});
test("the picture can be lost and given back in the middle of a mission",async({page})=>{
  await enter(page);await page.evaluate(()=>{const {missions}=window.port510.town;missions.start(missions.near!)});await frames(page,30,true);
  await page.evaluate(()=>{const p=window.port510;Object.assign(window,{ext:p.gl.getExtension("WEBGL_lose_context")});(window as unknown as {ext:WEBGL_lose_context}).ext.loseContext()});
  await page.waitForFunction(()=>window.port510.lost);await frames(page,30);await expect(page.locator("canvas.p-canvas")).toBeHidden();
  await page.evaluate(()=>(window as unknown as {ext:WEBGL_lose_context}).ext.restoreContext());
  await page.waitForFunction(()=>!window.port510.lost,null,{timeout:30000});await page.evaluate(()=>cancelAnimationFrame(window.port510.raf));
  await frames(page,30,true);expect(await page.evaluate(()=>!!window.port510.town.missions.now)).toBe(true);await expect(page.locator(".p-guide")).not.toBeInViewport();
  // A lost context gives back an empty picture. A drawn one has plenty in it.
  expect((await page.locator("canvas.p-canvas").screenshot()).length).toBeGreaterThan(60000);
});
test("a visit with storage refused plays on",async({page})=>{
  await page.addInitScript(()=>{indexedDB.open=()=>{throw new DOMException("Refused","SecurityError")};for(const k of ["getItem","setItem","removeItem"] as const)Storage.prototype[k]=()=>{throw new DOMException("Refused","SecurityError")}});
  await enter(page);expect(await page.evaluate(()=>window.port510.store.state)).toBe("visit");expect(await walk(page)).toBeGreaterThan(2);await run(page,1,true);
});

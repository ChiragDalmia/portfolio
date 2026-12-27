import {expect,test as base,type Page} from "@playwright/test";
import type {Play} from "../app/explore/_city/play";
export {expect};
declare global {interface Window {port510:Play}}
// Every page must stay free of script, policy, hydration and shader errors.
export const test=base.extend<{city:void}>({
  city:[async({page},run)=>{
    const errors:string[]=[];
    page.on("pageerror",e=>errors.push(e.message));
    page.on("console",m=>{if(/Content Security Policy|GL_INVALID|THREE.WebGLProgram|Hydration failed|WebGL: INVALID/i.test(m.text()))errors.push(m.text())});
    await run();
    expect(errors).toEqual([]);
  },{auto:true}],
});
// Once the game is ready its own clock is stopped, and the tests turn the frames by hand.
// A slow graphics card then changes neither the result nor the time a test takes.
export const ready=async(page:Page)=>{await page.waitForFunction(()=>window.port510?.ready&&!window.port510.gone,null,{timeout:60000});await page.evaluate(()=>cancelAnimationFrame(window.port510.raf))};
// Into the city, with two frames turned. Rooms, weather and missions land next: no door opens and no job starts before them.
export const enter=async(page:Page,path="/explore?qa")=>{await page.goto("about:blank");await page.goto(path);await ready(page);await frames(page,2);await page.waitForFunction(()=>{const {scene,town}=window.port510;scene.send();town.missions.find();return !!scene.indoors&&!!town.missions.near},null,{timeout:30000})};
// Only the last frame is painted, and only when asked for.
export const frames=(page:Page,n:number,paint=false)=>page.evaluate(([n,paint])=>{
  const p=window.port510,c=p.scene,draw=c.draw;p.last||=performance.now();
  for(let i=+n;i--;){if(i||!paint)c.draw=()=>{};else c.draw=draw;p.frame(p.last+1000/60);cancelAnimationFrame(p.raf)}c.draw=draw;
},[n,paint]);
export const run=(page:Page,seconds:number,paint=false)=>frames(page,Math.round(seconds*60),paint);

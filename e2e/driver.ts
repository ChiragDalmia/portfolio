import {expect,test as base,type Page} from "@playwright/test";
import {readdirSync,readFileSync} from "node:fs";
import type {Play} from "../app/explore/_city/play";
export {expect};
declare global {interface Window {port510:Play}}
// Every page must stay free of script, policy, hydration and shader errors.
export const test=base.extend<{city:void}>({
  city:[async({page},run,info)=>{
    const errors:string[]=[];
    page.on("pageerror",e=>errors.push(e.message));
    page.on("console",m=>{if(/Content Security Policy|GL_INVALID|THREE.WebGLProgram|Hydration failed|WebGL: INVALID/i.test(m.text()))errors.push(m.text())});
    await run();
    // After a lost picture the game throws the old scene away on the new context, and the browser grumbles about each piece.
    const lost=info.annotations.some(a=>a.type==="context-lost");expect(errors.filter(e=>!lost||!e.includes("object does not belong to this context"))).toEqual([]);
  },{auto:true}],
});
// The script files the story travels in, found by what is written in them.
export const storyChunks=()=>{
  const found=readdirSync(".next/static/chunks").filter(f=>f.endsWith(".js")).filter(f=>{const s=readFileSync(".next/static/chunks/"+f,"utf8");return s.includes("Above the Weather")&&s.includes("Driver Wanted")});
  if(!found.length)throw new Error("No story chunk in the build");return found;
};
export const isStory=(url:URL)=>storyChunks().some(f=>url.pathname.endsWith("/"+f));
// Once the game is ready its own clock is stopped, and the tests turn the frames by hand.
// A slow graphics card then changes neither the result nor the time a test takes.
export const ready=async(page:Page)=>{await page.waitForFunction(()=>window.port510?.ready&&!window.port510.gone,null,{timeout:60000});await page.evaluate(()=>cancelAnimationFrame(window.port510.raf))};
// The story arrives after the city.
export const reels=(page:Page)=>page.waitForFunction(()=>window.port510.story.ready,null,{timeout:30000});
// Every film on screen is skipped the way a player does it, with the E key.
export const skip=async(page:Page)=>{
  let skipped=false;
  for(let i=0;i<20;i++){
    const age=await page.evaluate(()=>window.port510.story.film?.age);if(age===undefined)break;
    await frames(page,Math.max(2,Math.ceil((.7-age)*60)));await page.keyboard.press("KeyE");await frames(page,3);skipped=true;
  }
  expect(await page.evaluate(()=>!!window.port510.story.film),"a film would not be skipped").toBe(false);
  // A key press makes the game show key hints. A finger on the picture hands it back to thumbs.
  if(skipped&&await page.evaluate(()=>matchMedia("(pointer:coarse)").matches))await page.evaluate(()=>{const c=document.querySelector("canvas")!,at={pointerId:9,pointerType:"touch",clientX:innerWidth/2,clientY:innerHeight/3,bubbles:true,cancelable:true};c.dispatchEvent(new PointerEvent("pointerdown",at));window.dispatchEvent(new PointerEvent("pointerup",at))});
  await frames(page,2);
};
// The answer to the one question, then the opening film skipped.
export const answer=async(page:Page,name:string)=>{await page.evaluate(name=>{window.port510.town.menu?.name?.(name)},name);await frames(page,2);await skip(page)};
// Puts the story aside: nothing running, the hero on foot where a first visit puts him, and the city his.
export const roam=async(page:Page)=>{
  await page.evaluate(()=>{const p=window.port510,s=p.story,{x,z,yaw}=p.game.plan.spots.spawn;p.town.close();s.film=undefined;s.clean(true);p.game.sets.clear();Object.assign(s,{started:false,failed:false,prompt:false,step:0,from:0,song:"",air:{wet:0,rain:0,fog:0},queue:[],line:undefined,n:{}});p.game.focus=undefined;s.place(x,z,yaw)});
  await frames(page,2);
};
// To the start of a later mission, the way a save from there would.
export const turn=async(page:Page,index:number)=>{await page.evaluate(index=>{const s=window.port510.story;s.clean(true);Object.assign(s,{index,step:0,from:0,started:false,prompt:false,film:undefined});s.resume()},index)};
// Into the city. On a first visit the story is here, the name is given, the opening film is skipped and the city is free.
// With no name the question is left open, and with `play` the first mission is left running.
export const enter=async(page:Page,path="/explore?qa",name="Max",play=false)=>{
  await page.goto("about:blank");await page.goto(path);await ready(page);await reels(page);await frames(page,2);
  if(!name)return;await answer(page,name);// A link to one project has its own place to start from.
  if(!play&&!path.includes("#place/")&&await page.evaluate(()=>window.port510.story.index===0&&!window.port510.story.done))await roam(page);
};
// Only the last frame is painted, and only when asked for.
export const frames=(page:Page,n:number,paint=false)=>page.evaluate(([n,paint])=>{
  const p=window.port510,c=p.scene,draw=c.draw;p.last||=performance.now();
  for(let i=+n;i--;){if(i||!paint)c.draw=()=>{};else c.draw=draw;p.frame(p.last+1000/60);cancelAnimationFrame(p.raf)}c.draw=draw;
},[n,paint]);
export const run=(page:Page,seconds:number,paint=false)=>frames(page,Math.round(seconds*60),paint);

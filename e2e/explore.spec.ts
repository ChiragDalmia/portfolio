import Axe from "@axe-core/playwright";
import type {Page} from "@playwright/test";
import {test,expect} from "./driver";
import {works} from "../city/guide";
import type {Play} from "../app/explore/_city/play";
declare global {interface Window {port510:Play}}

const ready=(page:Page)=>page.waitForFunction(()=>window.port510?.ready,null,{timeout:60000});
const enter=async(page:Page,path="/explore?qa")=>{await page.goto("about:blank");await page.goto(path);await ready(page)};
const purse=(page:Page)=>page.evaluate(()=>[window.port510.game.cash,window.port510.store.stuck]);
const earn=(page:Page,cash:number,now=true)=>page.evaluate(async([cash,now])=>{const p=window.port510;p.game.cash=cash as number;if(now){p.keep(true);await p.store.chain}},[cash,now]);
const guide=(page:Page)=>expect(page.locator(".p-guide h1")).toBeInViewport();

test("the guide lists every project without loading the game",async({page})=>{
  const asked:string[]=[];page.on("request",r=>asked.push(r.url()));
  await page.goto("/explore#directory");await guide(page);
  await expect(page.locator(".p-huts article")).toHaveCount(works.length);
  for(const w of works)await expect(page.locator("#"+w.id).getByRole("heading",{name:w.title,exact:true})).toBeAttached();
  for(const href of await page.locator('.p-huts a[href^="/projects/"]').evaluateAll(list=>list.map(a=>a.getAttribute("href")!))){
    const res=await page.request.get(href);expect(res.ok()).toBe(true);expect(await res.text()).toContain("<article");
  }
  expect(asked.filter(u=>u.includes("/port510/"))).toEqual([]);
  for(const child of ["tour","grand-prix","pit-wall"]){
    await page.goto("/explore#more");await page.locator('.p-more a[href="/explore/'+child+'"]').click();
    await expect(page).toHaveURL(new RegExp("/explore/"+child+"$"));await expect(page.locator("main")).toBeVisible();
  }
});
test("Back from a case study returns to its place in the list",async({page})=>{
  const work=works.find(w=>w.id==="fleetview")!;await page.goto("/explore#directory");await guide(page);
  await page.locator('.p-index a[href="#'+work.id+'"]').click();await expect(page.locator("#"+work.id)).toBeInViewport();
  await page.locator("#"+work.id+' a[href^="/projects/"]').first().click();await expect(page).toHaveURL(/\/projects\//);await expect(page.locator(".port")).toHaveCount(0);
  await page.goBack();await expect(page).toHaveURL(new RegExp("#"+work.id+"$"));await expect(page.locator("#"+work.id)).toBeInViewport();
  await page.goBack();await expect(page).toHaveURL(/#directory$/);await guide(page);
});
test("the guide has no accessibility faults",async({page})=>{
  await page.goto("/explore#directory");await guide(page);
  expect((await new Axe({page}).analyze()).violations.map(v=>v.id+" "+v.nodes.map(n=>n.target).join(", "))).toEqual([]);
});
test("arriving plays, Back leaves and an exit opens the guide",async({page})=>{
  test.setTimeout(150000);
  await page.goto("/");await page.locator('a[href="/explore"]').first().click();
  await expect(page.locator(".p-canvas")).toBeVisible();await expect(page.locator(".p-guide")).not.toBeInViewport();
  await page.goBack();await expect(page).toHaveURL(/\/$/);await expect(page.locator(".p-canvas")).toHaveCount(0);
  await enter(page);await page.evaluate(()=>window.port510.leave());
  await expect(page).toHaveURL(/#directory$/);await guide(page);await expect(page.locator(".p-canvas")).toHaveCount(0);
  await enter(page,"/explore?qa#place/"+works[0].id);
  await page.evaluate(id=>window.port510.leave(id),works[1].id);
  await expect(page).toHaveURL(new RegExp("#"+works[1].id+"$"));await expect(page.locator("#"+works[1].id)).toBeInViewport();
});
test("the newest tab keeps the game, and an older one catches up when it is looked at",async({page,context})=>{
  test.setTimeout(150000);await enter(page);await earn(page,420);
  const other=await context.newPage();await enter(other);expect(await purse(other)).toEqual([420,false]);await earn(other,500);
  await earn(page,9);expect(await purse(page)).toEqual([9,true]);
  const again=page.waitForEvent("load");await page.evaluate(()=>dispatchEvent(new Event("focus")));await again;await ready(page);
  expect(await purse(page)).toEqual([500,false]);
});
for(const refused of [false,true])test("leaving in the middle of a job and coming back carries on"+(refused?", even with storage refused":""),async({page})=>{
  test.setTimeout(240000);if(refused)await page.addInitScript(()=>{indexedDB.open=()=>{throw new DOMException("Refused","SecurityError")}});
  await page.goto("/");await page.locator('a[href="/explore"]').first().click();await expect(page.locator(".p-canvas")).toBeVisible();await page.goBack();await expect(page).toHaveURL(/\/$/);
  await enter(page);await page.evaluate(()=>{const p=window.port510;p.story.index=2;p.story.resume();p.story.begin();p.story.count=3;p.game.cash=640;p.settings.text=2});
  const same=()=>page.evaluate(()=>{const p=window.port510;return [p.story.index,p.story.count,p.game.cash>=640,p.settings.text]}),play=page.locator(".p-play"),back=()=>page.waitForFunction(()=>window.port510.ready&&!window.port510.gone,null,{timeout:60000});
  await page.locator(".p-skip").evaluate(a=>(a as HTMLElement).click());await guide(page);await expect(page.locator(".p-canvas")).toHaveCount(0);
  // Left again while it still loads, once by the skip link and once by Back.
  for(const how of ["skip","back"]){
    expect(await page.evaluate(async how=>{let now=window.port510;const born=new Promise<void>(r=>Object.defineProperty(window,"port510",{configurable:true,get:()=>now,set(p){now=p;r()}}));document.querySelector<HTMLElement>(".p-play")!.click();await born;const early=!window.port510.ready;if(how==="back")history.back();else document.querySelector<HTMLElement>(".p-skip")!.click();return early},how)).toBe(true);
    await guide(page);await expect(page.locator(".p-canvas")).toHaveCount(0);
  }
  await play.click();await back();expect(await same()).toEqual([2,3,true,2]);
  // By Back in the middle of play, with money earned since the last save.
  await page.evaluate(()=>{window.port510.game.cash+=7;window.port510.story.count=4});await page.goBack();await guide(page);await play.click();await back();expect(await same()).toEqual([2,4,true,2]);
});
test("the last moments before leaving are kept",async({page,context},info)=>{
  test.setTimeout(150000);await enter(page);await earn(page,70,false);await page.reload();await ready(page);expect((await purse(page))[0]).toBe(70);
  await earn(page,80,false);await page.goto("/");await page.goto("/explore?qa");await ready(page);expect((await purse(page))[0]).toBe(80);
  // A tab busy with a slow frame is closed without a word, so drawing stops first.
  if(info.project.name==="webkit")return;await page.goto("/");const other=await context.newPage();await enter(other);await earn(other,90,false);await other.evaluate(()=>cancelAnimationFrame(window.port510.raf));await Promise.all([other.waitForEvent("close"),other.close({runBeforeUnload:true})]);
  await enter(page);expect((await purse(page))[0]).toBe(90);
});
test("a dropped download offers another try",async({page})=>{
  await page.route("**/port510/packs/*",route=>route.abort());
  await page.goto("/explore");
  await expect(page.locator(".p-fault")).toContainText("didn’t load");await guide(page);
  await page.unroute("**/port510/packs/*");await page.locator(".p-fault a").click();
  await expect(page.locator(".p-canvas")).toBeVisible();await expect(page.locator(".p-poster")).toHaveAttribute("data-gone","true",{timeout:60000});
});

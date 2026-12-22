import Axe from "@axe-core/playwright";
import type {Page} from "@playwright/test";
import {test,expect} from "./driver";
import {works} from "../city/guide";
import type {Play} from "../app/explore/_city/play";
declare global {interface Window {port510:Play}}

const enter=async(page:Page,path="/explore?qa")=>{await page.goto("about:blank");await page.goto(path);await page.waitForFunction(()=>window.port510?.ready,null,{timeout:60000})};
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
test("a second tab plays without touching the save",async({page,context})=>{
  test.setTimeout(150000);await enter(page);
  await page.evaluate(()=>{const p=window.port510;p.game.cash=420;p.keep(true)});
  const other=await context.newPage();await enter(other);
  expect(await other.evaluate(()=>[window.port510.game.cash,window.port510.store.state])).toEqual([420,"locked"]);
  await other.evaluate(()=>{const p=window.port510;p.game.cash=9;p.keep(true)});await other.close();await enter(page);
  await expect.poll(()=>page.evaluate(()=>[window.port510.game.cash,window.port510.store.state])).toEqual([420,"saved"]);
});
test("a dropped download offers another try",async({page})=>{
  await page.route("**/port510/packs/*",route=>route.abort());
  await page.goto("/explore");
  await expect(page.locator(".p-fault")).toContainText("didn’t load");await guide(page);
  await page.unroute("**/port510/packs/*");await page.locator(".p-fault a").click();
  await expect(page.locator(".p-canvas")).toBeVisible();await expect(page.locator(".p-poster")).toHaveAttribute("data-gone","true",{timeout:60000});
});

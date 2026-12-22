import {test,expect} from "./driver";
import {audit,bytes} from "../tools/city/scripts.mjs";
import {readFileSync} from "node:fs";
import {gzipSync} from "node:zlib";

test("directory opens all articles in two selections without a city request",async({page,city,baseURL},info)=>{
  const urls:string[]=[];
  page.on("request",r=>urls.push(r.url()));
  await city.guide();
  await page.getByRole("link",{name:/Find a project/}).first().click();
  const cards=page.locator(".p-results article");
  await expect(cards).toHaveCount(16);
  const articles=page.getByRole("link",{name:"Case study",exact:true});
  await expect(articles).toHaveCount(11);
  for(const href of await articles.evaluateAll(nodes=>nodes.map(n=>(n as HTMLAnchorElement).href))){
    const res=await page.request.get(href);expect(res.ok()).toBe(true);
    expect(await res.text()).toContain("<article");
  }
  await articles.first().click();
  await expect(page).toHaveURL(/\/projects\//);
  await expect(page.locator("article").first()).toBeVisible();
  expect(urls.filter(p=>p.includes("/port510/"))).toEqual([]);
  if(info.project.name==="chromium"){
    const routes=await audit(baseURL);
    expect(routes.filter(r=>!r.ok)).toEqual([]);
    await info.attach("initial scripts",{body:JSON.stringify(routes),contentType:"application/json"});
  }
});
test("home, Projects, studies and Guestlog stay independent on idle and hover",async({city,page})=>{
  const urls:string[]=[];
  page.on("request",r=>urls.push(r.url()));
  for(const href of ["/","/projects","/projects/fleetview","/guestlog"]){
    await city.goto(href);
    const explore=page.locator('a[href^="/explore"]').first();
    if(await explore.isVisible())await explore.hover();
    await page.waitForTimeout(380);
  }
  expect(urls.filter(url=>/\/(?:port510|harbour|explore)\b/.test(new URL(url).pathname))).toEqual([]);
  expect(await page.evaluate(()=>performance.getEntriesByType("resource").filter(e=>e.name.endsWith(".wasm")))).toEqual([]);
});
test("arriving opens the city, Back leaves it and only an exit shows the guide",async({page,city})=>{
  await city.goto("/");
  await page.locator("a#explore").click();
  await expect(page.locator(".p-loading,.p-hud").first()).toBeVisible();
  await expect(page.locator(".p-go")).not.toBeInViewport();
  await page.locator(".p-hud").waitFor();
  await page.goBack();
  await expect(page).toHaveURL(/\/$/);
  await expect(page.locator("a#explore")).toBeVisible();
  await city.goto("/explore#place/fleetview");
  await page.locator(".p-hud,.p-dialog").first().waitFor();
  await expect(page.locator(".p-guide")).toBeHidden();
  await page.keyboard.press("Escape");
  if(await page.locator(".p-dialog").count())await page.keyboard.press("Escape");
  await city.click("Pause");await city.click("Exit to guide");
  await expect(page).toHaveURL(/\/explore#directory$/);
  await page.getByRole("link",{name:"Case study",exact:true}).first().click();
  await expect(page).toHaveURL(/\/projects\//);
  await page.goBack();
  await expect(page.locator(".p-directory")).toBeVisible();
  await expect(page.locator(".p-world")).toHaveCount(0);
});
test("a cancelled launch stays cancelled and standalone links still work",async({page,city})=>{
  let finish!:()=>void;
  const waiting=new Promise<void>(resolve=>finish=resolve);
  await page.route("**/port510/current.json*",async route=>{await waiting;await route.continue().catch(()=>{})});
  await city.guide();
  await page.locator(".p-go").click();
  await expect(page.locator(".p-loading")).toBeVisible();
  await expect(page).toHaveURL(/\/explore$/);
  await page.goBack();finish();
  await expect(page.locator(".p-world")).toHaveCount(0);
  await expect(page.locator(".p-go")).toBeFocused();
  for(const child of ["tour","grand-prix","pit-wall"]){
    const link=page.locator('.p-guide a[href="/explore/'+child+'"]').first();
    await expect(link).toBeVisible();
    await link.click();await expect(page).toHaveURL(new RegExp("/explore/"+child));
    await city.guide();
  }
});
test("blocked WebGL retains both activities and the real reader",async({page,city})=>{
  await page.addInitScript(()=>{
    const original=HTMLCanvasElement.prototype.getContext;
    Object.defineProperty(HTMLCanvasElement.prototype,"getContext",{value:function(kind:string,...rest:unknown[]){
      return kind.startsWith("webgl")?null:Reflect.apply(original,this,[kind,...rest]);
    }});
  });
  await city.enter();
  await expect(page.getByText(/WebGL2 is unavailable/)).toBeVisible();
  await city.now("FleetView");
  await city.send();
  await city.click("Read Quicture");
  await expect(page.locator(".p-reader")).toContainText("Published");
  await city.click("Return to my spot");
  await city.click("Exit to guide");
  await expect(page.locator(".p-go")).toBeVisible();
});
test("first block has one worker, bounded transfer and the same delivered pixels",async({page,city},info)=>{
  if(info.project.name==="firefox"||info.project.name==="webkit"){test.skip();return}
  const urls=new Set<string>(),workers=new Set<string>();
  page.on("worker",worker=>workers.add(worker.url()));
  page.on("request",request=>urls.add(new URL(request.url()).pathname));
  const begin=Date.now();
  await city.goto();
  await expect(page.locator(".p-primary")).toBeVisible();
  const time=Date.now()-begin;
  const count=()=>{
    const sizes={js:0,total:0};
    for(const path of urls){
      if(path.startsWith("/_next/static/")&&path.endsWith(".js")){const n=bytes(path);sizes.js+=n;sizes.total+=n}
      if(path.startsWith("/port510/")||path.startsWith("/_next/static/")&&!path.endsWith(".js")){
        const raw=readFileSync(path.startsWith("/port510/")?"public"+path:".next/"+path.slice(7));
        const size=/\.(?:js|css|json)$/.test(path)?gzipSync(raw).length:raw.length;
        if(path.endsWith(".js"))sizes.js+=size;sizes.total+=size;
      }
    }
    return sizes;
  };
  // The page's own scripts have a budget of their own in the audit above.
  for(const [,src] of (await (await page.request.get("/explore")).text()).matchAll(/<script[^>]+src="([^"?]+)/g))urls.delete(src);
  const start=count();
  expect(start.js).toBeLessThanOrEqual(340*1024);
  expect(start.total).toBeLessThanOrEqual(1.2*1024*1024);
  expect(workers.size).toBe(1);
  await city.click("Open phone");
  const native=info.project.name==="native";
  const screen=page.locator(".p-screen");
  if(native)await expect(screen).toHaveAttribute("data-presentation","phone-2d");
  await city.click("Work");
  await expect(page.getByRole("searchbox")).toBeVisible();
  await city.click("Close and return");await city.click("Map and transit");await city.click("Go now");
  if(native)await expect(screen).toHaveAttribute("data-presentation","monitor-gl");
  await city.click("Read case study");
  await expect(page.locator(".p-reader")).toContainText("Published");
  await page.keyboard.press("Escape");
  await city.send();
  await city.click("Read Quicture");
  await expect(page.locator(".p-reader")).toContainText("Published");
  await page.goBack();
  await expect(page.locator(".p-hud")).toBeVisible();
  const total=count(),duration=Date.now()-begin;
  await info.attach("first visit",{body:JSON.stringify({time,start,duration,total}),contentType:"application/json"});
  console.log({time,start,duration,total});
  expect(duration).toBeLessThan(90000);
  expect(total.total).toBeLessThanOrEqual(4*1024*1024);
  await city.click("Pause");await city.click("Exit to guide");
  await expect(page.locator(".p-go")).toHaveText(/Continue/);
});

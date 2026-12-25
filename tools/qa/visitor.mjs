import {chromium,expect} from "@playwright/test";
import {mkdirSync} from "node:fs";
import {gzipSync} from "node:zlib";

export const limit=700*1024;
// Gzipped here, because some computers unpack responses before the browser counts them.
// The story travels after the city is open, so its script is counted by itself. It is known by what is written in it.
const weigh=async r=>{const body=await r?.body().catch(()=>undefined);return {bytes:body?Math.min(body.length,gzipSync(body).length):0,story:!!body&&body.includes("Above the Weather")&&body.includes("Driver Wanted")}};
const total=async(sizes,story)=>(await Promise.all(sizes)).filter(s=>s.story===story).reduce((a,s)=>a+s.bytes,0);
// A first visit on a laptop and on a phone. The qa address exposes the running game.
export async function smoke(origin,models){
  const browser=await chromium.launch(origin.startsWith("http://127.0.0.1:")?{args:["--enable-unsafe-swiftshader"]}:{}),visits=[];
  mkdirSync(".port510/qa",{recursive:true});
  try{
    for(const name of ["desktop","phone"]){
      const phone=name==="phone",context=await browser.newContext({baseURL:origin,isMobile:phone,hasTouch:phone,viewport:phone?{width:390,height:844}:{width:1280,height:800}});
      const page=await context.newPage(),errors=[],packs=[],sizes=[];
      page.on("pageerror",e=>errors.push(e.message));
      page.on("requestfinished",q=>{sizes.push(q.response().then(weigh));if(q.url().includes("/port510/packs/"))packs.push(q.url())});
      const begin=Date.now();await page.goto("/explore?qa");
      await page.waitForFunction(()=>window.port510?.ready,null,{timeout:60000});
      const ready=Date.now()-begin,bytes=await total([...sizes],false);
      await page.waitForFunction(()=>window.port510.story.ready,null,{timeout:30000});
      const story=await total(sizes,true);expect(story,"no story script was seen").toBeGreaterThan(0);
      expect(packs).toEqual([origin+"/port510/packs/"+models]);
      expect(bytes).toBeLessThan(limit);
      const canvas=page.locator(".p-canvas"),spot=()=>page.evaluate(()=>{const {x,z}=window.port510.game.hero;return [x,z]});
      await expect(page.locator(".p-poster")).toHaveAttribute("data-gone","true");
      // The game asks for a name first, and nothing moves until it has one.
      const done=page.getByRole("button",{name:"That's me"});if(phone)await done.tap();else await page.keyboard.press("Enter");
      await expect(done).toBeHidden();
      // The opening film is skipped with its key, which a phone has no other way to do yet.
      const filming=()=>page.evaluate(()=>!!window.port510.story.film);
      await page.waitForTimeout(800);for(let i=0;i<10&&await filming();i++){await page.keyboard.press("e");await page.waitForTimeout(800)}
      expect(await filming()).toBe(false);const [x,z]=await spot();
      if(phone){
        const touch=await context.newCDPSession(page),send=(type,y)=>touch.send("Input.dispatchTouchEvent",{type,touchPoints:y?[{x:90,y}]:[]});
        await send("touchStart",640);await send("touchMove",560);
        await expect.poll(async()=>{const [a,b]=await spot();return Math.hypot(a-x,b-z)},{timeout:20000}).toBeGreaterThan(1);
        await send("touchEnd");
      }else{
        await page.keyboard.down("w");
        await expect.poll(async()=>{const [a,b]=await spot();return Math.hypot(a-x,b-z)},{timeout:20000}).toBeGreaterThan(1);
        await page.keyboard.up("w");
      }
      const shot=await canvas.screenshot({path:".port510/qa/"+name+".png"});
      expect(shot.length).toBeGreaterThan(phone?60000:200000);
      await page.evaluate(()=>window.port510.map());
      await page.waitForFunction(()=>window.port510.scene.chart.open);
      await page.evaluate(()=>window.port510.leave());
      await expect(page.locator(".p-guide h1")).toBeVisible();
      await expect(page).toHaveURL(/#directory$/);
      await expect(canvas).toHaveCount(0);
      packs.length=0;
      for(const path of ["/","/projects/fleetview","/explore?qa#directory"])await page.goto(path);
      await expect(page.locator(".p-guide h1")).toBeVisible();
      expect(packs).toEqual([]);
      expect(errors).toEqual([]);
      visits.push({name,ready,bytes,story});
      await context.close();
    }
  }finally{await browser.close()}
  return visits;
}

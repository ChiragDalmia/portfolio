import {chromium,expect} from "@playwright/test";
import {mkdirSync} from "node:fs";

export const limit=956*1024;
// A first visit on a laptop and on a phone. The qa address exposes the running game.
export async function smoke(origin,models){
  const browser=await chromium.launch(origin.startsWith("http://127.0.0.1:")?{args:["--enable-unsafe-swiftshader"]}:{}),visits=[];
  mkdirSync(".port510/qa",{recursive:true});
  try{
    for(const name of ["desktop","phone"]){
      const phone=name==="phone",context=await browser.newContext({baseURL:origin,isMobile:phone,hasTouch:phone,viewport:phone?{width:390,height:844}:{width:1280,height:800}});
      const page=await context.newPage(),errors=[],packs=[],sizes=[];
      page.on("pageerror",e=>errors.push(e.message));
      page.on("requestfinished",q=>{sizes.push(q.sizes().then(s=>s.responseBodySize,()=>0));if(q.url().includes("/port510/"))packs.push(q.url())});
      for(const path of ["/","/projects/fleetview","/explore?qa#directory"])await page.goto(path);
      await expect(page.locator(".p-guide h1")).toBeVisible();
      expect(packs).toEqual([]);
      await page.goto("about:blank");sizes.length=0;
      const begin=Date.now();await page.goto("/explore?qa");
      await page.waitForFunction(()=>window.port510?.ready,null,{timeout:60000});
      const ready=Date.now()-begin,bytes=(await Promise.all(sizes)).reduce((a,b)=>a+b,0);
      expect(packs).toEqual([origin+"/port510/packs/"+models]);
      expect(bytes).toBeLessThan(limit);
      const canvas=page.locator(".p-canvas"),spot=()=>page.evaluate(()=>{const {x,z}=window.port510.game.hero;return [x,z]});
      await expect(page.locator(".p-poster")).toHaveAttribute("data-gone","true");
      const [x,z]=await spot();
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
      expect(errors).toEqual([]);
      visits.push({name,ready,bytes});
      await context.close();
    }
  }finally{await browser.close()}
  return visits;
}

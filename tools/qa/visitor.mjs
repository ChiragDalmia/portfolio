import {chromium,expect} from "@playwright/test";
import {mkdirSync} from "node:fs";
import {gzipSync} from "node:zlib";
import {weights} from "../../city/pack.ts";

export const limit=700*1024;
// Gzipped here, because some computers unpack responses before the browser counts them.
const weigh=async r=>{const body=await r?.body().catch(()=>undefined);return body?Math.min(body.length,gzipSync(body).length):0};
// A first visit on a laptop and on a phone. The qa address exposes the running game.
export async function smoke(origin){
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
      const ready=Date.now()-begin,bytes=(await Promise.all(sizes)).reduce((a,n)=>a+n,0);
      // What the first picture is made of, each once. Whatever follows is on its way behind it.
      for(const key of Object.keys(weights))expect(packs.filter(p=>p.endsWith(key)),key).toHaveLength(1);
      expect(bytes).toBeLessThan(limit);
      const canvas=page.locator(".p-canvas"),spot=()=>page.evaluate(()=>{const {x,z}=window.port510.game.hero;return [x,z]});
      await expect(page.locator(".p-poster")).toHaveAttribute("data-gone","true");
      // He is on the beach with the controls in his hands: no film, no question and no menu first.
      expect(await page.evaluate(()=>{const {town,game}=window.port510;return {menu:!!town.menu,room:!!town.room,mission:!!town.missions.now,state:game.hero.state}})).toEqual({menu:false,room:false,mission:false,state:"foot"});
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
      packs.length=0;
      for(const path of ["/","/projects/fleetview","/explore?qa#directory"])await page.goto(path);
      await expect(page.locator(".p-guide h1")).toBeVisible();
      expect(packs).toEqual([]);
      expect(errors).toEqual([]);
      visits.push({name,ready,bytes});
      await context.close();
    }
  }finally{await browser.close()}
  return visits;
}

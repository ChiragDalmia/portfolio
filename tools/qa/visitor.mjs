import {chromium,expect} from "@playwright/test";
import {mkdirSync} from "node:fs";

export async function smoke(origin,worker){
  const browser=await chromium.launch(origin.startsWith("http://127.0.0.1:")?{args:["--enable-unsafe-swiftshader"]}:{});
  mkdirSync(".port510/qa",{recursive:true});
  try{
    for(const mobile of [false,true]){
      const context=await browser.newContext({baseURL:origin,isMobile:mobile,hasTouch:mobile,
        viewport:mobile?{width:390,height:844}:{width:1280,height:800}});
      const page=await context.newPage(),errors=[],workers=[],packs=[];
      page.on("pageerror",e=>errors.push(e.message));
      page.on("worker",w=>workers.push(w.url()));
      page.on("request",q=>{if(q.url().includes("/port510/"))packs.push(q.url())});
      const click=async name=>{
        const button=page.getByRole("button",{name,exact:true}).first();
        if(mobile)await button.tap();else await button.click();
      };
      for(const path of ["/","/projects/fleetview","/explore#directory"])await page.goto(path);
      expect(packs).toEqual([]);
      await page.goto("/explore");
      await expect(page.locator(".p-hud .p-primary")).toBeVisible({timeout:20000});
      await expect.poll(()=>workers).toContain(origin+"/port510/packs/"+worker);
      const scene=page.locator(".p-canvas");
      await expect(scene).toBeVisible();
      const shot=await scene.screenshot({path:".port510/qa/"+(mobile?"phone":"desktop")+".png"});
      expect(shot.length).toBeGreaterThan(12000);
      const walk=page.locator(".p-destination");
      await expect(walk).toBeVisible();
      // Measure player input after the introductory walk has settled.
      await page.waitForTimeout(3500);
      const before=await walk.innerText();
      const touch=mobile?await context.newCDPSession(page):null;
      if(touch){
        const pad=await page.locator(".p-stick").boundingBox();
        expect(pad).toBeTruthy();
        await touch.send("Input.dispatchTouchEvent",{type:"touchStart",
          touchPoints:[{x:pad.x+pad.width/2,y:pad.y+pad.height*.15}]});
      }else{await scene.focus();await page.keyboard.down("w")}
      try{await expect.poll(()=>walk.innerText(),{timeout:8000}).not.toBe(before)}
      finally{
        if(touch)await touch.send("Input.dispatchTouchEvent",{type:"touchEnd",touchPoints:[]});
        else await page.keyboard.up("w");
      }
      await click("Pause");await click("Exit to guide");
      await expect(page.locator(".p-go")).toHaveText(/Continue/);
      await click("Explore in 2D");
      await expect(page.locator(".p-flat")).toBeVisible();
      await click("Exit to guide");
      expect(errors).toEqual([]);
      await context.close();
    }
  }finally{await browser.close()}
}

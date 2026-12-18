import {test,expect} from "./driver";
import {siteConfig} from "../lib/config";
import {readFileSync,readdirSync} from "node:fs";
import {join} from "node:path";
import {runInNewContext} from "node:vm";

function gameChunks(){
  const root=".next/server/app";
  const game=new Set<string>(),shared=new Set<string>();
  for(const file of readdirSync(root,{recursive:true,encoding:"utf8"})){
    if(!file.endsWith("page_client-reference-manifest.js"))continue;
    const context:{__RSC_MANIFEST?:Record<string,{clientModules:Record<string,{chunks:string[]}>}>}={};
    runInNewContext(readFileSync(join(root,file),"utf8"),context,{timeout:1000});
    for(const manifest of Object.values(context.__RSC_MANIFEST??{})){
      for(const [module,entry] of Object.entries(manifest.clientModules)){
        const target=module.includes("/app/explore/")?game:!file.startsWith("explore")?shared:null;
        for(const path of entry.chunks)target?.add(path);
      }
    }
  }
  for(const path of shared)game.delete(path);
  for(const file of readdirSync(".next/static/chunks").filter(s=>s.endsWith(".js"))){
    const source=readFileSync(join(".next/static/chunks",file),"utf8");
    if(/WebGLRenderer|Port 510 street view|\/port510\/|Camera & Album|Compiling the city/.test(source))
      game.add("/_next/static/chunks/"+file);
  }
  return game;
}

test("all ordinary pages work with game requests actively blocked",async({page})=>{
  const blocked:string[]=[],chunks=gameChunks();
  expect(chunks.size).toBeGreaterThan(1);
  await page.route("**/*",route=>{
    const path=new URL(route.request().url()).pathname;
    if(chunks.has(path)||/^\/(explore|harbour|port510)(\/|$)/.test(path)||/\.(wasm|glb|ogg)$/.test(path)){
      blocked.push(path);return route.abort();
    }
    return route.continue();
  });
  for(const path of [...siteConfig.nav.map(n=>n.href),...Object.keys(siteConfig.caseStudies).map(slug=>"/projects/"+slug)]){
    const res=await page.goto(path);
    expect(res?.status()).toBe(200);
    await expect(page.locator("main")).toBeVisible();
    if(path==="/guestlog"&&process.env.PORT510_SQL_FIXTURE==="memory")
      await expect(page.getByText("Tram stop 1",{exact:true}).first()).toBeVisible();
    const link=page.locator('a[href="/explore"]').first();
    if(await link.isVisible())await link.hover();
    await page.waitForTimeout(140);
  }
  const projects=page.locator('a[href="/projects"]').first();
  await projects.click();await expect(page).toHaveURL(/\/projects$/);
  expect(blocked).toEqual([]);
});

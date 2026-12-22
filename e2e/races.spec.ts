import { test,expect } from "./driver";

test("both interpretations of an unmarked season require a decision before any rewrite",async({city,page})=>{
  const previous=JSON.stringify([Array.from({length:6},(_,i)=>({tire:i?"Stay out":"Hard",pace:"Race"}))]);
  await city.goto("/explore/pit-wall");
  await page.evaluate(text=>localStorage.setItem("pit-wall:1",text),previous);
  await page.reload();
  await expect(page.getByText(/Which rules did you play/)).toBeVisible();
  await expect(page.getByText(/Gullwing Bay · P4 · 3:23.008/)).toBeVisible();
  await expect(page.getByText(/Gullwing Bay · P3 · 3:27.050/)).toBeVisible();
  expect(await page.evaluate(()=>localStorage.getItem("pit-wall:1:revision"))).toBeNull();
  await city.click("Continue with original rules");
  await expect(page.getByText(/Finished P4/)).toBeVisible();
  await page.reload();
  await city.click("Watch replay");
  await expect(city.button(/Pause replay|Play replay/)).toBeVisible();
  expect(await page.evaluate(()=>localStorage.getItem("pit-wall:1"))).toBe(previous);
});

test("the standalone game, pit garage and machine 02 share all 24 committed laps",async({city,page},info)=>{
  test.skip(!["chromium","native"].includes(info.project.name));
  test.setTimeout(info.project.name==="native"?150000:300000);
  await city.goto("/explore/pit-wall");
  for(const [round,laps] of [6,8,10].entries()){
    if(round){
      await city.enter();await city.now(round===1?"Pit Wall garage":"Arcade 27");
      if(round===2)await city.click(/02 · Pit Wall/);
      await city.click("Next round");
      const tire=page.locator("[data-grip=Hard]");
      await tire.hover();await expect(tire).toHaveCSS("background-color","rgba(0, 0, 0, 0)");
    }
    await city.click("Timing");await city.click("Close");
    for(let i=0;i<laps;i++){
      await city.click(i===3?/^Pit for /:i?"Stay out":/^Start on Hard/);
      await city.click("Skip lap");
    }
    await expect(city.button("Watch replay")).toBeVisible();
    const save=await page.evaluate(()=>JSON.parse(localStorage.getItem("pit-wall:1")!));
    expect(save.map((r:unknown[])=>r.length)).toEqual([6,8,10].slice(0,round+1));
    await expect(page.locator(".stints")).toBeVisible();
  }
  await city.click("Return to city");await city.click(/01 · Grand Prix/);await city.click("Trophy shelf");
  await expect(page.getByText(/Championship · P/)).toBeVisible();
});

test("a full Grand Prix starts directly, resumes through a gate, finishes at the cabinet and earns one cup",async({city,page},info)=>{
  test.skip(info.project.name!=="native","requires hardware WebGL2");
  test.setTimeout(490000);
  await page.setViewportSize({width:1000,height:660});
  // Advance the browser's animation timestamps for this functional test.
  // Physics still runs at 120 Hz. Performance uses unaltered wall time.
  await page.addInitScript(()=>{
    const raf=window.requestAnimationFrame.bind(window);
    window.requestAnimationFrame=cb=>raf(t=>cb(document.querySelector(".drive")?t*5:t));
  });
  const lap=async()=>{
    await page.locator(".drive-actions").waitFor();
    await page.keyboard.down("w");
    try{await city.button("Watch replay").waitFor({timeout:105000})}finally{await page.keyboard.up("w")}
  };
  await city.goto("/explore/grand-prix");await city.click("Start qualifying");
  await lap();
  for(let round=0;round<3;round++){
    await city.enter();await city.now(["Gullwing Bay grid","Maple Pass grid","Arcade 27"][round]);
    if(round===2)await city.click(/01 · Grand Prix/);
    await city.click("Resume championship");
    if(round>0){await city.click("Start qualifying");await lap();await city.click("Start race")}
    else await city.click(/Race from P/);
    await lap();
    const save=await page.evaluate(()=>JSON.parse(localStorage.getItem("grand-prix:1")!));
    expect(save.races).toHaveLength(round+1);expect(save.qualifying).toBeNull();
    await city.click("Watch replay");await city.click("End replay");
    await city.click("Return to city");
    if(round===2){
      await city.click("Trophy shelf");
      await expect(page.getByText(/Championship · P/)).toHaveCount(1);
    }
  }
});

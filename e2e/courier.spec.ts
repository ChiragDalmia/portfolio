import {test,expect} from "./driver";

test("a courier can follow the named stops, reload and hand in one original transfer",async({page,city})=>{
  await city.flat();
  await city.click("Phone");await city.click("Messages");
  await city.click(/Courier’s shortcut/);await city.click("Tour by name");
  await city.click(/Go to City bicycle/);await city.click(/Board City bicycle/);
  await city.click("Go to Dispatch print");await city.click("Pick up Dispatch print");
  await expect(page.getByText("Carrying Dispatch print")).toBeVisible();
  await city.click("Close and return");await city.click("Exit to guide");
  await expect(page.locator(".p-go")).toHaveText(/Continue/);
  await page.reload();await city.click(/Explore in 2D/);
  await city.click("Phone");await city.click("Messages");
  await city.click(/Ride through the striped/);
  await expect(page.getByText("Carrying Dispatch print")).toBeVisible();
  await city.click(/Go to Courier.s alley/);await city.click(/Pass gate Courier.s alley/);
  await city.click("Go to Dispatch kiosk");await city.click("Hand over at Dispatch kiosk");
  if(await city.button(/Go to Punched/).isVisible())await city.click(/Go to Punched/);
  await city.click("Inspect Punched bicycle transfer");
  await expect(page.getByText(/punched into one corner/)).toBeVisible();
  await city.click("City Pass");await expect(page.locator(".p-stats")).toContainText("1 / 48");
});
test("draft playtests leave player progress and public records alone",async({page,city},info)=>{
  test.skip(process.env.PORT510_TEST_EDITOR!=="1"||info.project.name!=="chromium","Dedicated loopback editor server");
  const writes:string[]=[];
  page.on("request",req=>{
    if(req.method()==="POST"&&req.url().includes("/api/city"))writes.push(req.postDataJSON().op);
  });
  await page.goto("http://127.0.0.1:3511/explore");
  await city.click("Enter Port 510");await city.click("Pause");await city.click("Edit City");
  await expect(page.locator(".ed-viewport")).toBeVisible();
  await page.getByRole("searchbox",{name:"Search",exact:true}).fill("dispatch kiosk");
  await city.click(/Dispatch kiosk.*kiosk/i);
  const name=page.getByLabel("Name",{exact:true});
  await name.fill("Sunset kiosk");
  await city.click("Undo");await expect(name).toHaveValue("Dispatch kiosk");
  await city.click("Redo");await expect(name).toHaveValue("Sunset kiosk");
  await city.click(/^Review/);await expect(page.locator(".ed-diff")).toContainText("Sunset kiosk");
  await city.click("Inspect");await city.click("Test here");
  await expect(page.getByRole("heading",{name:"Sunset kiosk"})).toBeVisible();
  await city.click("Close and return");
  await city.click("Stop playtest");await expect(name).toHaveValue("Sunset kiosk");
  await page.setViewportSize({width:390,height:844});
  await expect(page.locator(".ed aside")).toBeVisible();
  await city.click("Close and return");await city.click("Map and transit");
  await expect(page.locator(".p-list")).toContainText("Dispatch kiosk");
  expect(writes.every(op=>op==="open")).toBe(true);
});

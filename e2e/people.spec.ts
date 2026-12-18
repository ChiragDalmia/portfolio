import {test,expect} from "./driver";

test("keep a framed camera shot, send the same image, reload, cancel deletion, then clear",async({city,page})=>{
  await city.enter();
  await city.click("Take a photo");
  const before=await city.photo();
  await page.locator("select").filter({hasText:"Airmail"}).selectOption("4");
  await page.getByRole("slider",{name:"Zoom"}).press("End");
  const framed=await city.photo();
  expect(framed).not.toEqual(before);
  await city.click("Keep photo");
  await expect(city.button("Kept")).toBeVisible();
  await city.click("Send to Room 510");
  await city.click("Pick up");await city.click("Send photo");
  expect(await city.photo()).toEqual(framed);
  await city.click("Return to my spot");
  await city.enter();
  await city.click("Take a photo");await city.click("Remove");await city.click("Cancel");
  await expect(city.button("Remove")).toBeVisible();
  await city.click("Clear album");await city.click("Confirm clear album");
  await expect(city.button("Clear album")).toHaveCount(0);
});

test("Ren can wait, take a call in the directory, explain a bad guess and release a convoy in 2D",async({city,page})=>{
  await city.flat();await city.now("Ren");
  await city.click("What do the colours mean?");
  await expect(page.getByText(/Blue is the North loop/)).toBeVisible();
  await city.click("Maybe later");await city.click("Phone");await city.click("Messages");await city.click(/^Ren/);
  await city.click("Meet now");await city.click("Help Ren");
  const go=async()=>{
    const b=city.button(/^Go to /);
    await b.click();
  };
  await go();await city.click(/^Inspect /);await city.click("Flag the sensor");
  await expect(page.getByRole("alert").filter({hasText:/three blue rows/i})).toBeVisible();
  await city.click("Trace the buses");
  await go();await city.click(/^Check in /);await city.click(/^Board /);
  await go();await city.click(/^Wait for signal /);await city.click(/^Ring bell /);
  await expect(page.getByText(/Spacing the departures/)).toBeVisible();
  await city.click("Back to the city");
  await city.now("Ren");await expect(page.getByText(/My selector counts/)).toBeVisible();
});

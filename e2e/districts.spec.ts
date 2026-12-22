import {test,expect} from "./driver";

test("the 510 and sail must both fit the postcard on screen",async({city,page})=>{
  await city.enter();await city.click("Open phone");await city.click("Messages");await city.click(/Two in frame/);
  await city.click("Tour by name");await city.click("Go to Lake and line");
  await city.click("Check in at Lake and line");await city.click("Photograph Lake and line");
  await city.click("Face south");
  const slider=page.getByRole("slider",{name:"Zoom"});
  await slider.press("End");await city.click("Use for Two in frame");
  await expect(page.getByText(/Keep both subjects/)).toBeVisible();
  await slider.press("Home");await city.click("Use for Two in frame");
  await expect(page.getByText(/red car and white sail/)).toBeVisible();
});

test("the fountain answers the correct three notes after a wrong note",async({city,page})=>{
  await city.flat();await city.click("Phone");await city.click("Messages");await city.click(/Piano fountain/);
  await city.click("Tour by name");await city.click(/^Go to /);
  await city.click("E · square");await expect(page.getByRole("dialog").getByRole("alert")).toContainText("C · circle");
  await city.click("C · circle");await city.click("G · star");await city.click("E · square");
  await expect(page.getByText(/fountain lights pulse/)).toBeVisible();
});

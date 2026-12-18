import {test,expect} from "./driver";

test("the fountain answers the correct three notes after a wrong note",async({city,page})=>{
  await city.flat();await city.click("Phone");await city.click("Messages");await city.click(/Piano fountain/);
  await city.click("Tour by name");await city.click(/^Go to /);
  await city.click("E · square");await expect(page.getByRole("dialog").getByRole("alert")).toContainText("C · circle");
  await city.click("C · circle");await city.click("G · star");await city.click("E · square");
  await expect(page.getByText(/fountain lights pulse/)).toBeVisible();
});

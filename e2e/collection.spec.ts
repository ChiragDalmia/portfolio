import {test,expect} from "./driver";
test("a transfer and a composed named view persist in City Pass",async({city,page})=>{
  await city.flat();await city.click("Phone");await city.click("City Pass");
  await city.click("Collect by name Signal key");
  await expect(page.getByText(/Transfer collected/)).toBeVisible();
  await city.click("The 5:10 run");
  await expect(page.locator(".p-stats")).toContainText("1 / 48");
  await city.click("Go to Lake and line");
  await city.click("Face south");await city.click("Collect Lake and line");
  await expect(page.getByText(/Postcard added/)).toBeVisible();
  await city.click("Close and return");await city.click("Exit to guide");
  await city.flat();await city.click("Phone");await city.click("City Pass");
  await expect(page.locator(".p-stats")).toContainText("1 / 48");
  await expect(page.getByRole("img",{name:"Lake and line"})).toBeVisible();
});

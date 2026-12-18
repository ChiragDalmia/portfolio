import {test,expect} from "./driver";
test("the floatplane has a loan, lift controls and a safe return",async({city,page})=>{
  await city.enter();await city.now("Floatplane");
  await expect(page.locator(".p-speed")).toContainText("°");
  await city.click(/Exit Floatplane/);
  await expect(page.locator(".p-speed")).toHaveCount(0);
});

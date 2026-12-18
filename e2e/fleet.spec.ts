import {test,expect} from "./driver";
test("borrow a hatchback, leave it and reboard at the door",async({city,page})=>{
  await city.enter();
  await expect(page.locator(".p-hud")).toBeVisible();
  await city.now("Compact hatchback");
  await expect(page.locator(".p-speed")).toBeVisible();
  await city.click(/Exit Compact hatchback/);
  await expect(page.locator(".p-speed")).toHaveCount(0);
  await city.click(/Borrow Compact hatchback/);
  await expect(page.locator(".p-speed")).toBeVisible();
});

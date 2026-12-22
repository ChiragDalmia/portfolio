import { test,expect } from "./driver";

test("both interpretations of an unmarked season require a decision before any rewrite",async({page})=>{
  const previous=JSON.stringify([Array.from({length:6},(_,i)=>({tire:i?"Stay out":"Hard",pace:"Race"}))]);
  // Pit Wall plays without graphics, and a machine drawing it in software has no time left to answer a click.
  await page.addInitScript(()=>{const real=HTMLCanvasElement.prototype.getContext;HTMLCanvasElement.prototype.getContext=function(this:HTMLCanvasElement,kind:string,...rest:unknown[]){return kind.startsWith("webgl")?null:Reflect.apply(real,this,[kind,...rest])} as never});
  await page.goto("/explore/pit-wall");
  await page.evaluate(text=>localStorage.setItem("pit-wall:1",text),previous);
  await page.reload();
  await expect(page.getByText(/Which rules did you play/)).toBeVisible();
  await expect(page.getByText(/Gullwing Bay · P4 · 3:23.008/)).toBeVisible();
  await expect(page.getByText(/Gullwing Bay · P3 · 3:27.050/)).toBeVisible();
  expect(await page.evaluate(()=>localStorage.getItem("pit-wall:1:revision"))).toBeNull();
  await page.getByRole("button",{name:"Continue with original rules"}).click();
  await expect(page.getByText(/Finished P4/)).toBeVisible();
  await page.reload();
  await page.getByRole("button",{name:"Watch replay"}).click();
  await expect(page.getByRole("button",{name:/Pause replay|Play replay/})).toBeVisible();
  expect(await page.evaluate(()=>localStorage.getItem("pit-wall:1"))).toBe(previous);
});

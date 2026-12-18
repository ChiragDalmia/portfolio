import {test,expect} from "./driver";

test("a fresh visitor can see the four stops without earning the finale",async({city,page})=>{
  await city.flat();await city.click("The 5:10 run");
  const pass=page.getByRole("dialog");
  for(const name of ["FleetView","Quicture","HackCanada","We Know Training (WKT)"])
    await expect(pass.getByRole("button",{name,exact:true}).first()).toBeVisible();
  await expect(pass.getByText(/Complete the book to unlock/)).toBeVisible();
  await expect(city.button("Watch from here")).toHaveCount(0);
  await expect(city.button("Watch the wheel finale")).toHaveCount(0);
  await city.click("Close and return");await city.click("Exit to guide");
});

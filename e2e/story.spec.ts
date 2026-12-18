import {test,expect} from "./driver";

test("the three illustrated detail links survive, with each chapter linked to its address",async({city,page})=>{
  for(const id of ["fleetview","quicture","hackcanada","now"]){
    await city.goto("/explore/tour#"+(id==="now"?"":"detail-")+id);
    if(id==="now")await city.click("My work");
    const dialog=page.getByRole("dialog");
    await expect(dialog).toBeVisible();
    if(id!=="now"){
      await expect(dialog.getByRole("link",{name:/Read the case/})).toHaveAttribute("href","/projects/"+id);
      await expect(page).toHaveURL(new RegExp("#detail-"+id+"$"));
    }
    await expect(dialog.getByRole("link",{name:/Visit in Port 510/})).toHaveAttribute("href","/explore#place/"+(id==="now"?"wkt":id));
    await city.click("Close");
    await expect(page).toHaveURL(new RegExp("#"+id+"$"));
    await expect(page.locator("main")).toHaveAttribute("data-world",id);
  }
});
test("try WKT, ride untimed, save and finish the run with one photo in a different order",async({city,page})=>{
  const posts:string[]=[];
  page.on("request",req=>{if(req.method()==="POST"&&!req.url().includes("/_vercel/"))posts.push(req.url())});
  await city.flat();await city.now("We Know Training");
  await city.click(/Try We Know/);await city.click("Resize");await city.click("Play motion");
  await city.click("Sign up · test only");await city.click("Home");
  await expect(page.getByText(/could describe any/)).toBeVisible();
  await city.click("Alberta real estate courses");
  await expect(page.getByText(/signup stayed/)).toBeVisible();
  await city.click("Return to my spot");
  await city.now("HackCanada");
  await city.click("Try HackCanada");
  await page.getByText("Behind the layers").click();
  for(const key of ["Aurora","Snowfall","Animated marks"]){
    await city.click(key);await expect(city.button(key)).toHaveAttribute("aria-pressed","false");
  }
  await city.click("Switch to steps");
  await city.click("Rise ↑");await city.click("Dip ↓");await city.click("Rise ↑");
  await expect(page.getByText(/The 5:10 run · 2/)).toBeVisible();
  await city.click("Return to my spot");await city.click("Exit to guide");
  await expect(page.locator(".p-go")).toContainText("Continue");
  await city.flat();await city.now("FleetView");await city.send();
  await expect(page).toHaveURL(/\/explore$/);
  await city.click("Watch from here");
  const frame=page.locator("canvas.p-film");
  await expect(frame).toHaveAttribute("width","960");
  await city.click("Replay show");await city.click("Skip show");
  await city.now("Chirag’s loft");
  await expect(city.button("Replay harbour show")).toBeVisible();
  expect(posts).toEqual([]);
});
test("direct Quicture visit uses its sample and stays in the city",async({city,page})=>{
  await city.flat();await city.now("Quicture");await city.click("Try Quicture");
  await expect(page.getByText(/sample photo/i)).toBeVisible();
  await city.click("Pick up");await city.click("Send photo");await city.photo();
  await expect(page).toHaveURL(/\/explore$/);
});

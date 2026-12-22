import {test,expect} from "./driver";
import {isolated} from "./isolated";

test("private wall, escaped tiles, real SQL, sign-in return, rate limits, likes and moderation",async({city,page,context},info)=>{
  test.skip(!["chromium","touch"].includes(info.project.name),"Uses a local-only PostgreSQL fixture");
  test.setTimeout(120000);
  const sql=await isolated();
  try{
    let reads=0;
    const privacy:string[]=[];
    page.on("request",req=>{if(req.headers()["next-action"])reads++});
    page.on("response",res=>{if(res.request().headers()["next-action"])privacy.push(res.headers()["cache-control"]??"")});
    await city.goto(sql.base+"/explore#directory");await city.click(/Explore in 2D/);
    await page.locator(".p-flat").waitFor();
    expect(reads).toBe(0);
    await city.click("Guestlog");
    const wall=page.locator(".p-wall"),messages=wall.locator("li");
    await expect(messages).toHaveCount(100);
    await expect(wall.locator("blockquote").first()).toContainText("<script>");
    await expect(wall.locator("script")).toHaveCount(0);
    await expect(messages.first().locator("time")).toHaveAttribute("datetime",/T.*Z$/);
    await expect(wall.getByRole("button",{name:"Delete comment"})).toHaveCount(0);
    await expect(wall.getByLabel("Comment",{exact:true})).toHaveCount(0);
    expect(reads).toBe(1);
    expect(privacy[0]).toMatch(/no-store|private/);
    await city.click("Open Guestlog to sign in");
    await page.waitForURL(sql.base+"/guestlog");
    await expect(page.getByRole("link",{name:"Back to my spot"})).toBeVisible();
    await city.goto(sql.base+"/guestlog?error=AccessDenied");
    await expect(page.getByRole("alert").filter({hasText:/sign-in/i})).toBeVisible();
    await sql.login(context,"passenger");
    await page.getByRole("link",{name:"Back to my spot"}).click();
    const comment=wall.getByLabel("Comment",{exact:true});
    await expect(comment).toBeVisible();
    await expect(page).toHaveURL(sql.base+"/explore");
    expect(await page.evaluate(()=>sessionStorage.getItem("port510:return"))).toBeNull();
    const note="Original crossing photo";
    await comment.fill(note);
    await page.route("**/explore",route=>route.abort(),{times:1});
    await city.click("Post");
    await expect(wall.getByRole("status").first()).toContainText(/confirm/);
    await expect(comment).toHaveValue(note);
    await city.click("Refresh wall");
    await expect(city.button("Refresh wall")).toBeEnabled();
    await expect(messages.getByText(note)).toHaveCount(0);
    await city.click("Post");
    await expect(messages.first()).toContainText(note);
    await expect(wall.getByRole("button",{name:"Delete comment"})).toHaveCount(1);
    const like=messages.first().locator("button.like");
    await expect(like).toHaveAccessibleName(/0 likes/);await like.click();
    await expect(like).toHaveAccessibleName(/Unlike.*1 like/);
    const slug=await page.evaluate(()=>Object.keys(localStorage).find(k=>k.startsWith("liked:comment:"))?.slice(6));
    expect(slug).toBeTruthy();
    const likes=async()=> (await (await page.request.get(sql.base+"/api/likes?slugs="+encodeURIComponent(slug!))).json()).counts[slug!];
    await expect.poll(likes).toBe(1);
    page.once("dialog",d=>d.dismiss());await city.click("Delete comment");
    await expect(messages.first()).toContainText(note);
    page.once("dialog",d=>d.accept());await city.click("Delete comment");
    await expect(messages.getByText(note)).toHaveCount(0);expect(await likes()).toBe(0);
    for(const text of ["A","B","C"]){
      await comment.fill("From the quay "+text);
      await city.click("Post");
      await expect(messages.first()).toContainText("From the quay "+text);
    }
    await comment.fill("Please keep this draft");await city.click("Post");
    await expect(wall).toContainText("too fast");
    await expect(comment).toHaveValue("Please keep this draft");
    await sql.login(context,"ChiragDalmia");
    await city.click("Refresh wall");
    await expect(wall.getByRole("button",{name:"Delete comment"})).toHaveCount(100);
    page.once("dialog",d=>d.accept());await city.click("Delete comment");
    await expect(messages.first()).toContainText("From the quay B");
    await city.click("Return to my spot");
    await expect(page.locator(".p-flat")).toBeVisible();
  }catch(error){console.error(sql.logs());throw error}
  finally{await sql.stop()}
});

test("offline wall lets a visitor return and rejects untrusted return URLs",async({page,city})=>{
  await city.flat();await city.click("Guestlog");
  await expect(page.getByText(/wall is offline/)).toBeVisible();
  await city.click("Retry");
  await expect(city.button("Retry")).toBeEnabled();
  await city.click("Return to my spot");await city.click("Exit to guide");
  await page.evaluate(()=>sessionStorage.setItem("port510:return",JSON.stringify({until:Date.now()+60000,flat:false,id:"//untrusted.invalid"})));
  await city.goto("/guestlog");
  await expect(page.getByRole("link",{name:"Back to my spot"})).toHaveCount(0);
});

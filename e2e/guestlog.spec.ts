import {test,expect} from "./driver";
import {isolated} from "./isolated";

test("escaped messages, sign-in, rate limits, likes and moderation on real SQL",async({page,context},info)=>{
  test.skip(!["chromium","touch"].includes(info.project.name),"Uses a local-only PostgreSQL fixture");
  test.setTimeout(120000);
  const sql=await isolated();
  try{
    const messages=page.locator("main li"),post=page.getByRole("button",{name:"Post",exact:true}),comment=page.getByLabel("Comment",{exact:true}),remove=page.getByRole("button",{name:"Delete comment"});
    await page.goto(sql.base+"/guestlog?error=AccessDenied");
    await expect(page.getByRole("alert").filter({hasText:/sign-in/i})).toBeVisible();
    await expect(messages).toHaveCount(100);
    await expect(messages.first()).toContainText("<script>");await expect(messages.locator("script")).toHaveCount(0);
    await expect(messages.first().locator("time")).toHaveAttribute("datetime",/T.*Z$/);
    await expect(remove).toHaveCount(0);await expect(comment).toHaveCount(0);
    await sql.login(context,"passenger");await page.goto(sql.base+"/guestlog");
    await comment.fill("Original crossing photo");await post.click();
    await expect(messages.first()).toContainText("Original crossing photo");await expect(remove).toHaveCount(1);
    const like=messages.first().getByRole("button",{name:/like/i});
    await expect(like).toHaveAccessibleName(/0 likes/);await like.click();await expect(like).toHaveAccessibleName(/Unlike.*1 like/);
    page.once("dialog",d=>d.dismiss());await remove.click();await expect(messages.first()).toContainText("Original crossing photo");
    page.once("dialog",d=>d.accept());await remove.click();await expect(messages.getByText("Original crossing photo")).toHaveCount(0);
    for(const text of ["A","B","C"]){await comment.fill("From the quay "+text);await post.click();await expect(messages.first()).toContainText("From the quay "+text)}
    await comment.fill("Please keep this draft");await post.click();
    await expect(page.locator("#comment-form")).toContainText("too fast");await expect(comment).toHaveValue("Please keep this draft");
    await sql.login(context,"ChiragDalmia");await page.goto(sql.base+"/guestlog");
    await expect(remove).toHaveCount(100);
    page.once("dialog",d=>d.accept());await remove.first().click();await expect(messages.first()).toContainText("From the quay B");
  }catch(error){console.error(sql.logs());throw error}
  finally{await sql.stop()}
});

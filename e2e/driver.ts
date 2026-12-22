import {expect,test as base,type Page} from "@playwright/test";
export {expect};
export const test=base.extend<{city:City}>({
  city:async({page},runFixture)=>{
    const errors:string[]=[];
    page.on("pageerror",e=>errors.push(e.message));
    page.on("console",m=>{if(/Content Security Policy|GL_INVALID|THREE.WebGLProgram|Hydration failed|WebGL: INVALID/i.test(m.text()))errors.push(m.text())});
    await runFixture(new City(page));
    expect(errors).toEqual([]);
  },
});
export class City {
  page:Page;
  constructor(page:Page){this.page=page}
  button(name:string|RegExp){return this.page.getByRole("button",{name,exact:typeof name==="string"}).first()}
  async click(name:string|RegExp){
    const button=this.button(name);
    if(await this.page.evaluate(()=>matchMedia("(pointer:coarse)").matches))await button.tap();
    else await button.click();
  }
  async goto(path="/explore"){await this.page.goto(path);await this.page.waitForLoadState("load")}
  async enter(){
    await this.goto();
    await this.page.locator(".p-hud,.p-flat").first().waitFor();
  }
  async guide(){await this.goto("/explore#directory")}
  async flat(){await this.guide();await this.click(/Explore in 2D/);await this.page.locator(".p-flat").waitFor()}
  async now(name:string){
    if(!await this.page.locator(".p-flat").count())await this.click("Map and transit");
    const field=this.page.locator(".p-filters input").first();
    await field.fill(name);
    await this.page.locator(".p-list").getByRole("button",{name:/^Go |^Visit |^Talk |^Borrow |^Board /}).first().click();
  }
  async photo(){
    const picture=this.page.locator("canvas.p-picture");
    await expect(picture).toBeVisible();
    return picture.evaluate(async(c:HTMLCanvasElement)=>{
      const pixels=c.getContext("2d")!.getImageData(0,0,c.width,c.height).data;
      if(new Set(pixels).size<32)throw new Error("Empty picture");
      return Array.from(new Uint8Array(await crypto.subtle.digest("SHA-256",pixels)));
    });
  }
  async send(){
    await this.click("Try FleetView");
    await this.click("Play recorded pass");
    const actual=await this.photo();
    await this.click("Go to Quicture");
    await this.click("Try Quicture");
    await this.click("Pick up");await this.click("Put back");await this.click("Pick up");await this.click("Send photo");
    expect(await this.photo()).toEqual(actual);
    await expect(this.page.getByText(/teammates handled/)).toBeVisible();
    return actual;
  }
}

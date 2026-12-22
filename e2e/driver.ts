import {expect,test as base} from "@playwright/test";
export {expect};
// Every page must stay free of script, policy, hydration and shader errors.
export const test=base.extend<{city:void}>({
  city:[async({page},run)=>{
    const errors:string[]=[];
    page.on("pageerror",e=>errors.push(e.message));
    page.on("console",m=>{if(/Content Security Policy|GL_INVALID|THREE.WebGLProgram|Hydration failed|WebGL: INVALID/i.test(m.text()))errors.push(m.text())});
    await run();
    expect(errors).toEqual([]);
  },{auto:true}],
});

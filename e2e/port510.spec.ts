import Axe from "@axe-core/playwright";
import { devices,type Page } from "@playwright/test";
import { enter,expect,frames,ready,run,test } from "./driver";
declare global {interface Window {pad:{axes:number[];buttons:{pressed:boolean;value:number}[]}}}

const peek=(page:Page)=>page.evaluate(()=>{const p=window.port510,{x,y,z,yaw,state}=p.game.hero,c=p.scene.chart;return {x,y,z,yaw,state,ride:p.game.riding?.model,menu:p.town.menu?.title,room:p.town.room?.door.name,mission:p.town.missions.now?.id,step:p.town.missions.step,done:[...p.town.missions.done],cash:p.game.cash,prompt:p.game.prompt?.text,map:c.open,pin:c.pin&&{x:c.pin.x,z:c.pin.z},settings:{...p.settings},look:p.scene.lens.yaw}});
const put=(page:Page,x:number,z:number,yaw=0)=>page.evaluate(([x,z,yaw])=>{const g=window.port510.game;if(g.riding)g.leave();Object.assign(g.hero,{x,z,yaw,vx:0,vz:0,vy:0,state:"foot",y:g.world.floor(x,z,9)})},[x,z,yaw]);
const hut=(page:Page,i:number)=>page.evaluate(i=>{const {id,title}=window.port510.game.plan.works[i],{x,z,yaw}=window.port510.town.doors.find(d=>d.name===title)!;return {id,title,x,z,yaw}},i);
const moved=(a:{x:number;z:number},b:{x:number;z:number})=>Math.hypot(b.x-a.x,b.z-a.z);
const stamp=(page:Page,name:string)=>page.evaluate(name=>{
  const {s,box:b,order}=window.port510.scene.chart,q=s.box(order.indexOf(name as never));
  return [(b.x+q.x/s.W*b.z+1)/2*innerWidth,(1-(b.y-q.y/s.H*b.w))/2*innerHeight,q.r*b.z/s.W*innerWidth] as const;
},name);
const cursor=(page:Page)=>page.evaluate(()=>{const {s,box:b,cursor:c}=window.port510.scene.chart;return [(b.x+c.x/s.W*b.z+1)/2*innerWidth,(1-(b.y-c.y/s.H*b.w))/2*innerHeight] as const});
const touch=(page:Page,type:"down"|"move"|"up",id:number,x:number,y:number)=>page.evaluate(([type,id,x,y])=>{(type==="down"?document.querySelector("canvas")!:window).dispatchEvent(new PointerEvent("pointer"+type,{pointerId:id as number,pointerType:"touch",clientX:x as number,clientY:y as number,bubbles:true,cancelable:true}))},[type,id,x,y] as const);
const thumbs=(name:string)=>name==="touch"||name==="webkit";
// One press of a control, by whatever is in the player's hand.
const press=async(page:Page,key:"KeyE"|"Space",hand:string)=>{
  if(!thumbs(hand)){await page.keyboard.down(key);await frames(page,3);await page.keyboard.up(key)}
  else{const b=page.locator(key==="KeyE"?await page.locator(".p-do").isVisible()?".p-do":".p-hit":".p-hop"),at=(await b.boundingBox())!;expect(Math.min(at.width,at.height)).toBeGreaterThanOrEqual(44);await b.dispatchEvent("pointerdown",{pointerId:1,pointerType:"touch"});await frames(page,3);await b.dispatchEvent("pointerup",{pointerId:1,pointerType:"touch"})}
  await frames(page,3);
};

test("the game opens on the beach with the controls in his hands, and nothing to answer first",async({page},info)=>{
  await enter(page);await expect(page.locator(".p-poster")).toHaveAttribute("data-gone",/.*/);await expect(page.getByRole("dialog")).toBeHidden();await expect(page.locator(".p-hud input")).toHaveCount(0);await expect(page.locator("canvas.p-canvas")).toBeFocused();
  const a=await peek(page);expect(a).toMatchObject({state:"foot",cash:0,done:[]});expect([a.menu,a.room,a.mission]).toEqual([undefined,undefined,undefined]);
  expect((await new Axe({page}).include(".p-hud").analyze()).violations.map(v=>v.id+" "+v.nodes.map(n=>n.target).join(", "))).toEqual([]);
  // The very next frame after the first press has moved him.
  if(thumbs(info.project.name)){const {width:w,height:h}=page.viewportSize()!;await touch(page,"down",1,w*.2,h*.62);await touch(page,"move",1,w*.2,h*.62-80);await frames(page,1);await touch(page,"up",1,w*.2,h*.62-80)}else{await page.keyboard.down("KeyW");await frames(page,1);await page.keyboard.up("KeyW")}
  expect(moved(a,await peek(page))).toBeGreaterThan(0);
});
test("a mission is taken with one press, talks while he plays, and is tried again with the same button",async({page},info)=>{
  await enter(page);const hand=info.project.name,[x,z]=await page.evaluate(()=>{const {missions:m}=window.port510.town,g=m.near!;return g.at});await put(page,x,z);await run(page,.2);
  await press(page,"KeyE",hand);const on=await peek(page);expect(on.mission).toBeTruthy();await run(page,.6);await expect(page.locator(".p-line")).toBeVisible();expect((await peek(page)).menu).toBeUndefined();
  // He walks about while they talk.
  const a=await peek(page);if(thumbs(hand)){const {width:w,height:h}=page.viewportSize()!;await touch(page,"down",1,w*.2,h*.62);await touch(page,"move",1,w*.2,h*.62-80);await run(page,.8);await touch(page,"up",1,w*.2,h*.62-80)}else{await page.keyboard.down("KeyW");await run(page,.8);await page.keyboard.up("KeyW")}expect(moved(a,await peek(page))).toBeGreaterThan(1);
  await page.evaluate(()=>window.port510.town.missions.lose("Not this time."));await run(page,.2);expect((await peek(page)).prompt).toBe("Try again");await press(page,"KeyE",hand);expect((await peek(page)).mission).toBe(on.mission);expect(moved(await peek(page),{x,z})).toBeLessThan(4);
});
test("nothing moves, boards or turns until a button says so",async({page},info)=>{
  await enter(page);const hand=info.project.name,at=await page.evaluate(()=>{const {x,z}=window.port510.game.cars.find(c=>c.id==="first")!;return {x,z}});
  await put(page,at.x-1.6,at.z,Math.PI/2);await run(page,.5);expect(await peek(page)).toMatchObject({state:"foot",prompt:expect.stringMatching(/bike/i)});
  await press(page,"KeyE",hand);expect(await peek(page)).toMatchObject({state:"ride",ride:"moto"});
  const from=await peek(page);await run(page,1);expect(moved(from,await peek(page))).toBeLessThan(.3);
  if(!thumbs(hand)){await page.keyboard.down("KeyW");await run(page,1.5);await page.keyboard.up("KeyW");const on=await peek(page);expect(moved(from,on)).toBeGreaterThan(4);expect(Math.abs(on.yaw-from.yaw)).toBeLessThan(.02)}
  await press(page,thumbs(hand)?"Space":"KeyE",hand);expect((await peek(page)).state).not.toBe("ride");
});
test("the map opens with one key, one click sets the way and stamps change settings",async({page},info)=>{
  test.skip(thumbs(info.project.name));await enter(page);
  const before=await peek(page),click=async(name:string)=>{const [x,y]=await stamp(page,name);await page.mouse.click(x,y)};
  await put(page,140,-120);await page.keyboard.press("KeyM");expect((await peek(page)).map).toBe(true);await run(page,.7);
  const here=await cursor(page);await put(page,93,-352);
  await click("motion");expect((await peek(page)).settings.motion).toBe(1-before.settings.motion);
  await page.mouse.click(...here);const {x,z}=(await peek(page)).pin!;await expect.poll(async()=>(await peek(page)).map).toBe(false);
  expect(moved({x,z},{x:140,z:-120})).toBeLessThan(9);await put(page,x,z);await run(page,.2);expect((await peek(page)).pin).toBeUndefined();
  await page.keyboard.press("KeyM");await run(page,.7);await click("exit");
  await expect(page).toHaveURL(/#directory$/);await expect(page.locator(".p-guide")).toBeVisible();await expect(page.locator("canvas.p-canvas")).toBeHidden();
  await page.goBack();await ready(page);expect((await peek(page)).settings.motion).toBe(1-before.settings.motion);
});
test("a project is shown inside its own hut, with a link to more",async({page},info)=>{
  await enter(page);const hand=info.project.name,w=await hut(page,2);await put(page,w.x+Math.sin(w.yaw),w.z+Math.cos(w.yaw),w.yaw+Math.PI);await run(page,.2);
  await press(page,"KeyE",hand);const inside=await peek(page);expect(inside.room).toBe(w.title);await expect(page).toHaveURL(/\/explore\?qa$/);
  const stand=await page.evaluate(()=>window.port510.town.room!.mark("desk"));await page.evaluate(({x,z})=>Object.assign(window.port510.game.hero,{x,z}),stand);await run(page,.8);await press(page,"KeyE",hand);
  const sheet=page.getByRole("dialog");await expect(sheet.getByRole("heading",{name:w.title})).toBeVisible();const link=sheet.getByRole("link").first();await expect(link).toHaveAttribute("target","_blank");
  expect((await new Axe({page}).include(".p-hud").analyze()).violations.map(v=>v.id)).toEqual([]);
  if(thumbs(hand))await sheet.getByRole("button").last().tap();else await page.keyboard.press("Escape");
  await frames(page,2);await expect(sheet).toBeHidden();
  await page.evaluate(({x,z})=>Object.assign(window.port510.game.hero,{x,z}),{x:inside.x,z:inside.z});await run(page,.2);await press(page,"KeyE",hand);
  const out=await peek(page);expect(out.room).toBeUndefined();expect(moved(out,w)).toBeLessThan(4);
  await enter(page,"/explore?qa#place/"+w.id);expect(moved(await peek(page),w)).toBeLessThan(4);
});
test("a ball is aimed, thrown and written on the card",async({page},info)=>{
  await enter(page);const hand=info.project.name;await page.evaluate(()=>{window.port510.game.cash=20});await put(page,96,-433.4,Math.PI);await run(page,.2);
  await press(page,"KeyE",hand);await run(page,.4);const card=page.getByRole("table",{name:/Scorecard/});await expect(card).toBeVisible();
  const hold=async(on:boolean)=>{if(!thumbs(hand))await(on?page.keyboard.down("KeyE"):page.keyboard.up("KeyE"));else await page.locator(".p-hit").dispatchEvent(on?"pointerdown":"pointerup",{pointerId:1,pointerType:"touch"})};
  await hold(true);await run(page,.6);await expect(page.locator(".p-power")).toHaveAttribute("data-on",/.*/);await hold(false);await run(page,9);
  const first=await page.evaluate(()=>window.port510.town.bowl!.rolls[0][0]);expect(first).toBeGreaterThanOrEqual(0);await expect(card.locator("tbody tr").first().locator("td").first()).toHaveText(first===10?/X/:first?new RegExp("^"+first):/-/);
  await press(page,"Space",hand);await expect(card).toBeHidden();expect((await peek(page)).state).toBe("foot");
});
test("every kind of room is painted without a fault",async({page},info)=>{
  test.skip(info.project.name!=="chromium");test.setTimeout(120000);await enter(page);
  const kinds=await page.evaluate(()=>[...new Map(window.port510.town.doors.map(d=>[d.kind,d.name])).values()]);expect(kinds.length).toBeGreaterThan(18);
  for(const name of kinds){await page.evaluate(name=>{const {town}=window.port510;town.enter(town.doors.find(d=>d.name===name)!)},name);await frames(page,2,true);expect((await peek(page)).room).toBe(name);await page.evaluate(()=>window.port510.town.exit())}
});
test("progress and settings survive a reload",async({page})=>{
  await enter(page);await page.evaluate(async()=>{const p=window.port510;p.town.missions.done.add("race");p.game.cash=1234;p.settings.text=2;p.keep(true);await p.store.chain});
  await enter(page);const now=await peek(page);expect(now.done).toEqual(["race"]);expect(now.cash).toBe(1234);expect(now.settings.text).toBe(2);
});
test("two thumbs are enough",async({page},info)=>{
  test.skip(!thumbs(info.project.name));await enter(page);const {width:w,height:h}=page.viewportSize()!,a=await peek(page);
  await touch(page,"down",1,w*.2,h*.62);await touch(page,"move",1,w*.2,h*.62-90);await run(page,.8);const b=await peek(page);expect(moved(a,b)).toBeGreaterThan(3);
  await touch(page,"up",1,w*.2,h*.62-90);await touch(page,"down",2,w*.8,h*.4);for(let i=1;i<8;i++)await touch(page,"move",2,w*.8-i*14,h*.4);await touch(page,"up",2,w*.5,h*.4);
  expect(Math.abs((await peek(page)).look-b.look)).toBeGreaterThan(.2);
  await page.getByRole("button",{name:/Map/}).tap();expect((await peek(page)).map).toBe(true);await run(page,.7);
  const [x,y,wide]=await stamp(page,"text"),text=(await peek(page)).settings.text;expect(wide).toBeGreaterThan(44);await touch(page,"down",3,x,y);await touch(page,"up",3,x,y);expect((await peek(page)).settings.text).not.toBe(text);
});
test("the finger that opens a counter does not also choose from it",async({page},info)=>{
  test.skip(!thumbs(info.project.name));await enter(page);await page.evaluate(()=>{const {town}=window.port510;town.enter(town.doors.find(d=>d.kind==="courier")!);const {x,z}=town.room!.layout.desk;Object.assign(town.game.hero,town.room!.at(x,z))});await run(page,.8);
  const cdp=await page.context().newCDPSession(page),box=(await page.locator(".p-hit").boundingBox())!,touchPoints=[{x:box.x+30,y:box.y+30}];
  await cdp.send("Input.dispatchTouchEvent",{type:"touchStart",touchPoints});await frames(page,3);const sheet=page.getByRole("dialog");await expect(sheet).toBeVisible();
  await cdp.send("Input.dispatchTouchEvent",{type:"touchEnd",touchPoints:[]});await frames(page,3);await expect(sheet).toBeVisible();
  await sheet.getByRole("button").last().tap();await frames(page,2);await expect(sheet).toBeHidden();
});
test("a phone held upright shows every button of a panel, and on its side one thumb reaches them all",async({page},info)=>{
  test.skip(!thumbs(info.project.name));await enter(page);const w=await hut(page,0),{width,height}=page.viewportSize()!;
  await page.evaluate(name=>{const {town}=window.port510;town.enter(town.doors.find(d=>d.name===name)!);town.open(town.desk(town.room!.door))},w.title);const sheet=page.getByRole("dialog");await expect.poll(async()=>{await frames(page,2);return sheet.isVisible()}).toBe(true);
  for(const size of [{width,height},{width:height,height:width}]){
    await page.setViewportSize(size);await frames(page,2);for(const b of await sheet.locator(".p-row").all()){if(size.width>size.height)await b.scrollIntoViewIfNeeded();const at=(await b.boundingBox())!;expect(at.y).toBeGreaterThanOrEqual(0);expect(at.y+at.height).toBeLessThanOrEqual(size.height+1)}
  }
});
test("a thumb that stays down while the phone turns keeps its hold, and lets go when it is lifted",async({page},info)=>{
  test.skip(!thumbs(info.project.name));await enter(page);const {width:w,height:h}=page.viewportSize()!;await touch(page,"down",1,w*.2,h*.62);await touch(page,"move",1,w*.2,h*.62-90);await run(page,.3);
  const pushed=()=>page.evaluate(()=>{const c=window.port510.controls;return Math.abs(c.sample().y)});expect(await pushed()).toBeGreaterThan(.5);await page.setViewportSize({width:h,height:w});await run(page,.3);expect(await pushed()).toBeGreaterThan(.5);await touch(page,"up",1,w*.2,h*.62-90);await expect.poll(pushed).toBe(0);
});
test("the whole badge can be pressed, and tips keep clear of his legs and thumbs",async({page},info)=>{
  test.skip(!thumbs(info.project.name));await enter(page);await put(page,40,-440);await run(page,.3);const {height:h}=page.viewportSize()!,led=()=>page.evaluate(()=>!!window.port510.town.status.mission?.led);
  expect(await led()).toBe(false);const at=(await page.locator(".p-todo").boundingBox())!;expect(at.width).toBeGreaterThan(30);await page.touchscreen.tap(at.x+at.width-8,at.y+at.height/2);await frames(page,2);expect(await led()).toBe(true);
  await page.evaluate(()=>{const p=window.port510;(p as unknown as {coach:unknown}).coach={step:()=>({key:"",text:"Reset puts you back on open water"})}});await run(page,.2);
  const tip=(await page.locator(".p-tip").boundingBox())!;expect(tip.y+tip.height).toBeLessThan(h*.4);
});
test("the map names itself in the size he chose, no name covers another, and a place he presses is named on the glass",async({page},info)=>{
  test.skip(info.project.name==="firefox");await enter(page);const glass=thumbs(info.project.name),{width,height}=page.viewportSize()!;await put(page,24,-440);
  await page.evaluate(()=>{const g=window.port510.game,c=g.cars.find(c=>c.id==="first")!;g.put(c,24,-440,0);g.enter(c)});await run(page,1);await page.evaluate(()=>window.port510.map());await run(page,.7);
  const look=()=>page.evaluate(()=>{const c=window.port510.scene.chart;return {order:c.order.join(),names:c.names.map(n=>({...n}))}}),sizes:number[]=[];expect((await look()).order.includes("hand")).toBe(glass);
  for(const size of glass?[{width,height},{width:height,height:width}]:[{width,height}])for(const text of [0,1,2]){
    await page.setViewportSize(size);await page.evaluate(text=>{window.port510.scene.chart.stamps.text=text},text);await run(page,.2,true);const {names}=await look();expect(names.length).toBeGreaterThan(14);sizes[text]=names[0].px;
    const bad=names.flatMap((a,i)=>names.slice(i+1).filter(b=>Math.abs(a.x-b.x)<(a.w+b.w)/2&&Math.abs(a.y-b.y)<(a.h+b.h)/2*.9).map(b=>a.text+" on "+b.text));expect(bad,size.width+" wide, text "+text).toEqual([]);
  }
  expect(sizes[2]).toBeGreaterThan(sizes[0]*1.3);
  if(glass){await page.setViewportSize({width,height});await run(page,.2);const at=(await page.locator(".p-map").boundingBox())!;expect(at.x+at.width).toBeGreaterThan(width-20)}
  const [x,y]=await page.evaluate(()=>{const {s,box:b,names}=window.port510.scene.chart,n=names.find(n=>n.text==="AIRFIELD")!;return [(b.x+n.x/s.W*b.z+1)/2*innerWidth,(1-(b.y-n.y/s.H*b.w))/2*innerHeight]});
  if(glass){await touch(page,"down",3,x,y);await touch(page,"up",3,x,y)}else await page.mouse.click(x,y);await expect.poll(async()=>(await peek(page)).map).toBe(false);await run(page,.2);await expect(page.locator(".p-todo")).toHaveText("Airfield");
});
test("a gamepad walks, reads the marker, boards, leaves and reads the map",async({page},info)=>{
  test.skip(info.project.name!=="chromium");
  await page.addInitScript(()=>{const pad={index:0,connected:true,mapping:"standard",axes:[0,0,0,0],buttons:Array.from({length:17},()=>({pressed:false,value:0}))};Object.assign(window,{pad});navigator.getGamepads=()=>[pad] as never});
  const set=(i:number,on:boolean)=>page.evaluate(([i,on])=>{window.pad.buttons[i as number]={pressed:!!on,value:+on}},[i,on] as const),button=async(i:number)=>{await set(i,true);await frames(page,3);await set(i,false);await frames(page,3)};
  await enter(page);
  const a=await peek(page);await page.evaluate(()=>{window.pad.axes[1]=-1});await run(page,.8);expect(moved(a,await peek(page))).toBeGreaterThan(2);await page.evaluate(()=>{window.pad.axes[1]=0});
  await button(4);expect(await page.evaluate(()=>window.port510.town.status.mission!.led)).toBe(true);await button(4);
  const at=await page.evaluate(()=>{const {x,z}=window.port510.game.cars.find(c=>c.id==="first")!;return {x,z}});await put(page,at.x-1.6,at.z,Math.PI/2);await run(page,.2);await button(2);expect((await peek(page)).ride).toBe("moto");await run(page,.8);await button(2);await run(page,.5);expect((await peek(page)).ride).toBeUndefined();
  await button(3);expect((await peek(page)).map).toBe(true);await run(page,.7);const from=(await cursor(page))[1];await page.evaluate(()=>{window.pad.axes[1]=1});await run(page,.6);expect((await cursor(page))[1]-from).toBeGreaterThan(40);
  await page.evaluate(()=>{window.pad.axes[1]=0});await button(0);expect((await peek(page)).pin).toBeTruthy();
});
test("quiet motion follows the system, and the list needs no script or graphics",async({browser,baseURL},info)=>{
  test.skip(info.project.name!=="chromium");
  const calm=await browser.newContext({baseURL,reducedMotion:"reduce"}),page=await calm.newPage();await enter(page);expect((await peek(page)).settings.motion).toBe(0);
  // A save follows the system too, until the stamp on the map says otherwise.
  await page.emulateMedia({reducedMotion:"no-preference"});await enter(page);expect((await peek(page)).settings.motion).toBe(1);
  await page.evaluate(()=>window.port510.stamp("motion",window.port510.settings));await enter(page);expect((await peek(page)).settings.motion).toBe(0);await calm.close();
  const plain=await browser.newContext({baseURL,javaScriptEnabled:false}),list=await plain.newPage();await list.goto("/explore");await expect(list.locator(".p-huts article")).toHaveCount(16);await expect(list.locator(".p-huts article h3").first()).toBeVisible();await plain.close();
  const blind=await browser.newContext({baseURL,...devices["Desktop Chrome"]}),p=await blind.newPage();
  await p.addInitScript(()=>{const real=HTMLCanvasElement.prototype.getContext;HTMLCanvasElement.prototype.getContext=function(this:HTMLCanvasElement,kind:string,...rest:unknown[]){return kind.startsWith("webgl")?null:Reflect.apply(real,this,[kind,...rest])} as never});
  await p.goto("/explore");await expect(p.getByRole("alert").filter({hasText:/WebGL/})).toBeVisible();await expect(p.locator(".p-huts article").first()).toBeVisible();await blind.close();
});

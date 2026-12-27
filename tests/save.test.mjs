import "fake-indexeddb/auto";
import {IDBFactory} from "fake-indexeddb";
import assert from "node:assert/strict";
import {afterEach,beforeEach,test} from "node:test";
import {fresh,keys,readable,verify,version} from "../city/save.ts";
import {plan} from "../city/plan.ts";
import "../city/later.ts";
import {idle} from "../city/game.ts";
import {Town} from "../city/town.ts";
import {World} from "../city/world.ts";
import {Store} from "../app/explore/_city/store.ts";

const disk=new Map();
Object.defineProperty(globalThis,"localStorage",{configurable:true,value:{getItem:k=>disk.get(k)??null,setItem:(k,v)=>disk.set(k,v),removeItem:k=>disk.delete(k)}});
const page=globalThis.document={hidden:false};
const open=new Set();
class Tab extends Store {constructor(){super();open.add(this)}}
beforeEach(()=>{globalThis.indexedDB=new IDBFactory();disk.clear();page.hidden=false});
afterEach(async()=>{for(const s of open)await s.close();open.clear()});

// Saves exactly as the first city wrote them.
const usual={graphics:"Auto",text:1,reduced:false,highContrast:false,steady:false,lock:false,north:true,minimap:true,leftHand:false,directions:true,captions:true,
  autoRun:false,toggleRun:false,autoBrake:true,steering:false,follow:false,oneHand:false,deadzone:.16,
  keys:{up:"KeyW",down:"KeyS",left:"KeyA",right:"KeyD",run:"ShiftLeft",hop:"Space",act:"KeyE",next:"KeyQ",orbitL:"KeyJ",orbitR:"KeyL",orbitU:"KeyI",orbitD:"KeyK",centre:"KeyC",shoulder:"KeyZ",
    phone:"KeyF",map:"KeyM",photo:"KeyV",pause:"KeyP",special:"KeyB",lift:"KeyR",dive:"KeyT",wave:"KeyG"},
  station:0,volume:.34,ambience:.76,music:.55,engine:.64,ui:.84,audio:false,cap:false,invitations:true,plain:false,edges:false,arrows:true,patient:false,showGuide:true};
const third=(preferences={})=>({version:3,views:{},world:"a0543c6a801c70d1873acf58568c299e52e1e1b3",seed:51027,clock:1030,day:2,weather:"clear",automatic:true,
  anchor:{id:"stop-quay",area:"quay",x:-24,z:280,y:1.1,yaw:-1.326},visited:["quay"],outcomes:[],work:["fleetview","quicture"],tickets:[],postcards:["quay"],stories:["ch-line"],medals:{"quay-sprint":2},contacts:[],declined:{},
  scores:{"cup:grand-prix":1},unlocks:["neon-paint"],seen:[],paints:{coupe:"#e44fd9"},scarf:"#ed352f",companion:false,ride:"",route:"",mode:"walk",preferences:{...usual,...preferences}});
const second=(preferences={})=>{const {views,...rest}=third(preferences);assert.ok(views);return {...rest,version:2}};
const first=()=>{
  const {ambience,music,engine,ui,invitations,...preferences}={...usual,graphics:"High",text:1.3,reduced:true,volume:.8,audio:true};
  assert.ok(ambience&&music&&engine&&ui&&invitations);return {...second(),version:1,preferences};
};
const row=(db,key,value)=>new Promise((resolve,reject)=>{
  const t=db.transaction("state",value===undefined?"readonly":"readwrite"),r=value===undefined?t.objectStore("state").get(key):t.objectStore("state").put(value,key);
  t.oncomplete=()=>resolve(r.result);t.onerror=()=>reject(t.error);
});
async function seed(data,extra={}){
  const s=new Tab();await s.open();await row(s.db,"current",{version:7,data});for(const [k,v] of Object.entries(extra))await row(s.db,k,v);await s.close();
}

test("old settings land on the nearest new one and progress starts over",()=>{
  assert.deepEqual(verify(third()),fresh({sound:0}));
  assert.deepEqual(verify(second({audio:true})),fresh());
  const old=verify(first());
  assert.deepEqual(old,fresh({sound:3,motion:0,chosen:true,graphics:3,text:2}));
  const own=verify(third({audio:true,volume:.1,music:0,captions:false,steady:true,cap:true,text:.85,deadzone:.4,leftHand:true,highContrast:true,keys:{...usual.keys,act:"KeyF",phone:"KeyE",run:"ControlLeft"}}));
  assert.deepEqual(own.settings,{sound:1,music:0,captions:0,motion:0,chosen:true,graphics:1,text:0,keys:{...keys,act:"KeyF",run:"ControlLeft"},deadzone:.4,leftHand:true,contrast:true,look:1,invert:false});
  assert.deepEqual(own.missions,[]);
});
test("a save from the fourth city keeps its settings and forgets the old bowling record",()=>{
  const settings={...fresh().settings,sound:1,music:3,text:2,chosen:true,leftHand:true,keys:{...keys,act:"KeyF"}},{reset,...before}=settings.keys;assert.ok(reset);
  const old=verify({version:4,mission:4,done:true,cash:9000,parcels:[2,5],best:{bowl:10,flat:14},at:{x:90,z:-340,yaw:1},settings:{...settings,keys:before}});
  assert.deepEqual(old,{...fresh(),settings});
});
// What the fifth city kept for a player half way through its own story.
const fifth={version:5,mission:6,done:true,cash:4200,parcels:[2,5],best:{bowl:120,flat:14},name:"Ada",certs:["labels"],owned:["moto","taxi"],kit:["shoes"],look:2,
  shops:{mango:{stock:4,price:1,staff:true,till:12,got:90}},at:{x:90,z:-340,yaw:1},settings:{...fresh().settings,sound:1,text:2,chosen:true}};
// The film of version 6, stopped in the middle of its eighth scene, after a race it kept a place for.
const sixth={...fifth,version:6,mission:7,take:3,done:false,best:{bowl:120,flat:14,final:2},at:{x:90,y:2,z:-340,yaw:1}};
test("a save from the middle of either story keeps all he had, and he simply roams",()=>{
  const {at,mission,done,name,certs,shops,...had}=fifth,own={...had,shops:{mango:{till:12}}};assert.ok(at&&mission&&done&&name&&certs&&shops);assert.deepEqual(verify(fifth),{...own,version,missions:[]});
  // The city of version 6 stood where this one stands, so he wakes up where he closed the page.
  assert.deepEqual(verify(sixth),{...own,version,missions:[],best:{bowl:120,flat:14},at:{x:90,y:2,z:-340,yaw:1}});
});
test("this version comes back exactly as it was written, with the hour he left at",()=>{
  const good={...fresh({sound:1,keys:{...keys,act:"KeyF"}}),missions:["buoys","race"],hour:21.5,rain:.6,ride:{model:"coupe",color:"#ff7fa5",plate:"t12"},cash:420,parcels:[2,5],best:{flat:14.2,cones:18.5},owned:["moto"],kit:["shoes"],look:2,shops:{mango:{till:12}},at:{x:90,y:2,z:-340,yaw:1}};
  assert.equal(good.version,7);assert.deepEqual(verify(good),good);assert.deepEqual(verify(JSON.parse(JSON.stringify(good))),good);
  // A key he had already moved onto the new one stays where he put it.
  const {job,...before}=keys;assert.ok(job);const moved=verify({...good,settings:{...good.settings,keys:{...before,map:"KeyJ"}}}).settings.keys;assert.deepEqual([moved.map,moved.job],["KeyJ","KeyN"]);
});
// Written by this same version while the school still had its three tests, once from the middle of sorting its drums.
test("a save with cards from the tests that are gone opens, and nothing else in it is lost",()=>{
  const now={...fresh(),missions:["buoys","race"],hour:21.5,cash:420,parcels:[2,5],best:{flat:14.2},owned:["moto"],kit:["shoes"],look:2,at:{x:52.4,y:2,z:-196,yaw:1}},shops={mango:{stock:4,price:2,staff:true,till:12,got:90},cup:{stock:0,price:1,staff:false,till:0,got:0}},mine={mango:{till:12},cup:{till:0}};
  for(const [certs,cones] of [[[]],[["labels"]],[["course"]],[["labels","cones","course"],41],[undefined]]){
    const got=verify({...now,certs,shops,school:"labels",drums:[{is:3,on:true}]});assert.deepEqual(got,{...now,shops:mine,best:{...now.best,...cones?{cones}:{}}});
    const town=new Town(plan([]),got);Object.assign(town.game.hero,got.at);for(let i=0;i<90;i++)town.step(1/60,idle);assert.equal(town.game.cash,420);assert.deepEqual([town.save().owned,town.save().missions,town.save().best],[got.owned,got.missions,got.best]);assert.deepEqual(verify({...got,...town.save()}).kit,["shoes"]);
  }
  // A time he has driven since is never swapped for the slow one.
  assert.equal(verify({...now,certs:["cones"],best:{cones:17.4}}).best.cones,17.4);
});
test("he wakes up on the floor he closed the page on, and not on the roof over it",()=>{
  // Inside Nana Bolt's doorway.
  const world=new World(plan([])),wake=at=>{const {x,y,z}=verify({version,at:{yaw:0,...at}}).at;return world.floor(x,z,y)};
  assert.ok(wake({x:-257.4,y:1.2,z:394.6})<2);assert.ok(wake({x:-257.4,y:10.2,z:394.6})>10);assert.ok(wake({x:-150,y:12,z:287})>11);assert.ok(wake({x:-257.4,z:394.6})>10,"an older save has no height");
});
test("any odd save reads as something playable",()=>{
  for(const raw of [undefined,null,7,"save",[],{},{version:99},{version:8,cash:3},{version:7},{version:6},{version:5},{version:4},{version:3},{version:1,preferences:7},{version:6,settings:[],best:"x",at:null,parcels:{},shops:[],missions:{},owned:"plane",hour:"2"}]){
    const got=verify(raw);assert.deepEqual([got.version,got.settings.keys,got.missions,got.hour],[version,keys,[],undefined]);
  }
  // A save from a newer site is not read at all, so nothing of it can be written back.
  assert.equal(readable({version:8}),false);assert.deepEqual(verify({version:8,cash:50}),fresh());
  const wild=verify({version,missions:["race","race","<b>",7,"a".repeat(99)],hour:77,cash:-3,owned:["moto","tank"],certs:["cones",7],shops:{mango:{stock:1e9,price:8,staff:"yes",till:-4},bank:{stock:4}},parcels:[4,4,1.5,-2,"x",900,0],best:{air:88,box:NaN,flat:-1,extra:3,sky:"9"},at:{x:1e9,z:-1e9,yaw:7},
    settings:{sound:9,music:-1,text:1.4,graphics:NaN,look:50,deadzone:0,invert:1,keys:{up:"KeyS",act:"Escape",hop:"<img>"}}});
  assert.deepEqual([wild.missions,wild.hour,wild.cash,wild.parcels,wild.best],[["race"],undefined,0,[0,4],{air:88,cones:41}]);
  assert.deepEqual([wild.owned,wild.certs,wild.shops],[["moto"],undefined,{mango:{till:0}}]);
  assert.ok(wild.at.x<700&&wild.at.z>-700&&wild.at.yaw<Math.PI*2);
  assert.deepEqual(wild.settings,{...fresh().settings,sound:3,music:0,look:3,deadzone:.05});
  assert.equal(verify({version,at:{x:1,z:null,yaw:0}}).at,undefined);
});
test("a first visit saves, comes back, and marks the front page",async()=>{
  const a=new Tab();assert.equal(await a.open(),undefined);assert.equal(a.state,"saved");
  const data={...fresh(),cash:50};await a.save(data);data.cash=99;await a.save(data);await a.save(data);assert.equal(a.version,2);
  assert.equal((await row(a.db,"previous")).data.cash,50);await a.close();
  assert.equal(disk.get("port510:continue"),"1");assert.equal(disk.get("port510:sound"),"1");
  const b=new Tab();assert.equal((await b.open()).cash,99);assert.equal(b.state,"saved");await b.close();
});
test("an old city is copied aside before the first new save replaces it",async()=>{
  for(const old of [first(),second(),third({captions:false})]){
    globalThis.indexedDB=new IDBFactory();disk.clear();await seed(old);
    const s=new Tab(),save=await s.open();assert.deepEqual([save.version,save.cash,save.settings.sound],[7,0,old.version===1?3:2]);
    assert.equal(await row(s.db,"original"),undefined);assert.deepEqual((await row(s.db,"current")).data,old);
    await s.save(save);await s.save({...save,cash:5});await s.save({...save,cash:9});
    assert.deepEqual((await row(s.db,"original")).data,old);assert.equal((await row(s.db,"current")).data.version,7);assert.equal((await row(s.db,"previous")).data.cash,5);
    await s.close();
  }
  globalThis.indexedDB=new IDBFactory();await seed(third());disk.set("port510:sound","0");
  const quiet=new Tab(),{settings}=await quiet.open();assert.deepEqual([settings.sound,settings.music],[0,0]);await quiet.close();
});
test("the newest tab saves, and an older one never writes over it",async()=>{
  const a=new Tab(),b=new Tab(),held=async()=>(await row(b.db,"current")).data.cash;
  await a.open();await a.save({...fresh(),cash:1});assert.equal((await b.open()).cash,1);assert.deepEqual([b.state,b.stuck],["saved",false]);
  await b.save({...fresh(),cash:500});await a.save({...fresh(),cash:7},true);assert.deepEqual([a.state,a.stuck,await held()],["away",true,500]);
  await a.save({...fresh(),cash:8},true);await a.close();assert.equal(disk.has("port510:late"),false);
  await b.save({...fresh(),cash:501});assert.deepEqual([b.state,await held()],["saved",501]);assert.ok((await row(b.db,"lease")).until>Date.now());
});
test("coming back to an older tab loads the newer game, or plays on if there is none",async()=>{
  const a=new Tab(),b=new Tab();await a.open();await a.save({...fresh(),cash:1});assert.equal(await a.back(),false);
  await b.open();assert.equal(await a.back(),false);assert.equal(a.state,"saved");await a.save({...fresh(),cash:2});assert.equal((await row(a.db,"current")).data.cash,2);
  assert.equal(await b.back(),true);const again=new Tab();assert.equal((await again.open()).cash,2);await again.save({...fresh(),cash:3});await again.close();
  assert.equal(await a.back(),true);await a.save({...fresh(),cash:9},true);const c=new Tab();assert.equal((await c.open()).cash,3);
});
test("a tab opened in the background waits until it is looked at",async()=>{
  const a=new Tab(),b=new Tab(),c=new Tab();await a.open();await a.save({...fresh(),cash:1});
  page.hidden=true;assert.equal((await b.open()).cash,1);await c.open();assert.equal(b.state,"away");assert.equal(await b.back(),false);
  page.hidden=false;await a.save({...fresh(),cash:2});assert.equal(a.state,"saved");assert.equal(await b.back(),true);
  c.version=a.version;assert.equal(await c.back(),false);await c.save({...fresh(),cash:4});assert.deepEqual([c.state,(await row(c.db,"current")).data.cash],["saved",4]);
});
test("the fifth city's save is copied aside whole when this version first writes over it",async()=>{
  await seed(fifth);const s=new Tab(),save=await s.open();assert.deepEqual([s.state,save.cash,save.owned],["saved",4200,["moto","taxi"]]);
  await s.save(save);await s.save({...save,cash:5});assert.deepEqual((await row(s.db,"original")).data,fifth);assert.equal((await row(s.db,"current")).data.version,7);await s.close();
});
test("a newer save is left alone and a broken one is kept",async()=>{
  const later={version:8,cash:1};await seed(later);
  const a=new Tab();assert.equal(await a.open(),undefined);assert.equal(a.state,"newer");
  await a.save(fresh());assert.deepEqual((await row(a.db,"current")).data,later);await a.close();
  await seed("garbage",{previous:{version:7,data:{...fresh(),cash:33}}});
  const b=new Tab(),save=await b.open();assert.equal(b.state,"invalid");assert.equal(save.cash,33);
  await b.save(save);assert.equal(b.state,"saved");assert.equal((await row(b.db,"original")).data,"garbage");await b.close();
});
test("without storage the visit still works",async()=>{
  for(const broken of [undefined,{open(){throw new Error("private")}},{open(){const r={};queueMicrotask(()=>r.onerror());return r}}]){
    globalThis.indexedDB=broken;const s=new Tab();
    assert.equal(await s.open(),undefined);await s.save(fresh(),true);assert.deepEqual([s.state,s.stuck,await s.back()],["visit",true,false]);await s.close();
  }
});
test("leaving early never holds up the next visit",async()=>{
  const a=new Tab(),opening=a.open();await a.close();assert.equal(await opening,undefined);
  const b=new Tab();await b.open();assert.equal(b.state,"saved");await b.save({...fresh(),cash:4});const saving=b.save({...fresh(),cash:5},true);await b.close();await saving;
  const c=new Tab();assert.equal((await c.open()).cash,5);assert.equal(c.state,"saved");await c.close();
});
test("a page that closes mid save hands its last moments to the next visit",async()=>{
  const cut=s=>{s.write=()=>new Promise(()=>{});s.close=async()=>{};s.db.close()},older=new Tab(),a=new Tab();
  await older.open();await a.open();await a.save({...fresh(),cash:1});assert.equal(disk.has("port510:late"),false);
  cut(a);void a.save({...fresh(),cash:2},true);const left=disk.get("port510:late");assert.equal(await older.back(),true);
  const b=new Tab();assert.equal((await b.open()).cash,2);assert.deepEqual([b.state,disk.has("port510:late"),(await row(b.db,"current")).data.cash],["saved",false,2]);
  await b.save({...fresh(),cash:3});await b.close();disk.set("port510:late",left);
  const c=new Tab();assert.equal((await c.open()).cash,3);await c.close();
});
test("a full disk never costs the save, nor loads the page over and over",async()=>{
  const {put}=IDBObjectStore.prototype;let full=false;
  // The browser takes the row and then refuses to keep it.
  IDBObjectStore.prototype.put=function(...a){const r=put.apply(this,a);if(full)r.addEventListener("success",()=>queueMicrotask(()=>{try{this.transaction.abort()}catch{}}));return r};
  try{
    const a=new Tab();await a.open();await a.save({...fresh(),cash:900});full=true;
    await a.save({...fresh(),cash:1400},true);assert.equal(a.state,"visit");assert.ok(disk.has("port510:late"));await a.close();
    const b=new Tab();assert.equal((await b.open()).cash,1400);assert.deepEqual([b.state,await b.back()],["visit",false]);
    full=false;assert.equal(await b.back(),false);await b.save({...fresh(),cash:1500});await b.close();
    const c=new Tab();assert.equal((await c.open()).cash,1500);
  }finally{IDBObjectStore.prototype.put=put}
});

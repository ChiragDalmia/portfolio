import {test,expect} from "./driver";
import {entries} from "../city/content";
import {itinerary} from "../city/sim";

test("all 16 addresses, 11 articles, original like keys and 12 individual workshop stamps",async({city,page},info)=>{
  test.setTimeout(175000);
  const native=info.project.name==="native";
  if(native)await city.enter();else await city.flat();
  const requests:string[]=[];
  page.on("request",req=>{if(req.method()==="POST")requests.push(req.url())});
  async function tap(...names:(string|RegExp)[]){for(const name of names)await city.click(name)}
  const active=page.locator("dialog[open]");
  for(const item of entries())await test.step(item.id,async()=>{
    await city.now(item.title);
    await expect(active.locator(".p-address")).toBeVisible();
    if(native){
      await expect(active.locator(".p-diorama canvas")).toHaveAttribute("width",/^(760|1050)$/);
      await expect(active.locator(".p-diorama button")).toHaveCount(2);
    }
    if(item.source)await expect(active.getByRole("link",{name:/^Source/})).toHaveAttribute("href",item.source);
    await tap(item.page?"Read case study":"Read summary");
    const reader=active.locator(".p-reader");
    if(item.page){
      await expect(reader).toContainText("Published");
      await expect(reader.getByRole("link",{name:/^Open article/})).toHaveAttribute("href",item.page);
    }else await expect(reader).toContainText(item.description);
    if(item.likeKey)await expect(reader.locator("button.like")).toHaveAccessibleName(new RegExp("^Like "+item.title.replaceAll(".","\\.")));
    await tap("Back");
    if(itinerary.includes(item.id)){
      await tap("Close and return");return;
    }
    await tap("Try "+item.title);
    await expect(active.locator(".p-lab")).toBeVisible();
    expect(await active.evaluate(el=>el.scrollWidth-el.clientWidth)).toBeLessThan(3);
    switch(item.id){
      case "codementor-ai":
        await tap("Two results are identical","An old result replaces a newer one","Switch to the latest request");
        await expect(active.locator(".ex-add")).toContainText("switchMap");break;
      case "portfolio-v1":
        await active.getByRole("slider").press("ArrowRight");
        await tap("Archive","City desk","City desk");break;
      case "photosynthai":
        await tap("Restore tear","Remove sign","Recolour tram");
        await expect(active).toContainText("0 / 3 credits");break;
      case "custom-auth":
        for(const person of ["Visitor","Tutor","Caretaker"])await tap(person,"Issue "+person+" pass","Lobby","Classroom","Plant room");
        await tap("Tutor");break;
      case "docintelligence":
        await tap("Market plates","Extract fields",/^Total · /,"Try fallback",/^Due date · /);
        await expect(active.locator(".ex-invoice [data-lit=true]")).toContainText("04 Jan");break;
      case "dataflow-dashboard":{
        await tap("Start stream","Pin snapshot");
        const rows=active.locator("tbody tr");
        await expect(rows.first()).not.toContainText("—");
        const deltas=await rows.evaluateAll(list=>list.map(el=>Number(el.lastElementChild!.textContent)));
        await tap(["Quay","Market","Square","Harbour"][deltas.indexOf(Math.max(...deltas))]);break;
      }
      case "petrescue":
        await tap("Dispatch parcel");await expect(active).toContainText("Held at the shelter");
        for(const i of [1,0,2]){
          for(const select of await active.locator("select").all())await select.selectOption(String(i));
          await tap("Dispatch parcel");
        }break;
      case "anatomyar":
        await tap("Chest","Pelvis","Head","Turn to the back","The front overlays");break;
      case "scanterra":
        await tap("Scan barcode","Add to A","Local pears","Scan barcode","Add to B","B");break;
      case "archatpet":
        await tap("Scout","Place on rug","What do you hear?");break;
      case "canudance":
        await active.getByLabel("Untimed turns").check();
        await tap("Start routine","Reach right","Hands up","Reach left","Dip");
        await expect(active).toContainText("Matched 4 of 4");break;
      case "sheridan":
        await tap("Find course","Choose section","Enrol","/courses/art","Allow the rows to wrap");break;
      default:throw Error(item.id);
    }
    await tap("Stamp my pass");
    await expect(active).toHaveAttribute("data-panel","results");
    await tap("Return to my spot");
  });
  if(native)await tap("Open phone","City Pass");else await tap("The 5:10 run");
  await expect(active.locator(".p-stats")).toContainText("16 / 16");
  expect(requests).toEqual([]);
});

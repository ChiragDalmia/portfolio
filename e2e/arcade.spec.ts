import {test,expect} from "./driver";

test("the east aisle runs all six independent rounds in 2D, permits replay and awards its paint",async({city,page})=>{
  test.setTimeout(100000);
  await city.flat();await city.now("Arcade 27");
  const press=city.click.bind(city);
  const cabinet=async(id:string)=>press(new RegExp("^"+id+" ·"));
  const won=async()=>{
    await expect(page.getByText(/^Round complete/)).toBeVisible();
    await press("Play again");await press("Back to arcade");
  };
  await expect(page.locator(".p-machines button")).toHaveCount(12);
  await press("Seated directory");await expect(page.locator("dialog .p-list button")).toHaveCount(12);
  await press("Walk the aisles");
  await cabinet("07");
  if(await city.button(/^Timed/).count())await press(/^Timed/);
  for(const point of ["B","A","B","A","AB"]){
    for(const p of point)await press(new RegExp("^Point "+p));
    await press(/^Release tram/);
  }
  await won();await cabinet("08");
  for(let i=1;i<=3;i++){await press(i+" column"+(i>1?"s":""));await press("Check layout")}
  await won();await cabinet("09");await press("Wet");
  for(const v of ["Front left","Front right","Rear right","Rear left","Check pit lane","Release car"])await press(v);
  await won();await cabinet("10");
  for(const i of [2,6,10,14,15,11,12,8,4,3,2,1])await press(new RegExp("^Block "+i+" "));
  await won();await cabinet("11");
  const lamps=["Diamond","Circle","Moon","Star","Diamond"];
  for(let i=2;i<=5;i++){
    await press("Show pattern");
    if(await city.button("Next lamp").count())for(let k=0;k<i;k++)await press("Next lamp");
    for(const v of lamps.slice(0,i))await press(new RegExp(v+"$"));
  }
  await won();await cabinet("12");
  for(const v of ["Posters · Print","Keys · Lodge","To Print","To Lodge","To Depot","Books · Campus","Tokens · Arcade","To Arcade","To Campus","To Depot"])await press(v);
  await won();
  await expect(city.button("Paint hatchback")).toBeVisible();
  await press("Paint hatchback");
  await city.flat();await city.now("Arcade 27");
  await expect(city.button("Paint hatchback")).toBeVisible();
});

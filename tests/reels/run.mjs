// Plays one mission on the real engine, with the same buttons a visitor has. Not a test by itself.
// A mission's own test is tests/reels/<id>.test.mjs:
//   test("drive can be won",()=>through("drive",({b,story,film,retry})=>{film();b.board("hero");...},{seconds:200}));
import assert from "node:assert/strict";
import { works } from "../../city/guide.ts";
import { plan } from "../../city/plan.ts";
import * as story from "../../city/reels/index.ts";
import { Town } from "../../city/town.ts";
import { Bot } from "../bot.mjs";

export const city=plan(works);
// A town standing at the top of a mission, or at one of its marks with `take`, as a reload would leave it.
// `limit` is in seconds of game, films included. `films` says what `film()` does: "skip" presses E, "watch" sits through it.
export function open(id,{take=0,films="skip",limit=600,reel=story,save={}}={}){
  const index=reel.missions.findIndex(m=>m.id===id);assert.ok(index>=0,"no mission called "+id);
  const town=new Town(city,{name:"Max",mission:index,take,...save}),s=town.story,g=town.game,b=new Bot(town),log={retries:0,lines:[],events:[],won:false};
  // A line nobody wrote is never shown, so it is caught where it is asked for.
  const say=s.say;s.say=(id,...rest)=>{assert.ok(reel.script[id],"no line called "+id);say.call(s,id,...rest)};
  // The test ends with its own mission. One that would follow on by itself waits to be asked.
  s.load({...reel,missions:reel.missions.map((m,i)=>i===index+1?{...m,follow:false}:m)});
  b.watch.push(()=>{
    for(const e of g.events){
      if(e.kind==="step")continue;log.events.push(e);
      if(e.kind==="line"){assert.ok(reel.script[e.who],"no line called "+e.who);log.lines.push(e.who)}
      if(e.what===id&&e.kind==="fail")log.retries++;if(e.what===id&&e.kind==="win")log.won=true;
    }
    assert.ok(g.time<=limit,id+" took more than "+limit+" s, at step "+s.step+": "+town.todo);
  });
  if(!take&&index)s.resume();s.prompt=false;s.start(take,take>0||!index);
  // One press once the film will take it, and the next one in line gets the same.
  const skip=()=>{while(s.film){while(s.film&&s.film.age<=.6)b.step();if(s.film){b.step({act:true});b.step()}}};
  const watch=()=>{while(s.film)b.step()};
  return {town,story:s,game:g,b,log,skip,watch,film:()=>films==="watch"?watch():skip(),
    // Takes the director up on "One more take".
    retry(){assert.ok(town.menu,"no retry sheet, at step "+s.step);b.choose("One more take");b.wait(.1)}};
}
// Plays `play` and insists the mission is won inside the time. Answers with what happened.
export function through(id,play,{seconds=600,...how}={}){
  const h=open(id,{limit:seconds,...how}),r=play(h);assert.ok(!r?.then,"play must not be async: the game turns by hand");
  // A closing film still has to run.
  for(let i=0;i<40&&!h.log.won&&!h.town.menu;i++)if(h.story.film)h.film();else h.b.wait(.25);
  const {x,y,z}=h.game.hero;
  assert.ok(h.log.won,id+" was not finished: step "+h.story.step+", "+(h.town.menu?.title??h.town.todo)+", hero at "+[x,y,z].map(n=>n.toFixed(1)));
  return {time:h.game.time,retries:h.log.retries,lines:h.log.lines,events:h.log.events,town:h.town};
}

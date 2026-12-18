import test from "node:test";
import assert from "node:assert/strict";
import {atlas} from "./city-fixture.mjs";
import {fresh,verify,reconcile} from "../city/profile.ts";
import {begin,offer,respond,task,playStep,abandon,submitPhoto} from "../city/jobs.ts";
import {schedule,weight} from "../city/encounters.ts";
import {Simulation} from "../city/sim.ts";
import {angle} from "../city/spatial.ts";
import {byId} from "../city/atlas.ts";

const visit=(profile=fresh("people",51027))=>new Simulation(atlas,profile,{ready:()=>true,solids:()=>atlas.barriers});
const people=atlas.places.filter(p=>p.kind==="npc");
test("two invitations per district, including all five named rivals, are playable by name and survive saves",()=>{
  const s=visit();
  for(const area of atlas.regions)assert.equal(people.filter(p=>p.area===area.id).length,2,area.name);
  assert.deepEqual(people.filter(p=>p.prefab==="rival").map(p=>p.id),["juno","kit","mira","ren","sol"]);
  for(const p of people){
    assert.ok(p.branch&&p.reply&&p.after&&p.ending,p.id);
    s.goto(p);schedule(s,p);
    assert.equal(offer(s,p),"",p.id);
    assert.ok(begin(s,p,true));
    for(let i=0;i<p.steps.length;i++){
      s.profile=reconcile(verify(s.profile),atlas,"people");
      const j=task(s);
      assert.equal(j.state.stage,i);
      s.goto(j.target);
      assert.ok(task(s).near,p.id+" / "+j.target.id);
      if(j.step.verb==="launch")playStep(s,j.target.content??j.target.id);
      else if(j.step.verb==="photo"){
        assert.ok(respond(s));assert.equal(submitPhoto(s,j,2,1),false);assert.ok(submitPhoto(s,j,0,1));
      }else {
        if(j.step.options){
          assert.ok(respond(s,(j.step.answer+1)%j.step.options.length));
          assert.equal(task(s).state.stage,i);
        }
        assert.equal(respond(s,j.step.answer),"",p.id);
      }
    }
    assert.equal(task(s),undefined,p.id);
    assert.ok(s.profile.contacts.includes(p.id));
    assert.ok(s.profile.outcomes.includes(p.id));
  }
  assert.equal(verify(s.profile).contacts.length,24);
});
test("director weights, visible anchors, cooldown, missed time windows and deferral survive restart",()=>{
  const s=visit(),p=byId(atlas,"ren"),d=s.encounters;
  const profile=s.profile;
  s.goto(byId(atlas,"stop-exchange"));
  s.camera=angle(s.at,s.place(p));profile.clock=650;
  assert.ok(offer(s,p));
  schedule(s,p);assert.equal(offer(s,p),"");
  assert.ok(weight(profile,p.id)>weight({...profile,seen:[p.id]},p.id));
  for(let i=0;i<10;i++)d.check(s);
  assert.equal(d.invitation?.id,p.id);
  d.defer(s,p);assert.ok(!d.invitation);
  const copy=visit(verify(profile));copy.goto(byId(atlas,"stop-exchange"));
  copy.camera=s.camera;
  for(let i=0;i<89;i++)copy.encounters.check(copy);
  assert.equal(copy.encounters.invitation,undefined);
  assert.ok(copy.profile.declined.ren>copy.profile.social.elapsed);
  assert.ok(begin(copy,p));
  copy.profile.clock=650;assert.ok(offer(copy,p));assert.ok(task(copy));
  abandon(copy);assert.equal(task(copy),undefined);
  schedule(copy,p);assert.ok(begin(copy,p));assert.equal(task(copy).state.stage,0);
});

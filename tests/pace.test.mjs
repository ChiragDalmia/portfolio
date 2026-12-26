import "../city/later.ts";
import test from "node:test";
import assert from "node:assert/strict";
import { plan } from "../city/plan.ts";
import { Game,idle } from "../city/game.ts";

// Each step counts at its best of several equal games, against looks at the city timed in between. A busy machine plays more of them, up to twelve.
test("the simulation stays fast",()=>{
  const city=plan([]),steps=Array(300).fill(1e9),looks=Array(300).fill(1e9),mean=l=>l.reduce((a,b)=>a+b)/l.length,timed=(l,i,f)=>{const t=performance.now();f();l[i]=Math.min(l[i],performance.now()-t)};let ms=0,rate=0;
  for(let k=0;k<4||k<12&&rate>1.8;k++){
    const g=new Game(city),w=g.world,step=()=>g.step(1/60,idle),look=()=>{for(let i=0;i<400;i++){const x=-320+i*7919%400,z=-420+i*104729%700;w.hit(x,z,.5,w.floor(x,z,4),1.7)}};
    for(let i=0;i<1200;i++)step();for(let i=0;i<300;i++){timed(looks,i,look);timed(steps,i,step)}
    ms=mean(steps);rate=ms/mean(looks);
  }
  assert.ok(rate<2&&ms<2,`a step takes ${ms.toFixed(2)} ms, ${rate.toFixed(2)} times the looks`);
});

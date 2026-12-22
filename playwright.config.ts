import { defineConfig } from "@playwright/test";
import { randomBytes } from "node:crypto";

const port=Number(process.env.PORT510_TEST_PORT??3510);
const withDatabase=process.env.PORT510_SQL_FIXTURE==="memory";
const baseURL="http://127.0.0.1:"+port;
export default defineConfig({
  testDir:"e2e",
  // Every test opens its own page and turns its own frames, so two files can run side by side.
  fullyParallel:false,workers:2,
  use:{baseURL,viewport:{width:1280,height:800},trace:"retain-on-failure",screenshot:"only-on-failure",actionTimeout:12000},
  expect:{timeout:10000},
  timeout:65000,
  projects:[
    {name:"chromium",use:{browserName:"chromium",launchOptions:{args:["--enable-unsafe-swiftshader"]}}},
    // Thumbs only matter in the game itself.
    {name:"touch",testMatch:"port510.spec.ts",use:{browserName:"chromium",viewport:{width:390,height:844},deviceScaleFactor:3,isMobile:true,hasTouch:true,launchOptions:{args:["--enable-unsafe-swiftshader"]}}},
    {name:"firefox",use:{browserName:"firefox"}},
    {name:"webkit",use:{browserName:"webkit",viewport:{width:375,height:667},isMobile:true,hasTouch:true,deviceScaleFactor:2}},
  ],
  webServer:{
    command:"node "+(withDatabase?"--import ./tools/qa/guestlog.mjs ":"")+"node_modules/next/dist/bin/next start -H 127.0.0.1 -p "+port,
    url:baseURL+"/explore",reuseExistingServer:false,
    env:{AUTH_SECRET:randomBytes(32).toString("hex"),AUTH_TRUST_HOST:"true",AUTH_URL:baseURL,
      AUTH_GITHUB_ID:"",AUTH_GITHUB_SECRET:"",
      POSTGRES_URL:withDatabase?"postgresql://pilot:pilot@demo.test.invalid/port":"",NEXT_TELEMETRY_DISABLED:"1"},
  },
});

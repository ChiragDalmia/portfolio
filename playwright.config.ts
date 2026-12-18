import { defineConfig } from "@playwright/test";
import { randomBytes } from "node:crypto";

const port=Number(process.env.PORT510_TEST_PORT??3510);
const withDatabase=process.env.PORT510_SQL_FIXTURE==="memory";
const baseURL="http://127.0.0.1:"+port;
export default defineConfig({
  testDir:"e2e",
  fullyParallel:false,workers:1,
  use:{baseURL,viewport:{width:1280,height:800},trace:"retain-on-failure",screenshot:"only-on-failure",actionTimeout:12000},
  expect:{timeout:10000},
  timeout:65000,
  projects:[
    {name:"chromium",use:{browserName:"chromium",launchOptions:{args:["--enable-unsafe-swiftshader"]}}},
    {name:"touch",use:{browserName:"chromium",viewport:{width:390,height:844},deviceScaleFactor:3,isMobile:true,hasTouch:true,launchOptions:{args:["--enable-unsafe-swiftshader"]}}},
    {name:"firefox",use:{browserName:"firefox"}},
    {name:"webkit",use:{browserName:"webkit",viewport:{width:375,height:667},isMobile:true,hasTouch:true,deviceScaleFactor:2}},
    ...(process.env.PORT510_NATIVE==="1"?[{name:"native",use:{channel:"chrome",browserName:"chromium" as const,deviceScaleFactor:1.25,launchOptions:{args:["--enable-experimental-web-platform-features"]}}}]:[]),
  ],
  webServer:{
    command:"node "+(withDatabase?"--import ./tools/qa/guestlog.mjs ":"")+"node_modules/next/dist/bin/next start -H 127.0.0.1 -p "+port,
    url:baseURL+"/explore",reuseExistingServer:false,
    env:{AUTH_SECRET:randomBytes(32).toString("hex"),AUTH_TRUST_HOST:"true",AUTH_URL:baseURL,
      AUTH_GITHUB_ID:"",AUTH_GITHUB_SECRET:"",PORT510_HOSTED_EDIT:"",PORT510_LOCAL_EDIT:"",
      POSTGRES_URL:withDatabase?"postgresql://pilot:pilot@demo.test.invalid/port":"",NEXT_TELEMETRY_DISABLED:"1"},
  },
});

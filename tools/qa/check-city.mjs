import {bundle} from "../city/build.ts";
import {retain} from "./releases.mjs";
import {resolve,join} from "node:path";
import assert from "node:assert/strict";
const first=await bundle(),second=await bundle();
assert.deepEqual(first.manifest,second.manifest);
assert.deepEqual(first.files,second.files);
const root=resolve("public/port510");
console.log("Verified "+retain(root,second.manifest.revision,join(root,"packs"))+" deterministic public assets.");

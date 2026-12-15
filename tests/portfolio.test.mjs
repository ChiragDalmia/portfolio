import assert from "node:assert/strict";
import test from "node:test";
import { siteConfig } from "../lib/config.ts";
import config from "../next.config.mjs";

const { projects, home, caseStudies } = siteConfig;
const entries = [...projects.personal, ...projects.hackathon];

test("project names remain unique, comma-free keys for batched likes", () => {
  const names = entries.map(({ name }) => name);
  assert.equal(new Set(names).size, names.length);
  for (const name of names) assert.match(name, /^[^,]+$/);
});

test("project and experience links cover the published case studies", () => {
  const slugs = [...entries, ...home.experience].map((item) => item.caseStudy).filter(Boolean);
  assert.deepEqual(new Set(slugs), new Set(Object.keys(caseStudies)));
  for (const study of Object.values(caseStudies)) {
    assert.ok(Date.parse(study.updated) >= Date.parse(study.published), study.name);
    for (const { href } of study.links) assert.equal(new URL(href).protocol, "https:");
  }
});

test("the old photo-sharing URL redirects permanently to Quicture", async () => {
  const legacy = (await config.redirects()).find(({ source }) =>
    source.endsWith("/a-fast-anonymous-photo-sharing-platform-using-peer")
  );
  assert.equal(legacy?.destination, "/projects/quicture");
  assert.equal(legacy.permanent, true);
});

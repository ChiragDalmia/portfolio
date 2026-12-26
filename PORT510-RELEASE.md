# Port 510 release and rollback

## Before the merge

1. Note the live deployment in the hosting dashboard, its commit, and the revision in `https://www.chiragdalmia.com/port510/current.json`. That deployment is the rollback.
2. In a clean checkout of the approved commit, use Node 24 and the pinned pnpm, then run `pnpm install --frozen-lockfile`, `pnpm lint`, `pnpm typecheck`, `pnpm test`, `pnpm build` and `node tools/qa/local-release.mjs`. CI runs the same steps and the browser tests once, on the pull request, and not again after the merge.
3. The build prints the start of its revision. CI must print the same one, on Windows and Linux alike.

## Publish

Merge the approved commit. The host builds and deploys main by itself. Once the hosting dashboard says it is ready, check the live site from that checkout, with the revision your own build produced:

```powershell
pnpm exec playwright install chromium
$revision = (Get-Content -Raw public/port510/current.json | ConvertFrom-Json).revision
node tools/qa/verify-live.mjs https://www.chiragdalmia.com $revision
```

It reads every public page, checks each pack against its name, plays a first visit on a laptop and a phone, and changes nothing. Run it once and do not poll the site, because many scripted requests in a row make the host answer 403.

A page opened before the release still runs the old game. Anything it has yet to load will fail until a reload brings the new one.

## Roll back

If the game will not start, saves fail or an ordinary page breaks, restore the noted deployment in the hosting dashboard, then run the check from a checkout of its commit with its revision. Leave browser data alone. The first save on this version keeps a copy of an older city save. Version 7 has no story, so an older save keeps its settings, cash, garage, shops, certificates and records, and simply roams. After a rollback the older game plays without saving in a browser that already has a version 7 save, and never overwrites it.

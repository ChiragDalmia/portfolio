# Port 510 release and rollback

## Before the merge

1. Note the live deployment in the hosting dashboard and the revision in `https://www.chiragdalmia.com/port510/current.json`. That deployment is the rollback.
2. In a clean checkout of the approved commit, use Node 24 and the pinned pnpm, then run `pnpm install --frozen-lockfile`, `pnpm lint`, `pnpm typecheck`, `pnpm test`, `pnpm build` and `node tools/qa/local-release.mjs`. CI runs the same steps.
3. Confirm the build left `city/pack.ts` unchanged. The same source gives the same revision on Windows and Linux.

## Publish

Merge the approved commit. The host builds and deploys main by itself. Then check the live site from a clean session, with the revision your own build produced:

```powershell
$revision = (Get-Content -Raw public/port510/current.json | ConvertFrom-Json).revision
node tools/qa/verify-live.mjs https://www.chiragdalmia.com $revision
```

It reads every public page, checks each pack against its name, plays a first visit on a laptop and a phone, and changes nothing.

## Roll back

If the game will not start, saves fail or an ordinary page breaks, restore the noted deployment in the hosting dashboard and run the check again with the old commit and its revision. Leave browser data alone. The first save on this version keeps a copy of an older city save, and an older version of the site will not overwrite a newer save.

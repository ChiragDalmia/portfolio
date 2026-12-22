# Port 510 release and rollback

## Confirm the target

Use the existing Git-linked portfolio project. Verify the GitHub repository, production branch, hosting team and project, automatic deployment policy, and the assignment of www.chiragdalmia.com in the hosting dashboard. Record the current production deployment ID, immutable URL, commit, timestamp and public manifest revision privately. Confirm that deployment can be restored. If the existing site only has the guide, record that state and the response for /port510/current.json.

Check that the existing database and authentication variables are present in the correct scopes. Keep their values private. Leave hosted editing disabled. The local editor and fixture database belong only on loopback. The host supplies its own environment and branch metadata. Protect the draft branch and its previews before allowing draft records.

## Prepare the build

Use a fresh checkout of the approved commit with Node 24 and the pinned pnpm. Follow the README checks and inspect the generated script and city budgets. Confirm the Git-linked pipeline uses the same source and lockfile. Reject a build containing prior scratch files or drafts.

If a previous public city exists, reproduce that exact trusted public commit in isolation with its original toolchain and public switches. Compare the regenerated revision against the recorded live manifest. Restore its current.json and packs directory under .port510/previous in the clean build workspace using the existing approved private artifact store or build step. Set PORT510_PREVIOUS_REVISION to that verified 40-character revision. The production build does this itself: city/previous.json holds the verified manifest of the last public city, and the build fetches those packs from the live site by hash and stops if any is missing or altered. Copy the live /port510/current.json over that file before each release, after checking it against the reproduced commit. Compressed names can differ between operating systems, so compare the unpacked contents. The compiler checks the manifest, asset names, file hashes and public index before copying referenced packs into the new output. It writes a fresh pointer. Never upload an entire development output directory. Stop if the previous revision cannot be reproduced or the host cannot restore it. For the first deployment from a guide-only site, leave the variable unset.

These switches take effect at build time. Rebuild and verify the resulting HTML after changing them.

| Setting | Release | Fallback |
| --- | --- | --- |
| PORT510_ENTRY | unset or on | off keeps the guide and direct games |
| PORT510_CLOSED | unset | comma-separated affected district IDs, excluding quay |
| PORT510_NATIVE | unset | off |
| PORT510_EFFECTS | unset | off |
| PORT510_HOSTED_EDIT and PORT510_LOCAL_EDIT | unset | keep unset |

## Rehearse and publish

1. Use an isolated database and protected staging origin. Exercise the previous version, switch the same origin to the new build and request another tile in the open old session. In another tab, earn progress on the new build.
2. Restore the previous version. Verify the guide, direct routes and recovery with the newer save. Return to the candidate and verify progress. Include the guide-only case for a first city launch. Record real deployment IDs, revisions, times and results.
3. Check the latest PR head, required approvals and checks. Merge the approved commit through GitHub for automatic production deployment. City entry is enabled by default in the build. Ensure no fallback switches are active and confirm the resulting deployment, Git commit, revision and domain assignment.
4. From a clean session, run the read-only check below using the expected revision from the approved build. It needs Chromium. Verify entry, play, save, return and direct routes on the public domain. Keep the check separate from local fixture and editor tests.

```powershell
$revision = (Get-Content -Raw public/port510/current.json | ConvertFrom-Json).revision
node tools/qa/verify-live.mjs https://www.chiragdalmia.com $revision
```

## Recover

If entry breaks, a save becomes unreadable, assets mismatch or the ordinary portfolio fails, restore the previously verified production deployment through the existing host. Confirm the switch has settled and check the canonical domain, expected revision or guide-only state, direct links, login surface and save recovery. Keep browser data intact. Preserve the prior public packs for existing tabs. If the deployment remains usable and only a feature needs disabling, rebuild the approved source with the appropriate fallback above. Record the failing URL, commit, revisions and recovery evidence privately before trying again.

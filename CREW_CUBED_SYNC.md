# Keeping Crew Cubed in step with Rerun

Crew Cubed is Rerun with another name, icon and server. Nothing else differs, on purpose: every
other difference is one more file to reconcile each time Rerun moves. Rerun's changes reach Crew
Cubed only when someone merges them here and ships the result.

## Run a sync

From a clean checkout:

```bash
node scripts/crew-cubed-sync.mjs
```

It fetches Rerun's `master` (the released code, which is what `app.crewcubed.com` runs) and Crew
Cubed's `dev`, and merges the first into the second on a branch named `sync/rerun-<commit>`. It
never pushes, and it sets the push address of the `upstream` remote to one that cannot work.
`--from dev` merges Rerun's development branch instead.

Then one of three things happens:

| Outcome | What the script did | What is left |
| --- | --- | --- |
| Nothing new | Nothing | Nothing |
| Merged | Committed the merge on the sync branch and printed what to ship | Run the tests, push the branch, open a pull request into `dev` |
| Stopped | Left the merge open and listed the files | Resolve them, `git add`, `git commit`, then `--check` |

A JSON file both sides changed (a language pack, `app.json`, the i18n lock) is merged key by key. A
key both sides changed differently is left for a person, as is any other file. The rule for those:
keep Rerun's change, keep the Crew Cubed name.

A file Crew Cubed replaced whole (`CREW_CUBED_OWN` in the script: the Chief in
`apps/mobile/src/components/orb/ForemanOrb.tsx`, in place of Rerun's ball; the group of cube
agents in `apps/mobile/src/components/auth/AuthBoard.tsx`, in place of Rerun's board on the sign-in
screen; the phone's coworker Appearance sheet in `apps/mobile/src/app/coworker/[id]/look.tsx`, which
shows the cube agent a coworker wears and sends to the web to change it) keeps Crew Cubed's version
when Rerun changes it. Run the mobile typecheck after such a merge: a prop Rerun's screens start
passing has to be added to ours.

The merge is committed only if the tree is still Crew Cubed: the name, the bundle ids, the server,
the update feed, and no Rerun project id come back. `node scripts/crew-cubed-sync.mjs --check` runs
those checks alone. They are a first net, not the tests: `apps/desktop-app/test/brand.test.ts` and
`apps/mobile/src/config/brand.test.ts` still have to pass.

## What to ship afterwards

The script says which of these a sync needs.

- **Desktop.** Only when files of `apps/desktop-app` changed. Tag `desktop-v<version>`: the release
  workflow builds the installers, and installed apps update themselves. Everything inside the window
  is served by `app.crewcubed.com` and needs no release.
- **Mobile, over the air.** When no native file changed: `eas update --channel production`. EAS
  refuses an update whose fingerprint differs from the installed build's.
- **Mobile, new build.** When a native file changed (a module, a plugin, `app.json`, a dependency):
  a new build through TestFlight and the stores. Set its number first, see below.

## Build numbers

The hub answers a mobile build according to its number, so a Crew Cubed build takes the number of
the Rerun build its code comes from. The script prints Rerun's newest shipped builds and says when
one moved. `apps/mobile/CREW_CUBED_SETUP.md` has the commands and the reason.

## How often

Rerun raises the minimum mobile build once nobody runs the older ones. A Crew Cubed build left
behind then shows "update required" to everyone who has it. A sync every week keeps a wide margin.

## Desktop follows Rerun by itself

`.github/workflows/crew-cubed-follow-rerun.yml` runs every hour. When Rerun's master carries a desktop
version Crew Cubed has not released, it runs this sync, the brand check and the desktop tests, then
pushes `dev`, tags `desktop-v<version>` and starts the release. Installed apps update from it. Jason gave
a standing GO for this on 2026-12-07: only for the desktop app, and only when every check passes.

It publishes nothing and opens the issue "Desktop sync with Rerun needs a person" when:

- a file clashes with the rebrand, or a brand check fails
- a desktop test, the typecheck or the build fails
- the merge brings a workflow without the `rerun-build/rerun` guard, or touches one of ours
- GitHub refuses the push (a change to `.github/workflows` needs the `CREW_CUBED_SYNC_TOKEN` secret:
  a fine-grained token for this repository with Contents and Workflows read and write)

Fix it by hand with the sync above and merge it; the next hourly run releases it. A tag whose release
failed (a notarization timeout) is released again by the next run. Phones stay manual.

Each release also carries the installers under names without the version
(`crew-cubed-mac-arm64.dmg`, …), so `crewcubed.com/download/*` points at
`releases/latest/download/<name>` and never needs a change.

## Crew Campus (was Blocks)

Crew Campus (the town view in the desktop app's Window menu, called Blocks in the code) shows inside the main
window, over the chat area right of the Coworkers sidebar, and lives in files of its own:
`apps/desktop-app/src/{main,preload,shared,renderer/src}/crew-blocks*` and `src/renderer/crew-blocks.html`.
It reaches into Rerun's code through 10 lines, each ending in `// [CREW-CUBED] Blocks`:

| File | Lines |
| --- | --- |
| `apps/desktop-app/electron.vite.config.ts` | the Blocks preload in the preload `input` (a changed Rerun line), the Blocks page in the renderer `input` |
| `apps/desktop-app/src/main/coworker-dock.ts` | the import, `crewBlocksDockState(state)` in `publish()`, `crewBlocksDockState(null)` where `state` is cleared in `scheduleHide()` and `resetCoworkerDock()` |
| `apps/desktop-app/src/main/menu.ts` | the import, `...crewBlocksMenuItems(),` in the Window menu |
| `apps/desktop-app/src/main/index.ts` | the import, `registerCrewBlocks()` in `start()` |

`--check` counts them. If a sync loses one, put it back where Rerun's new code does the same job, then run
`--check` again.

It finds the sidebar's right edge by reading the hosted page's layout: the column of a left `<aside>` holding a
`<nav>` (Rerun's `SimpleSidebar.tsx`). The daily canary fails if that file stops rendering one; Crew Campus then
covers the sidebar too, and Back to chat still hides it.

Crew Campus's tests live in `apps/desktop-app/crew-campus-test/`, outside `test/`, so the hourly release
(`pnpm --filter rerun-desktop test`) never runs them and a Crew Campus test can't hold back a Rerun update.
Run them with:

    pnpm --filter rerun-desktop exec vitest run -c vitest.crew-campus.config.ts
    pnpm --filter rerun-desktop exec tsc --noEmit -p tsconfig.crew-campus-test.json

Crew Campus never holds a Rerun update. The hourly job merges with `--or-campus-off`: when a merge only breaks
Crew Campus's marked lines, it takes Crew Campus out before committing. And when the typecheck, the tests or the
build fail with Crew Campus in, it runs `node scripts/crew-cubed-sync.mjs --campus-off`, commits, checks again and
releases Rerun's update without Crew Campus, then opens the issue "Crew Campus was left out of a release"
(label `crew-campus`).

`--campus-off` deletes every Crew Campus file (`CAMPUS_PATHS` in the script) and the marked lines, keeping
Rerun's own part of the shared preload line, so Rerun's four files are exactly as Rerun wrote them; `--check`
then requires that no marked line is left. To bring Crew Campus back, fix it against the new Rerun code on a
branch (revert the "without Crew Campus" commit there) and merge it with Jason's GO.

### The Crew Campus canary

`.github/workflows/crew-cubed-campus-canary.yml` runs once a day, started by the separate repo
`jayzizi/crewcubed-clock` at its first hourly tick from 05:00 UTC (GitHub runs no scheduled workflow in a fork),
and by hand from the Actions tab. It trial-merges Rerun's `master` and Rerun's `dev` (what Rerun's next version is made of) into a
throwaway branch from `dev` with `scripts/crew-cubed-sync.mjs`, then runs `--check`, the desktop typecheck and
tests (the hourly release's own gate) and Crew Campus's tests. It pushes, tags and releases nothing; both trial merges report to one issue.

When a check fails it opens one issue, "Crew Campus canary: a Rerun change breaks Crew Campus", labelled
`crew-campus` (later failures comment on it). What it means:

- **The merge, `--check`, `ts-check`, `test` or `build` failed:** when Rerun ships this change, the hourly
  release will leave Crew Campus out (see above). On `dev` the warning usually comes days before. Fix Crew
  Campus (or the lost marked line) first and it stays in.
- **Only Crew Campus's own tests or typecheck failed:** releases are not held. Fix Crew Campus before Rerun
  ships the change, or Crew Campus may misbehave in the next release.

Close the issue once a run passes.

## Hosted pages

The desktop app adds two things to the pages of the hosted app (Rerun Cloud, at app.crewcubed.com),
from `apps/desktop-app/src/main/crew-cubed/`, wired by one line in `src/main/index.ts`
(`import './crew-cubed/hosted-page'`, which `--check` looks for):

- our six cube agents beside the sign-in form, on `/auth`, `/invite`, `/login` and `/sign-in` pages
  in windows at least 960 px wide (`signin-board.ts`, pictures in `resources/crew-cubed/signin/`);
- "Crew Cubed" for "Rerun" in the hosted desktop texts (Preferences, Desktop app, and the like), only
  where a whole text is one of `packages/i18n/messages/*/desktopShell.json` (`rerun-text.ts`), so a
  sync that changes those texts changes what is matched.

A browser gets the hosted page as Rerun serves it. Rerun can change that page any day, apart from its
code, so the daily canary's `hosted-pages` job loads the live sign-in page in the desktop app and opens
an issue when the cubes or the renaming break. Nothing is blocked when they do. The tests:

    pnpm --filter rerun-desktop exec vitest run -c vitest.crew-campus.config.ts crew-cubed-hosted-page
    node apps/desktop-app/e2e/crew-cubed-hosted-page.mjs
    HUB=https://app.crewcubed.com node apps/desktop-app/e2e/crew-cubed-hosted-page.mjs

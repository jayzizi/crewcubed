# [CREW-CUBED] Patch surface: how many of Rerun's own files Crew Cubed changes

Every Rerun release that touches a file Crew Cubed changed needs a hand merge (as 0.13.0 did, PR #46,
19 files). The fewer of Rerun's files we change, the more of Rerun's releases the hourly follow job
(`crew-cubed-follow-rerun.yml`) merges and ships by itself.

Counted with

```sh
git diff --name-only --diff-filter=M $(git merge-base origin/dev upstream/master) origin/dev | wc -l
```

| | Modified Rerun files |
|---|---|
| `origin/dev` at f3477f16 (Rerun 0.13.0, 14ad71f4) | **181** (87 apps/mobile, 47 packages/i18n, 42 apps/desktop-app, 5 other) |
| After this change | **115** (67 back to Rerun's, 1 newly hooked) |

New Crew Cubed-only files (`git diff --diff-filter=A`) never clash: Rerun has no file of that name.

## The three buckets

- **(a) Rerun's settings can do it**: the 0.13.0 white-label build variables
  (`RERUN_DESKTOP_PRODUCT_NAME`, `_APP_ID`, `_EXECUTABLE`, `_ICONS`, `_UPDATE_URL`, `_DEFAULT_URL`),
  the workspace brand (`me.workspace.brand`, filled into `{brand}`), or a `{brand}` text.
- **(b) Can move into a Crew Cubed-only file**, hooked from Rerun's file by one marked line at most
  (as `apps/desktop-app/src/main/crew-cubed/` already does).
- **(c) Must stay a patch**: no setting reaches it, or a constraint keeps it (Rerun's update feed refused,
  the AGPL source link in the phone settings, no "Rerun" in front of a person).

## Done in this change (67 files back to exactly Rerun's)

| Files | Was | Now |
|---|---|---|
| `packages/i18n/messages/*/desktopApp.json` (14) + `.i18n-lock.json` | "Rerun" replaced by `{brand}` / Crew Cubed in each language | (b) `apps/desktop-app/src/shared/crew-cubed-messages.ts` renames Rerun's leftover names when the texts load; one marked line in `src/shared/messages.ts`. Tested in `test/crew-cubed-messages.test.ts`: no text names Rerun, in any language. |
| `packages/i18n/messages/*/mobileCoworker.json` (16), `*/mobileSettings.json` (16) | Crew Cubed's cube hint, "Open on the web" and the AGPL "Source code" row added to each pack | (b) `apps/mobile/src/config/crew-cubed-messages.ts`, merged into each pack by `withCrewCubedTexts` in `src/i18n/messages.ts` (already ours). Tested in `crew-cubed-messages.test.ts`. |
| `apps/mobile/locales/*.json` (16) | iOS permission prompts said Crew Cubed | (b) Crew Cubed's copies in `apps/mobile/crew-cubed/locales/`; `app.config.ts` (already ours) points there. |
| `apps/desktop-app/README.md`, `apps/mobile/README.md` | Crew Cubed READMEs | (b) `docs/crew-cubed/desktop-app.md`, `docs/crew-cubed/mobile-app.md` |
| `apps/docs/desktop-app.mdx`, `apps/docs/self-host/desktop.mdx` | The only two rebranded pages of Rerun's docs site | (b) `docs/crew-cubed/desktop-docs.md`. Crew Cubed does not publish `apps/docs` (no workflow builds it) and its other pages still say Rerun. |

`node scripts/crew-cubed-sync.mjs --check` now also checks the three hooks are still there and that no
file in `apps/mobile/crew-cubed/locales` names Rerun.

**Mobile release note:** the iOS permission prompts moved folder. The texts are the same, but the Expo
config changed, so the next phone release is probably a store build rather than an over-the-air update
(EAS refuses the update if the fingerprint moved).

## Next steps, not done here (need a desktop release to prove)

1. **Desktop identity from the build variables (a).** Put `channels.ts` `CHANNEL_IDENTITIES` back to
   Rerun's and set `RERUN_DESKTOP_PRODUCT_NAME`, `_APP_ID`, `_EXECUTABLE`, `_ICONS` and
   `RERUN_DESKTOP_DEFAULT_URL` per channel in `crew-cubed-desktop-release.yml`, `ci.yml` and the follow
   job. Then `build-config.ts`, `package.json`, `test/build-config.test.ts`, the three
   `resources/icons/*/icon.png` and much of `electron-builder.config.ts` could go back to Rerun's
   (about 8 files). Not done now because: development builds and the tests would then be Rerun-named
   unless every runner sets the variables; electron-builder must still upload to GitHub Releases (a
   `generic` feed from `RERUN_DESKTOP_UPDATE_URL` does not upload); and an `appId` or executable
   change by mistake would strand installed apps. It needs one test release before it ships.
2. **Desktop window titles (c→b).** The four `src/renderer/*.html` titles could be set from the main
   process instead. Small gain (4 files), low risk.
3. **`make-icons.mjs` (b).** A Crew Cubed-only icon script beside Rerun's.
4. **Ask Rerun for nothing.** Every step above uses what Rerun already ships; Crew Cubed never contacts Rerun.

## Every modified Rerun file left, with its bucket

| File | Bucket | Why it stays (or how it could go) |
|---|---|---|
| `.github/workflows/ci.yml` | a | CI desktop build opens app.crewcubed.com (`RERUN_DESKTOP_DEFAULT_URL`). Could go: build-config.ts already defaults stable/staging to app.crewcubed.com; left until the build-config patch itself goes. |
| `apps/desktop-app/build-config.ts` | a | Default server and own update feed. With the 0.13.0 env vars set in the release workflow (`RERUN_DESKTOP_DEFAULT_URL`, `_UPDATE_URL`) this could be Rerun's again. Step 2 below. |
| `apps/desktop-app/e2e/self-hosted.mjs` | c | E2E expectations of the Crew Cubed app name and button text. |
| `apps/desktop-app/e2e/update-loop.mjs` | c | E2E expectations of the Crew Cubed app name and button text. |
| `apps/desktop-app/electron-builder.config.ts` | a/c | GitHub publish, icns/ico icons, mac artifact name without a space, helper binary name, Info.plist prompts, linux maintainer. Publish could be `RERUN_DESKTOP_UPDATE_URL`; GitHub upload and the prompts stay. |
| `apps/desktop-app/electron.vite.config.ts` | c | Crew Campus (Blocks) hook lines, marked `// [CREW-CUBED] Blocks`; menu.ts and index.ts also hold the docs URL, product name and the hosted-page import. Already minimal: one marked line per hook. |
| `apps/desktop-app/native/mac/screen-helper.swift` | c | Screen helper binary named `crew-cubed-screen-helper` and its Accessibility message: macOS shows the binary name in its permission list. |
| `apps/desktop-app/native/win/smoke.mjs` | c | Screen helper binary named `crew-cubed-screen-helper` and its Accessibility message: macOS shows the binary name in its permission list. |
| `apps/desktop-app/package.json` | a | productName/description/author/homepage. `extraMetadata` already sets productName from the identity; the rest could follow step 2. |
| `apps/desktop-app/resources/background.png` | c | Crew Cubed tray icon and installer background: loaded by fixed path, no setting for them. |
| `apps/desktop-app/resources/background@2x.png` | c | Crew Cubed tray icon and installer background: loaded by fixed path, no setting for them. |
| `apps/desktop-app/resources/icons/dev/icon.png` | a | Crew Cubed icon. `RERUN_DESKTOP_ICONS=resources/crew-cubed/icons` would let Rerun's png come back (step 2). |
| `apps/desktop-app/resources/icons/stable/icon.png` | a | Crew Cubed icon. `RERUN_DESKTOP_ICONS=resources/crew-cubed/icons` would let Rerun's png come back (step 2). |
| `apps/desktop-app/resources/icons/staging/icon.png` | a | Crew Cubed icon. `RERUN_DESKTOP_ICONS=resources/crew-cubed/icons` would let Rerun's png come back (step 2). |
| `apps/desktop-app/resources/tray/tray.png` | c | Crew Cubed tray icon and installer background: loaded by fixed path, no setting for them. |
| `apps/desktop-app/resources/tray/trayTemplate.png` | c | Crew Cubed tray icon and installer background: loaded by fixed path, no setting for them. |
| `apps/desktop-app/resources/tray/trayTemplate@2x.png` | c | Crew Cubed tray icon and installer background: loaded by fixed path, no setting for them. |
| `apps/desktop-app/scripts/build-native.mjs` | c | Screen helper binary named `crew-cubed-screen-helper` and its Accessibility message: macOS shows the binary name in its permission list. |
| `apps/desktop-app/scripts/make-icons.mjs` | b | Crew Cubed icon generator. Could become a Crew Cubed-only script next to Rerun's (later). |
| `apps/desktop-app/src/main/coworker-dock.ts` | c | Crew Campus (Blocks) hook lines, marked `// [CREW-CUBED] Blocks`; menu.ts and index.ts also hold the docs URL, product name and the hosted-page import. Already minimal: one marked line per hook. |
| `apps/desktop-app/src/main/deep-links.ts` | c | Registers both the `crew-cubed` scheme and Rerun's `rerun-desktop` scheme the hub hands back. |
| `apps/desktop-app/src/main/identity.ts` | c | Registers both the `crew-cubed` scheme and Rerun's `rerun-desktop` scheme the hub hands back. |
| `apps/desktop-app/src/main/index.ts` | c | Crew Campus (Blocks) hook lines, marked `// [CREW-CUBED] Blocks`; menu.ts and index.ts also hold the docs URL, product name and the hosted-page import. Already minimal: one marked line per hook. |
| `apps/desktop-app/src/main/menu.ts` | c | Crew Campus (Blocks) hook lines, marked `// [CREW-CUBED] Blocks`; menu.ts and index.ts also hold the docs URL, product name and the hosted-page import. Already minimal: one marked line per hook. |
| `apps/desktop-app/src/main/remote-computer/index.ts` | c | Computer control texts and names a person sees (work folder `~/Crew Cubed`, process name, "Update Crew Cubed", `.crew-cubed-part`). |
| `apps/desktop-app/src/main/remote-computer/screen/controller.ts` | c | Computer control texts and names a person sees (work folder `~/Crew Cubed`, process name, "Update Crew Cubed", `.crew-cubed-part`). |
| `apps/desktop-app/src/main/remote-computer/screen/helper.ts` | c | Screen helper binary named `crew-cubed-screen-helper` and its Accessibility message: macOS shows the binary name in its permission list. |
| `apps/desktop-app/src/main/remote-computer/screen/index.ts` | c | Computer control texts and names a person sees (work folder `~/Crew Cubed`, process name, "Update Crew Cubed", `.crew-cubed-part`). |
| `apps/desktop-app/src/main/remote-computer/worker-host.ts` | c | Computer control texts and names a person sees (work folder `~/Crew Cubed`, process name, "Update Crew Cubed", `.crew-cubed-part`). |
| `apps/desktop-app/src/main/updater.ts` | c | `packagedFeedPointsAtOfficialRerun`: refuses a feed on downloads.rerun.build. Must stay (constraint). |
| `apps/desktop-app/src/renderer/find.html` | c | Window titles and the offline/server pages' download link and placeholder: no setting for them. |
| `apps/desktop-app/src/renderer/offline.html` | c | Window titles and the offline/server pages' download link and placeholder: no setting for them. |
| `apps/desktop-app/src/renderer/screen-overlay.html` | c | Window titles and the offline/server pages' download link and placeholder: no setting for them. |
| `apps/desktop-app/src/renderer/server.html` | c | Window titles and the offline/server pages' download link and placeholder: no setting for them. |
| `apps/desktop-app/src/renderer/src/offline.tsx` | c | Window titles and the offline/server pages' download link and placeholder: no setting for them. |
| `apps/desktop-app/src/renderer/src/server.tsx` | c | Window titles and the offline/server pages' download link and placeholder: no setting for them. |
| `apps/desktop-app/src/shared/channels.ts` | a/c | Crew Cubed identities (app ids, names, executables), URLs, GitHub feed, the extra `crew-cubed` URL scheme. Identities can come from `RERUN_DESKTOP_PRODUCT_NAME/_APP_ID/_EXECUTABLE/_ICONS` (step 2); the scheme list and URLs stay. |
| `apps/desktop-app/src/shared/messages.ts` | b | NEW in this PR: one marked line, `renameRerun`, replacing 13 desktopApp.json files and the i18n lock. |
| `apps/desktop-app/src/worker/computer-worker.ts` | c | Computer control texts and names a person sees (work folder `~/Crew Cubed`, process name, "Update Crew Cubed", `.crew-cubed-part`). |
| `apps/desktop-app/src/worker/files.ts` | c | Computer control texts and names a person sees (work folder `~/Crew Cubed`, process name, "Update Crew Cubed", `.crew-cubed-part`). |
| `apps/desktop-app/test/build-config.test.ts` | a | Expects the Crew Cubed identities: goes when channels.ts identities go back to Rerun's (step 2). |
| `apps/desktop-app/test/remote-files.test.ts` | c | Computer control texts and names a person sees (work folder `~/Crew Cubed`, process name, "Update Crew Cubed", `.crew-cubed-part`). |
| `apps/desktop-app/test/remote-screen.test.ts` | c | Screen helper binary named `crew-cubed-screen-helper` and its Accessibility message: macOS shows the binary name in its permission list. |
| `apps/mobile/.env.example` | c | App name, bundle ids, scheme, hub URLs, EAS profiles. Expo has no white-label setting for these. |
| `apps/mobile/app.config.ts` | c | App name, bundle ids, scheme, hub URLs, EAS profiles. Expo has no white-label setting for these. |
| `apps/mobile/app.json` | c | App name, bundle ids, scheme, hub URLs, EAS profiles. Expo has no white-label setting for these. |
| `apps/mobile/assets/images/adaptive-icon-monochrome.png` | c | Crew Cubed app and notification icons, referenced by app.json. |
| `apps/mobile/assets/images/icon.png` | c | Crew Cubed app and notification icons, referenced by app.json. |
| `apps/mobile/assets/images/notification-icon.png` | c | Crew Cubed app and notification icons, referenced by app.json. |
| `apps/mobile/assets/images/widget-logo.png` | c | Crew Cubed app and notification icons, referenced by app.json. |
| `apps/mobile/eas.json` | c | App name, bundle ids, scheme, hub URLs, EAS profiles. Expo has no white-label setting for these. |
| `apps/mobile/modules/composer-paste/android/src/test/java/expo/modules/composerpaste/ComposerPasteReceiverTest.kt` | c | The `crewcubed://` scheme and `com.crewcubed.app` ids in native code, plugins and dev scripts: a phone with both apps must not route Rerun's links to us. |
| `apps/mobile/modules/composer-paste/android/src/test/java/expo/modules/composerpaste/PasteMenuTrackerTest.kt` | c | The `crewcubed://` scheme and `com.crewcubed.app` ids in native code, plugins and dev scripts: a phone with both apps must not route Rerun's links to us. |
| `apps/mobile/modules/live-update/android/src/main/java/expo/modules/liveupdate/LiveUpdateModule.kt` | c | The `crewcubed://` scheme and `com.crewcubed.app` ids in native code, plugins and dev scripts: a phone with both apps must not route Rerun's links to us. |
| `apps/mobile/modules/push-portrait/android/src/main/java/expo/modules/pushportrait/PushSender.kt` | c | The `crewcubed://` scheme and `com.crewcubed.app` ids in native code, plugins and dev scripts: a phone with both apps must not route Rerun's links to us. |
| `apps/mobile/modules/push-portrait/android/src/test/java/expo/modules/pushportrait/PortraitPresentationDelegateTest.kt` | c | The `crewcubed://` scheme and `com.crewcubed.app` ids in native code, plugins and dev scripts: a phone with both apps must not route Rerun's links to us. |
| `apps/mobile/modules/push-portrait/android/src/test/java/expo/modules/pushportrait/PushSenderTest.kt` | c | The `crewcubed://` scheme and `com.crewcubed.app` ids in native code, plugins and dev scripts: a phone with both apps must not route Rerun's links to us. |
| `apps/mobile/plugins/with-notification-service.test.ts` | c | The `crewcubed://` scheme and `com.crewcubed.app` ids in native code, plugins and dev scripts: a phone with both apps must not route Rerun's links to us. |
| `apps/mobile/scripts/capture-store-shots.mjs` | c | The `crewcubed://` scheme and `com.crewcubed.app` ids in native code, plugins and dev scripts: a phone with both apps must not route Rerun's links to us. |
| `apps/mobile/src/api/client.test.ts` | c | Test expectations of the Crew Cubed name, scheme or hub: they follow the code they test. |
| `apps/mobile/src/api/models.test.ts` | c | Test expectations of the Crew Cubed name, scheme or hub: they follow the code they test. |
| `apps/mobile/src/app/coworker/[id]/look.tsx` | c | Crew Cubed features: cube agents, email-only sign-in, the cube orb and sign-in board. ForemanOrb, AuthBoard and look.tsx are already whole-file "ours wins" in the sync script. |
| `apps/mobile/src/app/new-coworker.tsx` | c | Crew Cubed features: cube agents, email-only sign-in, the cube orb and sign-in board. ForemanOrb, AuthBoard and look.tsx are already whole-file "ours wins" in the sync script. |
| `apps/mobile/src/auth/apple.android.test.ts` | c | Auth redirect `crewcubed://auth/callback`, Google client ids, offline text. |
| `apps/mobile/src/auth/apple.android.ts` | c | Auth redirect `crewcubed://auth/callback`, Google client ids, offline text. |
| `apps/mobile/src/auth/auth-flow.android.test.ts` | c | Auth redirect `crewcubed://auth/callback`, Google client ids, offline text. |
| `apps/mobile/src/auth/auth-flow.android.ts` | c | Auth redirect `crewcubed://auth/callback`, Google client ids, offline text. |
| `apps/mobile/src/auth/google.test.ts` | c | Auth redirect `crewcubed://auth/callback`, Google client ids, offline text. |
| `apps/mobile/src/auth/google.ts` | c | Auth redirect `crewcubed://auth/callback`, Google client ids, offline text. |
| `apps/mobile/src/auth/second-step.test.ts` | c | Auth redirect `crewcubed://auth/callback`, Google client ids, offline text. |
| `apps/mobile/src/auth/sign-in.ts` | c | Auth redirect `crewcubed://auth/callback`, Google client ids, offline text. |
| `apps/mobile/src/cloud-oss/environments.ts` | c | Support chat, store listing ids and hub environments of Crew Cubed. |
| `apps/mobile/src/components/auth/AuthBoard.tsx` | c | Crew Cubed features: cube agents, email-only sign-in, the cube orb and sign-in board. ForemanOrb, AuthBoard and look.tsx are already whole-file "ours wins" in the sync script. |
| `apps/mobile/src/components/auth/SignInSheet.tsx` | c | Crew Cubed features: cube agents, email-only sign-in, the cube orb and sign-in board. ForemanOrb, AuthBoard and look.tsx are already whole-file "ours wins" in the sync script. |
| `apps/mobile/src/components/auth/steps/StartStep.tsx` | c | Crew Cubed features: cube agents, email-only sign-in, the cube orb and sign-in board. ForemanOrb, AuthBoard and look.tsx are already whole-file "ours wins" in the sync script. |
| `apps/mobile/src/components/buddy/AgentBuddy.tsx` | c | Crew Cubed features: cube agents, email-only sign-in, the cube orb and sign-in board. ForemanOrb, AuthBoard and look.tsx are already whole-file "ours wins" in the sync script. |
| `apps/mobile/src/components/buddy/look.ts` | c | Crew Cubed features: cube agents, email-only sign-in, the cube orb and sign-in board. ForemanOrb, AuthBoard and look.tsx are already whole-file "ours wins" in the sync script. |
| `apps/mobile/src/components/chat/AgentModelSheet.test.tsx` | c | Test expectations of the Crew Cubed name, scheme or hub: they follow the code they test. |
| `apps/mobile/src/components/chat/hitl/SecretService.test.tsx` | c | Test expectations of the Crew Cubed name, scheme or hub: they follow the code they test. |
| `apps/mobile/src/components/chat/markdown/blocks.test.ts` | c | Test expectations of the Crew Cubed name, scheme or hub: they follow the code they test. |
| `apps/mobile/src/components/chat/markdown/short-link.test.ts` | c | Test expectations of the Crew Cubed name, scheme or hub: they follow the code they test. |
| `apps/mobile/src/components/coworker/CoworkerDetails.test.tsx` | c | Test expectations of the Crew Cubed name, scheme or hub: they follow the code they test. |
| `apps/mobile/src/components/home/account-actions.test.ts` | c | Support chat, store listing ids and hub environments of Crew Cubed. |
| `apps/mobile/src/components/home/account-actions.ts` | c | Support chat, store listing ids and hub environments of Crew Cubed. |
| `apps/mobile/src/components/home/launch-layout.test.ts` | c | Test expectations of the Crew Cubed name, scheme or hub: they follow the code they test. |
| `apps/mobile/src/components/onboarding/useIntake.test.ts` | c | Test expectations of the Crew Cubed name, scheme or hub: they follow the code they test. |
| `apps/mobile/src/components/orb/ForemanOrb.tsx` | c | Crew Cubed features: cube agents, email-only sign-in, the cube orb and sign-in board. ForemanOrb, AuthBoard and look.tsx are already whole-file "ours wins" in the sync script. |
| `apps/mobile/src/components/providers/__fixtures__/ai-connections.ts` | c | Test expectations of the Crew Cubed name, scheme or hub: they follow the code they test. |
| `apps/mobile/src/components/settings/PreferencesSheet.tsx` | c | AGPL source-code row (must stay) and phone-alias e-mails. |
| `apps/mobile/src/components/update/store-listing.test.ts` | c | Support chat, store listing ids and hub environments of Crew Cubed. |
| `apps/mobile/src/components/update/store-listing.ts` | c | Support chat, store listing ids and hub environments of Crew Cubed. |
| `apps/mobile/src/config/environment.test.ts` | c | Support chat, store listing ids and hub environments of Crew Cubed. |
| `apps/mobile/src/config/environment.ts` | c | Support chat, store listing ids and hub environments of Crew Cubed. |
| `apps/mobile/src/data/CoworkerLooks.test.tsx` | c | Crew Cubed features: cube agents, email-only sign-in, the cube orb and sign-in board. ForemanOrb, AuthBoard and look.tsx are already whole-file "ours wins" in the sync script. |
| `apps/mobile/src/data/CoworkerLooks.tsx` | c | Crew Cubed features: cube agents, email-only sign-in, the cube orb and sign-in board. ForemanOrb, AuthBoard and look.tsx are already whole-file "ours wins" in the sync script. |
| `apps/mobile/src/data/useBrand.ts` | a/c | `useBrandName` falls back to Crew Cubed before sign-in and `useLegalUrl` to Crew Cubed's pages. After sign-in the workspace brand (`me.workspace.brand`) already says it; the signed-out fallback has no setting. |
| `apps/mobile/src/i18n/messages.ts` | b | Brand pass of the packs (already there) and, NEW in this PR, `withCrewCubedTexts` replacing 32 message files. |
| `apps/mobile/src/i18n/translator.ts` | b | Brand pass of the packs (already there) and, NEW in this PR, `withCrewCubedTexts` replacing 32 message files. |
| `apps/mobile/src/lib/auth-callbacks.test.ts` | c | The `crewcubed://` scheme in links, shortcuts and widgets, and the widget logo name. |
| `apps/mobile/src/lib/link-target.ts` | c | The `crewcubed://` scheme in links, shortcuts and widgets, and the widget logo name. |
| `apps/mobile/src/lib/url.test.ts` | c | The `crewcubed://` scheme in links, shortcuts and widgets, and the widget logo name. |
| `apps/mobile/src/notifications/answer-from-push.test.ts` | c | The `crewcubed://` scheme in links, shortcuts and widgets, and the widget logo name. |
| `apps/mobile/src/notifications/push.test.tsx` | c | The `crewcubed://` scheme in links, shortcuts and widgets, and the widget logo name. |
| `apps/mobile/src/notifications/shortcut-link.test.ts` | c | The `crewcubed://` scheme in links, shortcuts and widgets, and the widget logo name. |
| `apps/mobile/src/notifications/shortcut-link.ts` | c | The `crewcubed://` scheme in links, shortcuts and widgets, and the widget logo name. |
| `apps/mobile/src/perf/chat-renders.test.tsx` | c | Test expectations of the Crew Cubed name, scheme or hub: they follow the code they test. |
| `apps/mobile/src/widgets/CrewActivity.tsx` | c | The `crewcubed://` scheme in links, shortcuts and widgets, and the widget logo name. |
| `apps/mobile/src/widgets/CrewWidget.tsx` | c | The `crewcubed://` scheme in links, shortcuts and widgets, and the widget logo name. |
| `apps/mobile/src/widgets/activity-roster.test.ts` | c | The `crewcubed://` scheme in links, shortcuts and widgets, and the widget logo name. |
| `apps/mobile/src/widgets/crew-props.test.ts` | c | The `crewcubed://` scheme in links, shortcuts and widgets, and the widget logo name. |
| `apps/mobile/src/widgets/crew-props.ts` | c | The `crewcubed://` scheme in links, shortcuts and widgets, and the widget logo name. |
| `apps/mobile/src/widgets/live-activity.test.ts` | c | The `crewcubed://` scheme in links, shortcuts and widgets, and the widget logo name. |
| `apps/mobile/src/widgets/live-activity.ts` | c | The `crewcubed://` scheme in links, shortcuts and widgets, and the widget logo name. |
| `scripts/dev-mobile-android.mjs` | c | The `crewcubed://` scheme and `com.crewcubed.app` ids in native code, plugins and dev scripts: a phone with both apps must not route Rerun's links to us. |
| `scripts/dev-mobile.mjs` | c | The `crewcubed://` scheme and `com.crewcubed.app` ids in native code, plugins and dev scripts: a phone with both apps must not route Rerun's links to us. |

## Files put back to Rerun's in this change

- `apps/desktop-app/README.md`
- `apps/docs/desktop-app.mdx`
- `apps/docs/self-host/desktop.mdx`
- `apps/mobile/README.md`
- `apps/mobile/locales/ar.json`
- `apps/mobile/locales/de.json`
- `apps/mobile/locales/en.json`
- `apps/mobile/locales/es.json`
- `apps/mobile/locales/fr.json`
- `apps/mobile/locales/he.json`
- `apps/mobile/locales/ja.json`
- `apps/mobile/locales/ko.json`
- `apps/mobile/locales/nl.json`
- `apps/mobile/locales/pt-BR.json`
- `apps/mobile/locales/ro.json`
- `apps/mobile/locales/tr.json`
- `apps/mobile/locales/uk.json`
- `apps/mobile/locales/vi.json`
- `apps/mobile/locales/zh-Hans.json`
- `apps/mobile/locales/zh-Hant.json`
- `packages/i18n/messages/.i18n-lock.json`
- `packages/i18n/messages/ar/desktopApp.json`
- `packages/i18n/messages/ar/mobileCoworker.json`
- `packages/i18n/messages/ar/mobileSettings.json`
- `packages/i18n/messages/de/desktopApp.json`
- `packages/i18n/messages/de/mobileCoworker.json`
- `packages/i18n/messages/de/mobileSettings.json`
- `packages/i18n/messages/en/desktopApp.json`
- `packages/i18n/messages/en/mobileCoworker.json`
- `packages/i18n/messages/en/mobileSettings.json`
- `packages/i18n/messages/es/desktopApp.json`
- `packages/i18n/messages/es/mobileCoworker.json`
- `packages/i18n/messages/es/mobileSettings.json`
- `packages/i18n/messages/fr/desktopApp.json`
- `packages/i18n/messages/fr/mobileCoworker.json`
- `packages/i18n/messages/fr/mobileSettings.json`
- `packages/i18n/messages/he/desktopApp.json`
- `packages/i18n/messages/he/mobileCoworker.json`
- `packages/i18n/messages/he/mobileSettings.json`
- `packages/i18n/messages/ja/mobileCoworker.json`
- `packages/i18n/messages/ja/mobileSettings.json`
- `packages/i18n/messages/ko/desktopApp.json`
- `packages/i18n/messages/ko/mobileCoworker.json`
- `packages/i18n/messages/ko/mobileSettings.json`
- `packages/i18n/messages/nl/desktopApp.json`
- `packages/i18n/messages/nl/mobileCoworker.json`
- `packages/i18n/messages/nl/mobileSettings.json`
- `packages/i18n/messages/pt/desktopApp.json`
- `packages/i18n/messages/pt/mobileCoworker.json`
- `packages/i18n/messages/pt/mobileSettings.json`
- `packages/i18n/messages/ro/desktopApp.json`
- `packages/i18n/messages/ro/mobileCoworker.json`
- `packages/i18n/messages/ro/mobileSettings.json`
- `packages/i18n/messages/tr/desktopApp.json`
- `packages/i18n/messages/tr/mobileCoworker.json`
- `packages/i18n/messages/tr/mobileSettings.json`
- `packages/i18n/messages/uk/desktopApp.json`
- `packages/i18n/messages/uk/mobileCoworker.json`
- `packages/i18n/messages/uk/mobileSettings.json`
- `packages/i18n/messages/vi/mobileCoworker.json`
- `packages/i18n/messages/vi/mobileSettings.json`
- `packages/i18n/messages/zh-TW/desktopApp.json`
- `packages/i18n/messages/zh-TW/mobileCoworker.json`
- `packages/i18n/messages/zh-TW/mobileSettings.json`
- `packages/i18n/messages/zh/desktopApp.json`
- `packages/i18n/messages/zh/mobileCoworker.json`
- `packages/i18n/messages/zh/mobileSettings.json`

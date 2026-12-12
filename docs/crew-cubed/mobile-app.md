<!-- [CREW-CUBED] The Crew Cubed version of apps/mobile/README.md, kept here so Rerun's README merges untouched. -->

# Crew Cubed (apps/mobile)

The Crew Cubed app for iPhone, iPad and Android, built with Expo and Expo Router. It is based on
Rerun (AGPL-3.0; see `LICENSE` and `TRADEMARK.md` at the repo root). It talks to the hub at
`https://app.crewcubed.com` through its `/api/v1` routes and signs in with Supabase. It shares
`@rerun/contracts`, `@rerun/db` (types only) and `@rerun/i18n` with the rest of the monorepo.
The workspace package name stays `rerun-mobile`. Store builds and EAS setup are in
`CREW_CUBED_SETUP.md`.

## Run it

From the root of the monorepo, on a Mac with Xcode (and the Android SDK for `--android`):

```bash
pnpm dev:mobile                  # the iOS simulator
pnpm dev:mobile --device         # the paired iPhone, signed with the Apple ID added in Xcode (a free one works)
pnpm dev:mobile --android        # an Android emulator
pnpm dev:mobile --rebuild        # force the native build instead of reusing a cached dev client
```

The script builds a development client (cached by its native inputs: `package.json`, `app.json`,
`app.config.ts`), starts Metro, and starts the hub of this checkout on port 3050 (or `CONDUCTOR_PORT`)
unless it already answers there. Metro takes the hub port + 2. Details at the top of
`scripts/dev-mobile.mjs` and `scripts/dev-mobile-android.mjs`.

## Talking to the hub

Every call to the hub is an entry of `mobileApi` (`@rerun/contracts`): `hub(mobileApi.getAgent, { ...caller,
params: { id } })` in `src/api/client.ts` sends its method and path and reads the answer with the schema the
hub promised; streams and files build their address with `hubPath(mobileApi.x, …)`. A path written by hand
fails `src/api/hub-paths.test.ts`.

An answer the build cannot fully read is not dropped whole (`src/api/salvage.ts`): a value it does not know
(a new enum value, a new kind of part) empties an optional field or leaves out the item of a list it sits
in, the rest is read, and PostHog gets `api_answer_salvaged`, once per call for as long as the app runs.
Only answers: what the app sends is never bent.

What each build in the stores reads is frozen in `api-contract/`: see its README before changing a call.

## Which server the app talks to

Out of the box the app talks to `https://app.crewcubed.com`. The Supabase URL and publishable key
are the defaults in `app.config.ts` and `eas.json`. Set `EXPO_PUBLIC_API_URL` (and the Supabase pair)
in `apps/mobile/.env` to point a development build somewhere else. `pnpm dev:mobile` starts no local
hub when `EXPO_PUBLIC_API_URL` is already set to a remote address.

At launch, `src/config/environment.ts` picks the server:

- a server the person picked in the app (**Use your own server** on the sign-in screen) comes first;
- otherwise a `production` or `preview` build follows its update channel;
- otherwise (a development build, which has no store channel) the `EXPO_PUBLIC_*` values, then the Crew Cubed defaults.

## Build profiles

`eas.json` defines the EAS builds:

| Profile | What it builds |
| --- | --- |
| `development` | a development client: iOS simulator, Android APK installed beside the store app as `com.crewcubed.app.dev`, channel `development` |
| `preview` | internal install: Android APK, iOS device build, channel `preview` |
| `preview-simulator` | the preview channel as an iOS simulator build |
| `production` | a store build on the `production` channel (App Store / Play, TestFlight) |

## Open source and Rerun Cloud

Like the web app, what the hosted product runs differently is imported from `@rerun/cloud-mobile/<module>`.
Without the private `cloud/` folder it resolves to `src/cloud-oss/` (`paths` in `tsconfig.json`,
`jest.resolver.js` for the tests). This fork's EAS project comes only from `EXPO_OWNER` and
`EAS_PROJECT_ID`. A `preview` or `production` build fails closed if those hub variables are missing;
`app.config.ts` fills the Crew Cubed hub when they are unset. See `CREW_CUBED_SETUP.md`.

## Scripts

Run from `apps/mobile`, or from the root with `pnpm --filter rerun-mobile <script>`:

| Script | What it does |
| --- | --- |
| `start` | `expo start` (Metro alone) |
| `ios` | `expo run:ios` |
| `test` | Jest, every test run once as iOS and once as Android |
| `lint` | `expo lint` |
| `ts-check` | `tsc --noEmit` |

End-to-end flows (Maestro) live in `.maestro/`, with their own README.

## Measuring smoothness

- `src/perf/chat-renders.test.tsx` opens a conversation of 200 messages and counts what typing,
  scrolling and a streamed reply redraw. Its budgets fail a change that makes the chat redraw more.
- `EXPO_PUBLIC_PERF=1 pnpm dev:mobile` prints in Metro's log how long a conversation took to open from
  the Home, on the copy kept on the phone and then on the hub's, and every second that missed frames
  on the JavaScript or the UI thread. A counter in the corner shows the same frames on screen.
- `EXPO_PUBLIC_START_ROUTE=/settings` opens a development build on that route, for a remote simulator
  to reach a screen without a tap.

## No lab ships

Expo Router bundles every file of `src/app/`, and a store build opens any of them from a link. A new
design may be tried in a thin lab screen on its branch, deleted once the design is validated:
`src/lib/no-lab-routes.test.ts` fails on any `lab*` screen or `(lab)` group under `src/app/`, so a
lab cannot merge.

## Rules

`AGENTS.md` in this folder: the app is on Expo SDK 58, read the versioned Expo docs before writing
code. The strings go through `@rerun/i18n` (`src/i18n/`), and the languages the system settings offer
are `APP_LANGUAGES` in `app.config.ts`. Arabic and Hebrew lay the app out right to left: when the
language changes direction, `I18nProvider` sets `I18nManager` and restarts the app once.

# Crew Cubed mobile setup

The app in `apps/mobile` is Crew Cubed, based on Rerun (AGPL-3.0). The name **Rerun**, the Rerun logo
and the Rerun characters stay trademarks of Rerun (`TRADEMARK.md`). This app ships its own name, icon
and server. License notices in the repository stay as they are.

Out of the box it talks to `https://app.crewcubed.com`. Override any of these with an environment
variable of the same name (shell, `apps/mobile/.env`, or an EAS environment). An EAS environment
variable wins over the copy in `eas.json`.

| Variable | Default |
| --- | --- |
| `EXPO_PUBLIC_API_URL` | `https://app.crewcubed.com` |
| `EXPO_PUBLIC_SUPABASE_URL` | `https://sucqmcejnrnvcdnrwhld.supabase.co` |
| `EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY` | `sb_publishable_v6_4LRmLNE_X04HN3Z_kww_xk7vPpCL` |
| `EXPO_PUBLIC_PASSKEY_DOMAINS` | `app.crewcubed.com` |
| `EXPO_OWNER` | unset. Your Expo account |
| `EAS_PROJECT_ID` | unset. The Expo project UUID |
| `EXPO_PUBLIC_ASC_APP_ID` | unset. The App Store Connect app id, numeric |
| `EXPO_PUBLIC_GOOGLE_IOS_CLIENT_ID` | unset. iOS OAuth client (`….apps.googleusercontent.com`) |
| `EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID` | unset. Web OAuth client, also what Android asks for |
| `GOOGLE_SERVICES_JSON` | unset. Path to the Android Firebase file on the EAS builder |
| `EXPO_PUBLIC_CRISP_WEBSITE_ID` | unset. Support opens the hub until this is set |

Display name `Crew Cubed`, slug `crew-cubed`, URL scheme `crewcubed`, iOS bundle id and Android
package `com.crewcubed.app`.

`eas.json` profiles:

| Profile | Channel | What you get |
| --- | --- | --- |
| `development` | `development` | Dev client. iOS simulator. Android APK as `com.crewcubed.app.dev` |
| `preview` | `preview` | Internal distribution. Android APK you can install directly. iOS device build |
| `preview-simulator` | `preview` | Same as preview, iOS simulator build |
| `production` | `production` | Store build. Android App Bundle. iOS for TestFlight / App Store |

There is no committed EAS project id and no App Store Connect app id. Submit to Apple with
`--asc-app-id` once the app exists in App Store Connect.

## 1. Link the Expo account

From a machine with Node 20+ and the repo:

```bash
npm install -g eas-cli
cd apps/mobile
eas login
eas init
```

`eas init` creates the Expo project and prints its id. Do not commit that id. Put it, and the Expo
account name, on each EAS environment the profiles use (`development`, `preview`, `production`):

```bash
eas env:create --name EXPO_OWNER --value <expo-account> --environment production --visibility plaintext
eas env:create --name EAS_PROJECT_ID --value <project-uuid> --environment production --visibility plaintext
eas env:create --name EXPO_OWNER --value <expo-account> --environment preview --visibility plaintext
eas env:create --name EAS_PROJECT_ID --value <project-uuid> --environment preview --visibility plaintext
eas env:create --name EXPO_OWNER --value <expo-account> --environment development --visibility plaintext
eas env:create --name EAS_PROJECT_ID --value <project-uuid> --environment development --visibility plaintext
```

For a build from this machine without the dashboard, export the same two variables in the shell
before `eas build`. If `eas init` wrote `extra.eas.projectId` into `app.json`, delete that block.
`app.config.ts` reads `EAS_PROJECT_ID` and sets the updates URL `https://u.expo.dev/<id>` only then.

Confirm the resolved public config:

```bash
npx expo config --type public
```

`name` is Crew Cubed, `slug` is `crew-cubed`, `scheme` is `crewcubed`, `ios.bundleIdentifier` and
`android.package` are `com.crewcubed.app`, and `extra.eas.projectId` appears only when
`EAS_PROJECT_ID` is set.

### Start the build number at the hub's minimum

Do this before the first build. The hub publishes a minimum build number, and a build below it opens
on the "update required" screen and nothing else (`src/components/update/useUpdateRequired.ts`).
Development builds skip the check. Read the current minimum:

```bash
curl -s https://app.crewcubed.com/api/v1/client
```

`eas.json` keeps build numbers on EAS (`appVersionSource: "remote"`), and a new Expo project starts
at 1. Set both platforms to `minBuild` or higher:

```bash
eas build:version:set -p android
eas build:version:set -p ios
```

Each command asks for the number. The `preview` profile builds with that number as it is, and
`production` adds one per build. The hub raises `minBuild` now and then. If an installed build starts
showing the update screen, read the minimum again, set a higher number and build again.

## 2. Apple and Google, once

- Apple Developer: register the bundle id `com.crewcubed.app`. Create the app in App Store Connect
  and note the numeric Apple ID (`EXPO_PUBLIC_ASC_APP_ID` / `--asc-app-id`).
- Google, if Sign in with Google should work: OAuth clients for iOS (`com.crewcubed.app`) and a web
  client. Set `EXPO_PUBLIC_GOOGLE_IOS_CLIENT_ID` and `EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID`. Android also
  needs an Android OAuth client whose package is `com.crewcubed.app` and whose certificate is the
  EAS upload key. Put `google-services.json` on the EAS environment as a file variable named
  `GOOGLE_SERVICES_JSON`. The file must list `com.crewcubed.app` or the build leaves push off.
- The hub must list `crewcubed://auth/callback` as an allowed redirect for Apple and Supabase, and
  serve `apple-app-site-association` / `assetlinks.json` for `app.crewcubed.com` if passkeys are on.

## 3. Android preview APK

Direct install while the Play Console organization is pending. No store listing required.

```bash
cd apps/mobile
eas build -p android --profile preview
```

When the build finishes, EAS prints a URL. Download the `.apk` and install it on the phone
(allow installs from the browser, or `adb install path/to/app.apk`).

Later, ship a JS update to those installs without a new binary:

```bash
eas update --channel preview --environment preview --message "what changed"
```

The binary and the update must share a runtime version. This app uses the fingerprint policy, so a
native change needs a new build.

## 4. iOS internal, simulator, and TestFlight

Internal device build (install link from EAS, ad hoc):

```bash
eas build -p ios --profile preview
```

Simulator build, for a Mac without a device:

```bash
eas build -p ios --profile preview-simulator
```

TestFlight uses the production store build, then submit. Create the App Store Connect app first
(`com.crewcubed.app`) and pass its numeric id:

```bash
eas build -p ios --profile production
eas submit -p ios --profile production --latest --asc-app-id <APP_STORE_CONNECT_APP_ID>
```

`eas submit` asks for an Apple ID the first time and stores the credentials on EAS. In App Store
Connect, the build shows under TestFlight after processing. Add internal testers there.

A production JS update, after the binary is on TestFlight:

```bash
eas update --channel production --environment production --message "what changed"
```

## 5. Play Store, when the organization exists

```bash
eas build -p android --profile production
eas submit -p android --profile production --latest
```

The production profile builds an Android App Bundle. `eas.json` submits it to the internal track as
a draft. A Google service account key with Play Console access has to be configured in EAS
(`eas credentials`) before submit succeeds.

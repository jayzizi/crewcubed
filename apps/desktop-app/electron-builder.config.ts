import type { Configuration } from 'electron-builder'
import './crew-cubed-build-env.apply' // [CREW-CUBED] Crew Cubed's build variables, before build-config reads them
import { buildSettings } from './build-config'
import { channelSchemes, GITHUB_RELEASE, UPDATE_FEED } from './src/shared/crew-cubed-brand'

// Packaging of Crew Cubed, one app per `RERUN_DESKTOP_CHANNEL`, each with its own id, name, icon,
// URL scheme and data folder:
//
//   RERUN_DESKTOP_CHANNEL=stable pnpm package
//
// Updates publish to GitHub Releases on jayzizi/crewcubed. `RERUN_DESKTOP_UPDATE_URL` replaces that feed.
// Nothing here points at downloads.rerun.build, so a Crew Cubed install cannot replace itself with Rerun.
//
// Signing and notarization switch on with their credentials, as in the release workflow:
//   macOS     CSC_LINK + CSC_KEY_PASSWORD (Developer ID Application), APPLE_API_KEY + APPLE_API_KEY_ID
//             + APPLE_API_ISSUER (App Store Connect key) for the notarization
//   Windows   AZURE_TENANT_ID, AZURE_CLIENT_ID, AZURE_CLIENT_SECRET + RERUN_AZURE_SIGNING_* (Artifact Signing)
// Without them the build is signed ad hoc on macOS and unsigned on Windows.

export function desktopPublish(env: NodeJS.ProcessEnv = process.env): NonNullable<Configuration['publish']> {
    const override = env.RERUN_DESKTOP_UPDATE_URL?.trim()
    // Crew Cubed's own feed (crew-cubed-build-env.ts fills it in) is its GitHub releases.
    if (override && override !== UPDATE_FEED) return [{ provider: 'generic', url: override }]
    return [{ provider: 'github', owner: GITHUB_RELEASE.owner, repo: GITHUB_RELEASE.repo }]
}

// RERUN_DESKTOP_E2E=1 keeps the inspector fuse on: Playwright cannot drive the app without it. Such a
// build is for tests only and is never published.

const settings = buildSettings()
const channel = settings.channel
const e2e = process.env.RERUN_DESKTOP_E2E === '1'

const identity = settings.identity
const icon = `${identity.iconDir}/icon.png`
// Without a Developer ID (CI, a build from the sources) the app is signed ad hoc: Apple Silicon refuses
// to run a binary whose signature the fuses broke, and an ad hoc one runs on the machine that built it.
const developerId = Boolean(process.env.CSC_LINK || process.env.CSC_NAME)
const notarize = Boolean(process.env.APPLE_API_KEY && process.env.APPLE_API_KEY_ID && process.env.APPLE_API_ISSUER)
const azureSigning = process.env.RERUN_AZURE_SIGNING_ENDPOINT
    ? {
          publisherName: process.env.RERUN_AZURE_SIGNING_PUBLISHER ?? 'Crew Cubed',
          endpoint: process.env.RERUN_AZURE_SIGNING_ENDPOINT,
          certificateProfileName: process.env.RERUN_AZURE_SIGNING_PROFILE ?? '',
          codeSigningAccountName: process.env.RERUN_AZURE_SIGNING_ACCOUNT ?? '',
      }
    : undefined

const config: Configuration = {
    appId: identity.appId,
    productName: identity.productName,
    copyright: 'Copyright © Crew Cubed. AGPL-3.0. Based on Rerun.',
    directories: { output: `release/${channel}`, buildResources: 'resources' },
    // `resources` is the buildResources folder, never packed on its own: the main process loads the
    // tray icons from `app.asar/resources/tray` (a `?asset` import of electron-vite's public folder).
    files: ['out/**/*', 'resources/tray/*.png', 'package.json'],
    // package.json stays Rerun's: the installers' name, author and site come from here.
    extraMetadata: { productName: identity.productName, name: identity.executableName, description: `${identity.productName} for macOS, Windows and Linux`, author: { name: 'Crew Cubed' }, homepage: 'https://crewcubed.com', desktopName: 'crew-cubed' },
    asar: true,
    // Only the updater is a runtime dependency; everything else is bundled by electron-vite.
    npmRebuild: false,
    protocols: [{ name: identity.productName, schemes: channelSchemes(channel) }],
    publish: settings.updateFeed ? desktopPublish() : null,
    electronFuses: {
        runAsNode: false,
        enableCookieEncryption: true,
        enableNodeOptionsEnvironmentVariable: false,
        enableNodeCliInspectArguments: e2e,
        enableEmbeddedAsarIntegrityValidation: true,
        onlyLoadAppFromAsar: true,
        grantFileProtocolExtraPrivileges: false,
    },
    mac: {
        target: [
            // One build per chip rather than a universal one, which carries Chromium twice (~490 MB
            // installed). The updater picks the zip whose name says arm64 on Apple Silicon.
            { target: 'dmg', arch: ['arm64', 'x64'] },
            // The zip is what the updater downloads; without it no latest-mac.yml is written.
            { target: 'zip', arch: ['arm64', 'x64'] },
        ],
        icon: `${identity.iconDir}/icon.icns`,
        // The updater zip gets a name without a space: GitHub stores "Crew Cubed-…" as "Crew.Cubed-…" while
        // latest-mac.yml says "Crew-Cubed-…", so the update download would not be found.
        artifactName: `${identity.executableName}-\${version}-mac-\${arch}.\${ext}`,
        category: 'public.app-category.productivity',
        minimumSystemVersion: '13.0',
        // The hardened runtime is what notarization asks for. An ad hoc build leaves it off: under it, each
        // framework would have to carry the same Team ID as the app, which an ad hoc signature has not.
        hardenedRuntime: developerId,
        entitlements: 'resources/entitlements.mac.plist',
        entitlementsInherit: 'resources/entitlements.mac.plist',
        notarize,
        ...(developerId ? {} : { identity: '-' }),
        // The helper of screen control, out of the asar: it is a program the app starts, signed with it.
        extraResources: [{ from: 'native/mac/build/crew-cubed-screen-helper', to: 'crew-cubed-screen-helper' }],
        extendInfo: {
            NSMicrophoneUsageDescription: 'Crew Cubed uses the microphone for voice notes and push to talk.',
            NSScreenCaptureUsageDescription: 'Crew Cubed shows a coworker the one window you let it use, when you allow it.',
            // The window takes the system's appearance before the page loads.
            NSRequiresAquaSystemAppearance: false,
        },
    },
    dmg: {
        title: '${productName}',
        // null keeps macOS's own disk icon on the mounted volume; left unset, it takes the app icon.
        icon: null,
        artifactName: `${identity.executableName}-\${version}-mac-\${arch}.\${ext}`,
        writeUpdateInfo: false,
        // resources/background.png and its @2x are drawn around these two slots, in points (the window
        // is 660x400, the size of the 1x image). Change them together with the dmg-background lab.
        iconSize: 128,
        contents: [
            { x: 180, y: 200, type: 'file' },
            { x: 480, y: 200, type: 'link', path: '/Applications' },
        ],
    },
    win: {
        target: [{ target: 'nsis', arch: ['x64', 'arm64'] }],
        icon: `${identity.iconDir}/icon.ico`,
        // The helper of screen control, one per chip, out of the asar. Copied from its folder: electron-builder
        // only signs an extra resource it copies out of a directory, a `from` naming the file alone ships it
        // unsigned (0.10.0, 04/12/2026: the signature check of the release refused it).
        extraResources: [{ from: 'native/win/build/${arch}', to: '.', filter: ['crew-cubed-screen-helper.exe'] }],
        ...(azureSigning ? { azureSignOptions: azureSigning } : {}),
    },
    nsis: {
        oneClick: true,
        perMachine: false,
        // One installer per architecture: the combined one carries the app twice.
        buildUniversalInstaller: false,
        artifactName: `${identity.executableName}-\${version}-win-\${arch}.\${ext}`,
    },
    linux: {
        target: ['AppImage', 'deb', 'rpm'],
        icon,
        category: 'Office',
        executableName: identity.executableName,
        artifactName: `${identity.executableName}-\${version}-linux-\${arch}.\${ext}`,
        // deb and rpm require a maintainer. The site is the public contact; there is no separate mailbox.
        maintainer: 'Crew Cubed <https://crewcubed.com>',
        syncDesktopName: true,
        desktop: { entry: { StartupWMClass: identity.productName } },
    },
}

export default config

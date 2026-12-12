import { desktopShellScheme, type DesktopShellChannel } from '@rerun/contracts'

// Who an app is, shared by the shell and its packaging: the id is also Windows' AppUserModelID,
// which notifications and the taskbar group by. `iconDir` holds its icon.png, from apps/desktop-app.
export type DesktopIdentity = { appId: string; productName: string; executableName: string; iconDir: string }

export const BRAND_NAME = 'Crew Cubed'
export const MARKETING_URL = 'https://crewcubed.com'
export const DEFAULT_SERVER_URL = 'https://app.crewcubed.com'
export const RELEASES_URL = 'https://github.com/jayzizi/crewcubed/releases'

// electron-updater and electron-builder publish here. A build must not fall back to downloads.rerun.build.
export const GITHUB_RELEASE = { owner: 'jayzizi', repo: 'crewcubed' } as const

// The update feed of Crew Cubed's own apps (build-config.ts `updateFeedOf`): the newest GitHub release.
export const UPDATE_FEED = `https://github.com/${GITHUB_RELEASE.owner}/${GITHUB_RELEASE.repo}/releases/latest/download`

export const CHANNEL_IDENTITIES: Record<DesktopShellChannel, DesktopIdentity> = {
    stable: { appId: 'com.crewcubed.desktop', productName: 'Crew Cubed', executableName: 'crew-cubed', iconDir: 'resources/icons/stable' },
    staging: { appId: 'com.crewcubed.desktop.staging', productName: 'Crew Cubed Staging', executableName: 'crew-cubed-staging', iconDir: 'resources/icons/staging' },
    dev: { appId: 'com.crewcubed.desktop.dev', productName: 'Crew Cubed Dev', executableName: 'crew-cubed-dev', iconDir: 'resources/icons/dev' },
}

const CHANNEL_SCHEMES: Record<DesktopShellChannel, string> = { stable: 'crew-cubed', staging: 'crew-cubed-staging', dev: 'crew-cubed-dev' }

// The Crew Cubed scheme is the one the app advertises. The hub at app.crewcubed.com still hands the
// browser back through `desktopShellScheme` (`rerun-desktop` and its channel variants), so the app
// registers that scheme too: sign-in and "open in the app" links reach Crew Cubed.
export function channelSchemes(channel: DesktopShellChannel): string[] {
    const own = CHANNEL_SCHEMES[channel]
    const hub = desktopShellScheme(channel)
    return own === hub ? [own] : [own, hub]
}

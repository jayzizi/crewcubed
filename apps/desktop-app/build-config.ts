import { isDesktopShellChannel, type DesktopShellChannel } from '@rerun/contracts'
import { DEFAULT_SERVER_URL } from './src/shared/channels'

// What a build bakes in, read from the environment of `electron-vite build`:
//
//   RERUN_DESKTOP_CHANNEL       stable | staging | dev (dev under `electron-vite dev`, stable otherwise)
//   RERUN_DESKTOP_DEFAULT_URL   the server the app opens on. Unset, a stable or staging build opens
//                               https://app.crewcubed.com. A development build opens the local hub.
export type BuildSettings = { channel: DesktopShellChannel; defaultServerUrl: string }

export function buildSettings(env: NodeJS.ProcessEnv = process.env): BuildSettings {
    const development = env.NODE_ENV_ELECTRON_VITE === 'development'
    const requested = env.RERUN_DESKTOP_CHANNEL
    if (requested && !isDesktopShellChannel(requested)) throw new Error(`RERUN_DESKTOP_CHANNEL must be stable, staging or dev, got "${requested}".`)
    const channel: DesktopShellChannel = isDesktopShellChannel(requested) ? requested : development ? 'dev' : 'stable'
    const localHub = `http://localhost:${env.CONDUCTOR_PORT ?? 3050}`
    const defaultServerUrl = env.RERUN_DESKTOP_DEFAULT_URL ?? (channel === 'dev' ? localHub : DEFAULT_SERVER_URL)
    return { channel, defaultServerUrl }
}

export function buildDefines(): Record<string, string> {
    const settings = buildSettings()
    return {
        __RERUN_CHANNEL__: JSON.stringify(settings.channel),
        __RERUN_DEFAULT_SERVER_URL__: JSON.stringify(settings.defaultServerUrl),
    }
}

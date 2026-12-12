// [CREW-CUBED] Makes every build Crew Cubed's through the build variables Rerun reads (build-config.ts):
// RERUN_DESKTOP_PRODUCT_NAME, _APP_ID, _EXECUTABLE, _ICONS, _DEFAULT_URL and _UPDATE_URL. A variable the
// caller already set wins. electron.vite.config.ts and electron-builder.config.ts import
// crew-cubed-build-env.apply.ts, so `pnpm dev`, CI, the release and the hourly follow job all build
// Crew Cubed without setting anything.
import { isDesktopShellChannel, type DesktopShellChannel } from '@rerun/contracts'
import { CREW_CUBED_IDENTITIES, DEFAULT_SERVER_URL, UPDATE_FEED } from './src/shared/crew-cubed-brand'

// Same choice of channel as Rerun's `buildSettings`.
function channelOf(env: NodeJS.ProcessEnv): DesktopShellChannel {
    const requested = env.RERUN_DESKTOP_CHANNEL
    if (isDesktopShellChannel(requested)) return requested
    return env.NODE_ENV_ELECTRON_VITE === 'development' ? 'dev' : 'stable'
}

const set = (value: string | undefined) => Boolean(value?.trim())

export function crewCubedBuildEnv(env: NodeJS.ProcessEnv): NodeJS.ProcessEnv {
    const channel = channelOf(env)
    const own = CREW_CUBED_IDENTITIES[channel]
    const given = { productName: env.RERUN_DESKTOP_PRODUCT_NAME, appId: env.RERUN_DESKTOP_APP_ID, executableName: env.RERUN_DESKTOP_EXECUTABLE, iconDir: env.RERUN_DESKTOP_ICONS }
    // An app named something else keeps no feed unless it names one: Crew Cubed's would install Crew Cubed over it.
    const anotherApp = (Object.keys(given) as (keyof typeof given)[]).some(key => set(given[key]) && given[key]!.trim() !== own[key])
    return {
        ...env,
        RERUN_DESKTOP_PRODUCT_NAME: set(env.RERUN_DESKTOP_PRODUCT_NAME) ? env.RERUN_DESKTOP_PRODUCT_NAME : own.productName,
        RERUN_DESKTOP_APP_ID: set(env.RERUN_DESKTOP_APP_ID) ? env.RERUN_DESKTOP_APP_ID : own.appId,
        RERUN_DESKTOP_EXECUTABLE: set(env.RERUN_DESKTOP_EXECUTABLE) ? env.RERUN_DESKTOP_EXECUTABLE : own.executableName,
        RERUN_DESKTOP_ICONS: set(env.RERUN_DESKTOP_ICONS) ? env.RERUN_DESKTOP_ICONS : own.iconDir,
        // A development build keeps Rerun's default: the local hub.
        ...(env.RERUN_DESKTOP_DEFAULT_URL === undefined && channel !== 'dev' ? { RERUN_DESKTOP_DEFAULT_URL: DEFAULT_SERVER_URL } : {}),
        ...(!set(env.RERUN_DESKTOP_UPDATE_URL) && !anotherApp ? { RERUN_DESKTOP_UPDATE_URL: UPDATE_FEED } : {}),
    }
}

import { app } from 'electron'
import { channelSchemes } from '../shared/crew-cubed-brand'
import {
    DESKTOP_SHELL_API_VERSION,
    desktopShellUserAgentToken,
    type DesktopShellCapability,
    type DesktopShellIdentity,
    type DesktopShellPlatform,
} from '@rerun/contracts'

export const CHANNEL = __RERUN_CHANNEL__

export const SCHEMES = channelSchemes(CHANNEL)

export const SCHEME = SCHEMES[0]

// Who the app is on the computer, as it was built (build-config.ts): Rerun's, or an organization's.
export const PRODUCT_NAME = __RERUN_PRODUCT_NAME__

export const APP_ID = __RERUN_APP_ID__

export const EXECUTABLE_NAME = __RERUN_EXECUTABLE__

// No 'server': Crew Cubed stays on its own hub, so the web app shows no "Connect to your server" link.
const BASE_CAPABILITIES: readonly DesktopShellCapability[] = ['window', 'find', 'links', 'downloads', 'auth', 'oauth', 'notifications', 'badge', 'settings', 'locale', 'quickAsk', 'quickAskShortcut', 'quickAskVoice', 'quickAskVoiceShortcut', 'remoteComputer', 'coworkerDock', 'coworkerDockArrange', 'coworkerDockNotes', 'coworkerDockChat', 'remoteScreen', 'browser', 'brand']

export function shellPlatform(): DesktopShellPlatform {
    if (process.platform === 'darwin') return 'mac'
    if (process.platform === 'win32') return 'win'
    return 'linux'
}

function shellIdentity(): DesktopShellIdentity {
    return { version: app.getVersion(), platform: shellPlatform(), channel: CHANNEL }
}

export function bootstrapPayload(extra: readonly DesktopShellCapability[]) {
    return { apiVersion: DESKTOP_SHELL_API_VERSION, ...shellIdentity(), productName: PRODUCT_NAME, capabilities: [...BASE_CAPABILITIES, ...extra] }
}

// Chrome's own User-Agent with the shell's token at the end. Electron's default also names the app
// and Electron: dropped, so sites the app opens in a child window (a sign-in popup, a captcha) see
// the Chrome they support, and the hub sees the token it renders the desktop chrome for. The token
// stays `RerunDesktop`: app.crewcubed.com matches that string before it paints the desktop frame.
export function shellUserAgent(defaultUserAgent: string): string {
    return `${chromeUserAgent(defaultUserAgent)} ${desktopShellUserAgentToken(shellIdentity())}`
}

// Rerun's own browser shows other sites: plain Chrome, without the token.
export function chromeUserAgent(defaultUserAgent: string): string {
    return (
        defaultUserAgent
            .replace(/ RerunDesktop\/\S+ \([^)]*\)/g, '')
            .replace(/ Electron\/\S+/, '')
            // Electron puts the app's own name and version between Gecko and Chrome.
            .replace(/\(KHTML, like Gecko\) (?:\S+\/\S+ )+Chrome\//, '(KHTML, like Gecko) Chrome/')
    )
}

// Developer tools are a menu item of the development and staging apps only.
export function devToolsAllowed(): boolean {
    return CHANNEL !== 'stable' || !app.isPackaged
}

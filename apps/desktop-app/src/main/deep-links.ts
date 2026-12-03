import { DESKTOP_AUTH_CALLBACK_HOST, DESKTOP_AUTH_CALLBACK_PATH, DESKTOP_OAUTH_RETURN_HOST, DESKTOP_OPEN_HOST, isDesktopOpenPath, type DesktopOAuthReturn } from '@rerun/contracts'
import { parseUrl } from './url-policy'

// A link to the app's URL scheme comes from anywhere (a web page, another app, a terminal): it is
// read as hostile. Only the shapes below are accepted, and what they carry is checked again by
// whoever uses it: a one-time code is spent against the verifier, a path stays a path of the server.
export type DeepLink = { kind: 'auth-callback'; code: string; state: string } | { kind: 'oauth-return'; result: DesktopOAuthReturn } | { kind: 'open'; path: string }

const TOKEN = /^[A-Za-z0-9_-]{16,128}$/

function schemeList(scheme: string | readonly string[]): readonly string[] {
    return typeof scheme === 'string' ? [scheme] : scheme
}

export function parseDeepLink(raw: string, scheme: string | readonly string[]): DeepLink | null {
    const url = parseUrl(raw)
    if (!url || !schemeList(scheme).some((item) => url.protocol === `${item}:`)) return null
    if (url.host === DESKTOP_AUTH_CALLBACK_HOST && url.pathname === DESKTOP_AUTH_CALLBACK_PATH) {
        const code = url.searchParams.get('code') ?? ''
        const state = url.searchParams.get('state') ?? ''
        if (!TOKEN.test(code) || !TOKEN.test(state)) return null
        return { kind: 'auth-callback', code, state }
    }
    if (url.host === DESKTOP_OAUTH_RETURN_HOST && url.pathname === '/callback') {
        const status = url.searchParams.get('status')
        const claim = url.searchParams.get('claim')
        if (status === 'success') {
            if (claim !== null && !TOKEN.test(claim)) return null
            return { kind: 'oauth-return', result: claim ? { status: 'success', claim } : { status: 'success' } }
        }
        if (status === 'error') return { kind: 'oauth-return', result: { status: 'error', message: (url.searchParams.get('message') ?? '').slice(0, 300) } }
    }
    if (url.host === DESKTOP_OPEN_HOST) {
        const path = url.searchParams.get('path') ?? ''
        return isDesktopOpenPath(path) ? { kind: 'open', path } : null
    }
    return null
}

// Windows and Linux hand a link over as a command line argument, among Chromium's own.
export function deepLinkInArgv(argv: readonly string[], scheme: string | readonly string[]): string | null {
    const schemes = schemeList(scheme)
    return argv.find((argument) => schemes.some((item) => argument.toLowerCase().startsWith(`${item}://`))) ?? null
}

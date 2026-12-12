import { LOCALES } from '@rerun/i18n'
import { BUNDLE_ID, BRAND_NAME, DEFAULT_API_URL, DEFAULT_PASSKEY_DOMAINS, DEFAULT_SUPABASE_PUBLISHABLE_KEY, DEFAULT_SUPABASE_URL, APP_SCHEME, APP_SLUG } from '@/config/brand'

declare const __dirname: string

type NodeFs = { readFileSync(path: string, encoding: 'utf8'): string }
// eslint-disable-next-line @typescript-eslint/no-require-imports
const { readFileSync } = require('node:fs') as NodeFs
// eslint-disable-next-line @typescript-eslint/no-require-imports
const { join } = require('node:path') as { join(...parts: string[]): string }

const root = join(__dirname, '..', '..')

describe('Crew Cubed defaults', () => {
    const appJson = JSON.parse(readFileSync(join(root, 'app.json'), 'utf8')).expo
    const eas = JSON.parse(readFileSync(join(root, 'eas.json'), 'utf8'))
    const appConfig = readFileSync(join(root, 'app.config.ts'), 'utf8')

    it('names the app in app.json the same way the runtime does', () => {
        expect(appJson.name).toBe(BRAND_NAME)
        expect(appJson.slug).toBe(APP_SLUG)
        expect(appJson.scheme).toBe(APP_SCHEME)
        expect(appJson.ios.bundleIdentifier).toBe(BUNDLE_ID)
        expect(appJson.android.package).toBe(BUNDLE_ID)
        expect(appJson.android.adaptiveIcon.backgroundColor).toBe('#000000')
        expect(appJson.web.favicon).toBe('./assets/images/favicon.png')
    })

    it('points every EAS profile at the Crew Cubed hub unless an environment overrides it', () => {
        expect(eas.build.base.env).toEqual({
            EXPO_PUBLIC_API_URL: DEFAULT_API_URL,
            EXPO_PUBLIC_SUPABASE_URL: DEFAULT_SUPABASE_URL,
            EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY: DEFAULT_SUPABASE_PUBLISHABLE_KEY,
            EXPO_PUBLIC_PASSKEY_DOMAINS: DEFAULT_PASSKEY_DOMAINS,
        })
        expect(eas.build.preview.channel).toBe('preview')
        expect(eas.build.preview.android.buildType).toBe('apk')
        expect(eas.build.production.channel).toBe('production')
        expect(JSON.stringify(eas)).not.toContain('ascAppId')
        expect(JSON.stringify(eas)).not.toContain('EXPO_OWNER')
        expect(JSON.stringify(eas)).not.toContain('EAS_PROJECT_ID')
    })

    it('repeats the same hub defaults in app.config.ts, which Expo cannot import from TypeScript', () => {
        for (const value of [BRAND_NAME, APP_SLUG, APP_SCHEME, BUNDLE_ID, DEFAULT_API_URL, DEFAULT_SUPABASE_URL, DEFAULT_SUPABASE_PUBLISHABLE_KEY, DEFAULT_PASSKEY_DOMAINS]) {
            expect(appConfig).toContain(value)
        }
    })

    it('names Crew Cubed in every iPhone permission prompt', () => {
        const { readdirSync } = require('node:fs') as { readdirSync(path: string): string[] }
        for (const file of readdirSync(join(root, 'crew-cubed', 'locales'))) {
            expect([file, readFileSync(join(root, 'crew-cubed', 'locales', file), 'utf8')]).toEqual([file, expect.not.stringContaining('Rerun')])
        }
    })
})

describe('Crew Cubed text in the app', () => {
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    const { messagesFor } = require('@/i18n/messages') as typeof import('@/i18n/messages')

    const shownText = (value: unknown): string[] => {
        if (typeof value === 'string') return [value]
        if (value !== null && typeof value === 'object') return Object.values(value).flatMap(shownText)
        return []
    }

    it('never sends people to rerun.build or names Rerun, in any language', () => {
        for (const locale of LOCALES) {
            const leftovers = shownText(messagesFor(locale)).filter(text => /rerun\.build|Rerun/.test(text))
            expect([locale, leftovers]).toEqual([locale, []])
        }
        expect(messagesFor('en').mobileCoworker.create.pausedMessage).toContain('crewcubed.com')
    })
})

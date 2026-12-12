import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import sharp from 'sharp'
import { describe, expect, it } from 'vitest'
import { buildDefines, buildSettings } from '../build-config'
import { crewCubedBuildEnv } from '../crew-cubed-build-env'
import { desktopPublish } from '../electron-builder.config'
import { BRAND_NAME, CREW_CUBED_IDENTITIES, channelSchemes, DEFAULT_SERVER_URL, GITHUB_RELEASE, UPDATE_FEED } from '../src/shared/crew-cubed-brand'
import { parseDeepLink } from '../src/main/deep-links'

const ICONS = join(import.meta.dirname, '../resources/crew-cubed/icons/stable')

// What Rerun's own build-config.ts makes of a build, once crew-cubed-build-env.ts filled in the variables.
const built = (env: NodeJS.ProcessEnv) => buildSettings(crewCubedBuildEnv(env))

describe('Crew Cubed build defaults, through Rerun\'s build variables', () => {
    it('is one of Crew Cubed\'s three apps, by its channel', () => {
        expect(built({}).identity).toEqual(CREW_CUBED_IDENTITIES.stable)
        expect(built({ RERUN_DESKTOP_CHANNEL: 'staging' }).identity).toEqual(CREW_CUBED_IDENTITIES.staging)
        expect(built({ NODE_ENV_ELECTRON_VITE: 'development' }).identity).toEqual(CREW_CUBED_IDENTITIES.dev)
        expect(CREW_CUBED_IDENTITIES.stable).toEqual({ appId: 'com.crewcubed.desktop', productName: BRAND_NAME, executableName: 'crew-cubed', iconDir: 'resources/crew-cubed/icons/stable' })
    })

    it('opens app.crewcubed.com unless a build names another server', () => {
        expect(built({}).defaultServerUrl).toBe(DEFAULT_SERVER_URL)
        expect(built({ RERUN_DESKTOP_CHANNEL: 'staging' }).defaultServerUrl).toBe(DEFAULT_SERVER_URL)
        expect(built({ RERUN_DESKTOP_DEFAULT_URL: 'https://example.com' }).defaultServerUrl).toBe('https://example.com')
        expect(built({ NODE_ENV_ELECTRON_VITE: 'development' }).defaultServerUrl).toBe('http://localhost:3050')
    })

    it('updates from its GitHub releases, never from downloads.rerun.build', () => {
        for (const channel of ['stable', 'staging', 'dev']) expect(built({ RERUN_DESKTOP_CHANNEL: channel }).updateFeed).toBe(UPDATE_FEED)
        expect(built({ RERUN_DESKTOP_UPDATE_URL: 'https://updates.example.com/desktop' }).updateFeed).toBe('https://updates.example.com/desktop')
    })

    it('gives an app under another name no feed of ours', () => {
        expect(built({ RERUN_DESKTOP_PRODUCT_NAME: 'Nordlys', RERUN_DESKTOP_APP_ID: 'no.nordlys.desktop' }).updateFeed).toBeNull()
        expect(built({ RERUN_DESKTOP_PRODUCT_NAME: 'Crew Cubed' }).updateFeed).toBe(UPDATE_FEED)
    })

    it('bakes the Crew Cubed name into the bundles', () => {
        const saved = { ...process.env }
        try {
            for (const key of Object.keys(process.env)) if (key.startsWith('RERUN_DESKTOP_')) delete process.env[key]
            Object.assign(process.env, crewCubedBuildEnv(process.env))
            expect(buildDefines().__RERUN_PRODUCT_NAME__).toBe('"Crew Cubed"')
            expect(buildDefines().__RERUN_UPDATES__).toBe('true')
        } finally {
            for (const key of Object.keys(process.env)) if (!(key in saved)) delete process.env[key]
            Object.assign(process.env, saved)
        }
    })

    it('publishes updates to GitHub Releases and never to downloads.rerun.build', () => {
        expect(GITHUB_RELEASE).toEqual({ owner: 'jayzizi', repo: 'crewcubed' })
        expect(desktopPublish({})).toEqual([{ provider: 'github', owner: 'jayzizi', repo: 'crewcubed' }])
        expect(desktopPublish({ RERUN_DESKTOP_UPDATE_URL: UPDATE_FEED })).toEqual([{ provider: 'github', owner: 'jayzizi', repo: 'crewcubed' }])
        expect(desktopPublish({ RERUN_DESKTOP_UPDATE_URL: 'https://updates.example.com/desktop' })).toEqual([{ provider: 'generic', url: 'https://updates.example.com/desktop' }])
        expect(JSON.stringify(desktopPublish({ RERUN_DESKTOP_UPDATE_URL: '  ' }))).not.toContain('rerun.build')
    })

    it('keeps the hub scheme as a second registration', () => {
        expect(channelSchemes('stable')).toEqual(['crew-cubed', 'rerun-desktop'])
        const code = 'a'.repeat(43)
        const state = 'b'.repeat(32)
        const link = `rerun-desktop://auth/callback?code=${code}&state=${state}`
        expect(parseDeepLink(link, channelSchemes('stable'))).toEqual({ kind: 'auth-callback', code, state })
        expect(parseDeepLink(`crew-cubed://auth/callback?code=${code}&state=${state}`, channelSchemes('stable'))?.kind).toBe('auth-callback')
    })
})

describe('the master icon', () => {
    it('is a full-bleed opaque black 1024 square', async () => {
        const image = sharp(join(ICONS, 'icon.png'))
        const meta = await image.metadata()
        expect(meta.width).toBe(1024)
        expect(meta.height).toBe(1024)
        expect(meta.hasAlpha).toBe(false)
        const { data, info } = await image.raw().toBuffer({ resolveWithObject: true })
        const corner = (x: number, y: number) => [data[(y * info.width + x) * info.channels], data[(y * info.width + x) * info.channels + 1], data[(y * info.width + x) * info.channels + 2]]
        expect(corner(0, 0)).toEqual([0, 0, 0])
        expect(corner(1023, 0)).toEqual([0, 0, 0])
        expect(corner(0, 1023)).toEqual([0, 0, 0])
        expect(corner(1023, 1023)).toEqual([0, 0, 0])
        expect(readFileSync(join(ICONS, 'icon.icns')).subarray(0, 4).toString()).toBe('icns')
        const ico = readFileSync(join(ICONS, 'icon.ico'))
        expect(ico.readUInt16LE(2)).toBe(1)
    })
})

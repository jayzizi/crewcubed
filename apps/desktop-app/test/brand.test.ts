import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import sharp from 'sharp'
import { describe, expect, it } from 'vitest'
import { buildSettings } from '../build-config'
import { desktopPublish } from '../electron-builder.config'
import { BRAND_NAME, CHANNEL_IDENTITIES, channelSchemes, DEFAULT_SERVER_URL, GITHUB_RELEASE } from '../src/shared/channels'
import { parseDeepLink } from '../src/main/deep-links'

const ICONS = join(import.meta.dirname, '../resources/icons/stable')

describe('Crew Cubed build defaults', () => {
    it('opens app.crewcubed.com unless a build names another server', () => {
        expect(buildSettings({}).defaultServerUrl).toBe(DEFAULT_SERVER_URL)
        expect(buildSettings({ RERUN_DESKTOP_DEFAULT_URL: 'https://example.com' }).defaultServerUrl).toBe('https://example.com')
        expect(buildSettings({ NODE_ENV_ELECTRON_VITE: 'development' }).defaultServerUrl).toBe('http://localhost:3050')
    })

    it('publishes updates to GitHub Releases and never to downloads.rerun.build', () => {
        expect(GITHUB_RELEASE).toEqual({ owner: 'jayzizi', repo: 'crewcubed' })
        expect(desktopPublish({})).toEqual([{ provider: 'github', owner: 'jayzizi', repo: 'crewcubed' }])
        expect(desktopPublish({ RERUN_DESKTOP_UPDATE_URL: 'https://updates.example.com/desktop' })).toEqual([{ provider: 'generic', url: 'https://updates.example.com/desktop' }])
        expect(JSON.stringify(desktopPublish({}))).not.toContain('rerun.build')
        expect(JSON.stringify(desktopPublish({ RERUN_DESKTOP_UPDATE_URL: '  ' }))).not.toContain('rerun.build')
    })

    it('names the stable app Crew Cubed and keeps the hub scheme as a second registration', () => {
        expect(CHANNEL_IDENTITIES.stable).toEqual({ appId: 'com.crewcubed.desktop', productName: BRAND_NAME, executableName: 'crew-cubed', iconDir: 'resources/icons/stable' })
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

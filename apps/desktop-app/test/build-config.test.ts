import { describe, expect, it } from 'vitest'
import { buildDefines, buildSettings, desktopIdentity, updateFeedOf } from '../build-config'
import { CHANNEL_IDENTITIES } from '../src/shared/channels'

describe('who a build is', () => {
    it('is one of Crew Cubed’s three apps, by its channel, when nothing names another', () => {
        expect(desktopIdentity('stable', {})).toEqual(CHANNEL_IDENTITIES.stable)
        expect(desktopIdentity('staging', {})).toEqual({ appId: 'com.crewcubed.desktop.staging', productName: 'Crew Cubed Staging', executableName: 'crew-cubed-staging', iconDir: 'resources/icons/staging' })
    })

    it('is an organization’s own app when its build names it, piece by piece', () => {
        const env = { RERUN_DESKTOP_PRODUCT_NAME: 'Nordlys', RERUN_DESKTOP_APP_ID: 'no.nordlys.desktop', RERUN_DESKTOP_EXECUTABLE: 'nordlys', RERUN_DESKTOP_ICONS: 'brands/nordlys' }
        expect(desktopIdentity('stable', env)).toEqual({ appId: 'no.nordlys.desktop', productName: 'Nordlys', executableName: 'nordlys', iconDir: 'brands/nordlys' })
        expect(desktopIdentity('stable', { RERUN_DESKTOP_PRODUCT_NAME: 'Nordlys' })).toEqual({ ...CHANNEL_IDENTITIES.stable, productName: 'Nordlys' })
    })

    it('keeps the channel’s for a name left blank', () => {
        expect(desktopIdentity('stable', { RERUN_DESKTOP_PRODUCT_NAME: '  ' }).productName).toBe('Crew Cubed')
    })

    it('bakes the name into the app', () => {
        const previous = { ...process.env }
        try {
            process.env.RERUN_DESKTOP_CHANNEL = 'stable'
            process.env.RERUN_DESKTOP_PRODUCT_NAME = 'Nordlys'
            delete process.env.RERUN_DESKTOP_UPDATE_URL
            expect(buildSettings().identity.productName).toBe('Nordlys')
            expect(buildDefines().__RERUN_PRODUCT_NAME__).toBe('"Nordlys"')
            expect(buildDefines().__RERUN_UPDATES__).toBe('false')
        } finally {
            process.env = previous
        }
    })

    it('updates from Crew Cubed’s GitHub releases only when it is Crew Cubed’s app, or from the one its build names', () => {
        const nordlys = desktopIdentity('stable', { RERUN_DESKTOP_PRODUCT_NAME: 'Nordlys', RERUN_DESKTOP_APP_ID: 'no.nordlys.desktop' })
        expect(updateFeedOf('stable', CHANNEL_IDENTITIES.stable, {})).toBe('https://github.com/jayzizi/crewcubed/releases/latest/download')
        expect(updateFeedOf('stable', nordlys, {})).toBeNull()
        expect(updateFeedOf('stable', nordlys, { RERUN_DESKTOP_UPDATE_URL: 'https://downloads.nordlys.example/desktop' })).toBe('https://downloads.nordlys.example/desktop')
    })
})

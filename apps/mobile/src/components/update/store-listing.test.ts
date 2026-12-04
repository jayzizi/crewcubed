import { Linking } from 'react-native'

import { openStoreListing } from './store-listing'

const mockPlatform = { current: 'ios' as 'ios' | 'android' }
jest.mock('@/lib/client-platform', () => ({
    get clientPlatform() {
        return mockPlatform.current
    },
}))

describe('openStoreListing', () => {
    const openURL = jest.spyOn(Linking, 'openURL')

    beforeEach(() => {
        openURL.mockReset().mockResolvedValue(undefined)
        delete process.env.EXPO_PUBLIC_ASC_APP_ID
    })

    it('opens the App Store on iOS once the listing id is set', async () => {
        process.env.EXPO_PUBLIC_ASC_APP_ID = '1234567890'
        mockPlatform.current = 'ios'
        await openStoreListing()
        expect(openURL.mock.calls).toEqual([['https://apps.apple.com/app/id1234567890']])
    })

    it('does not open another product’s listing before an App Store Connect app exists', async () => {
        mockPlatform.current = 'ios'
        await openStoreListing()
        expect(openURL).not.toHaveBeenCalled()
    })

    it('opens the Play Store app on Android', async () => {
        mockPlatform.current = 'android'
        await openStoreListing()
        expect(openURL.mock.calls).toEqual([['market://details?id=com.crewcubed.app']])
    })

    it('falls back on the Play Store website when no app opens market links', async () => {
        mockPlatform.current = 'android'
        openURL.mockRejectedValueOnce(new Error('No Activity found to handle Intent'))
        await openStoreListing()
        expect(openURL.mock.calls).toEqual([['market://details?id=com.crewcubed.app'], ['https://play.google.com/store/apps/details?id=com.crewcubed.app']])
    })
})

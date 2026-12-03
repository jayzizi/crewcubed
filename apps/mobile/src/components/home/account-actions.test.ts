import * as WebBrowser from 'expo-web-browser'

import { contactSupport, initialsOf } from '@/components/home/account-actions'

jest.mock('expo-web-browser', () => ({ openBrowserAsync: jest.fn() }))

const openedUrl = () => new URL((WebBrowser.openBrowserAsync as jest.Mock).mock.calls.at(-1)[0])

describe('initialsOf', () => {
    it('takes the first letters of the first two words of the name', () => {
        expect(initialsOf({ id: 'u', email: null, name: 'ada lovelace byron', avatarUrl: null })).toBe('AL')
    })

    it('falls back on the email, and on nothing for an account born from a phone number', () => {
        expect(initialsOf({ id: 'u', email: 'grace@example.com', name: null, avatarUrl: null })).toBe('G')
        expect(initialsOf({ id: 'u', email: null, name: null, avatarUrl: null })).toBeNull()
    })
})

describe('contactSupport', () => {
    const original = process.env.EXPO_PUBLIC_CRISP_WEBSITE_ID

    afterEach(() => {
        if (original === undefined) delete process.env.EXPO_PUBLIC_CRISP_WEBSITE_ID
        else process.env.EXPO_PUBLIC_CRISP_WEBSITE_ID = original
    })

    it('opens the hub when this install has no support chat of its own', () => {
        delete process.env.EXPO_PUBLIC_CRISP_WEBSITE_ID
        contactSupport({ id: 'u', email: 'ada@example.com', name: null, avatarUrl: null, supportChatToken: '0b6c1f3e-5a2d-4c8e-9f17-3d2a6b8e4c51' })
        expect(openedUrl().origin).toBe('https://app.crewcubed.com')
    })

    it('opens the conversation of the account when a Crisp website is configured', () => {
        process.env.EXPO_PUBLIC_CRISP_WEBSITE_ID = 'crisp-website'
        contactSupport({ id: 'u', email: 'ada@example.com', name: null, avatarUrl: null, supportChatToken: '0b6c1f3e-5a2d-4c8e-9f17-3d2a6b8e4c51' })
        expect(openedUrl().searchParams.get('website_id')).toBe('crisp-website')
        expect(openedUrl().searchParams.get('token_id')).toBe('0b6c1f3e-5a2d-4c8e-9f17-3d2a6b8e4c51')
        expect(openedUrl().searchParams.get('user_email')).toBe('ada@example.com')
        expect(openedUrl().searchParams.has('session_merge')).toBe(false)
    })
})

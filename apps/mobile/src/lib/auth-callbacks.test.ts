import { isAuthCallback } from '@/lib/auth-callbacks'

describe('isAuthCallback', () => {
    it('recognises the OAuth redirects, with their query or fragment', () => {
        expect(isAuthCallback('crewcubed://auth/callback?code=abc')).toBe(true)
        expect(isAuthCallback('crewcubed://oauth/callback?status=success&claim=c1')).toBe(true)
        expect(isAuthCallback('/oauth/callback#x')).toBe(true)
    })

    it('leaves every other link to the router', () => {
        expect(isAuthCallback('crewcubed://chat/42')).toBe(false)
        expect(isAuthCallback('/lab-icons')).toBe(false)
        expect(isAuthCallback('crewcubed://auth/callback-other')).toBe(false)
        expect(isAuthCallback('exp+crew-cubed://expo-development-client/?url=http%3A%2F%2Flocalhost%3A3102')).toBe(false)
    })
})

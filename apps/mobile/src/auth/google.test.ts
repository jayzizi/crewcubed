import { GoogleSignin } from '@react-native-google-signin/google-signin'
import { Platform } from 'react-native'

import { signInWithGoogle } from '@/auth/google'
import { SignInError } from '@/auth/sign-in'

const mockSignIn = jest.fn()
jest.mock('@react-native-google-signin/google-signin', () => ({
    GoogleSignin: { configure: jest.fn(), signIn: (...args: unknown[]) => mockSignIn(...args), signOut: jest.fn().mockResolvedValue(null) },
    isSuccessResponse: (response: { type: string }) => response.type === 'success',
    isErrorWithCode: (error: unknown) => typeof error === 'object' && error !== null && 'code' in error,
    statusCodes: { IN_PROGRESS: 'IN_PROGRESS' },
}))
const mockSignInWithIdToken = jest.fn()
jest.mock('@/auth/supabase', () => ({ supabase: { auth: { signInWithIdToken: (...args: unknown[]) => mockSignInWithIdToken(...args) } } }))
jest.mock('@/api/client', () => ({ hub: jest.fn(), ApiError: class extends Error {} }))

describe('signInWithGoogle', () => {
    beforeEach(() => {
        mockSignIn.mockReset()
        mockSignInWithIdToken.mockReset()
        mockSignInWithIdToken.mockResolvedValue({ error: null })
        ;(GoogleSignin.configure as jest.Mock).mockClear()
        process.env.EXPO_PUBLIC_GOOGLE_IOS_CLIENT_ID = 'ios-client.apps.googleusercontent.com'
        process.env.EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID = 'web-client.apps.googleusercontent.com'
    })

    afterEach(() => {
        delete process.env.EXPO_PUBLIC_GOOGLE_IOS_CLIENT_ID
        delete process.env.EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID
    })

    it('asks iOS for its own client and Android for a token minted for the web client', async () => {
        mockSignIn.mockResolvedValue({ type: 'cancelled', data: null })
        await signInWithGoogle()
        const config = (GoogleSignin.configure as jest.Mock).mock.calls.at(-1)[0]
        if (Platform.OS === 'android') expect(config).toEqual({ webClientId: 'web-client.apps.googleusercontent.com' })
        else expect(config).toEqual({ iosClientId: 'ios-client.apps.googleusercontent.com' })
    })

    it('stays off until this install names its own Google clients', async () => {
        delete process.env.EXPO_PUBLIC_GOOGLE_IOS_CLIENT_ID
        delete process.env.EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID
        await expect(signInWithGoogle()).rejects.toMatchObject({ reason: 'google' })
        expect(mockSignIn).not.toHaveBeenCalled()
    })

    it('opens the Supabase session with the token Google handed back', async () => {
        mockSignIn.mockResolvedValue({ type: 'success', data: { idToken: 'google-jwt' } })
        await expect(signInWithGoogle()).resolves.toBe(true)
        expect(mockSignInWithIdToken).toHaveBeenCalledWith({ provider: 'google', token: 'google-jwt' })
    })

    it('does nothing when the Google sheet is closed', async () => {
        mockSignIn.mockResolvedValue({ type: 'cancelled', data: null })
        await expect(signInWithGoogle()).resolves.toBe(false)
        expect(mockSignInWithIdToken).not.toHaveBeenCalled()
    })

    it('shows one message whether Google or Supabase refused', async () => {
        mockSignIn.mockRejectedValue({ code: 'SIGN_IN_FAILED' })
        await expect(signInWithGoogle()).rejects.toBeInstanceOf(SignInError)

        mockSignIn.mockResolvedValue({ type: 'success', data: { idToken: 'google-jwt' } })
        mockSignInWithIdToken.mockResolvedValue({ error: { message: 'audience mismatch' } })
        await expect(signInWithGoogle()).rejects.toMatchObject({ reason: 'google' })
    })
})

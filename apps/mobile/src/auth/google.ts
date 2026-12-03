import { GoogleSignin, isErrorWithCode, isSuccessResponse, statusCodes } from '@react-native-google-signin/google-signin'
import { Platform } from 'react-native'

import { SignInError } from '@/auth/sign-in'
import { supabase } from '@/auth/supabase'

// This install's Google clients. Supabase lists them among the client ids it accepts, and skips the
// nonce check, which the native sheet does not carry. Android asks for a token minted for the web
// client; Google only answers if an Android client of the same project carries the app's package and
// signing certificate. Unset, Google sign-in stays off rather than using another product's clients.
const FAILED = 'We could not sign you in with Google. Try again.'

function googleClientId(): string {
    const ios = process.env.EXPO_PUBLIC_GOOGLE_IOS_CLIENT_ID?.trim() ?? ''
    const web = process.env.EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID?.trim() ?? ''
    const id = Platform.OS === 'android' ? web : ios
    if (!id) return ''
    GoogleSignin.configure(Platform.OS === 'android' ? { webClientId: web } : { iosClientId: ios })
    return id
}

// Resolves false when the person closed the Google sheet: nothing to show then.
export async function signInWithGoogle(): Promise<boolean> {
    if (!googleClientId()) throw new SignInError(FAILED, 'google')
    let idToken: string | null
    try {
        const response = await GoogleSignin.signIn()
        if (!isSuccessResponse(response)) return false
        idToken = response.data.idToken
    } catch (error) {
        if (isErrorWithCode(error) && error.code === statusCodes.IN_PROGRESS) return false
        throw new SignInError(FAILED, 'google')
    }
    if (!idToken) throw new SignInError(FAILED, 'google')

    const { error } = await supabase.auth.signInWithIdToken({ provider: 'google', token: idToken })
    if (error) throw new SignInError(FAILED, 'google')
    return true
}

// Forgets the Google account picked, so the next sign-in asks again instead of reusing it silently.
export async function forgetGoogleAccount() {
    await GoogleSignin.signOut().catch(() => {})
}

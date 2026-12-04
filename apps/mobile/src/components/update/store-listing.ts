import { Linking } from 'react-native'

import { BUNDLE_ID } from '@/config/brand'
import { clientPlatform } from '@/lib/client-platform'

const PLAY_STORE_APP_URL = `market://details?id=${BUNDLE_ID}`
const PLAY_STORE_WEB_URL = `https://play.google.com/store/apps/details?id=${BUNDLE_ID}`

// Set once the App Store Connect app exists. Unset, the update screen does not open another product's listing.
function appStoreUrl(): string | null {
    const id = process.env.EXPO_PUBLIC_ASC_APP_ID?.trim()
    return id ? `https://apps.apple.com/app/id${id}` : null
}

// A phone without the Play Store app (a de-Googled one, an emulator without Play services) has
// nothing to open `market://` with: the listing on the web is what is left.
export async function openStoreListing(): Promise<void> {
    if (clientPlatform === 'ios') {
        const url = appStoreUrl()
        if (url) await Linking.openURL(url)
        return
    }
    try {
        await Linking.openURL(PLAY_STORE_APP_URL)
    } catch {
        await Linking.openURL(PLAY_STORE_WEB_URL)
    }
}

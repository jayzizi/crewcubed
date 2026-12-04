import type { Me } from '@rerun/contracts'
import * as WebBrowser from 'expo-web-browser'
import { Alert } from 'react-native'

import { deleteAccount, fetchDeletionBlockers } from '@/api/account'
import { ApiError } from '@/api/client'
import { PHONE_ALIAS_SUFFIX, WEB_ORIGIN } from '@/config/brand'
import { translatorFor } from '@/i18n/translator'
import { switchServer } from '@/config/custom-server'
import { webHost } from '@/config/environment'

// Optional. Set EXPO_PUBLIC_CRISP_WEBSITE_ID to open that Crisp chat; otherwise support opens the hub.
function crispWebsiteId(): string {
    return process.env.EXPO_PUBLIC_CRISP_WEBSITE_ID?.trim() ?? ''
}

export function initialsOf(user: Me['user'] | undefined): string | null {
    const words = user?.name?.trim().split(/\s+/).filter(Boolean) ?? []
    if (words.length) return words.slice(0, 2).map(word => word[0].toUpperCase()).join('')
    return user?.email?.[0]?.toUpperCase() ?? null
}

export function contactSupport(user: Me['user'] | undefined) {
    const websiteId = crispWebsiteId()
    if (!websiteId) return WebBrowser.openBrowserAsync(WEB_ORIGIN)
    const email = user?.email && !user.email.endsWith(PHONE_ALIAS_SUFFIX) ? `&user_email=${encodeURIComponent(user.email)}` : ''
    // The account's key opens the conversation it has on the web. No session_merge here: the in-app
    // browser keeps its cookies past a sign-out, and the next account would inherit that conversation.
    const token = user?.supportChatToken ? `&token_id=${encodeURIComponent(user.supportChatToken)}` : ''
    return WebBrowser.openBrowserAsync(`https://go.crisp.chat/chat/embed/?website_id=${websiteId}${email}${token}`)
}

const confirm = (title: string, message: string, action: string, cancel: string) =>
    new Promise<boolean>(resolve =>
        Alert.alert(title, message, [
            { text: cancel, style: 'cancel', onPress: () => resolve(false) },
            { text: action, style: 'destructive', onPress: () => resolve(true) },
        ])
    )

export async function askToLeaveServer(signOut: () => Promise<void>) {
    const t = translatorFor('mobileHome')
    const confirmed = await confirm(t('account.leaveServerTitle', { host: webHost }), t('account.leaveServerMessage'), t('account.leaveServer'), t('account.cancel'))
    if (!confirmed) return
    await signOut()
    await switchServer(null)
}

// Same rule as the web: a workspace only this account holds and that still bills stops the deletion,
// and is named so it can be cancelled first.
export async function askToDeleteAccount(accessToken: string, signOut: () => Promise<void>) {
    const t = translatorFor('mobileHome')
    try {
        const blockers = await fetchDeletionBlockers({ accessToken })
        if (blockers.length) {
            Alert.alert(t('account.subscriptionTitle'), t('account.subscriptionMessage', { workspaces: blockers.map(blocker => blocker.name).join(', ') }))
            return
        }
        const confirmed = await confirm(t('account.deleteTitle'), t('account.deleteMessage'), t('account.delete'), t('account.cancel'))
        if (!confirmed) return
        await deleteAccount({ accessToken })
        await signOut()
    } catch (error) {
        // The hub wants a sign-in from the last minutes behind an irreversible step: the person signs
        // in again and asks once more.
        if (error instanceof ApiError && error.status === 403) {
            Alert.alert(t('account.reauthTitle'), t('account.reauthMessage'), [{ text: t('account.signOut'), onPress: () => void signOut() }, { text: t('account.cancel'), style: 'cancel' }])
            return
        }
        Alert.alert(t('account.deleteFailedTitle'), t('account.deleteFailedMessage'))
    }
}

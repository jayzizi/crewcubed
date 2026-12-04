import { View } from 'react-native'
import { useTranslations } from 'use-intl'

import { useSignInFlow } from '@/components/auth/SignInFlow'
import { StepTitle } from '@/components/auth/steps/StepTitle'
import { TextLink } from '@/components/auth/TextLink'
import { Button } from '@/components/ui/Button'
import { switchServer } from '@/config/custom-server'
import { onCustomServer, webHost } from '@/config/environment'
import { spacing } from '@/theme/tokens'

export type StartLayout = 'phone-first' | 'choices'

// A server of the person's own signs in by email code only: phone codes go out through Rerun Cloud,
// and Apple and Google answer for Rerun's app, not for that server.
function OwnServer() {
    const t = useTranslations('mobileAuth')
    const { goTo } = useSignInFlow()
    return (
        <View style={{ gap: spacing.lg, alignItems: 'center' }}>
            <View style={{ alignSelf: 'stretch' }}>
                <Button label={t('start.continueWithEmail')} size="lg" symbol="mail" onPress={() => goTo({ name: 'email' })} />
            </View>
            <TextLink label={t('start.useCloud')} onPress={() => switchServer(null)} />
        </View>
    )
}

// Crew Cubed signs in by email code only: the hub answers phone, Apple, Google and passkeys for Rerun's app.
function EmailOnly() {
    const t = useTranslations('mobileAuth')
    const { goTo } = useSignInFlow()
    return (
        <View style={{ alignSelf: 'stretch' }}>
            <Button label={t('start.continueWithEmail')} size="lg" symbol="mail" onPress={() => goTo({ name: 'email' })} />
        </View>
    )
}

export function StartStep(_props: { layout: StartLayout }) {
    const t = useTranslations('mobileAuth')
    if (onCustomServer) {
        return (
            <>
                <StepTitle title={t('start.welcome')} subtitle={webHost} />
                <OwnServer />
            </>
        )
    }
    return (
        <>
            <StepTitle title={t('start.title')} />
            <EmailOnly />
        </>
    )
}

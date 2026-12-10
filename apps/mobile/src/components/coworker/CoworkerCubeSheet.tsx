import * as WebBrowser from 'expo-web-browser'
import { ScrollView, View } from 'react-native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { useTranslations } from 'use-intl'

import { AgentBuddy } from '@/components/buddy/AgentBuddy'
import { cubeOf } from '@/components/buddy/cubes'
import { useBuddyLookOf } from '@/components/buddy/looks'
import { AppText } from '@/components/ui/AppText'
import { Button } from '@/components/ui/Button'
import { GlassButton } from '@/components/ui/GlassButton'
import { WEB_ORIGIN } from '@/config/brand'
import { useTheme } from '@/theme/theme'
import { spacing } from '@/theme/tokens'

type CoworkerCubeSheetProps = {
    agentId: string
    onClose: () => void
}

// The hub lets only the web give a coworker of a white label workspace its picture, out of the
// organization's library, so the phone shows the cube it wears and sends the person there to change it.
export function CoworkerCubeSheet({ agentId, onClose }: CoworkerCubeSheetProps) {
    const t = useTranslations('mobileCoworker.look')
    const theme = useTheme()
    const insets = useSafeAreaInsets()
    const picked = Boolean(useBuddyLookOf(agentId).picture)

    return (
        <ScrollView style={{ backgroundColor: theme.background }} contentContainerStyle={{ padding: spacing.lg, paddingTop: spacing.xl, paddingBottom: insets.bottom + spacing.xl, gap: spacing.lg }}>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: spacing.sm }}>
                <View style={{ flex: 1, alignItems: 'flex-start' }}>
                    <GlassButton symbol="x" label={t('close')} onPress={onClose} />
                </View>
                <AppText variant="headline" numberOfLines={1} maxFontSizeMultiplier={1.2} style={{ flexShrink: 1, textAlign: 'center' }}>
                    {t('title')}
                </AppText>
                <View style={{ flex: 1 }} />
            </View>
            <View style={{ alignItems: 'center', gap: spacing.md }}>
                <AgentBuddy agentId={agentId} size={180} />
                {picked ? null : (
                    <AppText testID="cube-name" variant="headline">
                        {cubeOf(agentId).name}
                    </AppText>
                )}
                <AppText variant="body" style={{ textAlign: 'center', color: theme.mutedForeground, maxWidth: 420 }}>
                    {t('cubeHint')}
                </AppText>
                <Button label={t('openWeb')} symbol="arrow-up-right" onPress={() => WebBrowser.openBrowserAsync(WEB_ORIGIN)} />
            </View>
        </ScrollView>
    )
}

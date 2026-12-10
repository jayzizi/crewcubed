import { Image } from 'expo-image'
import { View, type StyleProp, type ViewStyle } from 'react-native'

import { brand, withAlpha } from '@/theme/tokens'
import { useTheme } from '@/theme/theme'

import type { BuddyMood } from './look'

type CoworkerPictureProps = {
    // An address the hub saved, or a picture bundled with the app.
    source: string | number
    mood?: BuddyMood
    // Width in points of the square it fills, ring included.
    size: number
    style?: StyleProp<ViewStyle>
    // A cube agent of the app: a figure with a clear background, shown free like the Chief, no circle.
    bare?: boolean
    // The picture could not be loaded: whoever shows it draws something else.
    onError?: () => void
}

// The picture a coworker of a white label workspace wears, in a ring that says what it is doing: the
// web's CoworkerPortrait (packages/ui/src/inbox), so the same coworker looks the same on both.
export function CoworkerPicture({ source, mood = 'idle', size, style, bare, onError }: CoworkerPictureProps) {
    const theme = useTheme()
    const ring = Math.max(1.5, Math.round(size * 0.06 * 2) / 2)
    const inset = ring + Math.max(1, Math.round(size * 0.035 * 2) / 2)
    const stateColor = mood === 'working' ? (theme.scheme === 'dark' ? brand.soft : brand.base) : mood === 'waiting' ? theme.attention : mood === 'error' ? theme.destructive : null

    if (bare) {
        return (
            <View pointerEvents="none" testID="coworker-picture" style={[{ width: size, height: size, opacity: mood === 'asleep' ? 0.6 : 1 }, style]}>
                <Image testID="coworker-picture-image" source={source} contentFit="contain" style={{ width: '100%', height: '100%' }} accessibilityIgnoresInvertColors />
            </View>
        )
    }
    return (
        <View pointerEvents="none" testID="coworker-picture" style={[{ width: size, height: size }, style]}>
            <View style={{ position: 'absolute', top: 0, right: 0, bottom: 0, left: 0, borderRadius: size / 2, borderWidth: stateColor ? ring : 1, borderColor: stateColor ?? withAlpha(theme.foreground, 0.1) }} />
            <View style={{ position: 'absolute', top: inset, right: inset, bottom: inset, left: inset, borderRadius: size / 2, overflow: 'hidden', backgroundColor: theme.muted, opacity: mood === 'asleep' ? 0.6 : 1 }}>
                <Image testID="coworker-picture-image" source={typeof source === 'string' ? { uri: source } : source} contentFit="cover" cachePolicy="memory-disk" recyclingKey={String(source)} onError={onError} style={{ width: '100%', height: '100%' }} accessibilityIgnoresInvertColors />
            </View>
        </View>
    )
}

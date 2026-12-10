import { useEffect } from 'react'
import { Image, useWindowDimensions, View, type ImageSourcePropType } from 'react-native'
import Animated, { Easing, useAnimatedStyle, useReducedMotion, useSharedValue, withDelay, withRepeat, withSequence, withTiming } from 'react-native-reanimated'
import { useSafeAreaInsets } from 'react-native-safe-area-context'

// Crew Cubed's own file (CREW_CUBED_OWN in scripts/crew-cubed-sync.mjs): Rerun's version plays the
// hub's isometric board in a WebView, which is Rerun's art. Ours draws a group of our cube agents,
// bundled, so the screen looks the same offline and carries nothing of Rerun.

const WORDMARK_ROOM = 150
const CHIEF_ROOM = 96
const BOB_PX = 6
const BOB_MS = 1600

// Where each cube sits in the free space between the wordmark and the sheet: x and y as fractions
// of that space, and its size against the largest cube.
const CREW: { source: ImageSourcePropType; x: number; y: number; scale: number }[] = [
    { source: require('../../../assets/images/welcome-crew/holly.png'), x: 0.5, y: 0.08, scale: 0.78 },
    { source: require('../../../assets/images/welcome-crew/grace.png'), x: 0.18, y: 0.22, scale: 0.86 },
    { source: require('../../../assets/images/welcome-crew/dash.png'), x: 0.82, y: 0.24, scale: 0.86 },
    { source: require('../../../assets/images/welcome-crew/chase.png'), x: 0.5, y: 0.56, scale: 1 },
    { source: require('../../../assets/images/welcome-crew/leo.png'), x: 0.16, y: 0.86, scale: 0.84 },
    { source: require('../../../assets/images/welcome-crew/quinn.png'), x: 0.84, y: 0.9, scale: 0.84 },
]

function Cube({ source, size, left, top, delay }: { source: ImageSourcePropType; size: number; left: number; top: number; delay: number }) {
    const reducedMotion = useReducedMotion()
    const lift = useSharedValue(0)
    useEffect(() => {
        if (reducedMotion) return
        const half = { duration: BOB_MS, easing: Easing.inOut(Easing.sin) }
        lift.set(withDelay(delay, withRepeat(withSequence(withTiming(-BOB_PX, half), withTiming(0, half)), -1)))
    }, [delay, lift, reducedMotion])
    const bob = useAnimatedStyle(() => ({ transform: [{ translateY: lift.get() }] }))
    return (
        <Animated.View style={[{ position: 'absolute', left, top, width: size, height: size }, bob]}>
            <Image source={source} resizeMode="contain" style={{ width: size, height: size }} />
        </Animated.View>
    )
}

export function AuthBoard({ height }: { height: number }) {
    const insets = useSafeAreaInsets()
    const { width } = useWindowDimensions()
    const top = insets.top + WORDMARK_ROOM
    const room = Math.max(0, height - top - CHIEF_ROOM)
    const span = Math.min(width, 520)
    const largest = Math.min(span * 0.32, room * 0.42, 150)
    const offset = (width - span) / 2

    return (
        <View pointerEvents="none" accessibilityElementsHidden importantForAccessibility="no-hide-descendants" style={{ position: 'absolute', top: 0, left: 0, right: 0, height }}>
            {room > largest &&
                CREW.map((cube, index) => {
                    const size = largest * cube.scale
                    return (
                        <Cube
                            key={index}
                            source={cube.source}
                            size={size}
                            left={offset + cube.x * span - size / 2}
                            top={top + cube.y * (room - size)}
                            delay={(index * BOB_MS) / CREW.length}
                        />
                    )
                })}
        </View>
    )
}

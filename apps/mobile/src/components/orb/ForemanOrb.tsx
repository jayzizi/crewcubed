import { useEffect } from 'react'
import { Image, View, type StyleProp, type ViewStyle } from 'react-native'
import Animated, { Easing, cancelAnimation, useAnimatedStyle, useReducedMotion, useSharedValue, withRepeat, withTiming } from 'react-native-reanimated'
import Svg, { Defs, Ellipse, RadialGradient, Stop } from 'react-native-svg'

// Crew Cubed's Chief of Staff is the Chief of the crewcubed.com cube crew, in place of Rerun's indigo
// ball, which is Rerun's own character. He bounces while he thinks, as the ball did.
// The picture is cut from brand/renders/chief-cutout of the Crew Cubed brand files.
const CHIEF = require('../../../assets/images/chief.png')

export type OrbState = 'idle' | 'thinking'

// He is taller than he is wide, so where he is the hero of the screen he stands larger than his box,
// on the same spot, rising above it. In a row of avatars he keeps to his box.
const HERO_FROM = 48
const HERO_SCALE = 1.35

const MOTION: Record<OrbState, { amp: number; period: number }> = {
    idle: { amp: 0, period: 0 },
    thinking: { amp: 0.06, period: 1.1 },
}

type ForemanOrbProps = {
    // Width of the Chief's square in points; his shadow sits at its foot.
    size: number
    state?: OrbState
    facing?: 'left' | 'right'
    animated?: boolean
    // Holds him still, for one that is out of sight.
    paused?: boolean
    style?: StyleProp<ViewStyle>
}

export function ForemanOrb({ size, state = 'idle', facing = 'left', animated = true, paused = false, style }: ForemanOrbProps) {
    const reducedMotion = useReducedMotion()
    const motion = MOTION[state]
    const moving = animated && !paused && !reducedMotion && motion.amp > 0

    const phase = useSharedValue(0)
    useEffect(() => {
        if (!moving) {
            cancelAnimation(phase)
            phase.value = 0
            return
        }
        phase.value = withRepeat(withTiming(1, { duration: (motion.period * 1000) / 2, easing: Easing.inOut(Easing.quad) }), -1, true)
    }, [moving, motion.period, phase])

    const bounce = useAnimatedStyle(() => {
        const lift = phase.value
        return {
            transform: [
                { translateY: -lift * motion.amp * size * 1.6 },
                { scaleX: 1 + motion.amp * 0.5 - lift * motion.amp * 0.7 },
                { scaleY: 1 - motion.amp * 0.5 + lift * motion.amp * 0.7 },
                { scaleX: facing === 'right' ? -1 : 1 },
            ],
        }
    })
    const shadow = useAnimatedStyle(() => ({ opacity: 1 - phase.value * 0.45, transform: [{ scale: 1 - phase.value * motion.amp * 3 }] }))

    const shadowHeight = size * 0.1
    const drawn = size >= HERO_FROM ? size * HERO_SCALE : size
    return (
        <View pointerEvents="none" style={[{ width: size, height: size }, style]}>
            <Animated.View style={[{ position: 'absolute', left: size * 0.18, right: size * 0.18, bottom: -shadowHeight * 0.35, height: shadowHeight }, shadow]}>
                <Svg width="100%" height="100%" viewBox="0 0 100 20" preserveAspectRatio="none">
                    <Defs>
                        <RadialGradient id="chief-shadow">
                            <Stop offset="0" stopColor="#000" stopOpacity={0.3} />
                            <Stop offset="1" stopColor="#000" stopOpacity={0} />
                        </RadialGradient>
                    </Defs>
                    <Ellipse cx={50} cy={10} rx={50} ry={10} fill="url(#chief-shadow)" />
                </Svg>
            </Animated.View>
            <Animated.View style={[{ width: size, height: size, transformOrigin: ['50%', '100%', 0] }, bounce]}>
                <Image source={CHIEF} style={{ position: 'absolute', left: (size - drawn) / 2, top: size - drawn, width: drawn, height: drawn }} resizeMode="contain" accessibilityIgnoresInvertColors />
            </Animated.View>
        </View>
    )
}

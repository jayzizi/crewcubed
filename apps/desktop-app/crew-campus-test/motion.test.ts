import { describe, expect, it } from 'vitest'

import { cappedTier, frameRate, HELI_MAX_GAP_MS, HELI_MIN_GAP_MS, HeliClock, TrafficTier } from '../src/shared/crew-blocks/motion'

const base = { windowState: 'front' as const, reducedMotion: false, onBattery: false, moving: false, cityLife: true }

describe('frameRate', () => {
    it('draws nothing while hidden', () => {
        expect(frameRate({ ...base, windowState: 'hidden', moving: true })).toBe(0)
    })
    it('runs at 60 fps only while something moves in front', () => {
        expect(frameRate({ ...base, moving: true })).toBe(60)
        expect(frameRate({ ...base, moving: true, onBattery: true })).toBe(60)
    })
    it('runs city life at 30 fps on mains and 15 on battery', () => {
        expect(frameRate(base)).toBe(30)
        expect(frameRate({ ...base, onBattery: true })).toBe(15)
    })
    it('slows to 10 fps behind other windows', () => {
        expect(frameRate({ ...base, windowState: 'behind', moving: true })).toBe(10)
        expect(frameRate({ ...base, windowState: 'behind' })).toBe(10)
    })
    it('stops when nothing moves and motion is reduced', () => {
        expect(frameRate({ ...base, reducedMotion: true })).toBe(0)
        expect(frameRate({ ...base, cityLife: false })).toBe(0)
        expect(frameRate({ ...base, windowState: 'behind', reducedMotion: true })).toBe(0)
    })
})

describe('frameRate, every combination', () => {
    const states = ['front', 'behind', 'hidden'] as const
    const flags = [false, true]
    for (const windowState of states)
        for (const reducedMotion of flags)
            for (const onBattery of flags)
                for (const moving of flags)
                    for (const cityLife of flags) {
                        const inputs = { windowState, reducedMotion, onBattery, moving, cityLife }
                        it(JSON.stringify(inputs), () => {
                            const fps = frameRate(inputs)
                            const ambient = cityLife && !reducedMotion
                            if (windowState === 'hidden') expect(fps).toBe(0)
                            else if (windowState === 'behind') expect(fps).toBe(moving || ambient ? 10 : 0)
                            else if (moving) expect(fps).toBe(60)
                            else expect(fps).toBe(ambient ? (onBattery ? 15 : 30) : 0)
                        })
                    }
})

describe('TrafficTier', () => {
    it('steps down after 3 s under target and back up after 30 s above it', () => {
        const tier = new TrafficTier()
        expect(tier.step(20, 30, 0)).toBe(2)
        expect(tier.step(20, 30, 2_999)).toBe(2)
        expect(tier.step(20, 30, 3_000)).toBe(1)
        expect(tier.step(20, 30, 6_000)).toBe(0)
        expect(tier.step(30, 30, 7_000)).toBe(0)
        expect(tier.step(30, 30, 36_999)).toBe(0)
        expect(tier.step(30, 30, 37_000)).toBe(1)
    })
    it('resets the clock when the frame rate recovers', () => {
        const tier = new TrafficTier()
        tier.step(20, 30, 0)
        tier.step(30, 30, 2_000)
        expect(tier.step(20, 30, 4_000)).toBe(2)
    })
})

describe('cappedTier', () => {
    it('caps traffic on battery and turns it off in low power or reduced motion', () => {
        expect(cappedTier(2, { onBattery: true, lowPower: false, reducedMotion: false })).toBe(1)
        expect(cappedTier(2, { onBattery: false, lowPower: true, reducedMotion: false })).toBe(0)
        expect(cappedTier(2, { onBattery: false, lowPower: false, reducedMotion: true })).toBe(0)
        expect(cappedTier(2, { onBattery: false, lowPower: false, reducedMotion: false })).toBe(2)
    })
})

describe('HeliClock', () => {
    it('visits once 60 to 120 minutes of front time apart', () => {
        for (const r of [0, 0.5, 0.999]) {
            const clock = new HeliClock(() => r)
            const gap = HELI_MIN_GAP_MS + r * (HELI_MAX_GAP_MS - HELI_MIN_GAP_MS)
            clock.addFrontTime(gap - 1)
            expect(clock.takeVisit()).toBe(false)
            clock.addFrontTime(1)
            expect(clock.takeVisit()).toBe(true)
            expect(clock.takeVisit()).toBe(false)
        }
    })
    it('ignores negative time', () => {
        const clock = new HeliClock(() => 0)
        clock.addFrontTime(-HELI_MAX_GAP_MS)
        clock.addFrontTime(HELI_MIN_GAP_MS)
        expect(clock.takeVisit()).toBe(true)
    })
})

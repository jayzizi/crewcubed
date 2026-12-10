import { describe, expect, it } from 'vitest'

import { MAX_BACKOFF_MS, overviewClock, townClock } from '../src/main/crew-blocks/schedule'

describe('read clocks', () => {
    it('never reads while hidden', () => {
        const clock = overviewClock()
        expect(clock.due('hidden', 0)).toBe(false)
        expect(clock.mayTrigger('hidden', 0)).toBe(false)
        expect(clock.due('behind', 0)).toBe(true)
    })

    it('reads the overview every 20 s and the town every 60 s, front or behind', () => {
        const overview = overviewClock()
        overview.started(0)
        overview.finished(true)
        expect(overview.due('behind', 19_999)).toBe(false)
        expect(overview.due('behind', 20_000)).toBe(true)
        const town = townClock()
        town.started(0)
        town.finished(true)
        expect(town.due('front', 59_999)).toBe(false)
        expect(town.due('front', 60_000)).toBe(true)
    })

    it('keeps 5 s between overview triggers and 15 s between town triggers', () => {
        const overview = overviewClock()
        overview.started(0)
        overview.finished(true)
        expect(overview.mayTrigger('front', 4_999)).toBe(false)
        expect(overview.mayTrigger('front', 5_000)).toBe(true)
        const town = townClock()
        town.started(0)
        town.finished(true)
        expect(town.mayTrigger('front', 14_999)).toBe(false)
        expect(town.mayTrigger('front', 15_000)).toBe(true)
    })

    it('doubles the interval on each failure up to 10 minutes and resets on success', () => {
        const clock = overviewClock()
        const intervals: number[] = []
        for (let i = 0; i < 7; i++) {
            clock.finished(false)
            intervals.push(clock.interval())
        }
        expect(intervals).toEqual([40_000, 80_000, 160_000, 320_000, MAX_BACKOFF_MS, MAX_BACKOFF_MS, MAX_BACKOFF_MS])
        expect(clock.mayTrigger('front', Number.MAX_SAFE_INTEGER)).toBe(false)
        clock.finished(true)
        expect(clock.interval()).toBe(20_000)
    })
})

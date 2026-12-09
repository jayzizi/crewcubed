// [CREW-CUBED] Crew Campus. Added by Crew Cubed to its fork of Rerun (AGPL-3.0-only); not part of Rerun.
//
// When Crew Campus reads the hub: each read has its own interval, an extra trigger with a minimum
// gap, and a back-off that doubles on any failure up to 10 minutes. Nothing is read while hidden.

import type { WindowState } from '../../shared/crew-blocks/types'

export const MAX_BACKOFF_MS = 10 * 60_000

export class ReadClock {
    private lastAt = Number.NEGATIVE_INFINITY
    private failures = 0

    constructor(
        readonly everyMs: number,
        readonly minGapMs: number,
    ) {}

    interval(): number {
        return Math.min(this.everyMs * 2 ** this.failures, MAX_BACKOFF_MS)
    }

    // A timer read: due once the interval has passed since the last one.
    due(state: WindowState, now: number): boolean {
        return state !== 'hidden' && now - this.lastAt >= this.interval()
    }

    // An extra read (a mood change, coming to the front): allowed once the minimum gap has passed,
    // and never while backing off.
    mayTrigger(state: WindowState, now: number): boolean {
        return state !== 'hidden' && this.failures === 0 && now - this.lastAt >= this.minGapMs
    }

    started(now: number): void {
        this.lastAt = now
    }

    finished(ok: boolean): void {
        this.failures = ok ? 0 : Math.min(this.failures + 1, 16)
    }

    msUntilDue(now: number): number {
        return Math.max(0, this.lastAt + this.interval() - now)
    }
}

export const overviewClock = () => new ReadClock(20_000, 5_000)
export const townClock = () => new ReadClock(60_000, 15_000)

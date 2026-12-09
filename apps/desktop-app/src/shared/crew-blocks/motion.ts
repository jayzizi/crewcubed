// [CREW-CUBED] Crew Campus. Added by Crew Cubed to its fork of Rerun (AGPL-3.0-only); not part of Rerun.
//
// How hard Crew Campus works: frame rates by window state and power source, how much traffic the
// machine keeps up with, and when the rare helicopter comes. Pure, so every rule is tested.

export type WindowState = 'front' | 'behind' | 'hidden'

export type FrameInputs = {
    windowState: WindowState
    reducedMotion: boolean
    onBattery: boolean
    // A courier walking or the camera moving: worth full smoothness.
    moving: boolean
    // Traffic, signals and ambient loops are on screen.
    cityLife: boolean
}

export function frameRate({ windowState, reducedMotion, onBattery, moving, cityLife }: FrameInputs): number {
    if (windowState === 'hidden') return 0
    if (windowState === 'behind') return moving || (cityLife && !reducedMotion) ? 10 : 0
    if (moving) return 60
    if (cityLife && !reducedMotion) return onBattery ? 15 : 30
    return 0
}

export type Tier = 0 | 1 | 2
export const VEHICLES_BY_TIER: Record<Tier, number> = { 0: 0, 1: 6, 2: 18 }
const DROP_AFTER_MS = 3_000
const RAISE_AFTER_MS = 30_000

// Steps down one tier after 3 s under the target frame rate, back up after 30 s at or above it.
export class TrafficTier {
    private tier: Tier = 2
    private belowSince: number | null = null
    private aboveSince: number | null = null

    step(fps: number, target: number, nowMs: number): Tier {
        if (fps < target) {
            this.aboveSince = null
            this.belowSince ??= nowMs
            if (nowMs - this.belowSince >= DROP_AFTER_MS && this.tier > 0) {
                this.tier = (this.tier - 1) as Tier
                this.belowSince = nowMs
            }
        } else {
            this.belowSince = null
            this.aboveSince ??= nowMs
            if (nowMs - this.aboveSince >= RAISE_AFTER_MS && this.tier < 2) {
                this.tier = (this.tier + 1) as Tier
                this.aboveSince = nowMs
            }
        }
        return this.tier
    }
}

export function cappedTier(tier: Tier, { onBattery, lowPower, reducedMotion }: { onBattery: boolean; lowPower: boolean; reducedMotion: boolean }): Tier {
    if (lowPower || reducedMotion) return 0
    return onBattery ? (Math.min(tier, 1) as Tier) : tier
}

const MINUTE = 60_000
export const HELI_MIN_GAP_MS = 60 * MINUTE
export const HELI_MAX_GAP_MS = 120 * MINUTE

// Counts only time with the window in front. `random` returns [0, 1).
export class HeliClock {
    private frontMs = 0
    private nextAt: number

    constructor(private readonly random: () => number) {
        this.nextAt = this.gap()
    }

    addFrontTime(ms: number): void {
        if (ms > 0) this.frontMs += ms
    }

    takeVisit(): boolean {
        if (this.frontMs < this.nextAt) return false
        this.nextAt = this.frontMs + this.gap()
        return true
    }

    private gap(): number {
        return HELI_MIN_GAP_MS + this.random() * (HELI_MAX_GAP_MS - HELI_MIN_GAP_MS)
    }
}

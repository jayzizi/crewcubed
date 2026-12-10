// [CREW-CUBED] Blocks. Added by Crew Cubed to its fork of Rerun (AGPL-3.0-only); not part of Rerun.
import { describe, expect, it } from 'vitest'
import { COWORKER_DOCK_MOODS, agentStatusSchema } from '@rerun/contracts'
import { chiefLookOf, lookOf } from '../src/shared/crew-blocks/looks'
import { STATUS_LOOKS } from '../src/shared/crew-blocks/types'

describe('lookOf', () => {
    it('maps every agent-list status', () => {
        const expected: Record<string, string> = { idle: 'idle', working: 'working', error: 'error', waiting_human: 'waiting', offline: 'offline' }
        for (const status of agentStatusSchema.options) expect(lookOf(status, null, false)).toBe(expected[status])
    })
    it('maps every dock mood, which wins over the list', () => {
        const expected: Record<string, string> = { idle: 'idle', working: 'working', error: 'error', waiting: 'waiting', asleep: 'offline' }
        for (const mood of COWORKER_DOCK_MOODS) expect(lookOf('error', mood, false)).toBe(expected[mood])
    })
    it('shows a disabled agent offline whatever its mood', () => {
        expect(lookOf('working', 'working', true)).toBe('offline')
    })
    it('treats an unknown word as idle', () => {
        expect(lookOf('dancing', undefined, false)).toBe('idle')
        expect(lookOf(null, null, false)).toBe('idle')
    })
    it('only ever returns a known look', () => {
        for (const word of ['x', 'working', 'asleep', undefined]) expect(STATUS_LOOKS).toContain(lookOf(word, undefined, false))
    })
})

describe('chiefLookOf', () => {
    it('is working or idle only', () => {
        expect(chiefLookOf('working')).toBe('working')
        for (const mood of ['idle', 'error', 'waiting', 'asleep', undefined]) expect(chiefLookOf(mood)).toBe('idle')
    })
})

import { agentConversationsOverviewSchema } from '@rerun/contracts'
import { describe, expect, it } from 'vitest'

import { HandoffTracker, readOverview } from '../src/main/crew-blocks/handoffs'

const NOW = Date.parse('2026-12-08T12:00:00Z')
const town = new Set(['ava', 'ben', 'cy'])

function row(agentId: string, engineSessionId: string | null, origin: { id?: string | null; name?: string | null } = {}, createdAt = '2026-12-08T11:59:30Z', pending = 0) {
    return {
        agentId,
        pending,
        latest: engineSessionId
            ? { id: null, agentId, engineSessionId, title: 'Job', status: 'idle', source: 'agent', updatedAt: createdAt, createdAt, originAgentId: origin.id ?? null, originAgentName: origin.name ?? null }
            : null,
    }
}

function parsed(rows: unknown[]) {
    return readOverview(rows).rows
}

describe('readOverview', () => {
    it('reads rows that follow the overview schema, sums pending and counts the rest', () => {
        const rows = [row('ava', 's1', {}, undefined, 2), row('ben', null, {}, undefined, 1), { agentId: 'cy' }, 'junk']
        expect(agentConversationsOverviewSchema.element.safeParse(rows[0]).success).toBe(true)
        const overview = readOverview(rows)
        expect(overview.rows.map((r) => r.agentId)).toEqual(['ava', 'ben'])
        expect(overview.skipped).toBe(2)
        expect(overview.pending).toBe(3)
    })
})

describe('HandoffTracker', () => {
    it('sends nothing on the first read', () => {
        const tracker = new HandoffTracker()
        expect(tracker.next(parsed([row('ben', 's1', { id: 'ava', name: 'Ava' })]), town, NOW)).toEqual([])
    })

    it('turns a new conversation opened by another agent into a hand-off', () => {
        const tracker = new HandoffTracker()
        tracker.first(parsed([row('ben', 's1')]))
        expect(tracker.next(parsed([row('ben', 's2', { id: 'ava', name: 'Ava' })]), town, NOW)).toEqual([
            { key: 'ben:s2', fromAgentId: 'ava', fromName: 'Ava', toAgentId: 'ben', at: '2026-12-08T11:59:30Z' },
        ])
    })

    it('starts the courier in Crew HQ when the caller is only a name or not in the town', () => {
        const tracker = new HandoffTracker()
        tracker.first([])
        const handoffs = tracker.next(parsed([row('ben', 's1', { name: 'Chief of Staff' }), row('cy', 's2', { id: 'foreman', name: 'Chief of Staff' })]), town, NOW)
        expect(handoffs.map((h) => h.fromAgentId)).toEqual([null, null])
    })

    it('ignores conversations a person started', () => {
        const tracker = new HandoffTracker()
        tracker.first([])
        expect(tracker.next(parsed([row('ben', 's1')]), town, NOW)).toEqual([])
    })

    it('never sends the same conversation twice', () => {
        const tracker = new HandoffTracker()
        tracker.first([])
        const rows = parsed([row('ben', 's1', { id: 'ava' })])
        expect(tracker.next(rows, town, NOW)).toHaveLength(1)
        expect(tracker.next(rows, town, NOW + 1000)).toEqual([])
    })

    it('drops anything older than 2 minutes', () => {
        const tracker = new HandoffTracker()
        tracker.first([])
        expect(tracker.next(parsed([row('ben', 's1', { id: 'ava' }, '2026-12-08T11:57:59Z')]), town, NOW)).toEqual([])
    })
})

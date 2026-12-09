// [CREW-CUBED] Crew Campus. Added by Crew Cubed to its fork of Rerun (AGPL-3.0-only); not part of Rerun.
//
// One agent calling another, read from the conversations overview: the hub records who opened a
// conversation on it (originAgentId / originAgentName), so no message is ever parsed.

import { agentConversationsOverviewSchema, type AgentConversationsOverview } from '@rerun/contracts'
import type { Handoff } from '../../shared/crew-blocks/types'

type OverviewRow = AgentConversationsOverview[number]

export type Overview = { rows: OverviewRow[]; skipped: number; pending: number }

const MAX_ROWS = 500

export function readOverview(body: unknown): Overview {
    const rows: OverviewRow[] = []
    let skipped = 0
    for (const raw of Array.isArray(body) ? body.slice(0, MAX_ROWS) : []) {
        const parsed = agentConversationsOverviewSchema.element.safeParse(raw)
        if (parsed.success) rows.push(parsed.data)
        else skipped++
    }
    return { rows, skipped, pending: rows.reduce((sum, row) => sum + Math.max(0, row.pending), 0) }
}

const MAX_AGE_MS = 2 * 60_000
const KEPT_KEYS = 200

export class HandoffTracker {
    private seen = new Set<string>()
    private started = false

    // The first read only records what exists, so old work never turns into couriers.
    first(rows: OverviewRow[]): void {
        for (const row of rows) if (row.latest) this.remember(keyOf(row.agentId, row.latest.engineSessionId))
        this.started = true
    }

    next(rows: OverviewRow[], townAgentIds: ReadonlySet<string>, now: number): Handoff[] {
        if (!this.started) {
            this.first(rows)
            return []
        }
        const handoffs: Handoff[] = []
        for (const { agentId, latest } of rows) {
            if (!latest) continue
            const key = keyOf(agentId, latest.engineSessionId)
            if (this.seen.has(key)) continue
            this.remember(key)
            const fromId = latest.originAgentId ?? null
            if (!fromId && !latest.originAgentName) continue
            const at = latest.createdAt ?? latest.updatedAt
            const time = Date.parse(at)
            if (!Number.isFinite(time) || now - time > MAX_AGE_MS) continue
            handoffs.push({ key, fromAgentId: fromId && fromId !== agentId && townAgentIds.has(fromId) ? fromId : null, fromName: latest.originAgentName ?? null, toAgentId: agentId, at })
        }
        return handoffs
    }

    private remember(key: string): void {
        this.seen.add(key)
        if (this.seen.size > KEPT_KEYS) this.seen.delete(this.seen.values().next().value as string)
    }
}

const keyOf = (agentId: string, engineSessionId: string) => `${agentId}:${engineSessionId}`

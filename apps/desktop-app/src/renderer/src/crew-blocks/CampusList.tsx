// [CREW-CUBED] Crew Campus. Added by Crew Cubed to its fork of Rerun (AGPL-3.0-only); not part of Rerun.
//
// Every agent as text: search, the agents that need you, then building → floor → agent. It is the
// whole town for a screen reader and the fallback when 3D isn't available.

import { useEffect, useMemo, useRef, useState, type KeyboardEvent } from 'react'
import { fill, type BlocksStrings } from '../../../shared/crew-blocks/strings'
import { HQ_KEY, type Handoff } from '../../../shared/crew-blocks/types'
import { needsYou, type ListAgent, type ListBuilding } from './campus/model'

type Props = {
    buildings: readonly ListBuilding[]
    agents: ReadonlyMap<string, ListAgent>
    strings: BlocksStrings
    selectedId: string | null
    handoffs: readonly Handoff[]
    pending: number
    reveal: { key: string; at: number } | null
    newBoxLabel: string
    boxMoreLabel: string
    onSelect(agentId: string): void
    onBuildingMenu(key: string): void
    onNewBox(): void
}

function Row({ agent, strings, selected, onSelect }: { agent: ListAgent; strings: BlocksStrings; selected: boolean; onSelect(id: string): void }) {
    return (
        <li>
            <button type="button" className={`campus-row ${selected ? 'is-selected' : ''}`} data-agent={agent.id} aria-current={selected || undefined} onClick={() => onSelect(agent.id)}>
                {agent.picture ? <img src={agent.picture} alt="" className="campus-avatar" /> : <span className="campus-avatar campus-avatar-empty" aria-hidden="true" />}
                <span className="campus-row-name">{agent.name}</span>
                <span className={`campus-status campus-status-${agent.status}`}>{strings.look[agent.status]}</span>
            </button>
        </li>
    )
}

export function CampusList({ buildings, agents, strings, selectedId, handoffs, pending, reveal, newBoxLabel, boxMoreLabel, onSelect, onBuildingMenu, onNewBox }: Props) {
    const [query, setQuery] = useState('')
    const listRef = useRef<HTMLDivElement>(null)
    const q = query.trim().toLowerCase()
    const { shown, urgentShown } = useMemo(() => {
        const matches = (agent: ListAgent) => !q || agent.name.toLowerCase().includes(q) || agent.boxLabel.toLowerCase().includes(q)
        return {
            shown: buildings
                .map((building) => ({ ...building, floors: building.floors.map((floor) => ({ ...floor, agents: floor.agents.filter(matches) })).filter((floor) => floor.agents.length > 0) }))
                .filter((building) => building.floors.length > 0),
            urgentShown: needsYou(agents.values()).filter(matches),
        }
    }, [buildings, agents, q])

    // A building picked in the town: clear a search that would hide it, then bring it to the top.
    const revealed = useRef<number | null>(null)
    useEffect(() => {
        if (!reveal || revealed.current === reveal.at) return
        if (q) return setQuery('')
        revealed.current = reveal.at
        document.getElementById(`campus-b-${reveal.key}`)?.scrollIntoView({ block: 'start' })
    }, [reveal, q])

    // Read out every hand-off of a new read, once: names are taken when it arrives, and a repeat of
    // the same words still changes the text (a trailing zero-width space) so it is read again.
    const [announcement, setAnnouncement] = useState('')
    const named = useRef({ agents, strings })
    named.current = { agents, strings }
    useEffect(() => {
        if (handoffs.length === 0) return
        const { agents: byId, strings: words } = named.current
        const nameOf = (agentId: string | null) => (agentId ? byId.get(agentId)?.name : undefined)
        const text = handoffs.map((handoff) => fill(words.handoff, { from: nameOf(handoff.fromAgentId) ?? handoff.fromName ?? words.someone, to: nameOf(handoff.toAgentId) ?? words.someone })).join('. ')
        setAnnouncement((before) => (before === text ? `${text}\u200b` : text))
    }, [handoffs])

    const onKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
        if (!['ArrowDown', 'ArrowUp', 'Home', 'End'].includes(event.key)) return
        const rows = [...(listRef.current?.querySelectorAll<HTMLButtonElement>('.campus-row') ?? [])]
        if (rows.length === 0) return
        event.preventDefault()
        const at = rows.indexOf(document.activeElement as HTMLButtonElement)
        const next = event.key === 'Home' ? 0 : event.key === 'End' ? rows.length - 1 : Math.min(rows.length - 1, Math.max(0, at + (event.key === 'ArrowDown' ? 1 : -1)))
        rows[next].focus()
    }

    return (
        <div className="campus-list" ref={listRef} onKeyDown={onKeyDown}>
            <div className="campus-list-top">
                <input type="search" className="campus-search" placeholder={strings.search} aria-label={strings.search} value={query} onChange={(event) => setQuery(event.target.value)} />
                <button type="button" className="campus-button campus-button-small" onClick={onNewBox}>
                    {newBoxLabel}
                </button>
            </div>
            <div className="campus-list-scroll">
                {(urgentShown.length > 0 || (pending > 0 && !q)) && (
                    <section aria-labelledby="campus-needs-you">
                        <h2 id="campus-needs-you" className="campus-heading campus-heading-urgent">
                            {strings.needsYou}
                        </h2>
                        {pending > 0 && !q && <p className="campus-pending">{fill(strings.pending, { n: pending })}</p>}
                        <ul>
                            {urgentShown.map((agent) => (
                                <Row key={`urgent-${agent.id}`} agent={agent} strings={strings} selected={agent.id === selectedId} onSelect={onSelect} />
                            ))}
                        </ul>
                    </section>
                )}
                {shown.map((building) => (
                    <section key={building.key} aria-labelledby={`campus-b-${building.key}`}>
                        <div className="campus-heading-row">
                            <h2 id={`campus-b-${building.key}`} className="campus-heading">
                                {building.label}
                            </h2>
                            {building.key !== HQ_KEY && (
                                <button type="button" className="campus-menu-button" aria-label={fill(boxMoreLabel, { name: building.label })} onClick={() => onBuildingMenu(building.key)}>
                                    ⋯
                                </button>
                            )}
                        </div>
                        {building.floors.map((floor) => (
                            <div key={floor.label}>
                                <h3 className="campus-floor">{floor.label}</h3>
                                <ul>
                                    {floor.agents.map((agent) => (
                                        <Row key={agent.id} agent={agent} strings={strings} selected={agent.id === selectedId} onSelect={onSelect} />
                                    ))}
                                </ul>
                            </div>
                        ))}
                    </section>
                ))}
                {q && shown.length === 0 && urgentShown.length === 0 && <p className="campus-empty">{fill(strings.noMatch, { q: query.trim() })}</p>}
            </div>
            <p className="sr-only" aria-live="polite">
                {announcement}
            </p>
        </div>
    )
}

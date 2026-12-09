// [CREW-CUBED] Crew Campus. Added by Crew Cubed to its fork of Rerun (AGPL-3.0-only); not part of Rerun.
//
// The agent picked in the town or the list: picture, name, Box and status, and "Open chat", which
// brings the main window forward on that agent's own chat.

import { useEffect, useRef } from 'react'
import type { BlocksStrings } from '../../../shared/crew-blocks/strings'
import type { ListAgent } from './campus/model'

type Props = { agent: ListAgent; strings: BlocksStrings; onOpen(agentId: string): void; onClose(): void }

export function AgentCard({ agent, strings, onOpen, onClose }: Props) {
    const open = useRef<HTMLButtonElement>(null)
    useEffect(() => open.current?.focus(), [agent.id])

    return (
        <section className="campus-card" role="dialog" aria-labelledby="campus-card-name" onKeyDown={(event) => event.key === 'Escape' && onClose()}>
            <div className="campus-card-who">
                {agent.picture ? <img src={agent.picture} alt="" className="campus-card-picture" /> : <span className="campus-card-picture campus-avatar-empty" aria-hidden="true" />}
                <div className="min-w-0">
                    <h2 id="campus-card-name" className="truncate text-base font-semibold">
                        {agent.name}
                    </h2>
                    <p className="truncate text-sm text-muted-foreground">{agent.boxLabel}</p>
                    <p className={`campus-status campus-status-${agent.status}`}>{strings.look[agent.status]}</p>
                </div>
            </div>
            <div className="campus-card-actions">
                <button ref={open} type="button" className="campus-button campus-button-primary" onClick={() => onOpen(agent.id)}>
                    {strings.openChat}
                </button>
                <button type="button" className="campus-button" onClick={onClose}>
                    {strings.close}
                </button>
            </div>
        </section>
    )
}

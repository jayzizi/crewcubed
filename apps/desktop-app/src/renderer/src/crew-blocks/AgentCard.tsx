// [CREW-CUBED] Crew Campus. Added by Crew Cubed to its fork of Rerun (AGPL-3.0-only); not part of Rerun.
//
// The agent picked in the town or the list: picture, name, Box and status, "Open chat", which
// brings the main window forward on that agent's own chat, and the agent's menu from the main app.
// The main app gives the Chief of Staff no coworker menu, so it has none here either.

import { useEffect, useRef } from 'react'
import { actionsFor, type Action } from '../../../shared/crew-blocks/actions'
import type { Labels } from './labels'
import type { BlocksStrings } from '../../../shared/crew-blocks/strings'
import { CHIEF_ID } from '../../../shared/crew-blocks/types'
import type { ListAgent } from './campus/model'

type Props = { agent: ListAgent; labels: Labels; strings: BlocksStrings; onOpen(agentId: string): void; onAction(action: Action): void; onClose(): void }

export function AgentCard({ agent, labels, strings, onOpen, onAction, onClose }: Props) {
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
                    {labels.openChat}
                </button>
                <button type="button" className="campus-button" onClick={onClose}>
                    {strings.close}
                </button>
            </div>
            {agent.id !== CHIEF_ID && (
                <div className="campus-card-actions campus-card-menu" role="group" aria-label={strings.inMainApp}>
                    {actionsFor('agent').map((action) => (
                        <button key={action.id} type="button" className="campus-button campus-button-small" onClick={() => onAction(action)}>
                            {labels[action.id]}
                        </button>
                    ))}
                </div>
            )}
        </section>
    )
}

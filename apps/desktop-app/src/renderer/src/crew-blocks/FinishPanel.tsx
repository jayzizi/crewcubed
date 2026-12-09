// [CREW-CUBED] Crew Campus. Added by Crew Cubed to its fork of Rerun (AGPL-3.0-only); not part of Rerun.
//
// A change is finished in the main app, never here: the panel says where to click there, and
// "Go to the main app" opens the agent's chat (agent actions) or brings the main window forward.

import { useEffect, useRef } from 'react'
import type { Action } from '../../../shared/crew-blocks/actions'
import type { Labels } from './labels'
import { fill, type BlocksStrings } from '../../../shared/crew-blocks/strings'

export type Finishing = { action: Action; name: string; agentId: string | null }

type Props = { finishing: Finishing; labels: Labels; strings: BlocksStrings; onGo(): void; onCancel(): void }

export function stepsOf({ action, name }: Finishing, labels: Labels, strings: BlocksStrings): string[] {
    const label = labels[action.id]
    const words = { name, action: label, list: labels.boxList, board: labels.boardView, classic: labels.classicView }
    const where = fill(strings.steps[action.steps], words)
    return [where, ...(action.id === 'deleteBox' ? [strings.steps.deleteBox] : []), strings.steps.greyed]
}

export function FinishPanel({ finishing, labels, strings, onGo, onCancel }: Props) {
    const go = useRef<HTMLButtonElement>(null)
    useEffect(() => go.current?.focus(), [finishing])

    return (
        <section className="campus-card" role="dialog" aria-labelledby="campus-finish-title" onKeyDown={(event) => event.key === 'Escape' && onCancel()}>
            <div className="min-w-0">
                <h2 id="campus-finish-title" className="text-base font-semibold">
                    {fill(strings.finishTitle, { action: labels[finishing.action.id] })}
                </h2>
                {stepsOf(finishing, labels, strings).map((sentence) => (
                    <p key={sentence} className="campus-finish-step">
                        {sentence}
                    </p>
                ))}
            </div>
            <div className="campus-card-actions">
                <button ref={go} type="button" className="campus-button campus-button-primary" onClick={onGo}>
                    {strings.goToMain}
                </button>
                <button type="button" className="campus-button" onClick={onCancel}>
                    {strings.cancel}
                </button>
            </div>
        </section>
    )
}

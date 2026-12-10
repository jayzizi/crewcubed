// [CREW-CUBED] Crew Campus. Added by Crew Cubed to its fork of Rerun (AGPL-3.0-only); not part of Rerun.
//
// A Box's building, picked by its sign or from the list: the Box's own menu (Rename, Delete).

import { useEffect, useRef } from 'react'
import { actionsFor, type Action } from '../../../shared/crew-blocks/actions'
import type { Labels } from './labels'
import type { BlocksStrings } from '../../../shared/crew-blocks/strings'

type Props = { label: string; labels: Labels; strings: BlocksStrings; onAction(action: Action): void; onClose(): void }

export function BuildingCard({ label, labels, strings, onAction, onClose }: Props) {
    const first = useRef<HTMLButtonElement>(null)
    useEffect(() => first.current?.focus(), [label])

    return (
        <section className="campus-card" role="dialog" aria-labelledby="campus-building-name" onKeyDown={(event) => event.key === 'Escape' && onClose()}>
            <h2 id="campus-building-name" className="truncate text-base font-semibold">
                {label}
            </h2>
            <div className="campus-card-actions" role="group" aria-label={strings.inMainApp}>
                {actionsFor('box').map((action, i) => (
                    <button key={action.id} ref={i === 0 ? first : undefined} type="button" className="campus-button" onClick={() => onAction(action)}>
                        {labels[action.id]}
                    </button>
                ))}
                <button type="button" className="campus-button" onClick={onClose}>
                    {strings.close}
                </button>
            </div>
        </section>
    )
}

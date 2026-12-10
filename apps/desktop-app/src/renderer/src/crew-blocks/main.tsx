// [CREW-CUBED] Crew Campus. Added by Crew Cubed to its fork of Rerun (AGPL-3.0-only); not part of Rerun.
import { StrictMode, useCallback, useEffect, useMemo, useState } from 'react'
import { createRoot } from 'react-dom/client'
import { blocksStrings, fill, type BlocksStrings } from '../../../shared/crew-blocks/strings'
import type { CrewBlocksApi, Handoff, Snapshot, WindowStatus } from '../../../shared/crew-blocks/types'
import { AgentCard } from './AgentCard'
import { CampusCanvas } from './CampusCanvas'
import { CampusList } from './CampusList'
import { campusView } from './campus/model'
import type { Picked } from './campus/build'
import chiefPicture from './chief.png'
import '../styles.css'
import './campus.css'

declare global {
    interface Window {
        crewBlocks?: CrewBlocksApi
    }
}

function useDark(): boolean {
    const requested = new URLSearchParams(location.search).get('theme')
    const media = matchMedia('(prefers-color-scheme: dark)')
    const [dark, setDark] = useState(requested ? requested === 'dark' : media.matches)
    useEffect(() => {
        if (requested) return
        const change = () => setDark(media.matches)
        media.addEventListener('change', change)
        return () => media.removeEventListener('change', change)
    }, [media, requested])
    useEffect(() => void document.documentElement.classList.toggle('dark', dark), [dark])
    return dark
}

function useReducedMotion(): boolean {
    const media = useMemo(() => matchMedia('(prefers-reduced-motion: reduce)'), [])
    const [reduced, setReduced] = useState(media.matches)
    useEffect(() => {
        const change = () => setReduced(media.matches)
        media.addEventListener('change', change)
        return () => media.removeEventListener('change', change)
    }, [media])
    return reduced
}

function useNarrow(): boolean {
    const media = useMemo(() => matchMedia('(max-width: 767px)'), [])
    const [narrow, setNarrow] = useState(media.matches)
    useEffect(() => {
        const change = () => setNarrow(media.matches)
        media.addEventListener('change', change)
        return () => media.removeEventListener('change', change)
    }, [media])
    return narrow
}

function Campus() {
    const api = window.crewBlocks
    const [strings, setStrings] = useState<BlocksStrings>(blocksStrings(navigator.language))
    const [snapshot, setSnapshot] = useState<Snapshot | null>(null)
    const [status, setStatus] = useState<WindowStatus>({ state: document.hidden ? 'hidden' : 'front', onBattery: false })
    const [selectedId, setSelectedId] = useState<string | null>(null)
    const [listOpen, setListOpen] = useState(false)
    const [no3d, setNo3d] = useState<'none' | 'lost' | null>(null)
    const [focus, setFocus] = useState<{ agentId: string; at: number } | null>(null)
    const [reveal, setReveal] = useState<{ key: string; at: number } | null>(null)
    const narrow = useNarrow()
    const [handoffs, setHandoffs] = useState<Handoff[]>([])
    const dark = useDark()
    const reducedMotion = useReducedMotion()

    useEffect(() => {
        if (!api) return
        void api.locale().then((locale) => {
            setStrings(blocksStrings(locale))
            document.documentElement.lang = locale
        })
        void api.snapshot().then((first) => setSnapshot((current) => current ?? first))
        const offs = [api.onSnapshot(setSnapshot), api.onHandoffs(setHandoffs), api.onWindowStatus(setStatus)]
        return () => offs.forEach((off) => off())
    }, [api])

    useEffect(() => {
        document.title = strings.title
    }, [strings])

    const ready = snapshot && snapshot.note !== 'signed-out' && snapshot.note !== 'no-workspace'
    const view = useMemo(() => (ready ? campusView(snapshot, strings, chiefPicture) : null), [ready, snapshot, strings])
    const selected = selectedId ? (view?.agents.get(selectedId) ?? null) : null

    const announcement = useMemo(() => {
        const last = handoffs.at(-1)
        if (!last || !view) return ''
        const from = (last.fromAgentId && view.agents.get(last.fromAgentId)?.name) || last.fromName || strings.someone
        const to = view.agents.get(last.toAgentId)?.name ?? strings.someone
        return fill(strings.handoff, { from, to })
    }, [handoffs, view, strings])

    const onPick = useCallback((picked: Picked) => {
        if (picked.kind === 'agent') return setSelectedId(picked.agentId)
        setListOpen(true)
        setReveal({ key: picked.key, at: performance.now() })
    }, [])
    const onUnavailable = useCallback((reason: 'none' | 'lost') => setNo3d(reason), [])
    const onAvailable = useCallback(() => setNo3d(null), [])
    const select = (agentId: string) => {
        setSelectedId(agentId)
        setFocus({ agentId, at: performance.now() })
        setListOpen(false)
    }

    const hubLine = !snapshot ? strings.loading : snapshot.note === 'signed-out' ? strings.signedOut : snapshot.note === 'no-workspace' ? strings.noWorkspace : snapshot.note === 'unreachable' ? strings.unreachable : null
    const lines = [hubLine, no3d && view ? strings.noWebgl : null].filter((text): text is string => !!text)
    const card = selected && <AgentCard agent={selected} strings={strings} onOpen={(agentId) => api?.openAgent(agentId)} onClose={() => setSelectedId(null)} />

    return (
        <main className="flex h-full flex-col bg-background text-foreground">
            {view && (
                <div className={`campus relative min-h-0 flex-1 ${listOpen ? 'list-open' : ''} ${no3d ? 'no-3d' : ''}`}>
                    <div className="campus-stage">
                        {no3d !== 'none' && <CampusCanvas model={view.model} tiles={view.tiles} status={status} reducedMotion={reducedMotion} dark={dark} focus={focus} onPick={onPick} onUnavailable={onUnavailable} onAvailable={onAvailable} />}
                        <p className="campus-hint">{strings.hint}</p>
                        {!no3d && card}
                    </div>
                    <button type="button" className="campus-toggle campus-button" aria-expanded={listOpen} onClick={() => setListOpen((open) => !open)}>
                        {listOpen ? strings.hideList : strings.showList}
                    </button>
                    <aside className="campus-panel" aria-label={strings.agents} inert={narrow && !listOpen && !no3d}>
                        <CampusList buildings={view.buildings} agents={view.agents} strings={strings} selectedId={selectedId} announcement={announcement} reveal={reveal} onSelect={select} />
                        {no3d && card && <div className="campus-card-inline">{card}</div>}
                    </aside>
                </div>
            )}
            {lines.length > 0 && (
                <p role="status" className="campus-line">
                    {lines.join(' ')}
                </p>
            )}
        </main>
    )
}

createRoot(document.getElementById('root')!).render(
    <StrictMode>
        <Campus />
    </StrictMode>,
)

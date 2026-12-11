// [CREW-CUBED] Crew Campus. Added by Crew Cubed to its fork of Rerun (AGPL-3.0-only); not part of Rerun.
import { StrictMode, useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { createRoot } from 'react-dom/client'
import { blocksStrings, type BlocksStrings } from '../../../shared/crew-blocks/strings'
import { HQ_KEY, type CrewBlocksApi, type Handoff, type Snapshot, type WindowStatus } from '../../../shared/crew-blocks/types'
import { actionsFor, destinationOf, type Action } from '../../../shared/crew-blocks/actions'
import { AgentCard } from './AgentCard'
import { BuildingCard } from './BuildingCard'
import { CampusCanvas } from './CampusCanvas'
import { CampusList } from './CampusList'
import { FinishPanel, type Finishing } from './FinishPanel'
import { labelsFrom, loadLabels, type Labels } from './labels'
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
    const requested = useMemo(() => new URLSearchParams(location.search).get('theme'), [])
    const media = useMemo(() => matchMedia('(prefers-color-scheme: dark)'), [])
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
    const [labels, setLabels] = useState<Labels>(() => labelsFrom({}))
    const [buildingKey, setBuildingKey] = useState<string | null>(null)
    const [finishing, setFinishing] = useState<Finishing | null>(null)
    const dark = useDark()
    const reducedMotion = useReducedMotion()

    useEffect(() => {
        if (!api) return
        void api.locale().then((locale) => {
            setStrings(blocksStrings(locale))
            document.documentElement.lang = locale
            void loadLabels(locale).then(setLabels)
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

    // Where focus goes back to when the cards close: what opened the agent or building card, or the
    // Finish panel when it opened on its own (New Box); a panel opened from a card keeps the card's.
    const opener = useRef<HTMLElement | null>(null)
    const cardOpen = useRef(false)
    const remember = useCallback((keep: boolean) => {
        if (keep && cardOpen.current) return
        opener.current = document.activeElement instanceof HTMLElement && document.activeElement !== document.body ? document.activeElement : null
    }, [])
    const openBuilding = useCallback((key: string) => {
        remember(false)
        setListOpen(false)
        setFinishing(null)
        setSelectedId(null)
        setBuildingKey(key)
    }, [remember])
    const onPick = useCallback(
        (picked: Picked) => {
            remember(false)
            setFinishing(null)
            if (picked.kind === 'agent') {
                setBuildingKey(null)
                return setSelectedId(picked.agentId)
            }
            if (picked.key !== HQ_KEY) return openBuilding(picked.key)
            setListOpen(true)
            setReveal({ key: picked.key, at: performance.now() })
        },
        [openBuilding, remember],
    )
    const onUnavailable = useCallback((reason: 'none' | 'lost') => setNo3d(reason), [])
    const onAvailable = useCallback(() => setNo3d(null), [])
    const select = (agentId: string) => {
        remember(false)
        setFinishing(null)
        setBuildingKey(null)
        setSelectedId(agentId)
        setFocus({ agentId, at: performance.now() })
        setListOpen(false)
    }

    const hubLine = !snapshot ? strings.loading : snapshot.note === 'signed-out' ? strings.signedOut : snapshot.note === 'no-workspace' ? strings.noWorkspace : snapshot.note === 'unreachable' ? strings.unreachable : null
    const lines = [hubLine, no3d && view ? strings.noWebgl : null].filter((text): text is string => !!text)
    const building = buildingKey ? view?.buildings.find((found) => found.key === buildingKey) : undefined
    const finish = (action: Action, name: string, agentId: string | null) => {
        remember(true)
        setListOpen(false)
        setFinishing({ action, name, agentId })
    }
    const anyCard = !!(finishing || building || selected)
    cardOpen.current = anyCard
    useEffect(() => {
        if (anyCard || !opener.current) return
        const back = opener.current
        opener.current = null
        const target = back.isConnected && !back.closest('[inert]') ? back : document.querySelector<HTMLElement>('.campus-toggle')
        target?.focus()
    }, [anyCard])
    // A snapshot may remove what is open (deleted or moved in the main app): close it rather than keep a ghost.
    useEffect(() => {
        if (!view) return
        if (selectedId && !view.agents.has(selectedId)) setSelectedId(null)
        if (buildingKey && !view.buildings.some((found) => found.key === buildingKey)) setBuildingKey(null)
        if (finishing?.agentId && !view.agents.has(finishing.agentId)) setFinishing(null)
    }, [view, selectedId, buildingKey, finishing])
    const card = finishing ? (
        <FinishPanel
            finishing={finishing}
            labels={labels}
            strings={strings}
            onGo={() => {
                api?.takeMeThere(destinationOf(finishing.action, finishing.agentId))
                setFinishing(null)
                setBuildingKey(null)
            }}
            onCancel={() => setFinishing(null)}
        />
    ) : building ? (
        <BuildingCard label={building.label} labels={labels} strings={strings} onAction={(action) => finish(action, building.label, null)} onClose={() => setBuildingKey(null)} />
    ) : selected ? (
        <AgentCard agent={selected} labels={labels} strings={strings} onOpen={(agentId) => api?.openAgent(agentId)} onAction={(action) => finish(action, selected.name, selected.id)} onClose={() => setSelectedId(null)} />
    ) : null

    return (
        <main className="flex h-full flex-col bg-background text-foreground">
            <div className="campus-topbar">
                <button type="button" className="campus-button campus-button-small" onClick={() => api?.takeMeThere({ kind: 'box' })}>
                    ← {strings.backToChat}
                </button>
            </div>
            {view && (
                <div className={`campus relative min-h-0 flex-1 ${listOpen ? 'list-open' : ''} ${no3d ? 'no-3d' : ''}`}>
                    <div className="campus-stage">
                        {no3d !== 'none' && <CampusCanvas model={view.model} tiles={view.tiles} status={status} reducedMotion={reducedMotion} dark={dark} focus={focus} handoffs={handoffs} onPick={onPick} onUnavailable={onUnavailable} onAvailable={onAvailable} />}
                        <p className="campus-hint">{strings.hint}</p>
                        {!no3d && card}
                    </div>
                    <button type="button" className="campus-toggle campus-button" aria-expanded={listOpen} onClick={() => setListOpen((open) => !open)}>
                        {listOpen ? strings.hideList : strings.showList}
                    </button>
                    <aside className="campus-panel" aria-label={strings.agents} inert={narrow && !listOpen && !no3d}>
                        <CampusList buildings={view.buildings} agents={view.agents} strings={strings} selectedId={selectedId} handoffs={handoffs} pending={snapshot?.pending ?? 0} reveal={reveal} newBoxLabel={labels.newBox} boxMoreLabel={labels.boxMore} onSelect={select} onBuildingMenu={openBuilding} onNewBox={() => finish(actionsFor('town')[0], '', null)} />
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

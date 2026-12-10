// [CREW-CUBED] Blocks. Added by Crew Cubed to its fork of Rerun (AGPL-3.0-only); not part of Rerun.
import { StrictMode, useEffect, useMemo, useState } from 'react'
import { createRoot } from 'react-dom/client'
import { buildTown } from '../../../shared/crew-blocks/layout'
import { blocksStrings, fill, type BlocksStrings } from '../../../shared/crew-blocks/strings'
import type { CrewBlocksApi, Snapshot } from '../../../shared/crew-blocks/types'
import { Town } from './Town'
import '../styles.css'
import './blocks.css'

declare global {
    interface Window {
        crewBlocks?: CrewBlocksApi
    }
}

function applyTheme(): void {
    const requested = new URLSearchParams(location.search).get('theme')
    const media = matchMedia('(prefers-color-scheme: dark)')
    const apply = () => document.documentElement.classList.toggle('dark', requested ? requested === 'dark' : media.matches)
    apply()
    if (!requested) media.addEventListener('change', apply)
}

function Blocks() {
    const api = window.crewBlocks
    const [strings, setStrings] = useState<BlocksStrings>(blocksStrings(navigator.language))
    const [snapshot, setSnapshot] = useState<Snapshot | null>(null)
    const [hidden, setHidden] = useState(document.hidden)

    useEffect(() => {
        if (!api) return
        void api.locale().then((locale) => {
            setStrings(blocksStrings(locale))
            document.documentElement.lang = locale
        })
        void api.snapshot().then((first) => setSnapshot((current) => current ?? first))
        const off = api.onSnapshot(setSnapshot)
        const onVisibility = () => setHidden(document.hidden)
        document.addEventListener('visibilitychange', onVisibility)
        return () => {
            off()
            document.removeEventListener('visibilitychange', onVisibility)
        }
    }, [api])

    useEffect(() => {
        document.title = strings.title
    }, [strings])

    const town = useMemo(() => (snapshot && snapshot.note !== 'signed-out' && snapshot.note !== 'no-workspace' ? buildTown(snapshot, null, undefined, { unnamedBoxLabel: (n) => fill(strings.unnamedBox, { n }) }) : null), [snapshot, strings])
    const line = !snapshot ? strings.loading : snapshot.note === 'signed-out' ? strings.signedOut : snapshot.note === 'no-workspace' ? strings.noWorkspace : snapshot.note === 'unreachable' ? strings.unreachable : town?.readOnly ? strings.readOnly : null

    return (
        <main className={`flex h-full flex-col bg-background text-foreground ${hidden ? 'blocks-paused' : ''}`}>
            <div className="min-h-0 flex-1">{town && <Town town={town} strings={strings} onOpen={(agentId) => api?.openAgent(agentId)} />}</div>
            {line && (
                <p role="status" className="border-t px-4 py-2 text-center text-sm text-muted-foreground">
                    {line}
                </p>
            )}
        </main>
    )
}

applyTheme()
createRoot(document.getElementById('root')!).render(
    <StrictMode>
        <Blocks />
    </StrictMode>,
)

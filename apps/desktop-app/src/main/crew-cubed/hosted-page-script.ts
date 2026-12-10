import { rerunTextPatterns } from './rerun-text'
import { SIGN_IN_CREW, SIGN_IN_MIN_WIDTH, SIGN_IN_PATHS } from './signin-board'

// [CREW-CUBED] The script the desktop app adds to pages of the hosted app (hosted-page.ts). It runs once
// per document and keeps itself in step with the page's own navigation, which is client-side.
export function hostedPageScript(): string {
    const crew = SIGN_IN_CREW.map(({ image, side, x, y, scale }) => ({ image, side, x, y, scale }))
    return `(() => {
    if (window.__crewCubedHosted) return
    window.__crewCubedHosted = true
    const SIGN_IN = ${SIGN_IN_PATHS.toString()}
    const CREW = ${JSON.stringify(crew)}
    const MIN_WIDTH = ${SIGN_IN_MIN_WIDTH}
    const BOARD_ID = 'crew-cubed-sign-in-board'
    const RERUN_TEXTS = ${JSON.stringify(rerunTextPatterns())}.map((source) => new RegExp(source))

    // The hosted page's own texts that name Rerun, renamed where they stand.
    function renameText(node) {
        const text = node.nodeValue
        if (!text || !text.includes('Rerun')) return
        const trimmed = text.trim()
        if (RERUN_TEXTS.some((pattern) => pattern.test(trimmed))) node.nodeValue = text.replaceAll('Rerun', 'Crew Cubed')
    }
    function rename(root) {
        if (root.nodeType === Node.TEXT_NODE) return renameText(root)
        if (root.nodeType !== Node.ELEMENT_NODE || !root.textContent?.includes('Rerun')) return
        const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT)
        for (let node = walker.nextNode(); node; node = walker.nextNode()) renameText(node)
    }

    const style = document.createElement('style')
    style.textContent = '@keyframes crew-cubed-bob { 0%, 100% { transform: translateY(0) } 50% { transform: translateY(-8px) } }'
        + '#' + BOARD_ID + ' { position: fixed; inset: 0; pointer-events: none; z-index: 2147483000; overflow: hidden }'
        + '#' + BOARD_ID + ' img { position: absolute; animation: crew-cubed-bob 3.2s ease-in-out infinite; filter: drop-shadow(0 12px 18px rgba(20, 20, 60, 0.14)) }'
        + '@media (prefers-reduced-motion: reduce) { #' + BOARD_ID + ' img { animation: none } }'

    function board() {
        let node = document.getElementById(BOARD_ID)
        if (node) return node
        node = document.createElement('div')
        node.id = BOARD_ID
        node.setAttribute('aria-hidden', 'true')
        CREW.forEach((cube, index) => {
            const img = document.createElement('img')
            img.src = cube.image
            img.alt = ''
            img.dataset.side = cube.side
            img.dataset.x = String(cube.x)
            img.dataset.y = String(cube.y)
            img.dataset.scale = String(cube.scale)
            img.style.animationDelay = (index * 0.45) + 's'
            node.appendChild(img)
        })
        return node
    }

    function place(node) {
        const largest = Math.min(150, window.innerWidth * 0.1, window.innerHeight * 0.18)
        for (const img of node.querySelectorAll('img')) {
            const size = largest * Number(img.dataset.scale)
            img.style.width = size + 'px'
            img.style.height = size + 'px'
            const across = window.innerWidth * Number(img.dataset.x) - size / 2
            img.style.left = img.dataset.side === 'left' ? across + 'px' : 'auto'
            img.style.right = img.dataset.side === 'right' ? across + 'px' : 'auto'
            img.style.top = (window.innerHeight * Number(img.dataset.y) - size / 2) + 'px'
        }
    }

    function update() {
        const show = SIGN_IN.test(location.pathname) && window.innerWidth >= MIN_WIDTH
        const existing = document.getElementById(BOARD_ID)
        if (!show) { existing?.remove(); return }
        if (!style.isConnected) document.head.appendChild(style)
        const node = board()
        place(node)
        if (!node.isConnected) document.body.appendChild(node)
    }

    let queued = false
    const soon = () => {
        if (queued) return
        queued = true
        requestAnimationFrame(() => { queued = false; update() })
    }
    new MutationObserver((records) => {
        for (const record of records) {
            if (record.type === 'characterData') renameText(record.target)
            else for (const node of record.addedNodes) rename(node)
        }
        soon()
    }).observe(document.documentElement, { childList: true, subtree: true, characterData: true })
    if (document.body) rename(document.body)
    window.addEventListener('popstate', soon)
    for (const name of ['pushState', 'replaceState']) {
        const original = history[name]
        history[name] = function (...args) { const result = original.apply(this, args); soon(); return result }
    }
    window.addEventListener('resize', soon)
    update()
})()`
}

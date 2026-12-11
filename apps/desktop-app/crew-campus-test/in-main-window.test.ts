import { describe, expect, it, vi } from 'vitest'

vi.mock('electron', () => ({ shell: {}, WebContentsView: class {}, app: { getPath: () => '' } }))
vi.mock('../src/main/main-window', () => ({ TITLE_BAR_HEIGHT: { mac: 28, win: 32, linux: 32 } }))
vi.mock('../src/main/session', () => ({ prepareSession: () => undefined }))

const { campusBounds, sidebarEdge, SIDEBAR_PROBE } = await import('../src/main/crew-blocks/window')

describe('Crew Campus inside the main window', () => {
    it('takes the sidebar edge only when it is a real place in the page', () => {
        expect(sidebarEdge(240, 1280)).toBe(240)
        for (const answer of [0, -5, 1280, 4000, Number.NaN, Number.POSITIVE_INFINITY, '240', null, undefined, { right: 240 }]) expect(sidebarEdge(answer, 1280)).toBe(0)
    })

    it('sits right of the sidebar and below the title bar strip, scaled by the page zoom', () => {
        expect(campusBounds({ width: 1280, height: 845 }, 240, 1, 28)).toEqual({ x: 240, y: 28, width: 1040, height: 817 })
        expect(campusBounds({ width: 1280, height: 845 }, 240, 1.25, 32)).toEqual({ x: 300, y: 32, width: 980, height: 813 })
        expect(campusBounds({ width: 1000, height: 600 }, 0, 1, 0)).toEqual({ x: 0, y: 0, width: 1000, height: 600 })
    })

    it('never leaves the view without a width', () => {
        expect(campusBounds({ width: 360, height: 600 }, 2000, 1, 28).width).toBeGreaterThan(0)
    })

    it('probes layout only', () => {
        expect(SIDEBAR_PROBE).not.toMatch(/textContent|innerText|innerHTML|value|cookie|localStorage|fetch/)
    })
})

// [CREW-CUBED] Blocks. Added by Crew Cubed to its fork of Rerun (AGPL-3.0-only); not part of Rerun.
import { readFileSync } from 'node:fs'
import { describe, expect, it, vi } from 'vitest'
import { hubGet, readAgents, readBoxes, resolveWorkspace, snapshotFrom, withMoods, type HubFetcher } from '../src/main/crew-blocks/data'
import { allowPictures, forgetPictures, keptAsIs, loadPicture, MAX_PICTURE_BYTES, pictureAddress, pictureKindOf } from '../src/main/crew-blocks/pictures'

const sizeTag = (data: string, px: number) => `${px}:${data}`

const ok = (body: unknown) => new Response(JSON.stringify(body), { status: 200, headers: { 'content-type': 'application/json' } })

describe('hubGet', () => {
    it('sends GET only, with the workspace header and the session cookies', async () => {
        const fetcher = vi.fn<HubFetcher>(async () => ok([]))
        await hubGet(fetcher, 'https://app.crewcubed.com', '/api/v1/agents', '7')
        expect(fetcher).toHaveBeenCalledWith('https://app.crewcubed.com/api/v1/agents', { method: 'GET', headers: { accept: 'application/json', 'x-workspace-id': '7' }, credentials: 'include' })
    })
    it('never leaves /api/v1', async () => {
        const fetcher = vi.fn<HubFetcher>(async () => ok([]))
        expect(await hubGet(fetcher, 'https://app.crewcubed.com', '/admin', null)).toEqual({ status: 'failed' })
        expect(fetcher).not.toHaveBeenCalled()
    })
    it('tells a signed-out answer from a failure', async () => {
        expect(await hubGet(async () => new Response(null, { status: 401 }), 'h', '/api/v1/boxes', null)).toEqual({ status: 'signed-out' })
        expect(await hubGet(async () => new Response(null, { status: 502 }), 'h', '/api/v1/boxes', null)).toEqual({ status: 'failed' })
        expect(await hubGet(async () => { throw new Error('offline') }, 'h', '/api/v1/boxes', null)).toEqual({ status: 'failed' })
    })
    it('is the only network call in data.ts, and it has no other method', () => {
        const source = readFileSync(new URL('../src/main/crew-blocks/data.ts', import.meta.url), 'utf8')
        expect(source).not.toMatch(/method:\s*'(POST|PUT|PATCH|DELETE)'/)
        expect(source.match(/fetcher\(/g)).toHaveLength(1)
        for (const file of ['handoffs.ts', 'register.ts']) {
            const other = readFileSync(new URL(`../src/main/crew-blocks/${file}`, import.meta.url), 'utf8')
            expect(other).not.toMatch(/method:\s*'(POST|PUT|PATCH|DELETE)'|ipcRenderer|\.post\(/)
        }
    })
})

describe('reading the hub', () => {
    it('keeps the template id and a full look', () => {
        const look = { eyes: 'dot', mouth: 'smile', color: '#3366ff' }
        const [agent] = readAgents([{ id: 'a', name: 'A', spaceId: 'b', templateId: 'tpl-zee', disabledAt: null, look }])
        expect(agent.templateId).toBe('tpl-zee')
        expect(agent.look).toEqual(look)
        expect(readAgents([{ id: 'a', spaceId: 'b', look: { ...look, eyes: 'from-a-newer-hub', image: { id: 'i', url: '/coworker-images/i.png' } } }])[0]).toMatchObject({ look: null, picture: '/coworker-images/i.png' })
    })
    it('keeps agents with an unknown status and reads their picture', () => {
        const agents = readAgents([
            { id: 'a', name: 'Ava', spaceId: 'box', status: 'brand-new-status', disabledAt: null, look: { image: { id: 'x', url: '/coworker-images/a.png' } } },
            { id: 'b', spaceId: 'box', disabledAt: '2026-01-01' },
            { name: 'no id' },
        ])
        expect(agents).toEqual([
            { id: 'a', name: 'Ava', boxId: 'box', status: 'brand-new-status', disabled: false, picture: '/coworker-images/a.png', pictureKind: 'cutout', templateId: null, look: null },
            { id: 'b', name: 'b', boxId: 'box', status: null, disabled: true, picture: null, pictureKind: 'buddy', templateId: null, look: null },
        ])
    })
    it('reads Boxes and drops junk', () => {
        expect(readBoxes([{ id: 'b', name: null, createdAt: '2026' }, 5, { name: 'x' }])).toEqual([{ id: 'b', name: null, createdAt: '2026' }])
        expect(readBoxes({})).toEqual([])
    })
    it('resolves the workspace from the dock key, then by name, then a lone workspace', () => {
        const list = [{ id: 7, name: 'Acme' }, { id: 9, name: 'Beta' }]
        expect(resolveWorkspace('9', list)).toBe('9')
        expect(resolveWorkspace('Acme', list)).toBe('7')
        expect(resolveWorkspace(null, list)).toBeNull()
        expect(resolveWorkspace(null, [{ id: 3 }])).toBe('3')
        expect(resolveWorkspace('5', list)).toBeNull()
    })
    it('merges the dock moods, and the Chief of Staff is idle without one', () => {
        const listed = readAgents([{ id: 'a', name: 'A', spaceId: 'b', status: 'idle', disabledAt: null }])
        const first = snapshotFrom('7', [], listed, null, 'https://hub', 3)
        expect(first.pending).toBe(3)
        expect(first.agents[0].status).toBe('idle')
        expect(first.chief.status).toBe('idle')
        const live = withMoods(first, listed, { coworkers: [{ id: 'a', name: 'A', mood: 'waiting', pending: 1 }, { id: 'chief-of-staff', name: 'C', mood: 'working', pending: 0 }] })
        expect(live.agents[0].status).toBe('waiting')
        expect(live.chief.status).toBe('working')
    })
})

describe('pictures', () => {
    it('makes /coworker-images/ absolute on the hub and refuses other schemes', () => {
        expect(pictureAddress('/coworker-images/a.png', 'https://app.crewcubed.com')).toBe('https://app.crewcubed.com/coworker-images/a.png')
        expect(pictureAddress('javascript:alert(1)', 'https://h')).toBeNull()
        expect(pictureAddress('file:///etc/passwd', 'https://h')).toBeNull()
        expect(pictureAddress('http://other/a.png', 'https://h')).toBeNull()
        expect(pictureAddress('http://localhost:3000/a.png', 'http://localhost:3000')).toBe('http://localhost:3000/a.png')
    })
    it('fetches only addresses in the latest agent list', async () => {
        forgetPictures()
        allowPictures(['https://cdn/a.png'])
        const fetcher = vi.fn(async () => new Response(new Uint8Array([1, 2]), { headers: { 'content-type': 'image/png' } }))
        expect(await loadPicture('https://evil/b.png', fetcher, sizeTag)).toBeNull()
        expect(fetcher).not.toHaveBeenCalled()
        expect(await loadPicture('https://cdn/a.png', fetcher, sizeTag)).toEqual({ card256: '256:data:image/png;base64,AQI=', tile128: '128:data:image/png;base64,AQI=' })
    })
    it('refuses what is not a picture or is too big', async () => {
        forgetPictures()
        allowPictures(['https://cdn/html', 'https://cdn/big', 'https://cdn/endless'])
        expect(await loadPicture('https://cdn/html', async () => new Response('<html>', { headers: { 'content-type': 'text/html' } }), sizeTag)).toBeNull()
        expect(await loadPicture('https://cdn/big', async () => new Response(new Uint8Array(MAX_PICTURE_BYTES + 1), { headers: { 'content-type': 'image/png' } }), sizeTag)).toBeNull()
        // No content-length: the body is cut off at the cap instead of read whole.
        let pulled = 0
        const endless = new ReadableStream<Uint8Array>({ pull: (controller) => { pulled += 1; controller.enqueue(new Uint8Array(512 * 1024)) } })
        expect(await loadPicture('https://cdn/endless', async () => new Response(endless, { headers: { 'content-type': 'image/png' } }), sizeTag)).toBeNull()
        expect(pulled).toBeLessThan(10)
    })
    it('gives up on a picture that cannot be decoded, so the agent is drawn as its buddy', async () => {
        forgetPictures()
        allowPictures(['https://cdn/odd.avif'])
        const fetcher = async () => new Response(new Uint8Array([1]), { headers: { 'content-type': 'image/avif' } })
        expect(await loadPicture('https://cdn/odd.avif', fetcher, () => null)).toBeNull()
    })
    it('passes a WebP picture the main process cannot decode to the window as it came', async () => {
        forgetPictures()
        allowPictures(['https://cdn/library.webp'])
        const fetcher = async () => new Response(new Uint8Array([1, 2]), { headers: { 'content-type': 'image/webp' } })
        // Electron's nativeImage reads PNG and JPEG only: register.ts falls back to keptAsIs.
        const resize = (dataUrl: string) => keptAsIs(dataUrl)
        expect(await loadPicture('https://cdn/library.webp', fetcher, resize)).toEqual({ card256: 'data:image/webp;base64,AQI=', tile128: 'data:image/webp;base64,AQI=' })
        expect(keptAsIs('data:image/png;base64,AQI=')).toBeNull()
    })
    it('cuts out a library picture and shows an upload it wears flat', () => {
        expect(pictureKindOf(null, null)).toBe('buddy')
        expect(pictureKindOf(null, 'u')).toBe('buddy')
        expect(pictureKindOf('lib', null)).toBe('cutout')
        expect(pictureKindOf('lib', 'u')).toBe('cutout')
        expect(pictureKindOf('u', 'u')).toBe('upload')
    })
})

// [CREW-CUBED] Blocks. Added by Crew Cubed to its fork of Rerun (AGPL-3.0-only); not part of Rerun.
//
// Agents' chat pictures for the Crew Campus window. Only addresses that appear in the latest agent
// list are fetched, through the main window's session, up to 2 MB each, and handed over as data:
// URLs (the local pages' CSP allows nothing else) in two sizes: 256 px for the card, 128 px for the
// 3D atlas. Nothing is written to disk.

import type { PictureKind } from '../../shared/crew-blocks/types'

export const MAX_PICTURE_BYTES = 2 * 1024 * 1024
const MAX_CACHED = 200

type Fetcher = (url: string) => Promise<Response>

// Resizes a picture to a square of `px`, null when it can't be decoded. register.ts passes one built
// on nativeImage, which keeps this file free of Electron.
export type Resizer = (dataUrl: string, px: number) => string | null

export type SizedPicture = { card256: string; tile128: string }

const cache = new Map<string, SizedPicture>()
const failed = new Set<string>()
let allowed = new Set<string>()

// The picture address of an agent, made absolute against the hub. null for anything that isn't an
// https address or a /coworker-images/ path on the hub (plain http only on the hub itself: a local install).
export function pictureAddress(raw: string | null | undefined, hubOrigin: string): string | null {
    if (!raw) return null
    try {
        const url = raw.startsWith('/coworker-images/') ? new URL(raw, hubOrigin) : new URL(raw)
        return url.protocol === 'https:' || (url.protocol === 'http:' && url.origin === new URL(hubOrigin).origin) ? url.toString() : null
    } catch {
        return null
    }
}

export function allowPictures(addresses: Iterable<string>): void {
    allowed = new Set(addresses)
}

// The library picture it wears is cut out of its background; one the person uploaded is shown flat.
// An upload it wears is also its `image`, with the same id.
export function pictureKindOf(imageId: string | null, uploadId: string | null): PictureKind {
    if (!imageId) return 'buddy'
    return uploadId === imageId ? 'upload' : 'cutout'
}

// Electron's nativeImage only decodes PNG and JPEG, and the hub's library pictures are WebP. A
// picture it can't read in one of the types the window's Chromium can is passed on as it came (at
// most MAX_PICTURE_BYTES): the card and the 3D atlas draw it at their own size.
export function keptAsIs(dataUrl: string): string | null {
    return /^data:image\/(webp|gif|avif);base64,/.test(dataUrl) ? dataUrl : null
}

export function cachedPicture(address: string): SizedPicture | null {
    return cache.get(address) ?? null
}

// Resolves to both sizes, or null when the address isn't allowed, the answer isn't a picture, it is
// too big or it can't be decoded (the agent is then drawn as its buddy). A failed address isn't
// asked again until the list changes it.
export async function loadPicture(address: string, fetcher: Fetcher, resize: Resizer): Promise<SizedPicture | null> {
    if (!allowed.has(address)) return null
    const hit = cache.get(address)
    if (hit) return hit
    if (failed.has(address)) return null
    try {
        const response = await fetcher(address)
        const type = (response.headers.get('content-type') ?? '').split(';')[0].trim()
        const length = Number(response.headers.get('content-length') ?? 0)
        if (!response.ok || !/^image\/(png|jpeg|webp|gif|avif)$/.test(type) || length > MAX_PICTURE_BYTES) throw new Error('refused')
        const bytes = await readCapped(response, MAX_PICTURE_BYTES)
        const data = `data:${type};base64,${bytes.toString('base64')}`
        const card256 = resize(data, 256)
        const tile128 = resize(data, 128)
        if (!card256 || !tile128) throw new Error('undecodable')
        const sized = { card256, tile128 }
        if (cache.size >= MAX_CACHED) cache.delete(cache.keys().next().value as string)
        cache.set(address, sized)
        return sized
    } catch {
        failed.add(address)
        return null
    }
}

// Stops reading as soon as the body passes the cap, whatever content-length claimed.
async function readCapped(response: Response, max: number): Promise<Buffer> {
    if (!response.body) throw new Error('empty')
    const reader = response.body.getReader()
    const chunks: Uint8Array[] = []
    let total = 0
    for (;;) {
        const { done, value } = await reader.read()
        if (done) break
        total += value.byteLength
        if (total > max) {
            await reader.cancel()
            throw new Error('too big')
        }
        chunks.push(value)
    }
    return Buffer.concat(chunks)
}

export function forgetPictures(): void {
    cache.clear()
    failed.clear()
    allowed = new Set()
}

// [CREW-CUBED] Blocks. Added by Crew Cubed to its fork of Rerun (AGPL-3.0-only); not part of Rerun.
//
// Agents' chat pictures for the Blocks window. Only addresses that appear in the latest agent list
// are fetched, through the main window's session, up to 2 MB each, and handed over as data: URLs
// (the local pages' CSP allows nothing else). Nothing is written to disk.

export const MAX_PICTURE_BYTES = 2 * 1024 * 1024
const MAX_CACHED = 200

type Fetcher = (url: string) => Promise<Response>

const cache = new Map<string, string>()
const failed = new Set<string>()
let allowed = new Set<string>()

// The picture address of an agent, made absolute against the hub. null for anything that isn't an
// http(s) address or a /coworker-images/ path on the hub.
export function pictureAddress(raw: string | null | undefined, hubOrigin: string): string | null {
    if (!raw) return null
    try {
        const url = raw.startsWith('/coworker-images/') ? new URL(raw, hubOrigin) : new URL(raw)
        return url.protocol === 'https:' || url.protocol === 'http:' ? url.toString() : null
    } catch {
        return null
    }
}

export function allowPictures(addresses: Iterable<string>): void {
    allowed = new Set(addresses)
}

export function cachedPicture(address: string): string | null {
    return cache.get(address) ?? null
}

// Resolves to the data: URL, or null when the address isn't allowed, the answer isn't a picture or
// it is too big. A failed address isn't asked again until the list changes it.
export async function loadPicture(address: string, fetcher: Fetcher): Promise<string | null> {
    if (!allowed.has(address)) return null
    const hit = cache.get(address)
    if (hit) return hit
    if (failed.has(address)) return null
    try {
        const response = await fetcher(address)
        const type = (response.headers.get('content-type') ?? '').split(';')[0].trim()
        const length = Number(response.headers.get('content-length') ?? 0)
        if (!response.ok || !/^image\/(png|jpeg|webp|gif|avif)$/.test(type) || length > MAX_PICTURE_BYTES) throw new Error('refused')
        const bytes = Buffer.from(await response.arrayBuffer())
        if (bytes.length > MAX_PICTURE_BYTES) throw new Error('too big')
        const data = `data:${type};base64,${bytes.toString('base64')}`
        if (cache.size >= MAX_CACHED) cache.delete(cache.keys().next().value as string)
        cache.set(address, data)
        return data
    } catch {
        failed.add(address)
        return null
    }
}

export function forgetPictures(): void {
    cache.clear()
    failed.clear()
    allowed = new Set()
}

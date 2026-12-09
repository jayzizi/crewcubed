// [CREW-CUBED] Crew Campus. Added by Crew Cubed to its fork of Rerun (AGPL-3.0-only); not part of Rerun.
//
// The office look of each building: floor, walls, desks, rug and wall decor. A Box's look is picked
// from its id, so it never changes when the Box is renamed. Colours come from the approved mockup.

export type DeskStyle = 'glass' | 'wood' | 'round' | 'steel' | 'standing'
export type DecorKind = 'tv' | 'art' | 'neon' | 'shelf' | 'board' | 'clock' | 'rack'
export type OfficeTheme = { name: string; floor: number; wall: number; desk: number; deskStyle: DeskStyle; rug: number; decor: readonly DecorKind[] }

export const HQ_THEME: OfficeTheme = { name: 'hq', floor: 0xe8e4f7, wall: 0xdcd6ff, desk: 0xffffff, deskStyle: 'glass', rug: 0x4a35ec, decor: ['tv', 'art', 'neon', 'shelf'] }

export const THEMES: readonly OfficeTheme[] = [
    { name: 'harbor', floor: 0x6b4a32, wall: 0x2b3756, desk: 0xe8e8ee, deskStyle: 'glass', rug: 0x3fa7ff, decor: ['tv', 'board', 'art', 'tv'] },
    { name: 'garden', floor: 0xc9b28f, wall: 0xcfe3d4, desk: 0xc9a57a, deskStyle: 'wood', rug: 0x22b8a0, decor: ['art', 'tv', 'shelf', 'clock'] },
    { name: 'studio', floor: 0xeadfd6, wall: 0xf6c9d8, desk: 0xffffff, deskStyle: 'round', rug: 0xe2559b, decor: ['neon', 'tv', 'art', 'board'] },
    { name: 'works', floor: 0x8d9099, wall: 0xa0523d, desk: 0x5c6370, deskStyle: 'steel', rug: 0xf3a53b, decor: ['board', 'tv', 'shelf', 'clock'] },
    { name: 'ledger', floor: 0xf2efe9, wall: 0xefe6d2, desk: 0x6b2e1f, deskStyle: 'wood', rug: 0x7d8cff, decor: ['tv', 'art', 'clock', 'shelf'] },
    { name: 'server', floor: 0x2b2f3d, wall: 0x3a3f52, desk: 0x1b1f2c, deskStyle: 'standing', rug: 0xa66bff, decor: ['rack', 'tv', 'neon', 'rack'] },
    { name: 'library', floor: 0xa47551, wall: 0x3f5e4a, desk: 0xc9a57a, deskStyle: 'wood', rug: 0x8fa3b8, decor: ['shelf', 'shelf', 'tv', 'art'] },
    { name: 'chambers', floor: 0x5a3a24, wall: 0x6b1f2e, desk: 0x3d2416, deskStyle: 'wood', rug: 0x56c271, decor: ['shelf', 'art', 'clock', 'shelf'] },
    { name: 'loft', floor: 0xd8d2c4, wall: 0x2f4858, desk: 0xf4f1ea, deskStyle: 'standing', rug: 0xff7a59, decor: ['art', 'board', 'tv', 'neon'] },
]

// FNV-1a over the id: the same id gives the same look on every computer.
export function themeIndex(boxId: string): number {
    let hash = 0x811c9dc5
    for (let i = 0; i < boxId.length; i++) {
        hash ^= boxId.charCodeAt(i)
        hash = Math.imul(hash, 0x01000193) >>> 0
    }
    return hash % THEMES.length
}

export function themeFor(boxId: string): OfficeTheme {
    return THEMES[themeIndex(boxId)]
}

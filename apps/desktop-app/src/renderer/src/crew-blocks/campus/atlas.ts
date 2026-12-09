// [CREW-CUBED] Crew Campus. Added by Crew Cubed to its fork of Rerun (AGPL-3.0-only); not part of Rerun.
//
// Where each agent's 128 px tile sits in the 2048 px atlas pages. A key keeps its cell while it stays
// in the town, so a new snapshot redraws only the tiles that changed.

export const TILE = 128
export const PAGE = 2048
export const PER_ROW = PAGE / TILE
export const PER_PAGE = PER_ROW * PER_ROW

// `u`, `v` and `size` are texture coordinates of the cell (v from the bottom, as three.js reads a
// canvas it flips).
export type AtlasCell = { page: number; index: number; u: number; v: number; size: number }

export function cellAt(page: number, index: number): AtlasCell {
    const col = index % PER_ROW
    const row = Math.floor(index / PER_ROW)
    const size = TILE / PAGE
    return { page, index, u: col * size, v: 1 - (row + 1) * size, size }
}

export class AtlasLayout {
    private cells = new Map<string, AtlasCell>()

    // The cells for `keys`: kept ones first, then the free cells in order. Returns the keys whose
    // cell is new and must be drawn.
    place(keys: readonly string[]): { cells: ReadonlyMap<string, AtlasCell>; fresh: string[] } {
        const wanted = new Set(keys)
        for (const key of [...this.cells.keys()]) if (!wanted.has(key)) this.cells.delete(key)
        const taken = new Set([...this.cells.values()].map((cell) => cell.page * PER_PAGE + cell.index))
        const fresh: string[] = []
        let next = 0
        for (const key of keys) {
            if (this.cells.has(key)) continue
            while (taken.has(next)) next++
            taken.add(next)
            this.cells.set(key, cellAt(Math.floor(next / PER_PAGE), next % PER_PAGE))
            fresh.push(key)
        }
        return { cells: this.cells, fresh }
    }

    pages(): number {
        let top = -1
        for (const cell of this.cells.values()) top = Math.max(top, cell.page)
        return top + 1
    }
}

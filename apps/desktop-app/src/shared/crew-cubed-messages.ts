// [CREW-CUBED] Rerun's desktop texts still name Rerun in a few places ("Use Rerun Cloud", "not a Rerun
// server", the rerun.example.com example), in every language. Renaming them when the texts load keeps
// packages/i18n exactly as Rerun ships it, so a Rerun update to those files merges without a clash.
// `{brand}` is already filled in by then: only Rerun's leftover names change.

type Tree = { [key: string]: unknown }

const LEFTOVERS: [RegExp, (brandName: string) => string][] = [
    [/Rerun Cloud/g, brandName => brandName],
    [/rerun\.example\.com/g, () => 'app.crewcubed.com'],
    [/Rerun/g, brandName => brandName],
]

export function renameRerun<T>(value: T, brandName: string): T {
    if (typeof value === 'string') return LEFTOVERS.reduce<string>((text, [pattern, name]) => text.replace(pattern, name(brandName)), value) as T
    if (Array.isArray(value)) return value.map(item => renameRerun(item, brandName)) as T
    if (value !== null && typeof value === 'object') return Object.fromEntries(Object.entries(value as Tree).map(([key, item]) => [key, renameRerun(item, brandName)])) as T
    return value
}

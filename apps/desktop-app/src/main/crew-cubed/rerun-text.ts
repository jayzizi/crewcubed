// [CREW-CUBED] The hosted page's desktop texts that name Rerun (the Preferences "Desktop app" section,
// the update and permission lines), in every language: packages/i18n/messages/*/desktopShell.json.
// Only a text that is one of these, whole, is changed, so nothing a person or an agent wrote is.

type Tree = { [key: string]: string | Tree }
const packs = import.meta.glob<{ default: Tree }>('../../../../../packages/i18n/messages/*/desktopShell.json', { eager: true })

function strings(tree: Tree, found: string[]): string[] {
    for (const [key, value] of Object.entries(tree)) {
        if (key === '_context') continue
        if (typeof value === 'string') {
            if (value.includes('Rerun') || value.includes('{brand}')) found.push(value)
        } else strings(value, found)
    }
    return found
}

// A version number, as {version} is filled in: 0.11.0, 0.12.0-beta.1.
const VERSION = '\\d+(?:\\.\\d+)+(?:[-+][\\w.]+)?'

// Each text as a pattern matching the whole of a text node; {brand} matches Rerun (the page's name for the
// product outside an organization's workspace), {version} a version, any other {placeholder} anything.
export function rerunTextPatterns(): string[] {
    const all = new Set<string>()
    for (const pack of Object.values(packs)) for (const text of strings(pack.default, [])) all.add(text)
    const escape = (part: string) => part.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
    return [...all].map((text) => {
        const pieces = text.split(/(\{[^}]+\})/).map((piece) => (piece === '{brand}' ? 'Rerun' : piece === '{version}' ? VERSION : piece.startsWith('{') ? '.+?' : escape(piece)))
        return '^' + pieces.join('') + '$'
    })
}

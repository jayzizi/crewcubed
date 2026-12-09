// [CREW-CUBED] Crew Campus. Added by Crew Cubed to its fork of Rerun (AGPL-3.0-only); not part of Rerun.
//
// Zee, Magnus, Otto and Ruby: Crew Cubed's own Core Crew agents. A hired one sits on its own floor of
// Crew HQ. They are known by the template they were hired from; the ids come from the Core Crew
// templates once those are published. While this list is empty, the floor isn't drawn and those
// agents sit in their Boxes like any other.

export const FOUR_TEMPLATE_IDS: readonly string[] = []

export function isOfTheFour(agent: { templateId?: string | null }, ids: readonly string[] = FOUR_TEMPLATE_IDS): boolean {
    return !!agent.templateId && ids.includes(agent.templateId)
}

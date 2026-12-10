import { router, useLocalSearchParams } from 'expo-router'

import { CoworkerCubeSheet } from '@/components/coworker/CoworkerCubeSheet'

// A coworker's appearance, from its card. Crew Cubed's own: the cube a coworker wears is picked on the
// web, out of the organization's library.
export default function CoworkerLookSheet() {
    const { id: agentId } = useLocalSearchParams<{ id: string }>()
    return <CoworkerCubeSheet agentId={agentId} onClose={() => router.back()} />
}

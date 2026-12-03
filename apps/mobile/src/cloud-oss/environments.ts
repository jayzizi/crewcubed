import type { Environment } from '@/config/environment'
import { DEFAULT_API_URL, DEFAULT_SUPABASE_PUBLISHABLE_KEY, DEFAULT_SUPABASE_URL } from '@/config/brand'

// A build points at the Crew Cubed hub unless EXPO_PUBLIC_API_URL, EXPO_PUBLIC_SUPABASE_URL and
// EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY were set when the bundle was built.
function hubOf(name: Environment['name']): Environment {
    return {
        name,
        apiUrl: process.env.EXPO_PUBLIC_API_URL ?? DEFAULT_API_URL,
        supabaseUrl: process.env.EXPO_PUBLIC_SUPABASE_URL ?? DEFAULT_SUPABASE_URL,
        supabasePublishableKey: process.env.EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY ?? DEFAULT_SUPABASE_PUBLISHABLE_KEY,
    }
}

export const PRODUCTION = hubOf('production')
export const PREVIEW = hubOf('preview')
export const STAGING = hubOf('staging')

// No product analytics unless the build names its own PostHog project.
export const POSTHOG_TOKEN = process.env.EXPO_PUBLIC_POSTHOG_TOKEN ?? ''

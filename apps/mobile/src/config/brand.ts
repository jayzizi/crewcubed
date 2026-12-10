// Crew Cubed, the product this fork ships. The code is Rerun under AGPL-3.0; the name, logo and
// store listing are not. Values here are the defaults. Env vars still override the hub and the
// Expo project (see app.config.ts and CREW_CUBED_SETUP.md).

export const BRAND_NAME = 'Crew Cubed'
export const APP_SLUG = 'crew-cubed'
export const APP_SCHEME = 'crewcubed'
export const BUNDLE_ID = 'com.crewcubed.app'

export const WEB_ORIGIN = 'https://app.crewcubed.com'
export const WEB_HOST = 'app.crewcubed.com'
export const PRIVACY_URL = `${WEB_ORIGIN}/privacy`
export const TERMS_URL = `${WEB_ORIGIN}/terms`
// The website people buy from, put where Rerun's strings name rerun.build.
export const BRAND_SITE = 'crewcubed.com'
// AGPL-3.0 section 13: people who use the app over a network can get its source.
export const SOURCE_URL = 'https://github.com/jayzizi/crewcubed'
export const SOURCE_LICENSE = 'AGPL-3.0'

export const DEFAULT_API_URL = WEB_ORIGIN
export const DEFAULT_SUPABASE_URL = 'https://sucqmcejnrnvcdnrwhld.supabase.co'
export const DEFAULT_SUPABASE_PUBLISHABLE_KEY = 'sb_publishable_v6_4LRmLNE_X04HN3Z_kww_xk7vPpCL'
export const DEFAULT_PASSKEY_DOMAINS = WEB_HOST

export const ICON = './assets/images/icon.png'
export const ADAPTIVE_ICON = './assets/images/adaptive-icon.png'
export const ADAPTIVE_ICON_MONOCHROME = './assets/images/adaptive-icon-monochrome.png'
export const SPLASH_IMAGE = './assets/images/splash.png'
export const FAVICON = './assets/images/favicon.png'
export const NOTIFICATION_ICON = './assets/images/notification-icon.png'
export const SPLASH_BACKGROUND = '#000000'

// The hub files a phone-born account at this placeholder. It is the server's address, not the product name.
export const PHONE_ALIAS_SUFFIX = '@phone.rerun.build'

export const appUrl = (path = ''): string => `${APP_SCHEME}://${path.replace(/^\//, '')}`

// [CREW-CUBED] Crew Campus. Added by Crew Cubed to its fork of Rerun (AGPL-3.0-only); not part of Rerun.
//
// Crew Campus's own tests, kept out of `test/` so the hourly release (`vitest run`, which reads
// `vitest.config.ts`) never runs them: a Crew Campus test can't hold back a Rerun update.
//   pnpm --filter rerun-desktop exec vitest run -c vitest.crew-campus.config.ts

import { defineConfig } from 'vitest/config'

export default defineConfig({
    define: { __RERUN_CHANNEL__: '"dev"', __RERUN_DEFAULT_SERVER_URL__: '""', __RERUN_PRODUCT_NAME__: '"Crew Cubed Dev"', __RERUN_APP_ID__: '"com.crewcubed.desktop.dev"', __RERUN_EXECUTABLE__: '"crew-cubed-dev"', __RERUN_UPDATES__: 'true' },
    test: { include: ['crew-campus-test/**/*.test.ts'] },
})

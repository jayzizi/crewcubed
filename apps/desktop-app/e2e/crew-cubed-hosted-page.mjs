// [CREW-CUBED] Added by Crew Cubed to its fork of Rerun (AGPL-3.0-only); not part of Rerun.
//
// What the desktop app adds to the hosted app's pages (src/main/crew-cubed/hosted-page.ts): the cube
// agents around the sign-in form, on sign-in pages only and only when the window is wide enough, and
// the hosted desktop texts that name Rerun renamed Crew Cubed (src/main/crew-cubed/rerun-text.ts).
// Runs against a local page by default; HUB=https://app.crewcubed.com runs it against the live sign-in
// page (signed out, nothing is typed).
//
//   pnpm --filter rerun-desktop build   (RERUN_DESKTOP_CHANNEL=dev)
//   node apps/desktop-app/e2e/crew-cubed-hosted-page.mjs [outDir]
//   HUB=https://app.crewcubed.com node apps/desktop-app/e2e/crew-cubed-hosted-page.mjs [outDir]
//
// The daily canary runs both (.github/workflows/crew-cubed-campus-canary.yml, job hosted-pages).

import { createServer } from 'node:http'
import { mkdirSync, mkdtempSync } from 'node:fs'
import { createRequire } from 'node:module'
import { tmpdir } from 'node:os'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

const DESKTOP_DIR = join(dirname(fileURLToPath(import.meta.url)), '..')
const require = createRequire(join(DESKTOP_DIR, 'package.json'))
const { _electron: electron } = require('playwright')
const outDir = process.argv[2] ?? join(DESKTOP_DIR, '../../.context/verify/crew-cubed-hosted-page')
mkdirSync(outDir, { recursive: true })

const PAGE = (body) => `<!doctype html><html><head><title>hub</title></head><body style="margin:0;font-family:sans-serif;background:#f7f6f3">${body}
<script>window.go = (path) => { history.pushState({}, '', path); document.body.dataset.path = path }</script></body></html>`
const SIGN_IN = PAGE('<main style="display:grid;place-items:center;height:100vh"><form><h1>Sign in to Crew Cubed</h1><input placeholder="you@company.com"></form></main>')

let hub = process.env.HUB
let server
if (!hub) {
    server = createServer((request, response) => {
        if (request.url === '/api/desktop/config') return void response.writeHead(200, { 'content-type': 'application/json' }).end(JSON.stringify({ app: 'rerun', apiVersion: 1, minShellVersion: '0.0.0' }))
        response.writeHead(200, { 'content-type': 'text/html' }).end(SIGN_IN)
    })
    await new Promise((done) => server.listen(0, '127.0.0.1', done))
    hub = `http://127.0.0.1:${server.address().port}`
}

const failures = []
const check = (ok, what) => { console.log(`[e2e] ${ok ? 'ok  ' : 'FAIL'} ${what}`); if (!ok) failures.push(what) }
const cubes = (page) => page.evaluate(() => document.querySelectorAll('#crew-cubed-sign-in-board img').length)

const userData = mkdtempSync(join(tmpdir(), 'crew-cubed-hosted-e2e-'))
const app = await electron.launch({ executablePath: require('electron'), args: [...(process.env.CI ? ['--no-sandbox'] : []), DESKTOP_DIR], env: { ...process.env, RERUN_DESKTOP_URL: hub, RERUN_DESKTOP_USER_DATA: userData } })
try {
    const page = await app.firstWindow()
    await page.waitForURL((url) => url.toString().startsWith(hub), { timeout: 30000 })
    const window = await app.browserWindow(page)
    await window.evaluate((w) => w.setSize(1440, 900))
    await page.goto(`${hub}/auth`)
    await page.waitForSelector('#crew-cubed-sign-in-board img', { timeout: 30000 }).catch(() => undefined)
    check(await cubes(page) === 6, 'six cube agents on the sign-in page')
    const blocking = await page.evaluate(() => getComputedStyle(document.getElementById('crew-cubed-sign-in-board')).pointerEvents)
    check(blocking === 'none', 'the cubes never take a click')
    const overForm = await page.evaluate(() => {
        const form = document.querySelector('input')?.getBoundingClientRect()
        if (!form) return false
        return [...document.querySelectorAll('#crew-cubed-sign-in-board img')].some((img) => {
            const r = img.getBoundingClientRect()
            return r.right > form.left && r.left < form.right && r.bottom > form.top && r.top < form.bottom
        })
    })
    check(!overForm, 'no cube covers the email field')
    await page.screenshot({ path: join(outDir, 'sign-in-1440.png') })

    await window.evaluate((w) => w.setSize(900, 800))
    await page.waitForTimeout(800)
    check(await cubes(page) === 0, 'no cubes in a narrow window')
    await page.screenshot({ path: join(outDir, 'sign-in-900.png') })

    await window.evaluate((w) => w.setSize(1440, 900))
    if (!process.env.HUB) {
        await page.evaluate(() => window.go('/settings'))
        await page.waitForTimeout(800)
        check(await cubes(page) === 0, 'no cubes once the page leaves sign-in')

        // Preferences texts that name Rerun arrive with the page's own rendering; a person's text stays.
        await page.evaluate(() => {
            for (const text of ['Rerun starts with your Mac, in the menu bar.', 'Rerun 0.11.0', 'Rerun the last job']) {
                const line = document.createElement('p')
                line.textContent = text
                document.body.appendChild(line)
            }
        })
        await page.waitForTimeout(300)
        const lines = await page.evaluate(() => [...document.querySelectorAll('body > p')].map((p) => p.textContent))
        check(lines[0] === 'Crew Cubed starts with your Mac, in the menu bar.' && lines[1] === 'Crew Cubed 0.11.0', `settings texts renamed (${lines.slice(0, 2).join(' | ')})`)
        check(lines[2] === 'Rerun the last job', 'other text left alone')
    }
} finally {
    await app.close()
    server?.close()
}
console.log(failures.length === 0 ? `[e2e] all checks passed (${hub})` : `[e2e] ${failures.length} check(s) failed`)
process.exit(failures.length === 0 ? 0 : 1)

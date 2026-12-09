// [CREW-CUBED] Blocks. Added by Crew Cubed to its fork of Rerun (AGPL-3.0-only); not part of Rerun.
//
// Blocks drawn from fixture snapshots, with no hub: a local server answers 401 to every /api/v1
// read, so the window first shows "Signed out", then each fixture is pushed to it the way the main
// process does. Captures at 480, 768 and 1280 px wide, light and dark.
//
//   pnpm --filter rerun-desktop build   (RERUN_DESKTOP_CHANNEL=dev)
//   node apps/desktop-app/e2e/crew-blocks.mjs [outDir]

import { createServer } from 'node:http'
import { mkdirSync, mkdtempSync, readFileSync } from 'node:fs'
import { createRequire } from 'node:module'
import { tmpdir } from 'node:os'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

const DESKTOP_DIR = join(dirname(fileURLToPath(import.meta.url)), '..')
const require = createRequire(join(DESKTOP_DIR, 'package.json'))
const { _electron: electron } = require('playwright')
const outDir = process.argv[2] ?? join(DESKTOP_DIR, '../../.context/verify/crew-blocks')
mkdirSync(outDir, { recursive: true })

const chief = `data:image/png;base64,${readFileSync(join(DESKTOP_DIR, 'src/renderer/src/crew-blocks/chief.png')).toString('base64')}`

const server = createServer((request, response) => {
    if (request.url?.startsWith('/api/')) {
        response.writeHead(401, { 'content-type': 'application/json' }).end('{"error":"Unauthorized"}')
        return
    }
    response.writeHead(200, { 'content-type': 'text/html' }).end('<!doctype html><title>hub</title><p>fixture hub</p>')
})
await new Promise((done) => server.listen(0, '127.0.0.1', done))
const base = `http://127.0.0.1:${server.address().port}`

const looks = ['working', 'waiting', 'error', 'idle', 'offline']
function fixture(boxCount, agentCount) {
    const boxes = Array.from({ length: boxCount }, (_, i) => ({ id: `box-${i}`, name: i === 2 ? null : ['Sales', 'Support', null, 'Marketing', 'Ops', 'Finance', 'Legal', 'Design', 'Hiring', 'Research', 'Success', 'Product'][i], createdAt: `2026-01-${String(i + 1).padStart(2, '0')}T00:00:00Z` }))
    const agents = Array.from({ length: agentCount }, (_, i) => ({ id: `agent-${i}`, name: ['Ava Reed', 'Max Cole', 'Iris', 'Theo', 'Nina Park', 'Ruby', 'Zed', 'Lou'][i % 8], boxId: boxes[i % boxCount].id, createdOrder: i, status: looks[i % 5], disabled: i % 5 === 4, pictureUrl: i % 3 === 0 ? chief : null }))
    return { workspaceId: '7', boxes, agents, chief: { status: 'working' }, fetchedAt: new Date().toISOString(), note: null }
}

const userData = mkdtempSync(join(tmpdir(), 'crew-blocks-e2e-'))
const app = await electron.launch({ executablePath: require('electron'), args: [DESKTOP_DIR], env: { ...process.env, RERUN_DESKTOP_URL: base, RERUN_DESKTOP_USER_DATA: userData } })
const errors = []
try {
    await app.firstWindow()
    const opened = app.waitForEvent('window', (page) => page.url().includes('crew-blocks.html'))
    await app.evaluate(({ Menu }) => Menu.getApplicationMenu()?.getMenuItemById('crew-blocks')?.click())
    const page = await opened
    page.on('console', (message) => message.type() === 'error' && errors.push(message.text()))
    page.on('pageerror', (error) => errors.push(String(error)))
    await page.waitForSelector('[role="status"]')
    // Let the window's own reads (on open and on show) finish before fixtures replace their answer.
    await page.waitForTimeout(2000)
    await page.screenshot({ path: join(outDir, 'signed-out.png') })
    console.log(`[e2e] signed-out line: ${await page.textContent('[role="status"]')}`)

    const push = (snapshot) => app.evaluate(({ BrowserWindow }, snap) => {
        const blocks = BrowserWindow.getAllWindows().find((window) => window.webContents.getURL().includes('crew-blocks.html'))
        blocks?.webContents.send('crew-blocks:event:snapshot', snap)
    }, snapshot)

    for (const [name, snapshot] of [['small', fixture(3, 12)], ['full', fixture(12, 45)], ['tall', fixture(1, 16)]]) {
        await push(snapshot)
        for (const theme of ['light', 'dark']) {
            await page.emulateMedia({ colorScheme: theme })
            for (const width of [480, 768, 1280]) {
                await app.evaluate(({ BrowserWindow }, w) => {
                    const blocks = BrowserWindow.getAllWindows().find((window) => window.webContents.getURL().includes('crew-blocks.html'))
                    blocks?.setContentSize(w, Math.round(w * 0.66))
                }, width)
                await page.waitForTimeout(300)
                await page.screenshot({ path: join(outDir, `${name}-${theme}-${width}.png`) })
            }
        }
    }
    const buttons = await page.locator('[role="button"]').count()
    console.log(`[e2e] agent targets drawn on the last town: ${buttons}`)
    console.log(errors.length ? `[e2e] console errors:\n${errors.join('\n')}` : '[e2e] no console errors')
    console.log(`[e2e] captures in ${outDir}`)
} finally {
    await app.close()
    server.close()
}

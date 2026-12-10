import { app, type WebContents } from 'electron'
import { serverOrigin } from '../server'
import { isSameOrigin } from '../url-policy'
import { hostedPageScript } from './hosted-page-script'

// [CREW-CUBED] What Crew Cubed adds to the hosted app's pages inside the desktop app. The pages are
// Rerun Cloud's, served at app.crewcubed.com: only this app's windows get these additions, a browser
// gets the page as it is. Imported once from src/main/index.ts.

let script: string | null = null

function addToHostedPage(contents: WebContents): void {
    const origin = serverOrigin()
    if (!origin || !isSameOrigin(contents.getURL(), origin)) return
    script ??= hostedPageScript()
    contents.executeJavaScript(script, true).catch(() => undefined)
}

app.on('web-contents-created', (_event, contents) => {
    contents.on('dom-ready', () => addToHostedPage(contents))
})

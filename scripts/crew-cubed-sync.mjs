#!/usr/bin/env node
// Brings the latest Rerun into Crew Cubed on a branch of its own, and says what to ship afterwards.
// It never pushes. See CREW_CUBED_SYNC.md.
//
//   node scripts/crew-cubed-sync.mjs            merge Rerun's released code (master)
//   node scripts/crew-cubed-sync.mjs --from dev merge Rerun's development branch
//   node scripts/crew-cubed-sync.mjs --check    only check that the tree is still Crew Cubed
//   node scripts/crew-cubed-sync.mjs --campus-off  take Crew Campus out (files and marked lines), commit nothing
//   --or-campus-off (with a merge)  if the merge only breaks Crew Campus's marked lines, take it out and commit
import { execFileSync } from 'node:child_process'
import { existsSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..')
const UPSTREAM_URL = 'https://github.com/rerun-build/rerun.git'
const OUR_BRANCH = 'dev'

// Files Crew Cubed replaced whole. When Rerun changes one, ours wins; the mobile typecheck then
// catches a prop Rerun's screens start passing that ours does not take.
const CREW_CUBED_OWN = [
    'apps/mobile/src/components/orb/ForemanOrb.tsx',
    'apps/mobile/src/components/auth/AuthBoard.tsx',
    'apps/mobile/src/app/coworker/[id]/look.tsx',
]

const BRAND_RULES = [
    ['apps/desktop-app/src/shared/crew-cubed-brand.ts', /BRAND_NAME = 'Crew Cubed'/, 'the desktop app is named Crew Cubed'],
    ['apps/desktop-app/src/shared/crew-cubed-brand.ts', /DEFAULT_SERVER_URL = 'https:\/\/app\.crewcubed\.com'/, 'the desktop app opens app.crewcubed.com'],
    ['apps/desktop-app/src/shared/crew-cubed-brand.ts', /GITHUB_RELEASE = \{ owner: 'jayzizi', repo: 'crewcubed' \}/, 'desktop updates come from jayzizi/crewcubed'],
    ['apps/desktop-app/electron.vite.config.ts', /import '\.\/crew-cubed-build-env\.apply'/, 'the desktop bundles are built with Crew Cubed\'s build variables'],
    ['apps/desktop-app/electron-builder.config.ts', /import '\.\/crew-cubed-build-env\.apply'/, 'the desktop installers are packaged with Crew Cubed\'s build variables'],
    ['apps/desktop-app/electron-builder.config.ts', /from '\.\/src\/shared\/crew-cubed-brand'/, 'the desktop installers publish to Crew Cubed\'s releases'],
    ['apps/desktop-app/src/main/updater.ts', /OFFICIAL_RERUN_FEED/, "the desktop app refuses Rerun's own update feed"],
    ['apps/desktop-app/src/main/index.ts', /^import '\.\/crew-cubed\/hosted-page'/m, "the desktop app adds the sign-in cubes and renames Rerun in the hosted pages"],
    ['apps/mobile/app.json', /"name": "Crew Cubed"/, 'the mobile app is named Crew Cubed'],
    ['apps/mobile/app.json', /"bundleIdentifier": "com\.crewcubed\.app"/, 'the iOS bundle id is com.crewcubed.app'],
    ['apps/mobile/app.json', /"package": "com\.crewcubed\.app"/, 'the Android package is com.crewcubed.app'],
    ['apps/mobile/eas.json', /"EXPO_PUBLIC_API_URL": "https:\/\/app\.crewcubed\.com"/, 'mobile builds talk to app.crewcubed.com'],
    ['apps/mobile/src/config/brand.ts', /BRAND_NAME = 'Crew Cubed'/, 'the mobile brand name is Crew Cubed'],
    // Kept out of Rerun's own files (docs/crew-cubed/patch-surface.md): each needs its one hook to stay.
    ['apps/desktop-app/src/shared/messages.ts', /renameRerun\(/, "the desktop texts rename Rerun's leftover names (shared/crew-cubed-messages.ts)"],
    ['apps/mobile/src/i18n/messages.ts', /withCrewCubedTexts\('en'/, 'the mobile app carries the Crew Cubed texts (config/crew-cubed-messages.ts)'],
    ['apps/mobile/app.config.ts', /\.\/crew-cubed\/locales\//, 'the iOS permission prompts come from apps/mobile/crew-cubed/locales'],
]

// Crew Cubed's own copies of files Rerun ships with its name in them: none may say Rerun.
const NO_RERUN_DIRS = ['apps/mobile/crew-cubed/locales']

const BRAND_BANS = [
    ['apps/desktop-app/electron-builder.config.ts', /downloads\.rerun\.build\/desktop/, "the desktop build publishes to Rerun's update server"],
    ['apps/mobile/app.json', /"projectId"/, "an EAS project id is committed in app.json"],
    ['apps/mobile/app.json', /build\.rerun|"owner"/, "Rerun's Expo owner or bundle id is back in app.json"],
    ['apps/mobile/eas.json', /ascAppId/, "an App Store Connect app id is committed in eas.json"],
]

// Blocks hooks into four of Rerun's files with lines that end in this mark. A sync that drops or
// changes one would leave Blocks half wired, so each file must still hold its count.
const BLOCKS_MARK = '// [CREW-CUBED] Blocks'
const BLOCKS_MARKED_LINES = [
    ['apps/desktop-app/electron.vite.config.ts', 2],
    ['apps/desktop-app/src/main/coworker-dock.ts', 4],
    ['apps/desktop-app/src/main/menu.ts', 2],
    ['apps/desktop-app/src/main/index.ts', 2],
]

// Everything Crew Campus adds. Taking these out, and the marked lines, leaves Rerun's code as Rerun wrote it:
// how a Rerun update ships when a Rerun change breaks Crew Campus (CREW_CUBED_SYNC.md, "Crew Campus").
const CAMPUS_PATHS = [
    'apps/desktop-app/src/main/crew-blocks',
    'apps/desktop-app/src/preload/crew-blocks.ts',
    'apps/desktop-app/src/shared/crew-blocks',
    'apps/desktop-app/src/renderer/src/crew-blocks',
    'apps/desktop-app/src/renderer/crew-blocks.html',
    'apps/desktop-app/crew-campus-test',
    'apps/desktop-app/vitest.crew-campus.config.ts',
    'apps/desktop-app/tsconfig.crew-campus-test.json',
    'apps/desktop-app/e2e/crew-blocks.mjs',
]

function campusPresent() {
    return existsSync(join(ROOT, CAMPUS_PATHS[0]))
}

function campusOff() {
    for (const path of CAMPUS_PATHS) rmSync(join(ROOT, path), { recursive: true, force: true })
    for (const [file] of BLOCKS_MARKED_LINES) {
        const text = read(file)
        if (text === null) continue
        const kept = text.split('\n').flatMap(line => {
            if (!line.trimEnd().endsWith(BLOCKS_MARK)) return [line]
            // One marked line is Rerun's own preload input with Crew Campus's entry added: keep Rerun's part.
            const rerunsPart = line.replace(/,\s*'crew-blocks':\s*resolve\([^)]*\)/, '')
            return rerunsPart === line ? [] : [rerunsPart.replace(/\s*\/\/ \[CREW-CUBED\] Blocks\s*$/, '')]
        })
        writeFileSync(join(ROOT, file), kept.join('\n'))
    }
}

const NATIVE_MOBILE = /^apps\/mobile\/(app\.json|app\.config\.ts|eas\.json|package\.json|modules\/|plugins\/|patches\/|assets\/|locales\/|ios\/|android\/)/

function git(...args) {
    return execFileSync('git', args, { cwd: ROOT, encoding: 'utf8', maxBuffer: 256 * 1024 * 1024 }).trimEnd()
}

function gitOk(...args) {
    try {
        git(...args)
        return true
    } catch {
        return false
    }
}

function read(file) {
    const path = join(ROOT, file)
    return existsSync(path) ? readFileSync(path, 'utf8') : null
}

function brandProblems() {
    const problems = []
    for (const [file, pattern, meaning] of BRAND_RULES) {
        const text = read(file)
        if (text === null) problems.push(`${file} is gone (${meaning})`)
        else if (!pattern.test(text)) problems.push(`${file}: no longer true that ${meaning}`)
    }
    for (const [file, pattern, meaning] of BRAND_BANS) {
        const text = read(file)
        if (text !== null && pattern.test(text)) problems.push(`${file}: ${meaning}`)
    }
    for (const dir of NO_RERUN_DIRS) {
        const path = join(ROOT, dir)
        if (!existsSync(path)) problems.push(`${dir} is gone`)
        else for (const name of readdirSync(path)) if (/rerun/i.test(read(`${dir}/${name}`) ?? '')) problems.push(`${dir}/${name} names Rerun`)
    }
    // With Crew Campus taken out, no marked line may be left behind.
    const present = campusPresent()
    for (const [file, wired] of BLOCKS_MARKED_LINES) {
        const expected = present ? wired : 0
        const text = read(file)
        const found = text === null ? 0 : text.split('\n').filter(line => line.trimEnd().endsWith(BLOCKS_MARK)).length
        if (found !== expected) problems.push(`${file}: expected ${expected} Blocks line(s) ending in "${BLOCKS_MARK}", found ${found} (see CREW_CUBED_SYNC.md, Blocks)`)
    }
    return problems
}

function isPlainObject(value) {
    return value !== null && typeof value === 'object' && !Array.isArray(value)
}

function same(a, b) {
    return JSON.stringify(a) === JSON.stringify(b)
}

// Key by key: a key only one side changed keeps that change. A key both sides changed differently is
// left for a person, and named.
function mergeJson(base, ours, theirs, path, clashes) {
    if (same(ours, theirs)) return ours
    if (same(ours, base)) return theirs
    if (same(theirs, base)) return ours
    if (!isPlainObject(ours) || !isPlainObject(theirs)) {
        clashes.push(path.join('.'))
        return ours
    }
    const merged = {}
    const baseObject = isPlainObject(base) ? base : {}
    for (const key of new Set([...Object.keys(theirs), ...Object.keys(ours)])) {
        const inOurs = key in ours
        const inTheirs = key in theirs
        if (inOurs && inTheirs) merged[key] = mergeJson(baseObject[key], ours[key], theirs[key], [...path, key], clashes)
        else if (inOurs && !(key in baseObject)) merged[key] = ours[key]
        else if (inTheirs && !(key in baseObject)) merged[key] = theirs[key]
        else if (inOurs && !same(ours[key], baseObject[key])) clashes.push([...path, key].join('.'))
        else if (inTheirs && !same(theirs[key], baseObject[key])) clashes.push([...path, key].join('.'))
    }
    return merged
}

function stage(number, file) {
    try {
        return git('show', `:${number}:${file}`)
    } catch {
        return null
    }
}

function resolveKnownConflicts(conflicted) {
    const stillOpen = []
    for (const file of conflicted) {
        if (CREW_CUBED_OWN.includes(file) && stage(2, file) !== null) {
            git('checkout', '--ours', '--', file)
            git('add', '--', file)
            console.log(`  kept Crew Cubed's own: ${file}`)
            continue
        }
        const [base, ours, theirs] = [1, 2, 3].map(number => stage(number, file))
        if (!file.endsWith('.json') || ours === null || theirs === null) {
            stillOpen.push({ file })
            continue
        }
        const clashes = []
        let merged
        try {
            merged = mergeJson(base === null ? {} : JSON.parse(base), JSON.parse(ours), JSON.parse(theirs), [], clashes)
        } catch {
            stillOpen.push({ file })
            continue
        }
        if (clashes.length > 0) {
            stillOpen.push({ file, keys: clashes })
            continue
        }
        const indent = /^\{\n( +)/.exec(ours)?.[1].length ?? 4
        writeFileSync(join(ROOT, file), `${JSON.stringify(merged, null, indent)}\n`)
        git('add', '--', file)
        console.log(`  merged key by key: ${file}`)
    }
    return stillOpen
}

function latestShippedBuilds(ref) {
    const builds = { ios: 0, android: 0 }
    let names = []
    try {
        names = ref ? git('ls-tree', '--name-only', `${ref}:apps/mobile/api-contract/shipped`).split('\n') : readdirSync(join(ROOT, 'apps/mobile/api-contract/shipped'))
    } catch {
        return builds
    }
    for (const name of names) {
        const match = /^(ios|android)-(\d+)\.json$/.exec(name)
        if (match) builds[match[1]] = Math.max(builds[match[1]], Number(match[2]))
    }
    return builds
}

function count(number, noun) {
    return `${number} ${noun}${number === 1 ? '' : 's'}`
}

function versionOf(file) {
    const text = read(file)
    return text ? JSON.parse(text).version : null
}

function report(before, upstreamRef) {
    const changed = git('diff', '--name-only', before, 'HEAD').split('\n').filter(Boolean)
    const desktop = changed.filter(file => file.startsWith('apps/desktop-app/'))
    const mobile = changed.filter(file => file.startsWith('apps/mobile/') || file.startsWith('packages/contracts/'))
    const nativeMobile = changed.filter(file => NATIVE_MOBILE.test(file))
    const builds = latestShippedBuilds(null)
    const buildsBefore = latestShippedBuilds(before)

    console.log(`\nRerun changed ${count(changed.length, 'file')} in ${count(Number(git('rev-list', '--count', `${before}..${upstreamRef}`)), 'commit')}.`)

    console.log('\nDesktop')
    if (desktop.length === 0) console.log('  Nothing to release: the shell did not change.')
    else {
        const version = versionOf('apps/desktop-app/package.json')
        const released = gitOk('rev-parse', '--verify', '--quiet', `refs/tags/desktop-v${version}`)
        console.log(`  ${count(desktop.length, 'file')} of the shell changed. Version in the code: ${version}.`)
        console.log(released ? `  desktop-v${version} is already tagged: raise the version before the next release.` : `  Release it with the tag desktop-v${version}.`)
    }

    console.log('\nMobile')
    if (mobile.length === 0) console.log('  Nothing to ship: the app did not change.')
    else if (nativeMobile.length > 0) {
        console.log(`  ${count(nativeMobile.length, 'native file')} changed, so this needs a new build through the stores, not an over-the-air update:`)
        for (const file of nativeMobile.slice(0, 12)) console.log(`    ${file}`)
        if (nativeMobile.length > 12) console.log(`    … and ${nativeMobile.length - 12} more`)
    } else console.log(`  ${count(mobile.length, 'file')} changed, none of them native: an over-the-air update should do (eas update). EAS refuses it if the fingerprint moved.`)

    console.log(`\n  Rerun's newest shipped builds: iOS ${builds.ios}, Android ${builds.android}.`)
    for (const platform of ['ios', 'android']) {
        if (builds[platform] > buildsBefore[platform]) console.log(`  ${platform} moved from ${buildsBefore[platform]} to ${builds[platform]}: the next ${platform} build of Crew Cubed takes the number ${builds[platform]} (eas build:version:set).`)
    }
}

function main() {
    const args = process.argv.slice(2)
    const checkOnly = args.includes('--check')
    const from = args.includes('--from') ? args[args.indexOf('--from') + 1] : 'master'
    const orCampusOff = args.includes('--or-campus-off')

    if (args.includes('--campus-off')) {
        campusOff()
        const problems = brandProblems()
        for (const problem of problems) console.error(`  ✗ ${problem}`)
        console.log(problems.length === 0 ? 'Crew Campus taken out; Rerun\'s files are as Rerun wrote them. Nothing committed.' : '\nCrew Campus taken out, but a brand check fails.')
        process.exit(problems.length === 0 ? 0 : 1)
    }

    if (checkOnly) {
        const problems = brandProblems()
        for (const problem of problems) console.error(`  ✗ ${problem}`)
        console.log(problems.length === 0 ? 'Still Crew Cubed: every brand check passes.' : `\n${count(problems.length, 'brand check')} failed.`)
        process.exit(problems.length === 0 ? 0 : 1)
    }

    if (!['master', 'dev'].includes(from)) throw new Error('--from takes master or dev')
    if (git('status', '--porcelain') !== '') throw new Error('The working tree has changes. Commit or stash them first.')

    if (!gitOk('remote', 'get-url', 'upstream')) git('remote', 'add', 'upstream', UPSTREAM_URL)
    git('remote', 'set-url', '--push', 'upstream', 'no-push://crew-cubed-never-pushes-to-rerun')
    console.log(`Fetching Crew Cubed (${OUR_BRANCH}) and Rerun (${from})…`)
    git('fetch', '--quiet', 'origin', OUR_BRANCH)
    git('fetch', '--quiet', 'upstream', from)

    const upstreamRef = `upstream/${from}`
    const waiting = Number(git('rev-list', '--count', `origin/${OUR_BRANCH}..${upstreamRef}`))
    if (waiting === 0) {
        console.log(`Up to date: Rerun's ${from} has nothing Crew Cubed lacks.`)
        return
    }

    const before = git('rev-parse', `origin/${OUR_BRANCH}`)
    const upstreamSha = git('rev-parse', '--short', upstreamRef)
    const branch = `sync/rerun-${upstreamSha}`
    console.log(`${count(waiting, 'new commit')} from Rerun. Merging on ${branch}…`)
    git('checkout', '--quiet', '-B', branch, `origin/${OUR_BRANCH}`)

    const clean = gitOk('merge', '--no-ff', '--no-commit', upstreamRef)
    if (!clean) {
        const conflicted = git('diff', '--name-only', '--diff-filter=U').split('\n').filter(Boolean)
        console.log(`${count(conflicted.length, 'file')} clash with the rebrand.`)
        const stillOpen = resolveKnownConflicts(conflicted)
        if (stillOpen.length > 0) {
            console.error(`\n${count(stillOpen.length, 'file')} left for a person. Keep Rerun's change and the Crew Cubed name:`)
            for (const { file, keys } of stillOpen) console.error(`  ${file}${keys ? `  (keys: ${keys.slice(0, 6).join(', ')}${keys.length > 6 ? ', …' : ''})` : ''}`)
            console.error('\nResolve them, `git add` each one, then `git commit`, then `node scripts/crew-cubed-sync.mjs --check`.')
            console.error('To give up instead: `git merge --abort`.')
            process.exit(1)
        }
    }

    let problems = brandProblems()
    let message = `chore: sync with Rerun ${from} (${upstreamSha})`
    if (orCampusOff && problems.length > 0 && problems.every(problem => problem.includes(BLOCKS_MARK)) && campusPresent()) {
        console.log('The merge only breaks Crew Campus\'s marked lines: taking Crew Campus out so Rerun\'s update can ship.')
        campusOff()
        git('add', '-A')
        problems = brandProblems()
        message += ', without Crew Campus'
    }
    if (problems.length > 0) {
        console.error('\nThe merge is not committed: it would undo part of the rebrand.')
        for (const problem of problems) console.error(`  ✗ ${problem}`)
        console.error('\nFix these files, `git add` them, then `git commit`. To give up instead: `git merge --abort`.')
        process.exit(1)
    }

    git('commit', '--quiet', '--no-edit', '-m', message)
    console.log('Merged, and every brand check passes.')
    report(before, upstreamRef)
    console.log(`\nNothing was pushed. Next: run the tests, then \`git push -u origin ${branch}\` and open a pull request into ${OUR_BRANCH}.`)
}

try {
    main()
} catch (error) {
    console.error(error.message)
    process.exit(1)
}

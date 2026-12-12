#!/usr/bin/env node
// [CREW-CUBED] Crew Cubed's own icon script, beside Rerun's make-icons.mjs (which stays Rerun's).
// Crew Cubed icons, from resources/brand/mark.png (three cubes on a navy field, with a transparent
// fringe). The master is a full-bleed opaque #000000 1024 square: the navy and the transparent
// corners become black, the cubes stay. electron-builder is pointed at the .png (Linux), .icns
// (macOS) and .ico (Windows) this writes for each channel. Staging and dev wear a band so they are
// never mistaken for the stable app.
//
//   node scripts/crew-cubed-make-icons.mjs

import { mkdirSync, writeFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import sharp from 'sharp'

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..')
const SOURCE = join(ROOT, 'resources/brand/mark.png')
const CANVAS = 1024
const NAVY = { r: 5, g: 6, b: 31 }
const NAVY_DISTANCE = 22

const BANDS = {
    stable: null,
    staging: { label: 'STAGING', color: '#f59e0b' },
    dev: { label: 'DEV', color: '#10b981' },
}

const ICNS_TYPES = [
    ['icp4', 16],
    ['icp5', 32],
    ['ic11', 32],
    ['icp6', 64],
    ['ic12', 64],
    ['ic07', 128],
    ['ic08', 256],
    ['ic13', 256],
    ['ic09', 512],
    ['ic14', 512],
    ['ic10', 1024],
]

const ICO_SIZES = [16, 24, 32, 48, 64, 128, 256]
const LINUX_SIZES = [16, 24, 32, 48, 64, 128, 256, 512, 1024]

function distanceToNavy(r, g, b) {
    return Math.hypot(r - NAVY.r, g - NAVY.g, b - NAVY.b)
}

async function masterSquare() {
    const { data, info } = await sharp(SOURCE).ensureAlpha().raw().toBuffer({ resolveWithObject: true })
    const pixels = Buffer.alloc(info.width * info.height * 4)
    for (let i = 0; i < data.length; i += 4) {
        const r = data[i]
        const g = data[i + 1]
        const b = data[i + 2]
        const a = data[i + 3]
        if (a < 16 || distanceToNavy(r, g, b) < NAVY_DISTANCE) {
            pixels[i + 3] = 255
            continue
        }
        if (a < 255) {
            const factor = a / 255
            pixels[i] = Math.round(r * factor)
            pixels[i + 1] = Math.round(g * factor)
            pixels[i + 2] = Math.round(b * factor)
            pixels[i + 3] = 255
            continue
        }
        pixels[i] = r
        pixels[i + 1] = g
        pixels[i + 2] = b
        pixels[i + 3] = 255
    }
    return sharp(pixels, { raw: { width: info.width, height: info.height, channels: 4 } })
        .resize(CANVAS, CANVAS, { fit: 'fill' })
        .flatten({ background: '#000000' })
        .removeAlpha()
        .png()
        .toBuffer()
}

function band(label, color) {
    const height = 150
    return Buffer.from(
        `<svg width="${CANVAS}" height="${CANVAS}"><rect x="0" y="${CANVAS - height}" width="${CANVAS}" height="${height}" fill="${color}"/><text x="${CANVAS / 2}" y="${CANVAS - height / 2}" font-family="DejaVu Sans, Liberation Sans, sans-serif" font-size="78" font-weight="700" letter-spacing="6" fill="#111" text-anchor="middle" dominant-baseline="central">${label}</text></svg>`,
    )
}

function icns(images) {
    const chunks = []
    for (const image of images) {
        const header = Buffer.alloc(8)
        header.write(image.type, 0, 4, 'ascii')
        header.writeUInt32BE(8 + image.png.length, 4)
        chunks.push(header, image.png)
    }
    const body = Buffer.concat(chunks)
    const header = Buffer.alloc(8)
    header.write('icns', 0, 4, 'ascii')
    header.writeUInt32BE(8 + body.length, 4)
    return Buffer.concat([header, body])
}

function ico(images) {
    const count = images.length
    const header = Buffer.alloc(6 + 16 * count)
    header.writeUInt16LE(0, 0)
    header.writeUInt16LE(1, 2)
    header.writeUInt16LE(count, 4)
    let offset = header.length
    const parts = [header]
    images.forEach((image, index) => {
        const entry = 6 + 16 * index
        header.writeUInt8(image.size >= 256 ? 0 : image.size, entry)
        header.writeUInt8(image.size >= 256 ? 0 : image.size, entry + 1)
        header.writeUInt16LE(1, entry + 4)
        header.writeUInt16LE(32, entry + 6)
        header.writeUInt32LE(image.png.length, entry + 8)
        header.writeUInt32LE(offset, entry + 12)
        offset += image.png.length
        parts.push(image.png)
    })
    return Buffer.concat(parts)
}

async function pngSize(source, size) {
    return sharp(source).resize(size, size).png().toBuffer()
}

async function writeChannel(channel, source) {
    const dir = join(ROOT, 'resources/crew-cubed/icons', channel)
    const sizesDir = join(dir, 'png')
    mkdirSync(sizesDir, { recursive: true })
    writeFileSync(join(dir, 'icon.png'), source)
    const icnsImages = []
    for (const [type, size] of ICNS_TYPES) icnsImages.push({ type, png: await pngSize(source, size) })
    writeFileSync(join(dir, 'icon.icns'), icns(icnsImages))
    const icoImages = []
    for (const size of ICO_SIZES) icoImages.push({ size, png: await pngSize(source, size) })
    writeFileSync(join(dir, 'icon.ico'), ico(icoImages))
    for (const size of LINUX_SIZES) writeFileSync(join(sizesDir, `${size}.png`), await pngSize(source, size))
    console.log(`wrote ${dir}`)
}

async function trayFrom(source) {
    const tray = join(ROOT, 'resources/tray')
    mkdirSync(tray, { recursive: true })
    await sharp(source).resize(32, 32).png().toFile(join(tray, 'tray.png'))

    for (const [name, size] of [
        ['trayTemplate.png', 16],
        ['trayTemplate@2x.png', 32],
    ]) {
        const { data, info } = await sharp(source).resize(size, size).ensureAlpha().raw().toBuffer({ resolveWithObject: true })
        const pixels = Buffer.alloc(info.width * info.height * 4)
        for (let i = 0; i < data.length; i += 4) {
            const luminance = 0.2126 * data[i] + 0.7152 * data[i + 1] + 0.0722 * data[i + 2]
            pixels[i + 3] = luminance < 16 ? 0 : Math.round(luminance)
        }
        await sharp(pixels, { raw: { width: size, height: size, channels: 4 } }).png().toFile(join(tray, name))
    }

    await sharp(Buffer.from('<svg width="16" height="16"><circle cx="8" cy="8" r="7" fill="#ef4444" stroke="#fff" stroke-width="1.5"/></svg>'))
        .png()
        .toFile(join(tray, 'badge.png'))
    console.log(`wrote ${tray}`)
}

function dmgBackground(width, height) {
    const fontSize = Math.round(width * 0.04)
    const titleY = Math.round(height * 0.18)
    const arrowY = Math.round(height * 0.55)
    const x1 = Math.round(width * 0.4)
    const x2 = Math.round(width * 0.6)
    return Buffer.from(`<svg width="${width}" height="${height}" xmlns="http://www.w3.org/2000/svg">
        <rect width="100%" height="100%" fill="#f4f1ea"/>
        <text x="50%" y="${titleY}" text-anchor="middle" font-family="DejaVu Sans, Liberation Sans, sans-serif" font-size="${fontSize}" font-weight="700" fill="#111111">Drag Crew Cubed to Applications</text>
        <line x1="${x1}" y1="${arrowY}" x2="${x2 - 12}" y2="${arrowY}" stroke="#6b7280" stroke-width="${Math.max(2, Math.round(width / 330))}" stroke-dasharray="${Math.round(width / 80)} ${Math.round(width / 110)}" stroke-linecap="round"/>
        <polygon points="${x2},${arrowY} ${x2 - 16},${arrowY - 8} ${x2 - 16},${arrowY + 8}" fill="#6b7280"/>
    </svg>`)
}

const master = await masterSquare()
for (const [channel, channelBand] of Object.entries(BANDS)) {
    const source = channelBand
        ? await sharp(master).composite([{ input: band(channelBand.label, channelBand.color) }]).flatten({ background: '#000000' }).removeAlpha().png().toBuffer()
        : master
    await writeChannel(channel, source)
}
await trayFrom(master)

const resources = join(ROOT, 'resources')
await sharp(dmgBackground(660, 400)).png().toFile(join(resources, 'background.png'))
await sharp(dmgBackground(1320, 800)).png().toFile(join(resources, 'background@2x.png'))
console.log('wrote dmg backgrounds')

/** Draws the app icons and iPhone splash screens. Needs `vite` running: node scripts/art.mjs http://localhost:5173/ */
import { createRequire } from 'node:module'
import { mkdirSync } from 'node:fs'
const { chromium } = createRequire(import.meta.url)('playwright')
const base = process.argv[2] ?? 'http://localhost:5173/'
mkdirSync('public/splash', { recursive: true })
const b = await chromium.launch({ args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader'] })
const p = await b.newPage()
await p.goto(base + 'scripts/art.html')
await p.waitForFunction('window.done')
const shot = async (path, w, h, size, title) => { await p.setViewportSize({ width: w, height: h }); await p.evaluate(([s, t]) => window.set(s, t), [size, title]); await p.screenshot({ path }) }
await shot('public/icon-512.png', 512, 512, 440)
await shot('public/icon-192.png', 192, 192, 168)
await shot('public/apple-touch-icon.png', 180, 180, 154)
await shot('public/icon-maskable.png', 512, 512, 350)
for (const [w, h, r] of [[375, 667, 2], [414, 896, 2], [375, 812, 3], [414, 896, 3], [390, 844, 3], [393, 852, 3], [402, 874, 3], [420, 912, 3], [428, 926, 3], [430, 932, 3], [440, 956, 3]]) await shot(`public/splash/${w * r}x${h * r}.png`, w * r, h * r, w * r * 0.42, true)
await b.close()

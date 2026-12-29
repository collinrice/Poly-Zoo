/** Paints the season posters: an old travel poster with the zoo's own animals on it. The same picture hangs by the gate. */
import { friendsOf } from '../data/friends.ts'
import { POSTER_BY_ID, type PosterId } from '../data/posters.ts'
import { SPECIES } from '../data/species.ts'
import { kindsOf } from '../sim/derive.ts'
import { available } from '../sim/reduce.ts'
import type { Zoo } from '../sim/types.ts'
import { cutouts } from './thumbs.ts'

const W = 510, H = 650, EDGE = 20, BAND = 142, INK = '#3d2817', PAPER = '#fff3d8'
const FONT = '"Fredoka Variable", ui-rounded, sans-serif'
/** Posters are lettered in the game's own typeface, which has to be there first. */
export const lettersReady = () => document.fonts.load(`700 40px "Fredoka Variable"`).catch(() => [])

/** Who is on it: animals it is about, starting with those who already live in the zoo. */
function cast(z: Zoo, id: PosterId): string[] {
  const p = POSTER_BY_ID[id], here = new Set(z.exhibits.flatMap(kindsOf)), all = SPECIES.filter((s) => available(z, s) || here.has(s.id)).sort((a, b) => Number(here.has(b.id)) - Number(here.has(a.id)) || b.draw - a.draw)
  if (p.paint !== undefined) return all.filter((s) => s.needs[p.paint!]).slice(0, 3).map((s) => s.id)
  if (id === 'friends') {
    const home = z.exhibits.find((e) => e.friend), a = home?.species ?? all.find((s) => friendsOf(s.id).some((f) => all.some((x) => x.id === f)))?.id ?? all[0].id
    return [a, home?.friend?.species ?? friendsOf(a).find((f) => all.some((x) => x.id === f)) ?? a]
  }
  return all.slice(0, 2).map((s) => s.id)
}

export function posterArt(id: PosterId, z: Zoo): HTMLCanvasElement {
  const p = POSTER_BY_ID[id], el = document.createElement('canvas'), [sky, rays, ground] = p.colors, night = id === 'lights'
  el.width = W; el.height = H
  const c = el.getContext('2d')!, poly = (color: string, ...pts: number[]) => { c.fillStyle = color; c.beginPath(); for (let i = 0; i < pts.length; i += 2) c.lineTo(pts[i], pts[i + 1]); c.fill() }
  const disc = (color: string, x: number, y: number, rx: number, ry = rx) => { c.fillStyle = color; c.beginPath(); c.ellipse(x, y, rx, ry, 0, 0, 7); c.fill() }
  const animal = (who: string, x: number, foot: number, size: number, flip = false) => {
    const pic = cutouts[who]
    if (!pic) return
    c.save(); c.translate(x, foot); disc('#0002', 0, -size * 0.06, size * 0.36, size * 0.07); if (flip) c.scale(-1, 1); c.drawImage(pic, -size / 2, -size, size, size); c.restore()
  }
  c.fillStyle = PAPER; c.fillRect(0, 0, W, H)
  const floor = H - BAND, low = floor - 128, mid = W / 2
  c.save(); c.beginPath(); c.rect(EDGE, EDGE, W - EDGE * 2, floor - EDGE); c.clip()
  c.fillStyle = sky; c.fillRect(0, 0, W, floor)
  // Rays fan out from the horizon, the way old posters do it.
  for (let i = 0; i < 9; i++) { const a = Math.PI + ((i + 0.25) / 9) * Math.PI, b = a + Math.PI / 18; poly(rays, mid, low, mid + Math.cos(a) * 800, low + Math.sin(a) * 800, mid + Math.cos(b) * 800, low + Math.sin(b) * 800) }
  if (night) { disc('#fff3d8', W - 105, 105, 40); disc(sky, W - 122, 96, 36); for (const [x, y] of [[70, 70], [150, 130], [250, 60], [330, 130], [90, 210], [430, 210]]) disc('#fff3d8', x, y, 4) } else disc('#fffaf0', mid, low - 118, 128)

  if (id === 'rock') { poly('#a79ab8', -20, low + 40, 120, 130, 270, low + 40); poly('#f4f8f8', 86, 186, 120, 130, 156, 190, 122, 176); poly('#b8aac8', 240, low + 40, 400, 90, 560, low + 40); poly('#f4f8f8', 363, 150, 400, 90, 441, 152, 402, 136) }
  if (id === 'tree') for (const [x, s] of [[50, 1.15], [128, 0.85], [390, 0.9], [462, 1.2]]) { poly('#4d3a22', x - 8, low + 20, x + 8, low + 20, x + 8, low - 30, x - 8, low - 30); for (let k = 0; k < 3; k++) poly(k % 2 ? '#3a7338' : '#2f6331', x - 58 * s + k * 13, low - 12 - k * 58 * s, x + 58 * s - k * 13, low - 12 - k * 58 * s, x, low - 118 * s - k * 58 * s) }
  if (id === 'water') for (let k = 0; k < 2; k++) disc(k ? '#5db7d8' : '#2f8bb3', k ? 420 : 80, low + 30, 190, 60)
  disc(ground, mid, low + 226, 460, 236)
  c.save(); c.beginPath(); c.ellipse(mid, low + 226, 460, 236, 0, 0, 7); c.clip()
  if (id === 'water') { c.strokeStyle = '#a9e2f5'; c.lineWidth = 7; c.lineCap = 'round'; for (const [x, y, w] of [[70, 40, 60], [330, 26, 90], [180, 78, 70], [400, 88, 60], [40, 106, 80]]) { c.beginPath(); c.moveTo(x, low + y); c.lineTo(x + w, low + y); c.stroke() } }
  else { c.globalAlpha = 0.35; disc('#fff', mid - 90, low + 230, 330, 150); c.globalAlpha = 1 }
  c.restore()
  if (id === 'grass') for (const x of [60, 100, 408, 452]) poly('#4f8334', x - 13, low + 70, x - 17, low + 26, x - 3, low + 54, x + 2, low + 14, x + 7, low + 54, x + 20, low + 28, x + 13, low + 70)
  if (id === 'snow') for (const [x, y, r] of [[70, 90, 8], [140, 170, 6], [60, 250, 7], [430, 80, 7], [380, 180, 6], [455, 260, 8], [250, 60, 6], [330, 50, 5]]) disc('#fff', x, y, r)

  const who = cast(z, id), foot = floor - 14
  if (id === 'baby') { animal(who[0], mid - 92, foot - 26, 258); animal(who[0], mid + 104, foot - 26, 240, true); animal(who[0], mid + 8, foot, 142) }
  else if (id === 'friends') { animal(who[0], mid - 100, foot - 8, 262); animal(who[1], mid + 104, foot - 8, 250, true); c.save(); c.translate(mid, low - 142); c.fillStyle = '#e4577f'; c.scale(2.9, 2.9); c.beginPath(); c.moveTo(0, 11); c.bezierCurveTo(-24, -6, -11, -22, 0, -10); c.bezierCurveTo(11, -22, 24, -6, 0, 11); c.fill(); c.restore() }
  else if (id === 'play') { animal(who[0], mid - 84, foot - 4, 280); animal('ball', mid + 118, low - 66, 104); animal(who[1] ?? who[0], mid + 128, foot, 200, true) }
  else if (night) {
    c.strokeStyle = '#8a5a34'; c.lineWidth = 5; c.beginPath(); c.moveTo(0, 150); c.quadraticCurveTo(mid, 290, W, 150); c.stroke()
    for (const [x, y, color] of [[80, 188, '#ffc936'], [190, 214, '#e9584f'], [318, 214, '#ffc936'], [430, 188, '#ef6f97']] as [number, number, string][]) { c.globalAlpha = 0.22; disc('#ffe08a', x, y + 34, 66); c.globalAlpha = 1; disc(color, x, y + 34, 28, 34); c.fillStyle = '#6b4226'; c.fillRect(x - 13, y - 4, 26, 8); c.fillRect(x - 13, y + 64, 26, 8) }
    animal('guests', mid, foot - 2, 262)
  } else { if (who[1]) animal(who[1], mid - 142, foot - 44, 190); if (who[2]) animal(who[2], mid + 146, foot - 44, 190, true); if (who[0]) animal(who[0], mid, foot + 4, 292) }
  c.restore()

  // The big word gets as much room as it needs.
  const [, small, big] = /^(.* of(?: the)?) (.*)$/.exec(p.name) ?? ['', '', p.name], line = (text: string, size: number, y: number, color: string, wide: number) => {
    c.textAlign = 'center'; c.fillStyle = color; c.font = `700 ${size}px ${FONT}`
    const k = Math.min(1, wide / c.measureText(text).width); c.font = `700 ${Math.floor(size * k)}px ${FONT}`
    c.fillText(text, mid, y)
  }
  if (small) line(small.toUpperCase(), 34, floor + 48, '#a0522d', W - 80)
  line(big.toUpperCase(), 84, floor + (small ? 118 : 100), INK, W - 64)
  c.strokeStyle = '#0002'; c.lineWidth = 4; c.strokeRect(EDGE, EDGE, W - EDGE * 2, floor - EDGE)
  return el
}
const urls = new Map<string, string>()
/** A poster as a picture for a panel. */
export function posterUrl(id: PosterId, z: Zoo): string {
  const key = `${z.seed}.${z.season}.${id}`
  if (!urls.has(key)) { if (urls.size > 5) urls.clear(); urls.set(key, posterArt(id, z).toDataURL('image/jpeg', 0.88)) }
  return urls.get(key)!
}

/** Research as a map: a full screen to drag around and pinch, opened close enough to read. */
import { HABITAT_BY_ID } from '../data/habitats.ts'
import { RESEARCH, RESEARCH_BY_ID, type ArmId, type ResearchNode } from '../data/research.ts'
import { SPECIES } from '../data/species.ts'
import { cap, type Game } from '../game.ts'
import { attachGestures } from '../input/gestures.ts'
import { reducedMotion } from '../render/stage.ts'
import { thumb } from '../render/thumbs.ts'
import { available, canResearch, researchCost } from '../sim/reduce.ts'
import type { Zoo } from '../sim/types.ts'
import { price } from './dock.ts'
import { fans, worth } from './explain.ts'
import { icon } from './icons.ts'

type Point = [number, number]
const ANGLE: Record<ArmId, number> = { habitat: -90, family: 150, paths: 30 }
const ARM: Record<ArmId, [string, string]> = { habitat: ['shovel', 'Landscape'], family: ['heart', 'Family'], paths: ['path', 'Paths'] }
/** Where the big names stand once the whole map is in view. */
const OUT: Record<ArmId, [number, number]> = { habitat: [-90, 490], family: [133, 640], paths: [48, 490] }
/** How far each step lies from the hub, and how far its choices fan out. The map is squeezed sideways to suit a tall phone. */
const REACH = [158, 345, 515], FAN = [0, 38, 52], SQUEEZE = 0.82
const CLOSE = 1.06, MAX = 1.7

const step = (n: ResearchNode): number => n.ring ?? (n.from ? step(RESEARCH_BY_ID[n.from]) + 1 : 0)
const spot = (deg: number, r: number): Point => { const a = (deg * Math.PI) / 180; return [Math.cos(a) * r * SQUEEZE, Math.sin(a) * r] }
export const placeOf = (id: string): Point => { const n = RESEARCH_BY_ID[id], k = step(n); return spot(ANGLE[n.arm] + n.side * FAN[k], REACH[k]) }
const pos = ([x, y]: Point) => `left:${x.toFixed(1)}px;top:${y.toFixed(1)}px`

/** The upgrade worth looking at first: a habitat someone is waiting for, or the cheapest one that is open. */
export function nextUp(z: Zoo): string {
  const waiting = (id: string) => Number(id in HABITAT_BY_ID && fans(z, id).length > 0)
  const open = RESEARCH.filter((n) => canResearch(z, n.id) === 'ready').sort((a, b) => waiting(b.id) - waiting(a.id) || researchCost(z, a.id) - researchCost(z, b.id))
  return (open[0] ?? RESEARCH[0]).id
}

export class TreeMap {
  private el: HTMLElement
  private map: HTMLElement
  private world: HTMLElement
  private bar: HTMLElement
  private top: HTMLElement
  private last = { world: '', bar: '', top: '' }
  private x = 0; private y = 0; private k = 1
  private min = 0.4
  private vx = 0; private vy = 0
  private goal: { from: [number, number, number]; to: [number, number, number]; t: number } | null = null
  private raf = 0; private then = 0
  /** The upgrade just bought, which gets a small celebration. */
  fresh = ''

  constructor(el: HTMLElement) {
    this.el = el
    el.innerHTML = '<div class="map"><div class="world"></div></div><div class="treetop"></div><div class="treebar"></div>'
    ;[this.map, this.top, this.bar] = [...el.children] as HTMLElement[]
    this.world = this.map.firstElementChild as HTMLElement
    const none = () => {}
    attachGestures(this.map, {
      drawing: () => false, tap: none, drawStart: none, draw: none, drawEnd: none, drawCancel: none,
      pan: (dx, dy) => { this.goal = null; this.x += dx; this.y += dy; this.place() },
      fling: (vx, vy) => { if (!reducedMotion()) { this.vx = vx; this.vy = vy; this.run() } },
      zoom: (px, py, f) => this.zoomAt(px, py, f), stop: () => { this.vx = this.vy = 0; this.goal = null },
    }, () => ({ top: 0, bottom: innerHeight }))
  }

  /** The part of the screen between the bars. */
  private get view() { const t = this.top.getBoundingClientRect().bottom, b = this.bar.getBoundingClientRect().top, w = this.el.clientWidth; return { w, t, b, cx: w / 2, cy: (t + b) / 2, h: b - t } }
  private get box() {
    const all = RESEARCH.map((n) => placeOf(n.id)), xs = all.map((p) => p[0]), ys = all.map((p) => p[1])
    return { x0: Math.min(...xs) - 78, x1: Math.max(...xs) + 78, y0: Math.min(...ys) - 155, y1: Math.max(...ys) + 80 }
  }
  get zoomedIn() { return this.k > (this.min + CLOSE) / 2 }
  private place() {
    const v = this.view, b = this.box
    this.k = Math.min(MAX, Math.max(this.min, this.k))
    // Whatever is in the middle of the screen stays on the map.
    this.x = Math.min(v.cx - b.x0 * this.k, Math.max(v.cx - b.x1 * this.k, this.x)); this.y = Math.min(v.cy - b.y0 * this.k, Math.max(v.cy - b.y1 * this.k, this.y))
    this.world.style.transform = `translate(${this.x.toFixed(2)}px,${this.y.toFixed(2)}px) scale(${this.k.toFixed(4)})`
    // Far away, the circles grow a little and their descriptions step aside.
    this.world.style.setProperty('--grow', Math.max(1, Math.min(1.5, 0.62 / this.k)).toFixed(3))
    const far = this.k < 0.72
    if (this.world.classList.toggle('far', far) !== this.wasFar) { this.wasFar = far; this.onZoom() }
  }
  private wasFar = false
  onZoom: () => void = () => {}
  private zoomAt(px: number, py: number, f: number) {
    this.goal = null
    const k = Math.min(MAX, Math.max(this.min, this.k * f)), r = k / this.k
    this.x = px - (px - this.x) * r; this.y = py - (py - this.y) * r; this.k = k
    this.place()
  }
  private fly(at: Point, k: number, now = false) {
    const v = this.view, to: [number, number, number] = [v.cx - at[0] * k, v.cy - at[1] * k, k]
    this.vx = this.vy = 0
    if (now || reducedMotion()) { [this.x, this.y, this.k] = to; this.goal = null; return this.place() }
    this.goal = { from: [this.x, this.y, this.k], to, t: 0 }
    this.run()
  }
  private run() { if (!this.raf) { this.then = performance.now(); this.raf = requestAnimationFrame(this.move) } }
  private move = (now: number) => {
    this.raf = 0
    const dt = Math.min(0.05, (now - this.then) / 1000)
    this.then = now
    if (this.goal) {
      const g = this.goal; g.t = Math.min(1, g.t + dt / 0.42)
      const e = 1 - (1 - g.t) ** 3
      ;[this.x, this.y, this.k] = [0, 1, 2].map((i) => g.from[i] + (g.to[i] - g.from[i]) * e)
      if (g.t >= 1) this.goal = null
    } else {
      this.x += this.vx * dt; this.y += this.vy * dt
      const f = 0.02 ** dt; this.vx *= f; this.vy *= f
    }
    this.place()
    if (this.goal || Math.abs(this.vx) + Math.abs(this.vy) > 8) this.raf = requestAnimationFrame(this.move)
  }

  /** Opens on the next good upgrade, with the way there from the hub in sight. */
  open(z: Zoo, id: string) {
    this.measure()
    const [x, y] = placeOf(id)
    this.fly(z.research.length ? [x * 0.66, y * 0.66 + 12] : [0, 12], CLOSE, true)
  }
  measure() { const v = this.view, b = this.box; this.min = Math.min((v.w - 8) / (b.x1 - b.x0), (v.h - 8) / (b.y1 - b.y0)) }
  /** Brings an upgrade into full view if the edge of the screen cuts it off, or comes closer from far away. */
  reveal(id: string) {
    const [x, y] = placeOf(id), v = this.view
    if (!this.zoomedIn) return this.fly([x, y + 25], CLOSE)
    const l = x * this.k + this.x, t = y * this.k + this.y, a = 80 * this.k, dx = l < a ? a - l : l > v.w - a ? v.w - a - l : 0
    const up = v.t + 56 * this.k, low = v.b - 112 * this.k, dy = t < up ? up - t : t > low ? low - t : 0
    if (dx || dy) this.fly([(v.cx - this.x - dx) / this.k, (v.cy - this.y - dy) / this.k], this.k)
  }
  toggle(id: string) { if (this.zoomedIn) { const b = this.box; this.fly([(b.x0 + b.x1) / 2, (b.y0 + b.y1) / 2], this.min) } else this.fly(placeOf(id), CLOSE) }

  render(g: Game, id: string) {
    const z = g.z, put = (k: 'world' | 'bar' | 'top', html: string) => { if (this.last[k] !== html) this[k].innerHTML = this.last[k] = html }
    put('world', draw(z, id, this.fresh))
    put('top', `<h2>Research</h2><span class="stat coins">${icon('coin')}<span><b>${z.coins}</b></span></span>`)
    const n = RESEARCH_BY_ID[id], s = canResearch(z, id), cost = researchCost(z, id), poor = cost > z.coins, home = HABITAT_BY_ID[id]
    const now = worth(z, g.d, id), gain = now ? `<p class="worth">${icon('paw')}<span>${cap(now)}</span></p>` : ''
    // Whatever was just learned is one tap away from being used.
    const go = g.sprouts.includes(id) ? `<button class="open" data-act="${home ? 'close' : `try:${id}`}">${icon(n.icon)}<span>${home ? 'See it grow' : TRY[id]}</span></button>` : s === 'owned' ? `<span class="open have">${icon('check')}<span>Yours</span></span>` : s === 'locked' ? `<button class="open off" data-act="research:${id}">${icon('lock')}<span>Locked</span></button>`
      : `<button class="open ${poor ? 'off' : ''}" data-act="research:${id}"><span>Get it</span>${price(cost, z)}</button>`
    put('bar', `<div class="info ${n.arm}">${icon(n.icon)}<div><p class="named"><b>${n.name}</b>${home ? `<span class="fans">${lovers(z, id).map(([s, here]) => `<img src="${thumb(s)}" class="${here ? '' : 'away'}" alt="">`).join('')}</span>` : ''}</p><p>${n.text}</p>${gain}${s === 'locked' ? `<p class="after">${icon('lock')}Opens after ${RESEARCH_BY_ID[n.from!].name}</p>` : s === 'ready' && poor ? `<p class="after">${icon('coin')}${cost - z.coins} more coins to go</p>` : ''}</div></div>
      <div class="main"><button class="round" data-act="close">${icon('back')}<span>Zoo</span></button><button class="round" data-act="treeZoom">${icon(this.zoomedIn ? 'zoomOut' : 'zoomIn')}<span>${this.zoomedIn ? 'See all' : 'Closer'}</span></button>${go}</div>`)
  }
}

/** What the button says after learning something else than a habitat. */
const TRY: Record<string, string> = { plaza: 'Make one', lookout: 'See them', boardwalk: 'See them', tunnel: 'Try it', lanterns: 'Hang them', nest: 'See the nests', share: 'Invite friends', move: 'Try it', pals: 'Good to know', toys: 'Pick a toy', great: 'See how', twins: 'How sweet', golden: 'How lucky' }

/** Who loves a habitat, starting with those whose land you have. */
const lovers = (z: Zoo, id: string): [string, boolean][] => SPECIES.filter((s) => s.loves.includes(HABITAT_BY_ID[id].paint) && s.biome !== 'secret').map((s): [string, boolean] => [s.id, available(z, s)]).sort((a, b) => Number(b[1]) - Number(a[1]))

function draw(z: Zoo, on: string, fresh: string): string {
  const arms = Object.keys(ANGLE) as ArmId[], at = (p: Point) => p.map((n) => n.toFixed(1)).join()
  // Three colored fields that meet at the hub.
  const far = 2600, fields = arms.map((a) => `<path class="field ${a}" d="M0,0L${at(spot(ANGLE[a] - 60, far))}L${at(spot(ANGLE[a], far * 1.4))}L${at(spot(ANGLE[a] + 60, far))}Z"/>`).join('')
  const rings = REACH.map((r) => `<ellipse rx="${r * SQUEEZE}" ry="${r}" class="ring"/>`).join('')
  const lines = [...RESEARCH].sort((a, b) => Number(canResearch(z, a.id) === 'owned') - Number(canResearch(z, b.id) === 'owned')).map((n) => {
    const d = `M${at(n.from ? placeOf(n.from) : [0, 0])}L${at(placeOf(n.id))}`, s = canResearch(z, n.id)
    return `<path class="road" d="${d}"/><path class="way ${n.arm} ${s} ${n.id === fresh ? 'fresh' : ''}" pathLength="1" d="${d}"/>`
  }).join('')
  const nodes = RESEARCH.map((n) => {
    const s = canResearch(z, n.id), cost = researchCost(z, n.id), can = s === 'ready' && cost <= z.coins
    return `<button class="node ${n.arm} ${s} ${can ? 'can' : ''} ${on === n.id ? 'on' : ''} ${n.id === fresh ? 'fresh' : ''}" style="${pos(placeOf(n.id))}" data-act="node:${n.id}" aria-label="${n.name}">
      <span class="disc">${icon(n.icon)}${s === 'owned' ? `<i>${icon('check')}</i>` : `<u>${s === 'locked' ? icon('lock') : icon('coin')}${cost}</u>`}</span><span class="plate"><b>${n.name}</b>${n.id in HABITAT_BY_ID ? `<small class="fans">${lovers(z, n.id).slice(0, 4).map(([s, here]) => `<img src="${thumb(s)}" class="${here ? '' : 'away'}" alt="">`).join('')}</small>` : `<small>${n.brief}</small>`}</span></button>`
  }).join('')
  // Each name stands by the hub, and again in big letters at the open edge of its field.
  const labels = arms.flatMap((a) => [['near', ANGLE[a] - 48, 205], ['out', ...OUT[a]]].map(([k, deg, r]) => `<span class="arm ${a} ${k}" style="${pos(spot(deg as number, r as number))}">${icon(ARM[a][0])}${ARM[a][1]}</span>`)).join('')
  return `<svg width="1" height="1" aria-hidden="true">${fields}${rings}${lines}</svg><span class="hub">${icon('paw')}</span>${labels}${nodes}`
}

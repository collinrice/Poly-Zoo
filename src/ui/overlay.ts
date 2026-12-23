/** Things that float over the board: face badges and number popups. */
import { SPECIES_BY_ID } from '../data/species.ts'
import type { Derived } from '../sim/derive.ts'
import { xOf, yOf } from '../sim/grid.ts'
import type { Zoo } from '../sim/types.ts'
import { reducedMotion, type Stage } from '../render/stage.ts'
import { thumb } from '../render/thumbs.ts'
import { faceIcon, icon } from './icons.ts'

export type Anchor = [number, number, number]
interface Pop { el: HTMLElement; at: Anchor; row: number; dies: number; key: string }

export function exhibitAnchor(tiles: number[]): Anchor {
  const cx = tiles.reduce((n, t) => n + xOf(t) + 0.5, 0) / tiles.length, cz = tiles.reduce((n, t) => n + yOf(t) + 0.5, 0) / tiles.length
  const back = Math.min(...tiles.map((t) => xOf(t) + yOf(t))) + 1
  const push = (cx + cz - back) / 2
  return [cx - push * 0.8, 1.3, cz - push * 0.8]
}

export class Overlay {
  /** The round grip on the front corner of an outline. */
  private grip = document.createElement('div')
  private gripAt: [number, number] | null = null
  private hand = document.createElement('div')
  private point: (() => [number, number][] | null) | null = null
  private badges = new Map<number, { el: HTMLElement; at: Anchor; html: string }>()
  private pops: Pop[] = []
  private root: HTMLElement
  private stage: Stage
  constructor(root: HTMLElement, stage: Stage) {
    this.root = root; this.stage = stage
    this.grip.className = 'grip'; this.grip.innerHTML = icon('stretch'); this.grip.hidden = true
    this.hand.className = 'hand'; this.hand.innerHTML = icon('hand'); this.hand.hidden = true
    root.append(this.grip); root.after(this.hand)
  }
  setGrip(at: [number, number] | null) { this.gripAt = at; this.grip.hidden = !at; this.place() }
  /** Screen point of the grip, just outside the corner so a thumb does not hide it. */
  gripPoint(): [number, number] | null { if (!this.gripAt) return null; const [x, y] = this.stage.screen(this.gripAt[0], 0, this.gripAt[1]); return [x, y + 14] }
  /** Shows a hand moving along these screen points, or resting on one. */
  setHand(point: (() => [number, number][] | null) | null) { this.point = point; this.moveHand(performance.now()) }
  private moveHand(now: number) {
    const pts = this.point?.() ?? null
    this.hand.hidden = !pts?.length
    if (!pts?.length) return
    // Slides for most of each loop, then lifts and starts again.
    const loop = 1100 + pts.length * 160, k = (now % loop) / loop, along = Math.min(1, k / 0.8) * (pts.length - 1), i = Math.min(pts.length - 2, Math.floor(along))
    let [x, y] = pts[0]
    if (pts.length > 1) { const f = reducedMotion() ? 1 : along - i, a = pts[Math.max(0, i)], b = pts[i + 1]; x = a[0] + (b[0] - a[0]) * f; y = a[1] + (b[1] - a[1]) * f }
    else if (!reducedMotion()) y += Math.abs(Math.sin(now / 260)) * -9
    this.hand.style.transform = `translate(${x.toFixed(1)}px,${y.toFixed(1)}px)`
    this.hand.style.opacity = pts.length > 1 && !reducedMotion() ? String(k > 0.88 ? 0 : k < 0.08 ? k / 0.08 : 1) : '1'
  }

  sync(z: Zoo, d: Derived, selected: number) {
    const live = new Set<number>()
    for (const e of z.exhibits) {
      live.add(e.id)
      const i = d.byId[e.id]
      let b = this.badges.get(e.id)
      if (!b) {
        const el = document.createElement('div')
        el.className = 'badge'
        this.root.append(el)
        this.badges.set(e.id, (b = { el, at: [0, 0, 0], html: '' }))
      }
      b.at = exhibitAnchor(e.tiles)
      const flag = i.face !== 'none' && !i.spots ? icon('noPath', 'flag') : ''
      const html = `${faceIcon(i.face)}${e.species ? `<img src="${thumb(e.species)}" alt="${SPECIES_BY_ID[e.species].name}">` : ''}${flag}`
      if (html !== b.html) { b.el.innerHTML = html; if (b.html) { b.el.classList.remove('bump'); void b.el.offsetWidth; b.el.classList.add('bump') } b.html = html }
      b.el.dataset.face = i.face === 'green' && flag ? 'flag' : i.face
      b.el.classList.toggle('on', e.id === selected)
    }
    for (const [id, b] of this.badges) if (!live.has(id)) { b.el.remove(); this.badges.delete(id) }
    this.place()
  }
  clear() { for (const b of this.badges.values()) b.el.remove(); this.badges.clear(); for (const p of this.pops) p.el.remove(); this.pops = [] }

  pop(at: Anchor, html: string, cls = '', key = at.map((n) => n.toFixed(1)).join()) {
    const el = document.createElement('div')
    el.className = `pop ${cls}`
    el.innerHTML = `<span>${html}</span>`
    // Popups on one spot stack upward instead of overlapping.
    const rows = this.pops.filter((p) => p.key === key).map((p) => p.row)
    let row = 0
    while (rows.includes(row)) row++
    this.root.append(el)
    this.pops.push({ el, at, row, dies: performance.now() + 1500, key })
    this.stage.wake(1500)
    this.place()
  }

  place() {
    const grip = this.gripPoint()
    if (grip) this.grip.style.transform = `translate(${grip[0].toFixed(1)}px,${grip[1].toFixed(1)}px)`
    this.moveHand(performance.now())
    const s = this.stage, now = performance.now(), scale = Math.min(1, Math.max(0.62, s.zoom / 46))
    const far = s.zoom < 34, size = Math.min(1, Math.max(0.6, s.zoom / 34))
    for (const b of this.badges.values()) {
      const [x, y] = s.screen(...b.at)
      b.el.style.transform = `translate(${x.toFixed(1)}px,${y.toFixed(1)}px) translate(-50%,-50%) scale(${scale.toFixed(3)})`
      b.el.classList.toggle('far', far)
    }
    this.pops = this.pops.filter((p) => {
      if (now > p.dies) { p.el.remove(); return false }
      const [x, y] = s.screen(...p.at)
      p.el.style.transform = `translate(${x.toFixed(1)}px,${(y - (26 + p.row * 30) * size).toFixed(1)}px) scale(${size.toFixed(2)})`
      return true
    })
  }
}

/** Things that float over the board: exhibit tags with their guests, and number popups. */
import { SPECIES_BY_ID } from '../data/species.ts'
import { kindsOf, type Derived } from '../sim/derive.ts'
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
  /** From far away, friends shrink into the corner of a tag. */
  private far = false
  private point: (() => [number, number][] | null) | null = null
  private badges = new Map<number, { el: HTMLElement; at: Anchor; html: string; w: number; h: number }>()
  private pops: Pop[] = []
  private root: HTMLElement
  private stage: Stage
  constructor(root: HTMLElement, stage: Stage) {
    this.root = root; this.stage = stage
    this.grip.className = 'grip'; this.grip.innerHTML = icon('stretch'); this.grip.hidden = true
    this.hand.className = 'hand'; this.hand.innerHTML = icon('hand'); this.hand.hidden = true
    this.lens.className = 'lens'; this.lens.innerHTML = `<span>${icon('camera')}</span>`; this.lens.hidden = true
    this.size.className = 'size-tag'; this.size.hidden = true
    this.tag.className = 'name-tag'; this.tag.hidden = true
    root.append(this.grip, this.lens, this.size, this.tag); root.after(this.hand)
  }
  /** Says how many tiles an outline covers, above its far corner where no thumb hides it. */
  private size = document.createElement('div')
  private sizeAt: [number, number] | null = null
  /** The size stands in for the tag of the home whose fence is being changed. */
  setSize(tiles: number[], bad: boolean, own = 0) {
    for (const [id, b] of this.badges) b.el.hidden = id === own
    this.size.hidden = !tiles.length
    this.sizeAt = tiles.length ? tiles.reduce<[number, number]>((a, t) => (xOf(t) + yOf(t) < a[0] + a[1] ? [xOf(t), yOf(t)] : a), [99, 99]) : null
    const html = tiles.length ? `${icon('space')}<b>${tiles.length}</b> ${tiles.length === 1 ? 'tile' : 'tiles'}` : ''
    if (this.size.innerHTML !== html) this.size.innerHTML = html
    this.size.classList.toggle('bad', bad)
    this.place()
  }
  private lens = document.createElement('div')
  private lensAt: Anchor | null = null
  /** A camera floats over a home where something special is going on. */
  /** Called whenever the camera bubble is placed. */
  onMove = () => {}
  setCamera(at: Anchor | null) { this.lensAt = at; this.lens.hidden = !at; this.place() }
  cameraPoint(): [number, number] | null { if (!this.lensAt) return null; const [x, y] = this.stage.screen(...this.lensAt); return [Math.min(innerWidth - 36, Math.max(36, x)), Math.max(this.stage.top + 36, y - 44)] }
  /** The name of a regular, which goes along over their head for as long as there is a place to put it. */
  private tag = document.createElement('div')
  private tagAt: (() => Anchor | null) | null = null
  setName(name: string, at: (() => Anchor | null) | null = null) { this.tag.textContent = name; this.tagAt = at; this.placeName() }
  private placeName() {
    const at = this.tagAt?.() ?? null
    this.tag.hidden = !at
    if (!at) return
    const [x, y] = this.stage.screen(...at), half = this.tag.offsetWidth / 2, size = Math.min(1, Math.max(0.6, this.stage.zoom / 34))
    // It makes way for a number that pops up in the same place, and hangs under their feet instead.
    this.tag.classList.toggle('low', this.pops.some((p) => { const [px, py] = this.stage.screen(...p.at); return Math.abs(px - x) < half + (p.el.firstElementChild as HTMLElement).offsetWidth / 2 && Math.abs(py - (26 + p.row * 30) * size - (y - 20)) < 46 }))
    this.tag.style.transform = `translate(${x.toFixed(1)}px,${y.toFixed(1)}px) translate(-50%,-100%)`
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
        el.className = `badge ${this.far ? 'far' : ''}`
        this.root.append(el)
        this.badges.set(e.id, (b = { el, at: [0, 0, 0], html: '', w: 0, h: 0 }))
      }
      b.at = exhibitAnchor(e.tiles)
      // The tag says who lives there and how many guests they draw. A sign means more path would help.
      const flag = i.face !== 'none' && i.guests < i.draw ? icon('noPath', 'flag') : ''
      const html = i.face === 'none' ? faceIcon('none') : `${i.face === 'green' ? '' : faceIcon(i.face)}${kindsOf(e).map((id) => `<img src="${thumb(id)}" alt="${SPECIES_BY_ID[id].name}">`).join('')}<b>${i.guests}</b>${i.families.some((f) => f.great) ? icon('statue', 'proud') : ''}${flag}`
      if (html !== b.html) { b.el.innerHTML = html; if (b.html) { b.el.classList.remove('bump'); void b.el.offsetWidth; b.el.classList.add('bump') } b.html = html; b.w = b.el.offsetWidth + 7; b.h = b.el.offsetHeight + 7 }
      b.el.dataset.face = i.face !== 'none' && !i.guests ? 'zero' : i.face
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
    if (this.sizeAt) { const [x, y] = this.stage.screen(this.sizeAt[0], 0, this.sizeAt[1]); this.size.style.transform = `translate(${x.toFixed(1)}px,${Math.max(this.stage.top + 24, y - 22).toFixed(1)}px) translate(-50%,-50%)` }
    this.placeName()
    const lens = this.cameraPoint()
    if (lens) { this.lens.style.transform = `translate(${lens[0].toFixed(1)}px,${lens[1].toFixed(1)}px)`; this.onMove() }
    this.moveHand(performance.now())
    const s = this.stage, now = performance.now()
    const scale = Math.min(1, Math.max(0.62, s.zoom / 46))
    const far = s.zoom < 34, size = Math.min(1, Math.max(0.6, s.zoom / 34))
    if (far !== this.far) {
      this.far = far
      for (const b of this.badges.values()) { b.el.classList.toggle('far', far); b.w = b.el.offsetWidth + 7; b.h = b.el.offsetHeight + 7 }
    }
    const tags = [...this.badges.values()].map((b) => { const [x, y] = s.screen(...b.at); return { b, x, y } })
    // In a crowded zoo, tags that would cover each other step apart, sideways first: the zoo is tall and narrow.
    for (let round = 0, touching = true; touching && round < 60; round++) { touching = false; for (let i = 0; i < tags.length; i++) for (let j = 0; j < i; j++) {
      const p = tags[i], q = tags[j], dx = p.x - q.x, dy = p.y - q.y, ox = ((p.b.w + q.b.w) / 2) * scale - Math.abs(dx), oy = ((p.b.h + q.b.h) / 2) * scale - Math.abs(dy)
      if (ox <= 0.5 || oy <= 0.5) continue
      touching = true
      if (ox < oy * 2) { const k = (dx < 0 ? -ox : ox) / 2; p.x += k; q.x -= k } else { const k = (dy < 0 ? -oy : oy) / 2; p.y += k; q.y -= k }
    } }
    if (far) for (const t of tags) { const half = (t.b.w * scale) / 2; t.x = Math.min(innerWidth - half, Math.max(half, t.x)) }
    for (const { b, x, y } of tags) {
      b.el.style.transform = `translate(${x.toFixed(1)}px,${y.toFixed(1)}px) translate(-50%,-50%) scale(${scale.toFixed(3)})`
    }
    this.pops = this.pops.filter((p) => {
      if (now > p.dies) { p.el.remove(); return false }
      const [x, y] = s.screen(...p.at)
      p.el.style.transform = `translate(${x.toFixed(1)}px,${(y - (26 + p.row * 30) * size).toFixed(1)}px) scale(${size.toFixed(2)})`
      return true
    })
  }
}

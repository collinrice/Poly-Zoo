/** Connects the rules, the board and the interface. */
import { BAL } from './data/balance.ts'
import { SPECIES_BY_ID } from './data/species.ts'
import { WISHES } from './data/wishes.ts'
import { Board, FACE_COLOR } from './render/board.ts'
import { Life } from './render/life.ts'
import { Stage, reducedMotion } from './render/stage.ts'
import { attachGestures } from './input/gestures.ts'
import { derive, type Derived } from './sim/derive.ts'
import { GW, N4, SLOTS, PLOT, slotTiles, xOf, yOf } from './sim/grid.ts'
import { fenceProblem, newZoo, reduce } from './sim/reduce.ts'
import { TERRAIN_NAMES, type Action, type BuildingKind, type Event, type Terrain, type Zoo } from './sim/types.ts'
import { profile, recordSeason, recordZoo, save } from './save/store.ts'
import { Overlay, exhibitAnchor, type Anchor } from './ui/overlay.ts'
import { icon } from './ui/icons.ts'

export type Mode = 'idle' | 'fence' | 'path' | 'erase' | 'build' | 'exhibit'
export type SheetId = 'research' | 'album' | 'family' | 'season' | 'plot' | 'finale' | 'settings' | 'title' | 'install' | 'zoos' | 'records'

export class Game {
  stage: Stage; board: Board; life: Life; over: Overlay
  z: Zoo; d: Derived
  history: Zoo[] = []
  mode: Mode = 'idle'
  ex = 0
  paint: Terrain | null = null
  kind: BuildingKind = 'garden'
  /** Outline being drawn by the fence tool. */
  outline = new Set<number>()
  reshaping = false
  sheet: SheetId | null = null
  running = false
  lastBest = false
  /** Coins shown in the top bar, which count up during the day. */
  shownCoins = 0
  toastText = ''
  onChange: () => void = () => {}
  onToast: (t: string) => void = () => {}
  private stroke = { last: -1, tiles: new Set<number>(), base: null as Zoo | null, remove: false, events: [] as Event[], why: '' }
  private timers: number[] = []
  private pending: (() => void)[] = []
  private nextAt = 0

  constructor(canvas: HTMLCanvasElement, layer: HTMLElement) {
    this.stage = new Stage(canvas)
    this.board = new Board(this.stage.scene)
    this.life = new Life(this.stage.scene)
    this.over = new Overlay(layer, this.stage)
    this.z = profile.zoos[profile.active] ?? newZoo((Math.random() * 2 ** 31) | 0)
    this.d = derive(this.z)
    this.stage.frame = (dt, now) => { this.board.tick(now); this.life.tick(dt, now) }
    let near = false
    this.stage.moved = () => { this.over.place(); if (near !== this.zoomedIn) { near = this.zoomedIn; this.onChange() } }
    attachGestures(canvas, {
      drawing: (x, y) => this.drawsAt(x, y), tap: (x, y) => this.tap(x, y),
      drawStart: (x, y) => this.drawStart(x, y), draw: (x, y) => this.draw(x, y), drawEnd: () => this.drawEnd(), drawCancel: () => this.drawCancel(),
      pan: (x, y) => this.stage.panPixels(x, y), fling: (x, y) => this.stage.fling(x, y), zoom: (x, y, f) => this.stage.zoomAt(x, y, f), stop: () => this.stage.stop(),
    }, () => ({ top: this.stage.top, bottom: this.stage.h - this.stage.bottom }))
  }

  /* ---------- zoo switching ---------- */
  open(z: Zoo, slot = profile.active) {
    profile.active = slot
    profile.zoos[slot] = z
    save()
    this.stopDay()
    this.z = z; this.history = []; this.mode = 'idle'; this.ex = 0; this.paint = null; this.outline.clear(); this.nextAt = 0
    this.over.clear()
    this.shownCoins = z.coins
    this.sheet = z.phase === 'seasonEnd' ? 'season' : z.phase === 'finale' ? 'season' : null
    this.refresh(true)
    this.viewAll(1)
  }
  start(slot: number) { this.open(newZoo((Math.random() * 2 ** 31) | 0), slot) }

  /* ---------- drawing the state ---------- */
  refresh(quiet = false) {
    this.d = derive(this.z)
    if (this.ex && !this.d.byId[this.ex]) this.select(0, false)
    const xs = this.z.plots.map((_, i) => SLOTS[i])
    this.stage.bounds = { x0: Math.min(...xs.map((p) => p[0])) * PLOT, x1: Math.max(...xs.map((p) => p[0])) * PLOT + PLOT, z0: Math.min(...xs.map((p) => p[1])) * PLOT, z1: Math.max(...xs.map((p) => p[1])) * PLOT + PLOT }
    this.board.sync(this.z, this.d)
    this.life.sync(this.z, this.d, quiet)
    this.over.sync(this.z, this.d, this.ex)
    this.board.showGhostPlot(this.z.plots.length)
    this.hints()
    this.stage.wake()
    this.onChange()
  }

  private hints() {
    const h: { tiles: Iterable<number>; color: number }[] = []
    const z = this.z
    if (this.mode === 'fence') {
      if (this.outline.size) h.push({ tiles: this.outline, color: 0xffffff })
      else if (z.wish?.id === 'fence') h.push({ tiles: this.suggestion(), color: 0xffe27a })
    } else if (this.mode === 'build') h.push({ tiles: this.buildSpots(), color: 0xffe27a })
    else if (this.mode === 'exhibit' && this.ex && this.d.byId[this.ex]) h.push({ tiles: this.d.byId[this.ex].spotTiles, color: 0x57c7f0 })
    this.board.setSelected(this.mode === 'exhibit' ? this.ex : this.reshaping ? this.ex : 0)
    this.board.setHints(h)
    const problem = this.outline.size ? fenceProblem(z, [...this.outline], this.reshaping ? this.ex : null) : null
    if (this.mode === 'fence') this.board.outline(this.outline, problem ? 0xffffff : FACE_COLOR.green)
  }
  /** A good first exhibit: six open tiles beside the entry path. */
  private suggestion(): number[] {
    let best: number[] = [], score = -1
    for (const t of slotTiles(0)) for (const [w, h] of [[3, 2], [2, 3]]) {
      const tiles = Array.from({ length: w * h }, (_, i) => t + (i % w) + Math.floor(i / w) * GW)
      if (tiles.some((x) => this.z.ground[x] === undefined || this.z.ground[x] < 0 || this.z.over[x] || this.z.owner[x])) continue
      const touch = new Set(tiles.flatMap((x) => N4[x]).filter((n) => this.z.over[n] === 1)).size
      if (touch < 2) continue
      const s = tiles.filter((x) => this.z.ground[x] === 0).length * 2 + tiles.filter((x) => this.z.ground[x] === 4).length + touch - tiles.filter((x) => this.z.ground[x] === 3).length * 2
      if (s > score) { score = s; best = tiles }
    }
    return best
  }
  private buildSpots() {
    const out: number[] = []
    this.z.ground.forEach((g, t) => { if (g >= 0 && !this.z.over[t] && !this.z.owner[t] && N4[t].some((n) => this.d.linked.has(n))) out.push(t) })
    return out
  }

  /* ---------- actions ---------- */
  toast(t: string) { this.toastText = t; this.onToast(t) }

  /** Runs one action with undo, popups and saving. */
  act(a: Action, undoable = true): boolean {
    if (this.running) return false
    const r = reduce(this.z, a)
    if (!r.ok) { this.toast(r.why); return false }
    if (undoable) this.remember(this.z)
    this.commit(r.state, r.events)
    return true
  }
  private remember(z: Zoo) { this.history.push(z); if (this.history.length > 60) this.history.shift() }
  private commit(z: Zoo, events: Event[]) {
    this.z = z
    profile.zoos[profile.active] = z
    save()
    this.shownCoins = z.coins
    this.refresh()
    this.show(events)
  }
  undo() {
    if (this.running) return
    if (this.mode === 'fence' && this.outline.size) { this.outline.clear(); this.refresh(); return }
    const z = this.history.pop()
    if (!z) return
    this.z = z
    profile.zoos[profile.active] = z
    save()
    this.shownCoins = z.coins
    this.refresh()
  }

  anchor(ex: number): Anchor { const e = this.z.exhibits.find((x) => x.id === ex); return e ? exhibitAnchor(e.tiles) : [28, 1, 20] }
  tileAnchor = (t: number): Anchor => [xOf(t) + 0.5, 0.6, yOf(t) + 0.5]

  private show(events: Event[]) {
    for (const e of events) {
      if (e.type === 'coins' && (e.ex || e.tile !== undefined)) {
        const at = e.ex ? this.anchor(e.ex) : this.tileAnchor(e.tile!)
        this.over.pop(at, `${e.amount > 0 ? '+' : ''}${e.amount}${icon('coin')}`, e.amount > 0 ? 'gain' : 'spend')
      } else if (e.type === 'painted') this.board.drop(e.tiles, performance.now())
      else this.announce(e)
    }
  }
  private announce(e: Event) {
    if (e.type === 'wish') { this.toast(`${icon('check')} Wish granted <b>+${e.wish.reward}</b>${icon('coin')}`) }
    if (e.type === 'discover' && !profile.album.includes(e.species)) {
      profile.album.push(e.species); save()
      this.toast(`${icon('album')} New in your album: <b>${SPECIES_BY_ID[e.species].name}</b>`)
    }
    if (e.type === 'secret') this.toast(`${icon('star')} A secret animal appeared: <b>${SPECIES_BY_ID[e.species].name}</b>`)
  }

  /* ---------- tools ---------- */
  setMode(m: Mode) {
    if (this.running) return
    this.mode = m
    this.paint = null
    this.outline.clear()
    this.reshaping = false
    if (m !== 'exhibit') this.ex = 0
    if (m !== 'idle' && this.stage.zoom < 40) this.stage.go(...this.focusPoint(), 46)
    this.refresh()
  }
  private focusPoint(): [number, number] {
    // Zoom toward the newest plot unless the view is already on zoo land.
    const s = SLOTS[this.z.plots.length - 1]
    const here = [Math.floor(this.stage.x), Math.floor(this.stage.z)]
    const on = this.z.ground[here[1] * GW + here[0]] >= 0
    return on && this.stage.zoom > 26 ? [this.stage.x, this.stage.z] : [s[0] * PLOT + 4, s[1] * PLOT + 4]
  }
  select(ex: number, fly = true) {
    this.ex = ex
    this.mode = ex ? 'exhibit' : 'idle'
    this.paint = null
    this.reshaping = false
    this.outline.clear()
    const e = this.z.exhibits.find((x) => x.id === ex)
    if (e && fly) this.look(e.tiles)
    if (fly) this.refresh()
  }
  private look(tiles: number[]) {
    const pts = tiles.flatMap((t) => [[xOf(t) - 0.6, yOf(t) - 0.6], [xOf(t) + 1.6, yOf(t) + 1.6], [xOf(t) + 1.6, yOf(t) - 0.6], [xOf(t) - 0.6, yOf(t) + 1.6]] as [number, number][])
    const f = this.stage.fit(pts, 56, 70, 0.9)
    // Rest the exhibit low on the board, near the thumb.
    const drop = Math.max(0, (this.stage.h - this.stage.top - this.stage.bottom) * 0.08) / f.zoom / 0.61 * Math.SQRT1_2
    this.stage.go(f.x - drop, f.z - drop, f.zoom)
  }
  reshape() { const e = this.z.exhibits.find((x) => x.id === this.ex); if (!e) return; this.mode = 'fence'; this.reshaping = true; this.paint = null; this.outline = new Set(e.tiles); this.refresh() }
  confirmFence() {
    const ex = this.reshaping ? this.ex : null
    const r = reduce(this.z, { type: 'fence', ex, tiles: [...this.outline] })
    if (!r.ok) return this.toast(r.why)
    this.remember(this.z)
    this.outline.clear(); this.reshaping = false
    const id = ex ?? r.state.exhibits[r.state.exhibits.length - 1].id
    this.mode = 'exhibit'; this.ex = id
    this.commit(r.state, r.events)
    this.look(r.state.exhibits.find((e) => e.id === id)!.tiles)
  }
  cancelTool() { if (this.reshaping) this.select(this.ex); else this.setMode('idle') }
  setPaint(t: Terrain) {
    this.paint = this.paint === t ? null : t
    if (this.paint !== null && this.z.wish?.id === 'green' && this.z.wish.n === 1) this.toast(`Slide over tiles to paint ${TERRAIN_NAMES[t]}`)
    this.onChange()
  }

  /** Exhibits that want attention, worst first. */
  attention(): number[] {
    const rank = { none: 0, red: 1, yellow: 2, green: 4 } as const
    return this.d.list.filter((i) => i.face !== 'green' || i.spots < Math.ceil(i.spotsWanted / 2))
      .sort((a, b) => rank[a.face] - rank[b.face] || b.spotsWanted - b.spots - (a.spotsWanted - a.spots)).map((i) => i.id)
  }
  next() {
    const todo = this.attention(), list = todo.length ? todo : this.d.list.map((i) => i.id)
    if (!list.length) return this.toast('Fence your first exhibit to begin')
    const at = list.indexOf(this.ex)
    this.nextAt = at >= 0 ? (at + 1) % list.length : this.nextAt % list.length
    this.select(list[this.nextAt])
  }
  viewAll(dur = 420) {
    const pts = this.z.plots.flatMap((_, i) => { const [x, y] = SLOTS[i]; return [[x * PLOT, y * PLOT], [x * PLOT + 8, y * PLOT + 8], [x * PLOT + 8, y * PLOT], [x * PLOT, y * PLOT + 8]] as [number, number][] })
    const f = this.stage.fit(pts, 24, 60, 0.7)
    this.stage.minZoom = f.zoom * 0.85
    this.stage.go(f.x, f.z, f.zoom, dur)
  }
  get zoomedIn() { return this.stage.zoom > this.stage.minZoom * 1.45 }
  toggleZoom() {
    if (this.zoomedIn) this.viewAll()
    else { const e = this.z.exhibits.find((x) => x.id === this.ex); if (e) this.look(e.tiles); else this.stage.go(...this.focusPoint(), 58) }
  }

  /* ---------- touch ---------- */
  private tileAt(x: number, y: number) { const [a, b] = this.stage.tile(x, y); return a < 0 || b < 0 || a >= GW || b >= 24 ? -1 : b * GW + a }
  private drawsAt(x: number, y: number) {
    if (this.running || this.sheet) return false
    if (this.mode === 'fence' || this.mode === 'path' || this.mode === 'erase') return this.z.ground[this.tileAt(x, y)] >= 0
    return this.mode === 'exhibit' && this.paint !== null && this.z.owner[this.tileAt(x, y)] === this.ex
  }
  private tap(x: number, y: number) {
    if (this.sheet) return
    if (this.running) return this.skipDay()
    // Animals and trees stand above their tile, so a tap just over an exhibit still counts.
    const t = this.tileAt(x, y), low = this.tileAt(x, y + this.stage.zoom * 0.35)
    if (this.mode === 'build') { if (t >= 0) this.act({ type: 'build', tile: t, kind: this.kind }); return }
    const hit = (t >= 0 && this.z.owner[t]) || (low >= 0 && !this.z.over[t] && this.z.owner[low]) || 0
    if (hit) { if (hit !== this.ex) this.select(hit); else this.life.cheer(hit); this.stage.wake() } else if (this.mode === 'exhibit') this.select(0)
  }
  private drawStart(x: number, y: number) {
    const t = this.tileAt(x, y)
    this.stroke = { last: t, tiles: new Set(), base: this.z, remove: this.outline.has(t), events: [], why: '' }
    this.visit(t)
  }
  private draw(x: number, y: number) {
    const t = this.tileAt(x, y)
    if (t < 0 || t === this.stroke.last) return
    // Fill in tiles skipped by a fast thumb, moving one edge at a time.
    let a = xOf(this.stroke.last), b = yOf(this.stroke.last)
    const gx = xOf(t), gy = yOf(t)
    while (a !== gx || b !== gy) {
      if (Math.abs(gx - a) >= Math.abs(gy - b)) a += Math.sign(gx - a); else b += Math.sign(gy - b)
      this.visit(b * GW + a)
    }
    this.stroke.last = t
  }
  private visit(t: number) {
    const s = this.stroke
    if (this.mode === 'fence') {
      if (s.remove) this.outline.delete(t)
      else {
        if (this.outline.has(t)) return
        const mine = this.reshaping && this.z.owner[t] === this.ex
        if (this.z.ground[t] < 0 || this.z.over[t] || (this.z.owner[t] && !mine)) return
        if (this.outline.size >= BAL.maxFence) { if (s.why !== 'max') this.toast(`Exhibits hold up to ${BAL.maxFence} tiles`); s.why = 'max'; return }
        this.outline.add(t)
      }
      this.hints(); this.stage.wake(); this.onChange()
      return
    }
    if (s.tiles.has(t) || !s.base) return
    if (this.mode === 'exhibit' && this.z.owner[t] !== this.ex) return
    s.tiles.add(t)
    const tiles = [...s.tiles]
    const a: Action = this.mode === 'path' ? { type: 'path', tiles } : this.mode === 'erase' ? { type: 'erase', tiles } : { type: 'paint', tiles, terrain: this.paint! }
    const r = reduce(s.base, a)
    if (!r.ok) { s.tiles.delete(t); s.why = r.why; return }
    const fresh = r.state.ground[t] !== this.z.ground[t]
    s.events = r.events
    this.z = r.state
    this.shownCoins = r.state.coins
    if (fresh) this.board.drop([t], performance.now())
    this.refresh()
  }
  private drawEnd() {
    const s = this.stroke
    if (this.mode === 'fence') { this.onChange(); return }
    if (!s.tiles.size || s.base === this.z) { if (s.why && !(s.why === 'Nothing to paint' || s.why === 'Nothing to erase')) this.toast(s.why); return }
    this.remember(s.base!)
    profile.zoos[profile.active] = this.z
    save()
    this.show(s.events.filter((e) => e.type !== 'painted'))
    if (s.why === 'Not enough coins') this.toast(s.why)
    this.onChange()
  }
  private drawCancel() {
    if (this.mode === 'fence') { this.outline = new Set(this.reshaping ? this.z.exhibits.find((e) => e.id === this.ex)!.tiles : []); this.refresh(); return }
    if (this.stroke.base) { this.z = this.stroke.base; this.shownCoins = this.z.coins; this.refresh() }
  }

  /* ---------- the day ---------- */
  private later(ms: number, f: () => void) {
    this.pending.push(f)
    this.timers.push(window.setTimeout(() => { const i = this.pending.indexOf(f); if (i >= 0) { this.pending.splice(i, 1); f() } }, ms))
  }
  private stopDay() { this.timers.forEach(clearTimeout); this.timers = []; this.pending = []; this.running = false }
  skipDay() { this.timers.forEach(clearTimeout); this.life.skip(); const p = this.pending; this.pending = []; p.forEach((f) => f()) }

  openGates() {
    if (this.running) return this.skipDay()
    const before = this.z, d = this.d
    const r = reduce(before, { type: 'openGates' })
    if (!r.ok) return this.toast(r.why)
    if (this.mode !== 'idle') { this.mode = 'idle'; this.paint = null; this.outline.clear(); this.ex = 0; this.reshaping = false; this.refresh() }
    this.running = true
    this.history = []
    // Save the result now, so closing the app mid-animation loses nothing.
    this.z = r.state
    profile.zoos[profile.active] = r.state
    const end = r.events.find((e) => e.type === 'seasonEnd')
    if (end?.type === 'seasonEnd') { this.lastBest = recordSeason(r.state, end.result); if (r.state.phase === 'finale') recordZoo(r.state) }
    save()
    if (this.zoomedIn) this.viewAll()
    this.life.open(before, d)
    this.stage.wake(3400)
    this.daylight()
    this.onChange()

    const calm = reducedMotion(), k = calm ? 0.5 : 1
    const visits = r.events.filter((e) => e.type === 'guests')
    let coins = before.coins
    visits.forEach((e, i) => this.later((900 + i * Math.min(110, 700 / visits.length)) * k, () => {
      this.over.pop(this.anchor(e.ex), `+${e.amount}`, 'guests')
      this.life.cheer(e.ex)
      this.shownCoins = coins += e.amount
      this.onChange()
    }))
    for (const e of r.events) if (e.type === 'snack') this.later(1500 * k, () => { this.over.pop(this.tileAnchor(e.tile), `+${e.amount}${icon('coin')}`, 'gain'); this.shownCoins = coins += e.amount; this.onChange() })
    this.later(1900 * k, () => {
      this.shownCoins = this.z.coins
      this.refresh()
      for (const e of r.events) {
        if (e.type === 'birth') { this.over.pop(this.anchor(e.ex), `${icon('baby')}${e.names.map(esc).join(' & ')}`, 'birth'); this.life.cheer(e.ex) }
        this.announce(e)
      }
    })
    this.later(2350 * k, () => {
      this.running = false
      this.timers = []
      if (end) this.sheet = 'season'
      this.refresh()
    })
  }
  /** Light swings from morning to evening gold, then back. */
  private daylight() {
    if (reducedMotion()) return
    const t0 = performance.now(), sun = this.stage.sun, sky = this.stage.sky
    const step = () => {
      const k = Math.min(1, (performance.now() - t0) / 2400), e = this.running ? Math.sin(k * Math.PI) ** 2 : 0
      sun.color.setRGB(1, 0.87 - e * 0.16, 0.65 - e * 0.32)
      sun.intensity = 2 + e * 0.35; sky.intensity = 1.75 - e * 0.35
      if (k < 1 && this.running) requestAnimationFrame(step)
      else { sun.color.set(0xfff0d2); sun.intensity = 2; sky.intensity = 1.75 }
    }
    step()
  }

  choosePlot(biome: Zoo['offer'][number]) {
    const r = reduce(this.z, { type: 'choosePlot', biome })
    if (!r.ok) return this.toast(r.why)
    this.history = []
    this.sheet = null
    this.commit(r.state, r.events)
    const s = this.z.plots.length - 1
    this.board.drop(slotTiles(s).sort((a, b) => xOf(b) + yOf(b) - xOf(a) - yOf(a)), performance.now())
    this.viewAll(700)
    this.toast(`Season ${this.z.season} begins`)
  }
  finish() { const r = reduce(this.z, { type: 'finishFinale' }); if (r.ok) { this.sheet = null; this.commit(r.state, r.events); this.viewAll() } }
  wishProgress() { const w = this.z.wish; return w ? Math.min(w.n, WISHES[w.id].progress(this.z, this.d)) : 0 }
}
export const esc = (s: string) => s.replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`)

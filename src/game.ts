/** Connects the rules, the board and the interface. */
import { BAL } from './data/balance.ts'
import { HABITATS, HABITAT_BY_ID } from './data/habitats.ts'
import { POSTER_BY_ID } from './data/posters.ts'
import { REGULAR_BY_ID } from './data/regulars.ts'
import { SPECIES_BY_ID } from './data/species.ts'
import { timeOf } from './data/times.ts'
import { TOY_BY_ID, type ToyId } from './data/toys.ts'
import { TRAITS } from './data/traits.ts'
import { WISHES } from './data/wishes.ts'
import { Board, FORECOURT, forecourtSides, propsOf, type Hint } from './render/board.ts'
import { Life, type Pose } from './render/life.ts'
import { Film, type View } from './render/film.ts'
import { lettersReady, posterArt } from './render/posters.ts'
import { Stage, reducedMotion } from './render/stage.ts'
import { dayReport, type DayReport } from './ui/report.ts'
import { attachGestures } from './input/gestures.ts'
import { compute, derive, everyone, familiesOf, greatSize, kindsOf, maxFence, mover, plazasOf, sharedSpace, type Derived, type ExhibitInfo } from './sim/derive.ts'
import { GATE, GH, GW, N4, SLOTS, PLOT, slotTiles, xOf, yOf } from './sim/grid.ts'
import { SIZES, boxOf, crossing, findSite, isOpen, laneFor, mainPart, nextPaint, paintSpots, plazaSpot, shift, stretch, wayTo } from './sim/plan.ts'
import { Guide } from './guide.ts'
import { momentsOf, type Moment } from './sim/moments.ts'
import { regularOf, type Visit } from './sim/regulars.ts'
import { babyPoints, canLearn, fenceProblem, newZoo, reduce, suitors } from './sim/reduce.ts'
import { type Action, type Event, type Terrain, type Zoo } from './sim/types.ts'
import { profile, recordSeason, recordZoo, save } from './save/store.ts'
import { addPicture, pictures, picturesOf, type Picture } from './save/photos.ts'
import { Overlay, exhibitAnchor, type Anchor } from './ui/overlay.ts'
import { rewardText } from './ui/sheets.ts'
import { icon } from './ui/icons.ts'
import { advise, blocker, folk, guestFriend } from './ui/advice.ts'
import { BIOMES } from './data/biomes.ts'

export type Mode = 'idle' | 'fence' | 'path' | 'erase' | 'exhibit'
/** What a thumb does to an outline: carry it, add tiles or take tiles away. */
export type Pen = 'move' | 'draw' | 'trim'
export type SheetId = 'research' | 'day' | 'album' | 'family' | 'season' | 'plot' | 'finale' | 'settings' | 'title' | 'install' | 'zoos' | 'records' | 'stars' | 'guests' | 'why' | 'help' | 'letter' | 'toys' | 'poster' | 'photo'

const RANK = { none: 0, red: 1, yellow: 2, green: 3 }
const inSlot = (slot: number) => { const own = new Set(slotTiles(slot)); return (t: number) => own.has(t) }

export class Game {
  stage: Stage; board: Board; life: Life; over: Overlay
  z: Zoo; d: Derived
  history: Zoo[] = []
  mode: Mode = 'idle'
  ex = 0
  /** The ground that is being laid, and whether the drawer to pick it from is open. */
  paint: Terrain | null = null
  land = false
  /** Outline being placed by the fence tool. */
  outline = new Set<number>()
  reshaping = false
  pen: Pen = 'move'
  /** How far a home has been carried since its fence was opened. */
  private carried: [number, number] = [0, 0]
  /** The zoo as it would be with the outline saved, so an exhibit moves with its paint, animals and guests. */
  private ghost: Zoo | null = null
  guide = new Guide(this)
  /** Home whose grown-up child the new outline is for, or 0. */
  private from = 0
  /** True while picking friends to share the open home. */
  inviting = false
  /** Whether the path tool is out to make a plaza. */
  square = false
  /** Exhibit the path tool was opened for. */
  private watching = 0
  sheet: SheetId | null = null
  /** The last letter from someone who moved away. */
  mail: Extract<Event, { type: 'letter' }> | null = null
  running = false
  lastBest = false
  /** Yesterday in one card, shown until the next morning begins. */
  report: DayReport | null = null
  /** Today so far, for the dock while the gates are open. */
  tally = { guests: 0, coins: 0, start: 0, length: 1 }
  /** Coins shown in the top bar, which count up during the day. */
  shownCoins = 0
  toastText = ''
  /** Something special that is going on right now, and how far along the picture of it is. */
  shot: { m: Moment; who: string; species: string; step: 'ready' | 'still' | 'card' } | null = null
  /** The picture in the photo panel, and coins it just earned. */
  picture: Picture | null = null
  photoCoins = 0
  onChange: () => void = () => {}
  onToast: (t: string) => void = () => {}
  private stroke = { last: -1, tiles: new Set<number>(), base: null as Zoo | null, grab: '' as '' | 'stretch' | Pen, fresh: false, carried: [0, 0] as [number, number], from: [0, 0] as [number, number], outline: [] as number[], moved: false, wanted: false, events: [] as Event[], why: '' }
  /** What is still to come today, and when. */
  private pending: { f: () => void; due: number; timer: number }[] = []

  constructor(canvas: HTMLCanvasElement, layer: HTMLElement) {
    this.stage = new Stage(canvas)
    this.board = new Board(this.stage.scene)
    this.life = new Life(this.stage.scene)
    this.over = new Overlay(layer, this.stage)
    this.z = profile.zoos[profile.active] ?? newZoo((Math.random() * 2 ** 31) | 0)
    this.d = derive(this.z)
    this.stage.frame = (dt, now) => { this.shine(dt); this.board.tick(now); this.life.tick(dt, now) }
    let near = false
    let filming = false
    this.stage.moved = () => { this.over.place(); this.board.distance(this.stage.zoom); const close = !!this.film?.close; if (close !== filming) document.body.classList.toggle('film', (filming = close)); if (near !== this.zoomedIn) { near = this.zoomedIn; this.onChange() } }
    attachGestures(canvas, {
      drawing: (x, y) => this.drawsAt(x, y), tap: (x, y) => this.tap(x, y),
      drawStart: (x, y) => this.drawStart(x, y), draw: (x, y) => this.draw(x, y), drawEnd: () => this.drawEnd(), drawCancel: () => this.drawCancel(),
      pan: (x, y) => this.stage.panPixels(x, y), fling: (x, y) => this.stage.fling(x, y), zoom: (x, y, f) => this.stage.zoomAt(x, y, f), stop: () => { this.stage.stop(); if (this.land) this.toggleLand() },
    }, () => ({ top: this.stage.top, bottom: this.stage.h - this.stage.bottom }))
  }

  /* ---------- zoo switching ---------- */
  open(z: Zoo, slot = profile.active) {
    profile.active = slot
    profile.zoos[slot] = z
    save()
    this.stopDay()
    this.z = z; this.history = []; this.mode = 'idle'; this.ex = 0; this.paint = null; this.land = false; this.outline.clear();
    this.over.clear()
    this.shownCoins = z.coins
    this.report = null
    this.sheet = z.phase === 'seasonEnd' || z.phase === 'finale' ? 'season' : z.posters ? 'poster' : z.morning ? 'day' : null
    this.refresh(true)
    this.viewAll(1)
  }
  start(slot: number) { const z = newZoo((Math.random() * 2 ** 31) | 0); this.guide.begin(z); this.open(z, slot) }

  /* ---------- drawing the state ---------- */
  refresh(quiet = false) {
    this.ghost = this.mode === 'fence' && this.reshaping ? this.preview() ?? this.ghost : null
    const z = this.ghost ?? this.z
    this.d = derive(z)
    if (this.ex && !this.d.byId[this.ex]) this.select(0, false)
    const xs = this.z.plots.map((_, i) => SLOTS[i])
    this.stage.bounds = { x0: Math.min(...xs.map((p) => p[0])) * PLOT, x1: Math.max(...xs.map((p) => p[0])) * PLOT + PLOT, z0: Math.min(...xs.map((p) => p[1])) * PLOT, z1: Math.max(...xs.map((p) => p[1])) * PLOT + PLOT }
    // In free play the year goes on turning, but never in the middle of a day.
    if (!this.running) this.board.setTime(timeOf(z))
    this.board.sync(z, this.d)
    this.life.sync(z, this.d, quiet)
    this.hang(z)
    this.over.sync(z, this.d, this.ex)
    this.board.showGhostPlot(this.z.plots.length)
    this.hints()
    this.stage.wake()
    this.onChange()
  }

  private hung = ''
  /** Puts this season's poster up beside the gate. */
  private hang(z: Zoo) {
    const key = z.poster ? `${z.seed}.${z.season}.${z.poster}` : ''
    if (key === this.hung) return
    this.hung = key
    if (!z.poster) return this.board.setPoster(null)
    void lettersReady().then(() => { if (this.hung === key) { this.board.setPoster(posterArt(z.poster!, z)); this.stage.wake() } })
  }

  private fenceAction(): Action { return { type: 'fence', ex: this.reshaping ? this.ex : null, tiles: [...this.outline], shift: this.carried } }
  private preview(): Zoo | null { const r = reduce({ ...this.z, coins: 1e6 }, this.fenceAction()); return r.ok ? { ...r.state, coins: this.z.coins } : null }
  /** Shows a changed outline. */
  private redraw() { if (this.reshaping) return this.refresh(); this.hints(); this.stage.wake(); this.onChange() }
  private hints() {
    const h: Hint[] = []
    const e = this.z.exhibits.find((x) => x.id === this.ex)
    const problem = this.mode === 'fence' ? this.fenceTrouble() : null
    if (this.mode === 'fence') {
      const bad = [...this.outline].filter((t) => !this.mayFence(t))
      h.push({ tiles: [...this.outline].filter((t) => !bad.includes(t)), color: 0xffffff }, { tiles: bad, color: 0xf0533f })
    } else if (this.mode === 'path') h.push({ tiles: this.lane(), color: 0xffe27a })
    else if (this.mode === 'exhibit' && e && this.paint !== null) h.push({ tiles: this.wanted(this.paint), color: 0xffd21f, frame: true })
    const lit = new Set(h.flatMap((x) => [...x.tiles]))
    if (this.mode === 'exhibit') h.push({ tiles: this.guide.glow().filter((t) => !lit.has(t)), color: 0xffd21f, frame: true })
    this.board.setSelected(this.mode === 'exhibit' || this.reshaping ? this.ex : 0)
    this.board.setHints(h)
    this.board.outline(this.mode === 'fence' ? this.outline : null, problem ? 0xf0533f : 0xffd84f)
    const b = this.mode === 'fence' && this.pen === 'move' && this.outline.size ? boxOf(this.outline) : null
    this.over.setGrip(b ? [b.x1 + 1, b.y1 + 1] : null)
    this.over.setSize(this.mode === 'fence' ? [...this.outline] : [], !!problem, this.mode === 'fence' && this.reshaping ? this.ex : 0)
  }
  /** Tiles worth painting to meet a need of the open exhibit. */
  wanted(t: Terrain): number[] { const e = this.z.exhibits.find((x) => x.id === this.ex); if (!e) return []; const spots = paintSpots(this.z, e, t), next = spots.length ? null : nextPaint(this.z, e); return next?.paint === t ? next.tiles : spots }
  /** What keeps the outline from being built, if anything does. */
  fenceTrouble(): string | null {
    const kid = this.leaving
    return fenceProblem(this.z, [...this.outline], this.reshaping ? this.ex : null) ?? (kid && this.outline.size < kid.space * 2 ? `Two ${kid.plural} need ${kid.space * 2} tiles` : null)
  }
  /** Who the new outline is for, when someone moves out. */
  get leaving() { const e = this.mode === 'fence' && this.from ? this.z.exhibits.find((x) => x.id === this.from) : null, m = e && mover(e); return m ? { ...SPECIES_BY_ID[m.family.species], name: m.who.name } : null }
  private spot: { z: Zoo; tiles: number[] } | null = null
  /** Tiles that would make the next plaza. */
  squareSpot(): number[] { if (this.spot?.z !== this.z) this.spot = { z: this.z, tiles: plazaSpot(this.z, this.d.linked) }; return this.spot.tiles }
  /** Path tiles that would let guests see the exhibit that needs it most, or make a plaza. */
  lane(): number[] {
    if (this.square) return this.squareSpot()
    const i = this.short()
    if (i) return laneFor(this.z, this.d.linked, this.z.exhibits.find((e) => e.id === i.id)!.tiles, i.best) ?? []
    const slot = this.lonely()
    return slot ? (wayTo(this.z, this.d.linked, inSlot(slot), { through: crossing(this.z) }) ?? []).filter((t) => !this.z.over[t]) : []
  }
  private short() {
    const short = this.d.list.filter((i) => i.draw && i.spots < i.spotsWanted)
    return short.find((x) => x.id === this.watching) ?? short.sort((a, b) => a.spots - b.spots)[0]
  }
  /** The first piece of land that no path reaches, or 0. */
  private lonely() { return Math.max(0, this.z.plots.findIndex((_, slot) => slot > 0 && !slotTiles(slot).some((t) => this.d.linked.has(t)))) }
  cutOff(): string { const slot = this.lonely(); return slot ? BIOMES[this.z.plots[slot] as 'home'].name : '' }
  /** Opens the path tool to lead a road into land that has none. */
  road() {
    this.setMode('path')
    const way = this.lane(), stuck = this.stuck(), e = this.z.exhibits.find((x) => x.id === stuck?.ex)
    this.look(e ? e.tiles : way.length ? way : slotTiles(this.lonely()))
    this.refresh()
  }
  /** Whose fence blocks the path that is wanted most, if any does. */
  stuck(): { ex: number; who: string } | null {
    const i = this.short(), e = i && this.z.exhibits.find((x) => x.id === i.id), slot = this.lonely(), a = e && !i.spots ? advise(e, i, this.z) : null
    const ex = a ? a.block ?? 0 : !i && slot ? blocker(this.z, inSlot(slot)) : 0, by = this.z.exhibits.find((x) => x.id === ex)
    return by ? { ex, who: by.species ? `The ${folk(by)} are` : 'An empty exhibit is' } : null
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
    const was = this.z
    this.z = z
    profile.zoos[profile.active] = z
    save()
    this.shownCoins = z.coins
    this.refresh()
    this.show(events)
    this.changes(was, z)
    if (!this.sheet) this.honor(was, z)
  }
  /** Unveils the statue of every family that has just become a great herd. */
  private honor(was: Zoo, now: Zoo) {
    const a = derive(was), d = derive(now)
    for (const i of d.list) for (const f of i.families) {
      if (!f.great || a.byId[i.id]?.families.some((x) => x.species === f.species && x.great)) continue
      const tile = propsOf(now, now.exhibits.find((e) => e.id === i.id)!, d).statues.find((x) => x.species === f.species)?.tile
      if (tile !== undefined && !reducedMotion()) this.board.bloom(now, 'props', performance.now(), new Set([tile]))
      this.life.cheer(i.id)
      this.over.pop(this.anchor(i.id), `${icon('statue')}Great herd!`, 'birth')
    }
  }
  /** Says over each exhibit what the last thing the player did was worth. */
  private changes(was: Zoo, now: Zoo, far = false) {
    if (this.sheet) return
    const a = derive(was), b = derive(now)
    const all = b.list.map((i) => ({ i, more: i.guests - (a.byId[i.id]?.guests ?? 0), better: RANK[i.face] > RANK[a.byId[i.id]?.face ?? 'none'] && i.face !== 'red' })).filter((x) => x.more || x.better).sort((x, y) => Math.abs(y.more) - Math.abs(x.more))
    for (const { i, more, better } of all.slice(0, far ? 9 : 5)) {
      // With the whole zoo in view, one short popup each keeps them apart.
      if (far && better) { this.over.pop(this.anchor(i.id), `${icon(i.face === 'green' ? 'faceGreen' : 'faceYellow')}${more > 0 ? `+${more}` : ''}`, 'happy'); continue }
      if (more) this.over.pop(this.anchor(i.id), `${more > 0 ? '+' : '−'}${Math.abs(more)}${icon('guest')}`, more > 0 ? 'guests' : 'spend')
      if (better) this.over.pop(this.anchor(i.id), i.face === 'green' ? `${icon('faceGreen')}Happy!` : `${icon('faceYellow')}Comfy!`, i.face === 'green' ? 'happy' : 'comfy')
    }
  }
  /** Upgrades learned on the research map that have yet to be seen in the zoo, and the zoo from before. */
  sprouts: string[] = []
  private before: Zoo | null = null
  learn(id: string): boolean {
    const was = this.z, had = this.sprouts
    // Noted first, so the button that leads back to the zoo is there right away.
    this.sprouts = [...had, id]
    if (!this.act({ type: 'research', id })) { this.sprouts = had; return false }
    this.before ??= was
    return true
  }
  /** Straight from the research map to using what was just learned. */
  tryOut(id: string) {
    if (!['plaza', 'tunnel', 'lanterns', 'move', 'share', 'toys', 'great'].includes(id)) return this.sprout()
    this.sprouts = []; this.before = null
    if (id === 'plaza') return this.makePlaza()
    if (id === 'lanterns') return this.setMode('path')
    if (id === 'move') {
      const e = this.z.exhibits.find((x) => mover(x, true)) ?? this.z.exhibits.find((x) => mover(x))
      if (e) return this.select(e.id)
      return this.toast(`${icon('send')} Kids can move out once they are grown`)
    }
    if (id === 'share') {
      // Whoever is happy, and has friends in this zoo, goes first.
      const able = this.z.exhibits.filter((x) => this.d.byId[x.id].face === 'green' && suitors(this.z, x).length), e = able.find((x) => guestFriend(this.z, x)) ?? able[0]
      if (!e) return this.toast(`${icon('friends')} Happy homes can welcome friends`)
      this.select(e.id)
      return this.invite()
    }
    if (id === 'toys' || id === 'great') {
      // Toys go to a happy home first, and whoever is closest to a great herd shows how to get there.
      const near = (x: Zoo['exhibits'][number]) => Math.max(...familiesOf(x).map((f) => f.animals.length / greatSize(f.species)))
      const e = this.z.exhibits.filter((x) => x.animals.length && (id === 'great' || (this.d.byId[x.id].face === 'green' && !x.toy))).sort((a, b) => (id === 'great' ? near(b) - near(a) : this.d.byId[b.id].guests - this.d.byId[a.id].guests))[0]
      if (!e) return this.toast(`${icon(id === 'toys' ? 'toy' : 'statue')} ${id === 'toys' ? 'Every happy home can have a toy' : 'Big families can become great herds'}`)
      this.select(e.id)
      this.sheet = id === 'toys' ? 'toys' : 'family'
      return this.onChange()
    }
    // The biggest home shows a tunnel best.
    const e = [...this.z.exhibits].filter((x) => x.animals.length).sort((a, b) => b.tiles.length - a.tiles.length)[0]
    this.setMode('path')
    if (e) this.look(e.tiles)
    this.toast(`${icon('tunnel')} Draw a path right through a home`)
  }
  /** Back in the zoo after learning something that grows by itself: every spot for it changes at once, and then everyone who is happier says so. */
  sprout() {
    const was = this.before, kinds = this.sprouts.filter((id) => id in HABITAT_BY_ID || ['lookout', 'boardwalk', 'nest'].includes(id)), home = kinds.map((id) => HABITAT_BY_ID[id]).find(Boolean)
    this.before = null; this.sprouts = []
    if (!was || !kinds.length) return
    if (this.mode !== 'idle') this.select(0)
    this.viewAll()
    const calm = reducedMotion(), wave = calm ? 0 : Math.max(...kinds.map((k) => this.board.bloom(this.z, k, performance.now() + 380)))
    this.stage.wake(wave + 1200)
    window.setTimeout(() => {
      if (this.running || this.sheet) return
      this.changes(was, this.z, true)
      const a = derive(was), happy = this.d.list.filter((i) => i.face === 'green' && a.byId[i.id]?.face !== 'green')
      for (const i of happy) this.life.cheer(i.id)
      const nests = this.z.nests.filter(Boolean).length, grown = kinds[0] === 'lookout' ? 'A path that ends by a fence is a lookout' : 'Lay path over water for a boardwalk'
      if (kinds.includes('nest')) for (const id of this.z.nests) this.life.cheer(id)
      if (!happy.length) this.toast(home ? `${icon(`h${home.paint}`)} ${home.how}` : kinds[0] === 'nest' ? `${icon('nest')} ${nests ? `${nests > 1 ? `${nests} happy homes have` : 'A happy home has'} a nest now` : 'The nest waits for a happy home'}` : `${icon(kinds[0])} ${grown}`)
      else this.toast(`${icon('faceGreen')} ${happy.length === 1 ? `The ${folk(this.z.exhibits.find((e) => e.id === happy[0].id)!)} are` : `${happy.length} homes are`} happy now`)
    }, wave ? wave + 420 : 500)
  }
  undo() {
    if (this.running) return
    this.sprouts = []; this.before = null
    const z = this.history.pop()
    if (!z) return
    this.z = z
    profile.zoos[profile.active] = z
    save()
    this.shownCoins = z.coins
    this.refresh()
  }

  anchor(ex: number): Anchor { const e = this.z.exhibits.find((x) => x.id === ex); return e ? exhibitAnchor(e.tiles) : [42, 1, 31] }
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
    if (e.type === 'birth') for (const k of e.kids) if (k.golden && !profile.golden.includes(e.species)) { profile.golden.push(e.species); save() }
    if (e.type === 'wish') { this.toast(`${icon('check')} ${this.guide.on ? 'Nice work' : 'Wish granted'} <b>+${e.wish.reward}</b>${icon('coin')}`) }
    if (e.type === 'discover' && !profile.album.includes(e.species)) {
      profile.album.push(e.species); save()
      // The numbers float up first, so the note never covers them.
      setTimeout(() => this.toast(`${icon('album')} New in your album: <b>${SPECIES_BY_ID[e.species].name}</b>`), 1100)
    }
    if (e.type === 'discover' && this.z.phase !== 'sandbox') { const home = this.z.exhibits.findLast((x) => kindsOf(x).includes(e.species)); if (home) this.over.pop(this.anchor(home.id), `+${BAL.score.species}${icon('star')}`, 'birth') }
    // One that comes at the end of a day is read in the report.
    if (e.type === 'letter' && !this.running) { this.mail = e; this.sheet = 'letter'; this.onChange() }
    if (e.type === 'moved') this.toast(`${icon('send')} <b>${esc(e.names[0])}</b> and <b>${esc(e.names[1])}</b> have a new home`)
    if (e.type === 'secret') this.toast(`${icon('star')} A secret animal appeared: <b>${SPECIES_BY_ID[e.species].name}</b>`)
  }

  /* ---------- tools ---------- */
  setMode(m: Mode) {
    if (this.running) return
    if (m === 'fence') return this.startFence()
    this.mode = m
    this.paint = null; this.land = false
    this.outline.clear()
    this.reshaping = false
    this.watching = this.from = 0
    this.square = false
    if (m !== 'exhibit') this.ex = 0
    if (m !== 'idle' && this.stage.zoom < 40) this.stage.go(...this.focusPoint(), 46)
    this.refresh()
  }
  /** Opens the path tool for one exhibit, with its best route glowing. */
  watch() {
    const ex = this.ex, e = this.z.exhibits.find((x) => x.id === ex)
    this.setMode('path')
    this.watching = ex
    if (e) this.look([...e.tiles, ...this.lane()])
    this.refresh()
  }
  /** Path tool, set to make a plaza. A second tap goes back to laying path. */
  makePlaza() {
    const on = this.mode === 'path' && this.square
    this.setMode('path')
    this.square = !on
    const at = this.lane()
    if (at.length && !on) this.look([...at, ...at.flatMap((t) => N4[t])], 52)
    this.refresh()
  }
  lanterns() {
    if (!this.act({ type: 'lanterns' })) return
    this.setMode('idle')
    this.viewAll()
  }
  /** Brings the nest to the open home. */
  nest() {
    if (!this.act({ type: 'nest', ex: this.ex })) return
    this.life.cheer(this.ex)
    this.over.pop(this.anchor(this.ex), `${icon('nest')}`, 'birth')
  }
  /** A toy for the open home. */
  toy(id: ToyId) {
    const from = this.sheet, ex = this.ex, t = TOY_BY_ID[id]
    this.sheet = null
    if (!this.act({ type: 'toy', ex, toy: id })) { this.sheet = from; return this.onChange() }
    const e = this.z.exhibits.find((x) => x.id === ex)!, happy = this.d.byId[ex].face === 'green'
    if (!reducedMotion()) this.board.bloom(this.z, 'props', performance.now() + 120, new Set([propsOf(this.z, e, this.d).toy]))
    this.life.cheer(ex)
    this.stage.wake(1500)
    this.toast(happy ? `${icon('toy')} ${e.friend ? 'They all' : `The ${folk(e)}`} love their ${t.name.toLowerCase()}` : `${icon('faceYellow')} They will play once they are happy`)
  }
  /** Someone born in the open home gets one of their own: an outline for two, close by. */
  moveOut() {
    const e = this.z.exhibits.find((x) => x.id === this.ex), m = e && mover(e)
    if (!e || !m) return
    const s = SPECIES_BY_ID[m.family.species], b = boxOf(e.tiles), need = Math.max(s.space * 2, Object.values(s.needs).reduce((n, k) => n + k!, 0))
    this.size = SIZES.find((k) => k.w * k.h >= need) ?? SIZES[SIZES.length - 1]
    this.startFence([(b.x0 + b.x1 + 1) / 2, (b.y0 + b.y1 + 1) / 2])
    if (this.mode !== 'fence') return
    this.from = e.id
    this.refresh()
  }
  /** Opens the list of friends who could share the open home. */
  invite() {
    const e = this.z.exhibits.find((x) => x.id === this.ex)
    if (!e?.species || e.friend) return
    // Only a happy home has room in its heart for others.
    if (this.d.byId[e.id].face !== 'green') return this.toast('Make this home happy first, then friends can move in')
    this.inviting = true; this.paint = null; this.land = false
    this.refresh()
  }
  /** Kids who are ready for a home of their own move in with friends. */
  moveIn(from: number) { if (this.act({ type: 'move', ex: from, to: this.ex })) { this.inviting = false; this.life.cheer(this.ex); this.refresh() } }
  /** A home for a kind of animal that has just been heard of. */
  welcome(species: string) {
    const s = SPECIES_BY_ID[species]
    this.size = SIZES.find((k) => k.w * k.h >= s.herd * s.space) ?? SIZES[SIZES.length - 1]
    this.startFence()
  }
  private size: (typeof SIZES)[number] = SIZES[0]
  /** Puts a ready-made outline on open land, near a point or the middle of the view. */
  startFence(near: [number, number] = [this.stage.x, this.stage.z]) {
    if (this.running) return
    const kind = this.guide.site()
    this.from = 0; this.square = false
    // The first exhibit starts small, so there is something to stretch.
    const tries = kind === 'meadow' ? [{ w: 3, h: 3 }] : kind ? [SIZES[0]] : [this.size, SIZES[1], SIZES[0]]
    let tiles: number[] = []
    for (const t of tries) if (!tiles.length) tiles = findSite(this.z, t.w, t.h, near, kind ?? 'any')
    if (!tiles.length) return this.toast('No open land left. Remove or resize something first')
    this.mode = 'fence'; this.ex = 0; this.paint = null; this.land = false; this.reshaping = false; this.pen = 'move'; this.carried = [0, 0]
    this.outline = new Set(tiles)
    this.look(tiles, 52)
    this.refresh()
  }
  setPen(p: Pen) { if (p !== 'move' && p !== this.pen) this.toast(p === 'draw' ? 'Slide over tiles to add them' : 'Slide over tiles to take them away'); this.pen = p; this.hints(); this.stage.wake(); this.onChange() }
  setSize(id: string) {
    const s = SIZES.find((x) => x.id === id)!, b = boxOf(this.outline)
    const tiles = findSite(this.z, s.w, s.h, [(b.x0 + b.x1 + 1) / 2, (b.y0 + b.y1 + 1) / 2])
    if (!tiles.length) return this.toast(`No open spot for a ${s.name.toLowerCase()} exhibit`)
    this.size = s
    this.pen = 'move'
    this.outline = new Set(tiles)
    this.look(tiles, 52)
    this.refresh()
  }
  private focusPoint(): [number, number] {
    // Zoom toward the newest plot unless the view is already on zoo land.
    const s = SLOTS[this.z.plots.length - 1]
    const here = [Math.floor(this.stage.x), Math.floor(this.stage.z)]
    const on = this.z.ground[here[1] * GW + here[0]] >= 0
    return on && this.stage.zoom > 26 ? [this.stage.x, this.stage.z] : [(s[0] + 0.5) * PLOT, (s[1] + 0.5) * PLOT]
  }
  select(ex: number, fly = true) {
    this.ex = ex
    this.inviting = false
    this.mode = ex ? 'exhibit' : 'idle'
    this.paint = null; this.land = false
    this.reshaping = false
    this.outline.clear()
    const e = this.z.exhibits.find((x) => x.id === ex)
    if (e && fly) this.look(e.tiles)
    if (fly) this.refresh()
  }
  private closeTo(tiles: number[], max = 70): View {
    const pts = tiles.flatMap((t) => [[xOf(t) - 0.6, yOf(t) - 0.6], [xOf(t) + 1.6, yOf(t) + 1.6], [xOf(t) + 1.6, yOf(t) - 0.6], [xOf(t) - 0.6, yOf(t) + 1.6]] as [number, number][])
    const f = this.stage.fit(pts, 56, max, 0.9)
    // Rest the exhibit low on the board, near the thumb.
    const drop = Math.max(0, (this.stage.h - this.stage.top - this.stage.bottom) * 0.08) / f.zoom / 0.61 * Math.SQRT1_2
    return { x: f.x - drop, z: f.z - drop, zoom: f.zoom }
  }
  private look(tiles: number[], max = 70) { const v = this.closeTo(tiles, max); this.stage.go(v.x, v.z, v.zoom) }
  reshape() { const e = this.z.exhibits.find((x) => x.id === this.ex); if (!e) return; this.inviting = false; this.mode = 'fence'; this.reshaping = true; this.pen = 'move'; this.carried = [0, 0]; this.paint = null; this.land = false; this.outline = new Set(e.tiles); this.look(e.tiles, 56); this.refresh() }
  /** Welcomes a whole starting herd at once, or one more of a kind that lives here. */
  adopt(species: string) {
    const e = this.z.exhibits.find((x) => x.id === this.ex)
    if (!e || this.running) return
    let z = this.z
    const events: Event[] = [], s = SPECIES_BY_ID[species], join = !!e.species && !kindsOf(e).includes(species)
    for (let n = e.species && !join ? 1 : s.herd; n > 0; n--) {
      const r = reduce(z, { type: 'adopt', ex: e.id, species })
      if (!r.ok) return this.toast(r.why !== 'Needs a bigger exhibit' || (e.species && !join) ? r.why : `${join ? `${cap(folk(e))} and ${s.plural} need ${sharedSpace(e.species!, species)}` : `${cap(s.plural)} need ${s.herd * s.space}`} tiles. Make the exhibit bigger first`)
      z = r.state; events.push(...r.events)
    }
    this.remember(this.z)
    // One popup for the whole herd.
    const paid = events.reduce((n, x) => n + (x.type === 'coins' && x.amount < 0 ? x.amount : 0), 0)
    this.inviting = false
    this.commit(z, [{ type: 'coins', amount: paid, ex: e.id }, ...events.filter((x) => x.type !== 'coins')])
    if (join) this.life.cheer(e.id)
  }
  confirmFence() {
    const ex = this.reshaping ? this.ex : null, why = this.fenceTrouble()
    if (why) return this.toast(why)
    let r = reduce(this.z, this.fenceAction())
    if (!r.ok) return this.toast(r.why)
    const id = ex ?? r.state.exhibits[r.state.exhibits.length - 1].id, built = r.events
    // Whoever the home was built for moves in right away.
    if (this.from) { r = reduce(r.state, { type: 'move', ex: this.from, to: id }); if (!r.ok) return this.toast(r.why); r.events.unshift(...built) }
    this.remember(this.z)
    this.outline.clear(); this.reshaping = false; this.from = 0
    this.mode = 'exhibit'; this.ex = id
    this.commit(r.state, r.events)
    this.look(r.state.exhibits.find((e) => e.id === id)!.tiles)
  }
  cancelTool() { if (this.paint !== null && this.mode === 'exhibit') this.setPaint(this.paint); else if (this.reshaping || this.inviting) this.select(this.ex); else this.setMode('idle') }
  /** Slides the drawer with all kinds of ground out or in. */
  toggleLand() { if (this.running) return; this.land = !this.land; this.onChange() }
  setPaint(t: Terrain) {
    if (this.running) return
    this.land = false
    if (this.mode === 'path' || this.mode === 'erase') this.setMode('idle')
    // Reeds, a beach or ice cannot grow without a shore, so water comes first.
    const e = this.z.exhibits.find((x) => x.id === this.ex), n = e?.species && this.paint !== t ? this.d.byId[e.id].needs.find((x) => x.kind === t) : null
    if (e && n?.loved && n.known && !n.ok && t < 3 && !this.wanted(t).length && nextPaint(this.z, e)?.paint === 3) { t = 3; this.toast(`${HABITATS[n.kind].name} ${n.kind ? 'needs' : 'need'} water first`); if (this.paint === 3) return }
    this.paint = this.paint === t ? null : t
    // Tiles have to be big enough for a thumb.
    if (this.paint !== null && this.mode === 'idle' && this.stage.zoom < 40) this.stage.go(...this.focusPoint(), 46)
    this.hints(); this.stage.wake(); this.onChange()
  }

  private releasePaint() { if (!this.wanted(this.paint!).length) { this.paint = null; this.hints() } }

  /** Exhibits that want attention: empty ones first, then whichever would gain the most guests. */
  attention(): number[] {
    const gain = (i: ExhibitInfo) => (i.face === 'none' ? 1e6 : i.best - i.guests)
    // A favorite that cannot be learned yet is nothing to worry about today.
    const wait = (i: ExhibitInfo) => { if (i.face !== 'yellow') return false; const a = advise(this.z.exhibits.find((e) => e.id === i.id)!, i, this.z); return !!a.learn && !canLearn(this.z, a.learn) }
    return this.d.list.filter((i) => (i.face !== 'green' && !wait(i)) || i.spots < Math.ceil(i.spotsWanted / 2)).sort((a, b) => gain(b) - gain(a)).map((i) => i.id)
  }
  private wholeZoo(): View {
    const pts = this.z.plots.flatMap((_, i) => { const [x, y] = SLOTS[i]; return [[x * PLOT, y * PLOT], [x * PLOT + PLOT, y * PLOT + PLOT], [x * PLOT + PLOT, y * PLOT], [x * PLOT, y * PLOT + PLOT]] as [number, number][] })
    for (const [i, k] of forecourtSides(this.z).entries()) pts.push([FORECOURT.x + (i ? k : -k), FORECOURT.z + FORECOURT.d / 2])
    const f = this.stage.fit(pts, 24, 60, 0.7)
    this.stage.minZoom = f.zoom * 0.85
    return f
  }
  viewAll(dur = 420) { const f = this.wholeZoo(); this.stage.go(f.x, f.z, f.zoom, dur) }
  get zoomedIn() { return this.stage.zoom > this.stage.minZoom * 1.45 }
  toggleZoom() {
    if (this.zoomedIn) this.viewAll()
    else { const e = this.z.exhibits.find((x) => x.id === this.ex); if (e) this.look(e.tiles); else this.stage.go(...this.focusPoint(), 58) }
  }

  /* ---------- touch ---------- */
  /** True while an outline is being dragged, so the coach's hand stays out of the way. */
  get busyThumb() { return !!this.stroke.grab }
  private tileAt(x: number, y: number) { const [a, b] = this.stage.tile(x, y); return a < 0 || b < 0 || a >= GW || b >= GH ? -1 : b * GW + a }
  private drawsAt(x: number, y: number) {
    if (this.running || this.sheet) return false
    if (this.mode === 'fence') return this.pen === 'move' ? this.onGrip(x, y) || this.outline.has(this.tileAt(x, y)) : this.z.ground[this.tileAt(x, y)] >= 0
    if (this.mode === 'path' || this.mode === 'erase') return this.z.ground[this.tileAt(x, y)] >= 0
    return this.paint !== null && this.z.ground[this.tileAt(x, y)] >= 0
  }
  private onGrip(x: number, y: number) { const p = this.over.gripPoint(); return !!p && Math.hypot(x - p[0], y - p[1]) < 32 }
  private tap(x: number, y: number) {
    if (this.sheet) return
    if (this.running) { const c = this.shot?.step === 'ready' ? this.over.cameraPoint() : null; return c && Math.hypot(x - c[0], y - c[1]) < 42 ? this.photo() : this.skipDay() }
    // Animals and trees stand above their tile, so a tap just over an exhibit still counts.
    const t = this.tileAt(x, y), low = this.tileAt(x, y + this.stage.zoom * 0.35)
    if (this.mode === 'fence') return this.bring(t)
    const hit = (t >= 0 && this.z.owner[t]) || (low >= 0 && !this.z.over[t] && this.z.owner[low]) || 0
    if (hit) { if (hit !== this.ex) this.select(hit); else this.greet(x, y); this.stage.wake() } else if (this.mode === 'exhibit') this.select(0)
    // Tapping bare land offers a new exhibit right there.
    else if (this.mode === 'idle' && t >= 0 && isOpen(this.z, t) && this.guide.allows('fence')) { this.startFence([xOf(t) + 0.5, yOf(t) + 0.5]); this.opened = performance.now() }
  }
  /** A tap in an open home says hello to the nearest animal, which shows its trait. */
  private greet(x: number, y: number) {
    const id = this.life.near(this.ex, x, y, (a, b, c) => this.stage.screen(a, b, c), Math.max(40, this.stage.zoom * 0.9))
    const e = this.z.exhibits.find((x) => x.id === this.ex), a = e && everyone(e).find((n) => n.id === id), at = a && this.life.greet(id)
    if (!a || !at) return this.life.cheer(this.ex)
    this.over.pop(at, `${a.golden ? icon('spark') : ''}<b>${esc(a.name)}</b><em>${TRAITS[a.trait].name}</em>`, 'hello', 'hello')
  }
  private opened = 0
  /** A tap on open land brings the outline over. */
  private bring(t: number) {
    // The second half of a quick double tap is not meant to move the outline it just opened.
    if (t < 0 || this.pen !== 'move' || this.outline.has(t) || performance.now() - this.opened < 350) return
    const b = boxOf(this.outline)
    this.moveOutline([...this.outline], this.carried, xOf(t) - Math.round((b.x0 + b.x1) / 2), yOf(t) - Math.round((b.y0 + b.y1) / 2))
  }
  private moveOutline(base: number[], from: [number, number], dx: number, dy: number) {
    const b = boxOf(base), s = this.stage.bounds
    dx = Math.max(s.x0 - b.x0, Math.min(s.x1 - 1 - b.x1, dx)); dy = Math.max(s.z0 - b.y0, Math.min(s.z1 - 1 - b.y1, dy))
    const next = shift(base, dx, dy)
    if (this.outline.has(next[0]) && next.every((t) => this.outline.has(t))) return
    this.outline = new Set(next)
    this.carried = [from[0] + dx, from[1] + dy]
    this.guide.did('move')
    this.redraw()
  }
  private mayFence(t: number) { return isOpen(this.z, t) || (this.reshaping && this.z.owner[t] === this.ex) || (this.z.over[t] === 1 && !this.z.owner[t] && t !== GATE && this.z.research.includes('tunnel')) }
  /** Adds or removes one tile of an outline under the thumb. */
  private penTile(t: number) {
    const s = this.stroke, next = new Set(this.outline)
    if (s.grab === 'trim') { if (next.size < 2 || !next.delete(t)) return }
    else {
      if (next.has(t) || !this.mayFence(t)) return
      // For a new exhibit, a stroke that starts somewhere else draws a whole new shape.
      if (s.fresh) next.clear()
      else if (!N4[t].some((n) => next.has(n))) return
      if (next.size >= maxFence(this.z)) { if (s.why !== 'max') this.toast(`Exhibits hold up to ${maxFence(this.z)} tiles`); s.why = 'max'; return }
      s.fresh = false
      next.add(t)
    }
    this.outline = next
    this.redraw()
  }
  private drawStart(x: number, y: number) {
    const t = this.tileAt(x, y)
    this.stroke = { last: t, tiles: new Set(), base: this.z, grab: this.mode !== 'fence' ? '' : this.pen === 'move' && this.onGrip(x, y) ? 'stretch' : this.pen, fresh: !this.reshaping && !this.outline.has(t) && !N4[t]?.some((n) => this.outline.has(n)), carried: this.carried, from: this.stage.ground(x, y), outline: [...this.outline], moved: false, wanted: this.mode === 'exhibit' && this.wanted(this.paint!).length > 0, events: [], why: '' }
    if (this.stroke.grab !== 'move' && this.stroke.grab !== 'stretch') this.visit(t)
  }
  private draw(x: number, y: number) {
    if (this.stroke.grab === 'move' || this.stroke.grab === 'stretch') return this.dragOutline(x, y)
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
  private dragOutline(x: number, y: number) {
    const s = this.stroke, [gx, gy] = this.stage.ground(x, y), dx = Math.round(gx - s.from[0]), dy = Math.round(gy - s.from[1])
    if (dx || dy) s.moved = true
    if (!s.moved) return
    if (s.grab === 'move') return this.moveOutline(s.outline, s.carried, dx, dy)
    const b = boxOf(s.outline), k = this.stage.bounds
    const next = stretch(s.outline, Math.min(k.x1 - 1, b.x1 + dx), Math.min(k.z1 - 1, b.y1 + dy))
    if (next.length > maxFence(this.z)) { if (s.why !== 'max') this.toast(`Exhibits hold up to ${maxFence(this.z)} tiles`); s.why = 'max'; return }
    if (next.length === this.outline.size && next.every((t) => this.outline.has(t))) return
    this.outline = new Set(next)
    this.guide.did('stretch')
    this.redraw()
  }
  private visit(t: number) {
    const s = this.stroke
    if (s.grab) return this.penTile(t)
    if (s.tiles.has(t) || !s.base) return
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
    if (s.grab) {
      // Cutting an outline in two keeps the bigger part.
      if (s.grab === 'trim') { const keep = mainPart([...this.outline]); if (keep.length < this.outline.size) { this.outline = new Set(keep); this.redraw() } }
      s.grab = ''
      return this.onChange()
    }
    if (!s.tiles.size || s.base === this.z) { if (s.why && !(s.why === 'Nothing to change' || s.why === 'Nothing to erase')) this.toast(s.why); return }
    if (this.paint !== null) {
      this.guide.did('paint')
      // Let go of the paint once it has done its job, so the next drag moves the view.
      if (this.mode === 'exhibit' && (this.guide.on || (s.wanted && !this.wanted(this.paint!).length))) this.releasePaint()
    }
    if (this.mode === 'path' && this.z.research.includes('plaza') && this.d.plazas.length > plazasOf(s.base!, derive(s.base!).linked).length) {
      this.square = false
      this.board.bloom(this.z, 'plaza', performance.now(), new Set(s.tiles))
      this.toast(`${icon('plaza')} A new plaza! Hungry guests buy snacks here`)
    }
    this.remember(s.base!)
    profile.zoos[profile.active] = this.z
    save()
    this.show(s.events.filter((e) => e.type !== 'painted'))
    this.changes(s.base!, this.z)
    if (s.why === 'Not enough coins') this.toast(s.why)
    this.onChange()
  }
  private drawCancel() {
    if (this.stroke.grab) { this.outline = new Set(this.stroke.outline); this.carried = this.stroke.carried; this.stroke.grab = ''; this.refresh(); return }
    if (this.stroke.base) { this.z = this.stroke.base; this.shownCoins = this.z.coins; this.refresh() }
  }

  /* ---------- the day ---------- */
  private later(ms: number, f: () => void) {
    const p = { f, due: performance.now() + ms, timer: 0 }
    this.pending.push(p)
    this.arm(p)
  }
  private arm(p: { f: () => void; due: number; timer: number }) {
    p.timer = window.setTimeout(() => { const i = this.pending.indexOf(p); if (i >= 0) { this.pending.splice(i, 1); p.f() } }, Math.max(0, p.due - performance.now()))
  }
  private held = 0
  /** Stops the clock of the day while a picture is taken, and starts it again. */
  private hold() { this.held = performance.now(); this.pending.forEach((p) => clearTimeout(p.timer)); this.life.hush = true }
  private resume() { const gap = performance.now() - this.held; this.tally.start += gap; for (const p of this.pending) { p.due += gap; this.arm(p) } this.life.hush = false; this.stage.wake(9000) }
  private stopDay() { this.pending.forEach((p) => clearTimeout(p.timer)); this.pending = []; this.shot = null; this.over.setCamera(null); this.over.setName(''); this.film = null; document.body.classList.remove('framing', 'flash'); this.running = this.evening = this.board.gateOpen = this.board.party = this.life.hush = false }
  /** Everything left of the day happens at once, and the zoo is empty again. */
  skipDay() {
    // Not while someone is posing.
    if (this.shot && this.shot.step !== 'ready') return
    this.pending.forEach((p) => clearTimeout(p.timer))
    this.hurry = true
    while (this.pending.length) this.pending.shift()!.f()
    this.hurry = false
    this.life.skip()
    if (this.film) { this.film = null; this.viewAll() }
  }

  /* ---------- photos ---------- */
  private hurry = false
  /** Days without anything to photograph. */
  private quiet = 0
  /** Now and then something happens that is worth a picture. New moments come first, and each kind is as likely as the next. */
  private occasion(z: Zoo, d: Derived): Moment | null {
    if (this.guide.on || (z.season === 1 && z.day < BAL.photoFromDay)) return null
    const all = momentsOf(z, d), odds = BAL.photoChance[Math.min(this.quiet, BAL.photoChance.length - 1)]
    if (!all.length || Math.random() >= odds) { this.quiet++; return null }
    this.quiet = 0
    const any = <T,>(list: T[]) => list[Math.floor(Math.random() * list.length)]
    const from = [all.filter((m) => !picturesOf(m.id).length), all.filter((m) => !z.photos.includes(m.id)), all].find((l) => l.length)!
    const id = any([...new Set(from.map((m) => m.id))])
    return any(from.filter((m) => m.id === id))
  }
  /** Takes the picture: the day holds its breath, the camera flies in, and the star of the show does their thing. */
  photo() {
    const s = this.shot
    if (!s || s.step !== 'ready' || !this.running) return
    const p = this.life.pose(s.m, this.board.lamps)
    this.over.setCamera(null)
    if (!p) { this.shot = null; return this.onChange() }
    this.hold()
    s.step = 'still'
    const st = this.stage, side = Math.min(st.w - 48, st.h - st.top - st.bottom - 24)
    document.documentElement.style.setProperty('--side', `${side}px`)
    document.documentElement.style.setProperty('--midy', `${st.midY}px`)
    document.body.classList.add('framing')
    st.go(...st.under(p.x, p.y, p.z), side / p.tiles, reducedMotion() ? 1 : 420)
    st.wake(p.wait + 1500)
    // Once the frame is finished, so that everyone in it has been drawn.
    this.life.after(p.wait, () => queueMicrotask(() => this.snap(p)))
    this.onChange()
  }
  private snap(p: Pose) {
    const s = this.shot
    if (!s || s.step !== 'still') return
    const z = this.z, r = z.photos.includes(s.m.id) ? null : reduce(z, { type: 'photo', id: s.m.id })
    this.photoCoins = 0
    if (r?.ok) {
      // The first of its kind in a zoo is worth money. The board goes on showing the day as it was.
      const coins = this.photoCoins = r.state.coins - z.coins
      this.z = r.state; profile.zoos[profile.active] = r.state; save()
      this.shownCoins += coins; this.tally.coins += coins
      if (this.report) { this.report.coins += coins; this.report.purse += coins }
    }
    const rep = this.report!
    this.board.candid(true)
    const url = this.stage.snap(p.x, p.y, p.z, p.tiles)
    this.board.candid(false)
    this.picture = addPicture({ id: s.m.id, url, who: s.who, species: s.species, zoo: z.name, season: rep.season, day: rep.day })
    s.step = 'card'
    document.body.classList.add('flash')
    window.setTimeout(() => { document.body.classList.remove('framing', 'flash'); if (this.shot !== s) return; this.sheet = 'photo'; this.onChange() }, reducedMotion() ? 60 : 420)
  }
  /** The picture is in the album, and the day goes on where it left off. */
  putAway() {
    this.sheet = null; this.shot = null
    if (this.film) this.film.play(this.evening ? 'zoo' : 'home'); else this.viewAll()
    this.resume()
    this.onChange()
  }

  openGates() {
    if (this.running) return this.skipDay()
    if (!this.guide.allows('open')) return this.toast('Let\'s finish this first')
    const before = this.z, d = this.d
    const r = reduce(before, { type: 'openGates' })
    if (!r.ok) return this.toast(r.why)
    this.land = false
    if (this.mode !== 'idle' || this.paint !== null) { this.mode = 'idle'; this.paint = null; this.outline.clear(); this.ex = 0; this.reshaping = false; this.refresh() }
    this.running = true
    this.history = []
    // Save the result now, so closing the app mid-animation loses nothing.
    this.z = r.state
    profile.zoos[profile.active] = r.state
    const end = r.events.find((e) => e.type === 'seasonEnd')
    // Newcomers have enough to learn without them.
    this.report = dayReport(before, r.state, r.events, this.guide.on ? null : regularOf(before, d, profile.regulars))
    const fan = this.report.regular, who = fan && REGULAR_BY_ID[fan.id]
    if (fan) profile.regulars = { ...profile.regulars, [fan.id]: fan.past + 1 }
    if (end?.type === 'seasonEnd') { this.lastBest = recordSeason(r.state, end.result); if (r.state.phase === 'finale') recordZoo(r.state) }
    save()
    // Morning: the doors open, and each number pops as the first guests reach that exhibit.
    const m = this.occasion(before, d), star = m && this.starOf(before, m), scene = reducedMotion() ? 0 : this.worthSeeing(d, r.state, r.events, m, fan), { first, last } = this.life.open(before, d, scene, fan && who ? { ex: fan.ex, outfit: who.outfit } : undefined)
    if (scene) {
      const home = before.exhibits.find((e) => e.id === scene)!, s = this.stage
      this.film = new Film(s, {
        gate: { x: FORECOURT.x, z: FORECOURT.z - 0.9, zoom: Math.min(s.w / 4.9, (s.h - s.top - s.bottom) / 4.5) },
        home: this.closeTo([...home.tiles, d.byId[scene].spotTiles[0]], 76), zoo: this.wholeZoo(),
      }, (ahead) => this.life.lead(ahead))
      this.film.play('gate')
      // A regular who is followed has a name tag all the way.
      if (who && fan!.ex === scene) this.over.setName(who.name, () => (this.film?.close ? this.life.leader() : null))
      this.later(480, () => { this.board.gateOpen = true })
    } else { if (this.zoomedIn) this.viewAll(); this.board.gateOpen = true }
    this.board.party = before.lanterns
    this.stage.wake(9000)
    this.onChange()
    const visits = r.events.filter((e) => e.type === 'guests')
    const luck = r.events.filter((e) => e.type === 'luck'), gate = this.tileAnchor(GATE), births = r.events.some((e) => e.type === 'birth')
    this.life.lucky(luck)
    this.tally = { guests: 0, coins: 0, start: performance.now(), length: 1 }
    visits.forEach((e) => this.later(first.get(e.ex)! * 1000, () => {
      this.over.pop(this.anchor(e.ex), `+${e.amount}`, 'guests')
      this.life.cheer(e.ex)
      this.shownCoins += e.amount
      this.tally.guests += e.amount; this.tally.coins += e.amount
      this.onChange()
    }))
    // A lucky day shows where it happened: at the exhibit being fed, or at the gate.
    const noon = last * 1000 + 50, high = noon + (luck.length ? 400 : 0)
    luck.forEach((e, i) => this.later(noon + i * Math.min(120, 400 / luck.length), () => {
      this.over.pop(e.ex ? this.anchor(e.ex) : e.tile !== undefined ? [xOf(e.tile) + 1, 1, yOf(e.tile) + 1] : gate, `${icon({ lanterns: 'lantern', bus: 'bus', visit: 'guest', snack: 'snack' }[e.kind])}+${e.amount}`, e.kind === 'snack' ? 'gain' : 'guests')
      if (e.ex) this.life.cheer(e.ex)
      this.shownCoins += e.amount
      if (e.kind !== 'snack') this.tally.guests += e.amount
      this.tally.coins += e.amount
      this.onChange()
    }))
    this.later(high, () => {
      this.shownCoins = this.z.coins
      this.tally.coins = this.report!.coins
      this.refresh()
      this.honor(before, r.state)
      for (const e of r.events) {
        if (e.type === 'birth') { this.over.pop(this.anchor(e.ex), `${icon(e.kids.some((k) => k.golden) ? 'spark' : 'baby')}${e.kids.map((k) => esc(k.name)).join(' & ')}`, 'birth'); if (before.phase !== 'sandbox') this.over.pop(this.anchor(e.ex), `+${e.kids.length * babyPoints(before)}${icon('star')}`, 'birth'); this.life.cheer(e.ex) }
        if (e.type === 'left') this.over.pop(this.anchor(e.ex), `${icon('send')}${esc(e.name)}`, 'birth')
        // The report tells the rest, so nothing is said twice.
        if (end || !this.report!.stories.some((s) => s.about === e.type)) this.announce(e)
      }
    })
    // Evening: everyone walks home, the doors close, and the report comes up once the last of them have gone.
    // A chance of a picture stays open for a while, and is gone once the gates close.
    const ready = m && m.id !== 'lights' ? first.get(m.ex)! * 1000 + 250 : 0, dusk = Math.max(high + (scene ? 1300 : births || luck.length ? 750 : 400), ready && ready + (pictures.length ? 2400 : 4000))
    if (m && star) this.later(ready || dusk + 1500, () => {
      if (this.hurry) return
      this.shot = { m, who: star.a.name, species: star.species, step: 'ready' }
      this.over.setCamera(this.anchor(m.ex))
      if (!pictures.length) this.toast(`${icon('camera')} Something special! Tap to take a photo`)
      this.onChange()
    })
    // About as long again as the way in: the walk home.
    this.tally.length = dusk + noon * 0.8 + (before.lanterns ? 1800 : 0)
    this.onChange()
    this.later(dusk, () => {
      this.evening = true
      this.film?.cut('zoo')
      // On a lantern night the report waits until the lanterns have had their moment.
      const gone = Math.max(this.life.close() * 1000, before.lanterns && !reducedMotion() ? 4200 : 0)
      this.stage.wake(gone + 1500)
      this.onChange()
      this.later(gone, () => {
        this.board.gateOpen = this.board.party = false
        this.running = false
        this.shot = null
        if (this.film?.playing) this.viewAll()
        this.film = null
        this.over.setCamera(null); this.over.setName('')
        this.sheet = end ? 'season' : 'day'
        this.refresh()
      })
    })
  }
  /** The camera work of today, and the home it went to last. */
  private film: Film | null = null
  private filmed = 0
  /** The home that the camera visits today: the one with something to photograph, else a new great herd, someone's first visit or a baby, else the one a regular came for or any that guests go to. */
  private worthSeeing(d: Derived, after: Zoo, events: Event[], m: Moment | null, fan: Visit | null): number {
    const open = d.list.filter((i) => i.guests && i.spotTiles.length), now = compute(after)
    const grown = open.find((i) => now.byId[i.id]?.families.some((f, k) => f.great && !i.families[k]?.great)), kids = open.filter((i) => events.some((e) => e.type === 'birth' && e.ex === i.id)), rest = open.filter((i) => i.id !== this.filmed)
    const visit = open.filter((i) => i.id === fan?.ex), from = fan && !fan.past ? visit : kids.length ? kids : fan ? visit : rest.length ? rest : open
    return (this.filmed = open.find((i) => i.id === m?.ex)?.id ?? grown?.id ?? from[Math.floor(Math.random() * from.length)]?.id ?? 0)
  }
  private starOf(z: Zoo, m: Moment) { for (const f of familiesOf(z.exhibits.find((e) => e.id === m.ex)!)) { const a = f.animals.find((x) => x.id === m.animal); if (a) return { a, species: f.species } } return null }
  /** Plays one of the two morning cards. */
  choose(card: 0 | 1) {
    const c = this.z.morning?.[card]
    if (!c || this.running) return
    this.sheet = null
    if (!this.act({ type: 'choose', card }, false)) return
    const p = SPECIES_BY_ID[c.species], [ic, text] = rewardText(c, true), name = esc(c.names[0])
    // What lasts all day is shown under the top bar instead.
    const news = { join: `${name} moved in with the ${p.plural}`, rainbow: `The next baby ${p.name.toLowerCase()} will be golden`, coins: text } as Partial<Record<typeof c.reward, string>>
    this.life.cheer(c.ex)
    if (c.reward === 'join') this.over.pop(this.anchor(c.ex), `${icon('baby')}${name}`, 'birth')
    if (news[c.reward]) this.toast(`${icon(ic)} ${news[c.reward]}`)
  }
  /** The sun goes down as guests leave and comes back up when the next day begins. */
  evening = false
  private dusk = 0
  private shine(dt: number) {
    if (!this.running && !this.sheet) this.evening = false
    // A picture by lantern light is taken while the sky still has some gold in it.
    const to = !this.evening || reducedMotion() ? 0 : this.shot?.m.id === 'lights' && this.shot.step !== 'ready' ? 0.55 : 1
    if (this.dusk === to) return
    const k = this.dusk = this.board.dusk = this.dusk < to ? Math.min(to, this.dusk + dt * 0.62) : Math.max(to, this.dusk - dt * 1.5), { sun, sky } = this.stage
    // Gold first, then the blue of a calm evening.
    const mix = (a: number, b: number, c: number) => (k < 0.5 ? a + (b - a) * k * 2 : b + (c - b) * (k * 2 - 1))
    sun.color.setRGB(mix(1, 1, 0.72), mix(0.87, 0.66, 0.6), mix(0.65, 0.34, 0.8)); sun.intensity = mix(2, 2.3, 1.15); sky.intensity = mix(1.75, 1.35, 1.2)
    this.stage.wake(100)
  }

  choosePlot(biome: Zoo['offer'][number]) {
    const r = reduce(this.z, { type: 'choosePlot', biome })
    if (!r.ok) return this.toast(r.why)
    this.history = []
    // A poster for the new season comes next. The land rises once that is up.
    this.sheet = r.state.posters ? 'poster' : null
    this.commit(r.state, r.events)
    if (!this.sheet) this.arrive()
  }
  choosePoster(pick: 0 | 1) {
    this.sheet = null
    if (this.act({ type: 'poster', pick }, false)) this.arrive()
  }
  private arrive() {
    const s = this.z.plots.length - 1
    this.board.drop(slotTiles(s).sort((a, b) => xOf(b) + yOf(b) - xOf(a) - yOf(a)), performance.now())
    this.viewAll(700)
    this.toast(this.z.poster ? `${cap(timeOf(this.z))} begins: <b>${POSTER_BY_ID[this.z.poster].name}</b>` : `${cap(timeOf(this.z))} begins`)
  }
  finish() { const r = reduce(this.z, { type: 'finishFinale' }); if (r.ok) { this.sheet = null; this.commit(r.state, r.events); this.viewAll() } }
  wishProgress() { const w = this.z.wish; return w ? Math.min(w.n, WISHES[w.id].progress(this.z, this.d)) : 0 }
}
export const cap = (s: string) => s[0].toUpperCase() + s.slice(1)
export const esc = (s: string) => s.replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`)

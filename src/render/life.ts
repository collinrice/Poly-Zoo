/** Animals and guests: everything that moves. */
import * as THREE from 'three'
import { familiesOf, wayOf, type Derived } from '../sim/derive.ts'
import { GATE, GW, N4, PLAZA, xOf, yOf } from '../sim/grid.ts'
import type { Event, Zoo } from '../sim/types.ts'
import type { TraitId } from '../data/traits.ts'
import { MOVES, animalGeometry, goldenGeometry } from './animals.ts'
import { People, makeLook, type Look } from './people.ts'
import { FORECOURT, noise } from './board.ts'
import { EMOTES, busGeometry, rainbowGeometry } from './scenery.ts'
import { reducedMotion } from './stage.ts'

interface Actor {
  ex: number; species: string; tile: number
  x: number; z: number; fx: number; fz: number; tx: number; tz: number
  /** Progress of the current hop, 0 to 1. */
  hop: number; dur: number; wait: number
  face: number; size: number; sizeGoal: number; pop: number; leap: number
  trait: TraitId; golden: boolean
  /** Signature moves, each running from 1 down to 0: a backflip, a spin on the spot and a tumble. */
  flip: number; spin: number; roll: number
  /** Seconds of nap left, and until the next heart, Z or sparkle. */
  nap: number; sign: number
}
type Sign = keyof typeof EMOTES
interface Emote { kind: Sign; x: number; y: number; z: number; age: number }
/** `at` runs along the route and back again. `joy` is how much cheering is left, `view` the way they face at the fence, `sx` and `sz` where on the square they start, `lift` how high they stand at the end. */
interface Guest { route: number[]; at: number; delay: number; speed: number; ox: number; oz: number; sx: number; sz: number; lift: number; view: number; look: Look; ex: number; age: number; back: boolean; joy: number }
/** Steps past the end of a route in which a guest moves up to the fence. */
const SETTLE = 1.6

const MAX_GUESTS = 90
const HERD_MAX = 200, MAX_SIGNS = 40

export class Life {
  private actors = new Map<number, Actor>()
  private group = new THREE.Group()
  private mat = new THREE.MeshLambertMaterial({ vertexColors: true, flatShading: true })
  /** Animals carry both of their colors, plain and golden, so that a whole kind is drawn in one go. */
  private coat = new THREE.MeshLambertMaterial({ vertexColors: true, flatShading: true })
  /** One batch per species keeps a full zoo cheap to draw. */
  private herds = new Map<string, THREE.InstancedMesh>()
  private signs: Record<Sign, THREE.InstancedMesh>
  private emotes: Emote[] = []
  /** Stands over the exhibit whose next baby will be golden. */
  private rainbow: THREE.Mesh
  private people: People
  private guests: Guest[] = []
  private bus: THREE.Mesh
  /** 0 while the bus is away, 1 when it is parked. */
  private parked = 0
  private busHere = false
  private z: Zoo | null = null
  private d: Derived | null = null
  private dummy = new THREE.Object3D()

  constructor(scene: THREE.Scene) {
    this.coat.onBeforeCompile = (s) => { s.vertexShader = `attribute vec3 gilt;\nattribute float golden;\n${s.vertexShader.replace('#include <color_vertex>', '#include <color_vertex>\nvColor.rgb = mix(vColor.rgb, gilt, golden);')}` }
    this.people = new People(this.group, this.mat, MAX_GUESTS)
    this.bus = new THREE.Mesh(busGeometry(), this.mat)
    this.bus.castShadow = true; this.bus.visible = false
    this.group.add(this.bus)
    this.rainbow = new THREE.Mesh(rainbowGeometry(), this.mat)
    this.rainbow.visible = false
    this.group.add(this.rainbow)
    const sign = (k: Sign) => { const m = new THREE.InstancedMesh(EMOTES[k](), this.mat, MAX_SIGNS); m.frustumCulled = false; m.count = 0; m.visible = false; this.group.add(m); return m }
    this.signs = { heart: sign('heart'), zzz: sign('zzz'), spark: sign('spark') }
    // Flips and tumbles turn an animal about its own axes, whichever way it faces.
    this.dummy.rotation.order = 'YXZ'
    scene.add(this.group)
  }

  private spots(ex: number, species: string): number[] {
    const e = this.z!.exhibits.find((x) => x.id === ex)!
    const g = this.z!.ground, how = MOVES[species] ?? 'walk'
    const ok = (t: number) => (how === 'swim' ? g[t] === 3 : how === 'both' ? g[t] <= 3 : g[t] <= 2)
    // A glass tunnel is for guests.
    const open = e.tiles.filter((t) => !this.z!.over[t]), good = open.filter(ok)
    if (good.length) return good
    const dry = open.filter((t) => g[t] !== 3)
    return dry.length ? dry : open.length ? open : e.tiles
  }

  sync(z: Zoo, d: Derived, quiet: boolean) {
    this.z = z; this.d = d
    const alive = new Set<number>()
    for (const e of z.exhibits) for (const { species, animals } of familiesOf(e)) for (const a of animals) {
      alive.add(a.id)
      let o = this.actors.get(a.id)
      // Another zoo uses the same numbers for other animals.
      if (o && (o.species !== species || (o.ex !== e.id && quiet))) o = undefined
      if (o && o.ex !== e.id) {
        // Moving day: off to the new home, in a hurry.
        o.ex = e.id
        const to = this.spots(e.id, species)
        this.send(o, a.id, to[Math.floor(noise(a.id, 20) * to.length)])
        o.dur = Math.min(2.4, o.dur * 0.35); o.nap = 0
      }
      const size = a.baby ? 0.58 : 1
      if (!o) {
        const spots = this.spots(e.id, species)
        const used = new Set([...this.actors.values()].filter((x) => x.ex === e.id).map((x) => x.tile))
        const free = spots.filter((t) => !used.has(t))
        const pickFrom = free.length ? free : spots
        const t = pickFrom[Math.floor(noise(a.id, 20) * pickFrom.length)]
        const [x, zz] = this.home(t, a.id)
        o = { ex: e.id, species, tile: t, x, z: zz, fx: x, fz: zz, tx: x, tz: zz, hop: 1, dur: 1, wait: noise(a.id, 21) * 3, face: noise(a.id, 22) * 6.28, size: quiet ? size : 0.01, sizeGoal: size, pop: quiet ? 1 : 0, leap: 0, trait: a.trait, golden: !!a.golden, flip: 0, spin: 0, roll: 0, nap: 0, sign: noise(a.id, 25) * 3 }
        this.actors.set(a.id, o)
      }
      o.sizeGoal = size; o.trait = a.trait; o.golden = !!a.golden
    }
    for (const [id, o] of this.actors) {
      if (!alive.has(id)) { this.actors.delete(id); continue }
      const spots = this.spots(o.ex, o.species)
      if (!spots.includes(o.tile)) this.send(o, id, spots[Math.floor(Math.random() * spots.length)])
    }
    const arch = z.exhibits.find((e) => e.id === z.rainbow)
    this.rainbow.visible = !!arch
    if (arch) {
      const xs = arch.tiles.map(xOf), ys = arch.tiles.map(yOf), w = Math.max(...xs) - Math.min(...xs) + 1, h = Math.max(...ys) - Math.min(...ys) + 1
      this.rainbow.position.set(Math.min(...xs) + w / 2, 0, Math.min(...ys) + h / 2); this.rainbow.rotation.y = Math.PI / 4; this.rainbow.scale.setScalar(Math.max(2.2, (w + h) * 0.62))
    }
    if (quiet) { this.guests = []; this.busHere = false }
  }
  /** What luck brought today, such as the bus. */
  lucky(luck: Extract<Event, { type: 'luck' }>[]) { this.busHere = luck.some((e) => e.kind === 'bus'); this.parked = 0 }
  private home(t: number, id: number): [number, number] { return [xOf(t) + 0.5 + (noise(id, 23) - 0.5) * 0.3, yOf(t) + 0.5 + (noise(id, 24) - 0.5) * 0.3] }
  private send(o: Actor, id: number, t: number) {
    const [x, z] = this.home(t, id)
    o.fx = o.x; o.fz = o.z; o.tx = x; o.tz = z; o.tile = t; o.hop = 0
    const dist = Math.hypot(x - o.x, z - o.z)
    o.dur = Math.max(0.5, dist * (o.species === 'dolphin' ? 0.55 : 0.85))
  }
  private herd(species: string): THREE.InstancedMesh {
    let h = this.herds.get(species)
    if (!h) {
      const g = animalGeometry(species).clone()
      g.setAttribute('gilt', goldenGeometry(species).attributes.color)
      g.setAttribute('golden', new THREE.InstancedBufferAttribute(new Float32Array(HERD_MAX), 1))
      h = new THREE.InstancedMesh(g, this.coat, HERD_MAX)
      h.castShadow = true; h.frustumCulled = false; h.count = 0
      this.herds.set(species, h)
      this.group.add(h)
    }
    return h
  }
  private emote(kind: Sign, o: Actor) {
    const top = animalGeometry(o.species).boundingBox!.max.y * o.size, wet = this.z!.ground[o.tile] === 3
    if (this.emotes.length < MAX_SIGNS) this.emotes.push({ kind, x: o.x, y: top + (wet ? 0 : 0.14), z: o.z, age: 0 })
  }
  /** The animal of an exhibit closest to a screen point, if one is within reach of a thumb. */
  near(ex: number, px: number, py: number, screen: (x: number, y: number, z: number) => [number, number], reach: number): number {
    let best = 0, least = reach
    for (const [id, o] of this.actors) if (o.ex === ex) {
      const [x, y] = screen(o.x, 0.3 * o.size, o.z), far = Math.hypot(x - px, y - py)
      if (far < least) { least = far; best = id }
    }
    return best
  }
  /** One animal shows who it is. Returns where it stands. */
  greet(id: number): [number, number, number] | null {
    const o = this.actors.get(id)
    if (!o) return null
    this.perform(o, id)
    if (o.trait !== 'sleepy' && o.trait !== 'shy') { this.emote('heart', o); if (!o.flip) o.leap = 1 }
    return [o.x, 1.35, o.z]
  }
  /** The signature move of each trait. */
  private perform(o: Actor, id: number) {
    if (reducedMotion()) return
    const wet = this.z!.ground[o.tile] === 3
    if (o.trait === 'showoff') o.flip = 1
    else if (o.trait === 'goofball') { if (wet || Math.random() < 0.5) o.spin = 1; else o.roll = 1 }
    else if (o.trait === 'zoomer') { o.spin = 0.5; o.wait = 0 }
    else if (o.trait === 'sleepy') { o.nap = 6; o.sign = 0.3 }
    else if (o.trait === 'cuddler') { o.sign = 0 }
    else if (o.trait === 'shy') { o.wait = 0; const t = this.wish(o, true); if (t >= 0 && t !== o.tile) this.send(o, id, t) }
  }
  /** Where an animal would like to go next, by its trait. -1 stays put. */
  private wish(o: Actor, any = false): number {
    const spots = this.spots(o.ex, o.species), mates = [...this.actors.values()].filter((x) => x !== o && x.ex === o.ex), busy = new Set(mates.map((x) => x.tile))
    // Dolphins jump right over a tunnel.
    const beyond = o.species === 'dolphin' ? N4[o.tile].filter((t) => this.z!.over[t] && this.z!.owner[t] === o.ex).map((t) => 2 * t - o.tile) : []
    const near = (any ? spots : [...N4[o.tile], ...beyond, ...beyond].filter((t) => spots.includes(t))).filter((t) => !busy.has(t))
    if (!near.length) return -1
    const view = this.d?.byId[o.ex]?.spotTiles ?? [], gap = (t: number, to: number[]) => Math.min(...to.map((v) => Math.abs(xOf(t) - xOf(v)) + Math.abs(yOf(t) - yOf(v))))
    const random = near[Math.floor(Math.random() * near.length)], others = mates.filter((x) => x.species !== o.species)
    const best = (to: number[], sign: number) => { const t = near.reduce((a, b) => (gap(b, to) * sign < gap(a, to) * sign ? b : a)); return gap(t, to) * sign < gap(o.tile, to) * sign ? t : -1 }
    // Friends of another kind like to look each other up.
    if (others.length && !any && Math.random() < 0.3) return best(others.map((x) => x.tile), 1)
    if (o.trait === 'zoomer') {
      // Keep running the way it was going, so laps look like laps.
      const ahead = o.tile + Math.round(o.tx - o.fx) + Math.round(o.tz - o.fz) * GW
      return near.includes(ahead) ? ahead : random
    }
    if (o.trait === 'shy' && view.length) return Math.random() < 0.85 ? best(view, -1) : random
    if (o.trait === 'curious' && view.length) return Math.random() < 0.8 ? best(view, 1) : random
    if (o.trait === 'cuddler' && mates.length && Math.random() < 0.9) { const t = best(mates.map((x) => x.tile), 1); return gap(o.tile, mates.map((x) => x.tile)) <= 1 ? -1 : t }
    return random
  }
  /** Everyone in an exhibit jumps for joy, and the people watching cheer. */
  cheer(ex: number) { for (const o of this.actors.values()) if (o.ex === ex) o.leap = 1; for (const g of this.guests) if (g.ex === ex) g.joy = 1 }

  /**
   * Sends today's guests in through the gate to the exhibits they will visit.
   * Returns when the first guest reaches each exhibit and when the last one of all does, in seconds.
   */
  open(z: Zoo, d: Derived): { first: Map<number, number>; last: number } {
    this.guests = []
    const from = new Map<number, number>([[GATE, PLAZA[1]], [PLAZA[1], PLAZA[0]]]), first = new Map<number, number>()
    let front = [GATE], last = 0
    while (front.length) {
      const next: number[] = []
      for (const t of front) for (const n of N4[t]) if (d.linked.has(n) && !from.has(n)) { from.set(n, t); next.push(n) }
      front = next
    }
    const way = (spot: number) => { const route: number[] = []; for (let t = spot; t >= 0; t = from.get(t) ?? -1) route.unshift(t); return route }
    const share = Math.min(1, MAX_GUESTS / Math.max(1, d.guests)), far = Math.max(1, ...d.list.filter((e) => e.guests).map((e) => way(e.spotTiles[0]).length))
    // A walk takes longer the farther it goes, but nobody has to wait long in a big zoo.
    const time = (steps: number) => (reducedMotion() ? 0.1 : Math.min(steps / 6.5, 0.5 + steps / far)), spreadOut = 0.2 + 0.35 * Math.min(1, d.guests / 60)
    let k = 0
    for (const e of d.list) {
      const n = e.guests ? Math.max(1, Math.round(e.guests * share)) : 0
      for (let i = 0; i < n && this.guests.length < MAX_GUESTS; i++, k++) {
        const seed = k + z.day * 31, r = (c: number) => noise(seed, 30 + c)
        // Every third visitor is a child, walking beside the grown-up just ahead.
        const parent = i % 3 === 2 ? this.guests[this.guests.length - 1] : null
        const spot = e.spotTiles[(parent ? i - 1 : i) % e.spotTiles.length], route = way(spot), walk = time(route.length)
        const beside = N4[spot].filter((t) => z.owner[t] === e.id), mine = beside.find((t) => !z.over[t]) ?? beside[0] ?? spot, form = wayOf(z, spot), dx = xOf(mine) - xOf(spot), dz = yOf(mine) - yOf(spot)
        const along = parent ? 0.17 : (r(0) - 0.5) * 0.56, deep = form === 'tunnel' ? (parent ? 0.05 : 0.12 + r(1) * 0.12) : parent ? 0.29 : 0.1 + r(1) * 0.2
        this.guests.push({
          route, at: 0, delay: 0.25 + (parent ? parent.delay - 0.22 : r(2) * spreadOut), speed: route.length / walk, ex: e.id,
          sx: parent ? parent.sx + 0.2 : (r(5) - 0.5) * 2.2, sz: parent ? parent.sz : (r(6) - 0.6) * 0.7,
          ox: dx * deep + (parent && !dx ? parent.ox + (parent.ox > 0 ? -along : along) : dz ? along : 0), oz: dz * deep + (parent && !dz ? parent.oz + (parent.oz > 0 ? -along : along) : dx ? along : 0),
          lift: form === 'lookout' ? 0.12 : 0, view: Math.atan2(-dz, dx) + (r(3) - 0.5) * 0.5, look: this.dressed(makeLook((c) => r(4 + c), !!parent), r(20), d.plazas.length > 0), age: 0, back: false, joy: 0,
        })
        const here = this.guests[this.guests.length - 1].delay + walk
        first.set(e.id, Math.min(first.get(e.id) ?? 99, here)); last = Math.max(last, here)
      }
    }
    return { first, last }
  }
  /** Evening: everyone walks back out through the gate. Returns how long that takes, in seconds. */
  close(): number {
    let last = 0
    const calm = reducedMotion()
    for (const [i, g] of this.guests.entries()) {
      const end = g.route.length - 1
      g.at = calm ? 0 : Math.min(g.at, end + SETTLE); g.back = true; g.speed *= 1.3; g.delay = calm ? 0 : noise(i - (i % 3), 60) * 0.3
      last = Math.max(last, g.delay + g.at / g.speed)
    }
    this.busHere = false
    return last
  }
  /** Plazas sell balloons as well, and grown-ups like them too. */
  private dressed(l: Look, chance: number, sold: boolean): Look { return { ...l, balloon: !sold ? 0 : l.balloon || (chance < 0.12 ? 0xe9584f : 0) } }
  /** The day is over at once: nobody is left in the zoo. */
  skip() { this.guests = []; this.busHere = false }

  tick(dt: number, now: number) {
    const calm = reducedMotion()
    for (const h of this.herds.values()) h.count = 0
    for (const [id, o] of this.actors) {
      const how = MOVES[o.species] ?? 'walk', mood = this.d?.byId[o.ex]?.face ?? 'none'
      if (o.hop < 1) {
        o.hop = Math.min(1, o.hop + dt / o.dur)
        o.x = o.fx + (o.tx - o.fx) * o.hop; o.z = o.fz + (o.tz - o.fz) * o.hop
        const want = Math.atan2(-(o.tz - o.fz), o.tx - o.fx)
        let turn = want - o.face
        turn = Math.atan2(Math.sin(turn), Math.cos(turn))
        o.face += turn * Math.min(1, dt * 9)
      } else if ((o.wait -= dt) <= 0) {
        const swim = how === 'swim', r = Math.random()
        o.wait = o.trait === 'zoomer' ? 0.05 + r * 0.5 : o.trait === 'sleepy' ? 2 + r * 3 : (swim ? 0.4 : 1.6) + r * 3.4
        const to = how === 'still' || calm ? -1 : this.wish(o)
        if (to >= 0) { this.send(o, id, to); if (o.trait === 'zoomer') o.dur *= 0.48 }
        else if (o.trait === 'curious' && !calm) { const v = this.d?.byId[o.ex]?.spotTiles ?? [], t = v[Math.floor(r * v.length)]; if (t !== undefined) o.face = Math.atan2(-(yOf(t) + 0.5 - o.z), xOf(t) + 0.5 - o.x) }
        else if (o.trait === 'cuddler' && !calm) { const m = [...this.actors.values()].filter((x) => x !== o && x.ex === o.ex).sort((a, b) => Math.hypot(a.x - o.x, a.z - o.z) - Math.hypot(b.x - o.x, b.z - o.z))[0]; if (m) o.face = Math.atan2(-(m.z - o.z), m.x - o.x) }
        else o.face += (Math.random() - 0.5) * 1.6
        if (o.trait === 'sleepy' && to < 0 && !calm) { o.nap = 5 + r * 6; o.wait = o.nap }
        else if (!calm && mood === 'green' && ((o.trait === 'showoff' && Math.random() < 0.5) || (o.trait === 'goofball' && Math.random() < 0.4))) this.perform(o, id)
        else if (mood === 'green' && Math.random() < 0.18) o.leap = Math.max(o.leap, 0.7)
      }
      if (!calm) {
        o.sign -= dt
        if (o.sign <= 0) {
          o.sign = 2.4 + Math.random() * 3
          const pal = mood === 'green' && o.nap <= 0 && Math.random() < 0.6 ? [...this.actors.values()].find((m) => m.ex === o.ex && m.species !== o.species && m.nap <= 0 && Math.hypot(m.x - o.x, m.z - o.z) < 1.5) : undefined
          if (o.golden) this.emote('spark', o)
          else if (pal) {
            // Two kinds that meet greet each other with a little jump.
            this.emote('heart', o); o.leap = 1; pal.leap = 0.8
            o.face = Math.atan2(-(pal.z - o.z), pal.x - o.x); pal.face = o.face + Math.PI
          }
          else if (o.trait === 'sleepy' && o.nap > 0) { this.emote('zzz', o); o.sign = 1.5 }
          else if (o.trait === 'cuddler' && mood === 'green' && [...this.actors.values()].some((m) => m !== o && m.ex === o.ex && Math.hypot(m.x - o.x, m.z - o.z) < 1.35)) this.emote('heart', o)
        }
      }
      if (o.nap > 0) o.nap = Math.max(0, o.nap - dt)
      if (o.flip > 0) o.flip = Math.max(0, o.flip - dt * 1.25)
      if (o.spin > 0) o.spin = Math.max(0, o.spin - dt * 0.9)
      if (o.roll > 0) o.roll = Math.max(0, o.roll - dt * 1.1)
      const moving = o.hop < 1, wet = this.z!.ground[Math.floor(o.z) * GW + Math.floor(o.x)] === 3
      let y = wet ? -0.2 : 0, pitch = 0
      if (o.species === 'dolphin') {
        const arc = moving ? Math.sin(o.hop * Math.PI) : 0
        const far = Math.abs(o.tx - o.fx) + Math.abs(o.tz - o.fz) > 1.7
        y = -0.13 + arc * (far ? 1.15 : 0.55); pitch = moving ? Math.cos(o.hop * Math.PI) * (far ? 1 : 0.75) : Math.sin(now / 500 + id) * 0.05
      } else if (moving && !wet) y += Math.abs(Math.sin(o.hop * o.dur * (how === 'hop' ? 6 : 9))) * (how === 'hop' ? 0.24 : 0.07)
      else if (wet) y += Math.sin(now / 600 + id) * 0.02
      if (o.leap > 0) { o.leap = Math.max(0, o.leap - dt * 1.7); if (!calm) y += Math.sin((1 - o.leap) * Math.PI) * 0.32 }
      if (o.pop < 1) o.pop = Math.min(1, o.pop + dt * 2.2)
      o.size += (o.sizeGoal - o.size) * Math.min(1, dt * 6)
      // A soft overshoot as an animal arrives.
      const spring = o.pop < 1 ? 1 + Math.sin(o.pop * Math.PI) * 0.28 : 1
      const breathe = calm ? 1 : 1 + Math.sin(now / 420 + id * 1.7) * 0.018
      const k = o.size * spring, m = this.dummy, ease = (t: number) => t * t * (3 - 2 * t)
      // Napping animals sink down and breathe slowly.
      const doze = Math.min(1, o.nap), squash = doze ? 1 - doze * (0.16 + Math.sin(now / 700 + id) * 0.04) : breathe
      const flip = o.flip > 0 ? ease(1 - o.flip) * Math.PI * 2 : 0, roll = o.roll > 0 ? ease(1 - o.roll) * Math.PI * 2 : 0, spin = o.spin > 0 ? ease(1 - o.spin) * Math.PI * 4 : 0
      let x = o.x, zz = o.z
      if (flip || roll) {
        // Turn about the middle of the body rather than the feet.
        const mid = 0.3 * k, a = flip || roll, out = Math.sin(a) * mid, face = o.face + spin
        y += mid * (1 - Math.cos(a)) + Math.sin((1 - (o.flip || o.roll)) * Math.PI) * (flip ? 0.75 : 0.16)
        if (flip) { x += Math.cos(face) * out; zz -= Math.sin(face) * out } else { x -= Math.sin(face) * out; zz -= Math.cos(face) * out }
      }
      m.position.set(x, y, zz)
      m.rotation.set(roll, o.face + spin, pitch + flip)
      m.scale.set(k, k * squash, k)
      m.updateMatrix()
      const herd = this.herd(o.species)
      if (herd.count < HERD_MAX) { (herd.geometry.attributes.golden as THREE.InstancedBufferAttribute).setX(herd.count, Number(o.golden)); herd.setMatrixAt(herd.count++, m.matrix) }
    }
    for (const h of this.herds.values()) { h.visible = h.count > 0; h.instanceMatrix.needsUpdate = h.geometry.attributes.golden.needsUpdate = true }
    this.drawSigns(dt)
    this.drawGuests(dt, now, calm)
  }
  /** Hearts, Zs and sparkles drift up and shrink away. */
  private drawSigns(dt: number) {
    for (const s of Object.values(this.signs)) s.count = 0
    const m = this.dummy
    for (const e of this.emotes) {
      e.age += dt / 1.6
      const s = this.signs[e.kind], k = Math.min(1, e.age * 6) * Math.min(1, (1 - e.age) * 3)
      m.position.set(e.x, e.y + e.age * 0.55, e.z)
      m.rotation.set(-0.5, Math.PI / 4, Math.sin(e.age * 7) * 0.2); m.scale.setScalar(Math.max(0.001, k) * 1.25)
      m.updateMatrix()
      s.setMatrixAt(s.count++, m.matrix)
    }
    this.emotes = this.emotes.filter((e) => e.age < 1)
    for (const s of Object.values(this.signs)) { s.visible = s.count > 0; s.instanceMatrix.needsUpdate = true }
  }

  private drawGuests(dt: number, now: number, calm: boolean) {
    this.people.begin()
    this.parked = Math.max(0, Math.min(1, this.parked + (this.busHere ? dt * 1.6 : -dt * 3)))
    this.bus.visible = this.parked > 0
    if (this.bus.visible) {
      const k = this.parked < 1 && !calm ? this.parked * (1 + Math.sin(this.parked * Math.PI) * 0.18) : 1
      this.bus.position.set(FORECOURT.x - 1.9 - (1 - this.parked) * 0.8, 0.02, FORECOURT.z + 0.12); this.bus.scale.setScalar(Math.max(0.01, k * 1.1))
    }
    for (const g of this.guests) {
      const last = g.route.length - 1
      if (g.delay > 0) g.delay -= dt
      else if (g.back) g.at -= dt * g.speed
      else g.at = Math.min(g.at + dt * g.speed, last + SETTLE)
      // People appear on the square a moment before they set off, and slip away there in the evening.
      if (g.back && g.at <= 0) g.age = Math.min(1, g.age) - dt * 5
      else if (g.delay < 0.3) g.age += dt * 6
      if (g.age <= 0) continue
      const at = Math.max(0, Math.min(g.at, last)), i = Math.min(last - 1, Math.floor(at)), f = at - i, a = g.route[i], b = g.route[i + 1]
      const there = at >= last && !(g.back && g.delay <= 0), side = 0.4 + Math.min(1, Math.max(0, g.at - last) / SETTLE) * 0.6, loose = Math.max(0, 1 - at / 1.2)
      const x = xOf(a) + 0.5 + (xOf(b) - xOf(a)) * f + g.ox * side * (1 - loose) + g.sx * loose, z = yOf(a) + 0.5 + (yOf(b) - yOf(a)) * f + g.oz * side * (1 - loose) + g.sz * loose
      const beat = g.at * 6 + g.ox * 9, still = there || calm || at <= 0
      if (g.joy > 0) g.joy = Math.max(0, g.joy - dt * 0.55)
      // Now and then someone points at the animals. A happy moment gets everyone's arms up.
      const point = there && !calm ? Math.max(0, Math.sin(now / 1700 + g.ox * 60)) ** 8 * 0.55 : 0
      const joy = calm ? 0 : Math.min(1, g.joy * 3), hop = there ? joy * Math.abs(Math.sin(now / 130 + g.oz * 30)) * 0.1 : still ? 0 : Math.abs(Math.sin(beat)) * 0.035
      this.people.add(g.look, {
        x, y: 0.05 + hop + g.lift * Math.max(0, Math.min(1, at - last + 1)), z, face: there ? g.view : Math.atan2(-(yOf(b) - yOf(a)), xOf(b) - xOf(a)) + (g.back ? Math.PI : 0),
        scale: 1.16 * Math.min(1, g.age), stride: still ? 0 : Math.sin(beat) * 0.7,
        arms: Math.max(point, joy), sway: calm ? 0 : Math.sin(now / 700 + g.ox * 20) * 0.12,
      })
    }
    this.people.end()
    this.guests = this.guests.filter((g) => !(g.back && g.at <= 0 && g.age <= 0))
  }
}

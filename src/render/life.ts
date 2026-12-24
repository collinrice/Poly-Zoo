/** Animals and guests: everything that moves. */
import * as THREE from 'three'
import type { Derived } from '../sim/derive.ts'
import { GATES, GW, N4, xOf, yOf } from '../sim/grid.ts'
import type { Event, Zoo } from '../sim/types.ts'
import { MOVES, animalGeometry } from './animals.ts'
import { People, keeperLook, makeLook, type Look } from './people.ts'
import { FORECOURT, noise } from './board.ts'
import { busGeometry } from './scenery.ts'
import { reducedMotion } from './stage.ts'

interface Actor {
  ex: number; species: string; tile: number
  x: number; z: number; fx: number; fz: number; tx: number; tz: number
  /** Progress of the current hop, 0 to 1. */
  hop: number; dur: number; wait: number
  face: number; size: number; sizeGoal: number; pop: number; leap: number
}
/** `joy` is how much cheering is left, `view` the way they face at the fence. */
interface Guest { route: number[]; at: number; delay: number; speed: number; ox: number; oz: number; view: number; look: Look; ex: number; leaving: number; joy: number }

interface Keeper { ex: number; x: number; z: number; face: number; look: Look; feeding: boolean }

const MAX_GUESTS = 90, MAX_KEEPERS = 24
const HERD_MAX = 200

export class Life {
  private actors = new Map<number, Actor>()
  private group = new THREE.Group()
  private mat = new THREE.MeshLambertMaterial({ vertexColors: true, flatShading: true })
  /** One batch per species keeps a full zoo cheap to draw. */
  private herds = new Map<string, THREE.InstancedMesh>()
  private people: People
  private guests: Guest[] = []
  private keepers: Keeper[] = []
  /** Exhibits with a feeding time today. */
  private fed = new Set<number>()
  private bus: THREE.Mesh
  /** 0 while the bus is away, 1 when it is parked. */
  private parked = 0
  private busHere = false
  private z: Zoo | null = null
  private d: Derived | null = null
  private dummy = new THREE.Object3D()

  constructor(scene: THREE.Scene) {
    this.people = new People(this.group, this.mat, MAX_GUESTS + MAX_KEEPERS)
    this.bus = new THREE.Mesh(busGeometry(), this.mat)
    this.bus.castShadow = true; this.bus.visible = false
    this.group.add(this.bus)
    scene.add(this.group)
  }

  private spots(ex: number, species: string): number[] {
    const e = this.z!.exhibits.find((x) => x.id === ex)!
    const g = this.z!.ground, how = MOVES[species] ?? 'walk'
    const ok = (t: number) => (how === 'swim' ? g[t] === 3 : how === 'both' ? g[t] <= 3 : g[t] <= 2)
    const good = e.tiles.filter(ok)
    if (good.length) return good
    const dry = e.tiles.filter((t) => g[t] !== 3)
    return dry.length ? dry : e.tiles
  }

  sync(z: Zoo, d: Derived, quiet: boolean) {
    this.z = z; this.d = d
    const alive = new Set<number>()
    for (const e of z.exhibits) for (const a of e.animals) {
      alive.add(a.id)
      let o = this.actors.get(a.id)
      const size = a.baby ? 0.58 : 1
      if (!o) {
        const spots = this.spots(e.id, e.species!)
        const used = new Set([...this.actors.values()].filter((x) => x.ex === e.id).map((x) => x.tile))
        const free = spots.filter((t) => !used.has(t))
        const pickFrom = free.length ? free : spots
        const t = pickFrom[Math.floor(noise(a.id, 20) * pickFrom.length)]
        const [x, zz] = this.home(t, a.id)
        o = { ex: e.id, species: e.species!, tile: t, x, z: zz, fx: x, fz: zz, tx: x, tz: zz, hop: 1, dur: 1, wait: noise(a.id, 21) * 3, face: noise(a.id, 22) * 6.28, size: quiet ? size : 0.01, sizeGoal: size, pop: quiet ? 1 : 0, leap: 0 }
        this.actors.set(a.id, o)
      }
      o.sizeGoal = size
    }
    for (const [id, o] of this.actors) {
      if (!alive.has(id)) { this.actors.delete(id); continue }
      const spots = this.spots(o.ex, o.species)
      if (!spots.includes(o.tile)) this.send(o, id, spots[Math.floor(Math.random() * spots.length)])
    }
    this.guests = this.guests.filter((g) => g.leaving || g.route.every((t) => d.linked.has(t)))
    if (quiet) { this.fed.clear(); this.busHere = false }
    this.staff()
  }
  /** What luck brought today: exhibits being fed, and the bus. */
  lucky(luck: Extract<Event, { type: 'luck' }>[]) {
    this.fed = new Set(luck.flatMap((e) => (e.kind === 'feeding' && e.ex ? [e.ex] : [])))
    this.busHere = luck.some((e) => e.kind === 'bus'); this.parked = 0
    this.staff()
  }
  /** Keepers look in on a third of the exhibits each day, and on every one being fed. They stand just inside the fence. */
  private staff() {
    const z = this.z!, d = this.d!
    this.keepers = []
    if (!z.research.includes('keepers')) return
    const rounds = z.exhibits.map((e, n) => ({ e, feeding: this.fed.has(e.id), due: (n + z.day) % 3 === 0 })).filter((r) => r.e.species && (r.feeding || r.due)).sort((a, b) => Number(b.feeding) - Number(a.feeding))
    for (const { e, feeding } of rounds.slice(0, MAX_KEEPERS)) {
      const dry = e.tiles.filter((t) => z.ground[t] <= 2), out = (t: number) => N4[t].filter((n) => z.owner[n] !== e.id)
      const seen = dry.flatMap((t) => out(t).filter((n) => d.linked.has(n)).map((n) => [t, n])), edge = seen.length ? seen : dry.flatMap((t) => out(t).map((n) => [t, n]))
      if (!edge.length) continue
      const [t, n] = edge[Math.floor(noise(e.id, 40) * edge.length)], dx = xOf(n) - xOf(t), dz = yOf(n) - yOf(t)
      this.keepers.push({ ex: e.id, x: xOf(t) + 0.5 + dx * 0.3 + (dz ? 0.22 : 0), z: yOf(t) + 0.5 + dz * 0.3 + (dx ? 0.22 : 0), face: Math.atan2(dz, -dx), look: keeperLook((c) => noise(e.id, 50 + c)), feeding })
    }
  }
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
      h = new THREE.InstancedMesh(animalGeometry(species), this.mat, HERD_MAX)
      h.castShadow = true; h.frustumCulled = false; h.count = 0
      this.herds.set(species, h)
      this.group.add(h)
    }
    return h
  }
  /** Everyone in an exhibit jumps for joy, and the people watching cheer. */
  cheer(ex: number) { for (const o of this.actors.values()) if (o.ex === ex) o.leap = 1; for (const g of this.guests) if (g.ex === ex) g.joy = 1 }

  /** Sends today's guests from the nearest gates to the exhibits they will visit. */
  open(z: Zoo, d: Derived) {
    for (const g of this.guests) g.leaving = 0.001
    this.guests = this.guests.slice(-20)
    const from = new Map<number, number>()
    let front = GATES.slice(0, z.plots.length)
    front.forEach((g) => from.set(g, -1))
    while (front.length) {
      const next: number[] = []
      for (const t of front) for (const n of N4[t]) if (d.linked.has(n) && !from.has(n)) { from.set(n, t); next.push(n) }
      front = next
    }
    const total = d.guests, cap = MAX_GUESTS - this.guests.length, share = Math.min(1, cap / Math.max(1, total))
    let k = 0
    for (const e of d.list) {
      const n = e.guests ? Math.max(1, Math.round(e.guests * share)) : 0
      for (let i = 0; i < n && this.guests.length < MAX_GUESTS; i++, k++) {
        const seed = k + z.day * 31, r = (c: number) => noise(seed, 30 + c)
        // Every third visitor is a child, walking beside the grown-up just ahead.
        const parent = i % 3 === 2 ? this.guests[this.guests.length - 1] : null
        const spot = e.spotTiles[(parent ? i - 1 : i) % e.spotTiles.length], route: number[] = []
        for (let t = spot; t >= 0; t = from.get(t) ?? -1) route.unshift(t)
        const mine = N4[spot].find((t) => z.owner[t] === e.id)!, dx = xOf(mine) - xOf(spot), dz = yOf(mine) - yOf(spot)
        const along = parent ? 0.17 : (r(0) - 0.5) * 0.56, deep = parent ? 0.29 : 0.1 + r(1) * 0.2
        this.guests.push({
          route, at: 0, delay: parent ? parent.delay + 0.03 : r(2) * 0.75, speed: Math.max(3.2, route.length / 1.15), ex: e.id,
          ox: dx * deep + (parent && !dx ? parent.ox + (parent.ox > 0 ? -along : along) : dz ? along : 0), oz: dz * deep + (parent && !dz ? parent.oz + (parent.oz > 0 ? -along : along) : dx ? along : 0),
          view: Math.atan2(-dz, dx) + (r(3) - 0.5) * 0.5, look: this.dressed(makeLook((c) => r(4 + c), !!parent), r(20), z.research.includes('toys')), leaving: 0, joy: 0,
        })
      }
    }
  }
  /** Balloons are for sale once they are researched, and grown-ups like them too. */
  private dressed(l: Look, chance: number, toys: boolean): Look { return { ...l, balloon: !toys ? 0 : l.balloon || (chance < 0.12 ? 0xe9584f : 0) } }
  skip() { for (const g of this.guests) { g.delay = 0; g.at = g.route.length } }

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
        o.wait = (how === 'swim' ? 0.4 : 1.6) + Math.random() * 3.4
        const spots = this.spots(o.ex, o.species)
        const busy = new Set([...this.actors.values()].filter((x) => x !== o && x.ex === o.ex).map((x) => x.tile))
        const near = N4[o.tile].filter((t) => spots.includes(t) && !busy.has(t))
        if (near.length && how !== 'still' && !calm) this.send(o, id, near[Math.floor(Math.random() * near.length)])
        else o.face += (Math.random() - 0.5) * 1.6
        if (mood === 'green' && Math.random() < 0.18) o.leap = Math.max(o.leap, 0.7)
      }
      const moving = o.hop < 1, wet = this.z!.ground[Math.floor(o.z) * GW + Math.floor(o.x)] === 3
      let y = wet ? -0.2 : 0, pitch = 0
      if (o.species === 'dolphin') {
        const arc = moving ? Math.sin(o.hop * Math.PI) : 0
        y = -0.13 + arc * 0.55; pitch = moving ? Math.cos(o.hop * Math.PI) * 0.75 : Math.sin(now / 500 + id) * 0.05
      } else if (moving && !wet) y += Math.abs(Math.sin(o.hop * o.dur * (how === 'hop' ? 6 : 9))) * (how === 'hop' ? 0.24 : 0.07)
      else if (wet) y += Math.sin(now / 600 + id) * 0.02
      if (o.leap > 0) { o.leap = Math.max(0, o.leap - dt * 1.7); if (!calm) y += Math.sin((1 - o.leap) * Math.PI) * 0.32 }
      if (o.pop < 1) o.pop = Math.min(1, o.pop + dt * 2.2)
      o.size += (o.sizeGoal - o.size) * Math.min(1, dt * 6)
      // A soft overshoot as an animal arrives.
      const spring = o.pop < 1 ? 1 + Math.sin(o.pop * Math.PI) * 0.28 : 1
      const breathe = calm ? 1 : 1 + Math.sin(now / 420 + id * 1.7) * 0.018
      const k = o.size * spring
      const m = this.dummy
      m.position.set(o.x, y, o.z)
      m.rotation.set(0, o.face, pitch)
      m.scale.set(k, k * breathe, k)
      m.updateMatrix()
      const herd = this.herd(o.species)
      if (herd.count < HERD_MAX) herd.setMatrixAt(herd.count++, m.matrix)
    }
    for (const h of this.herds.values()) { h.visible = h.count > 0; h.instanceMatrix.needsUpdate = true }
    this.drawGuests(dt, now, calm)
  }

  private drawGuests(dt: number, now: number, calm: boolean) {
    this.people.begin()
    for (const k of this.keepers) this.people.add(k.look, { x: k.x, y: 0.02, z: k.z, face: k.face, scale: 1.16, stride: 0, arms: k.feeding && !calm ? 0.45 + Math.sin(now / 260) * 0.3 : 0, sway: 0 })
    this.parked = Math.max(0, Math.min(1, this.parked + (this.busHere ? dt * 1.6 : -dt * 3)))
    this.bus.visible = this.parked > 0
    if (this.bus.visible) {
      const k = this.parked < 1 && !calm ? this.parked * (1 + Math.sin(this.parked * Math.PI) * 0.18) : 1
      this.bus.position.set(FORECOURT.x - 1.9 - (1 - this.parked) * 0.8, 0.02, FORECOURT.z + 0.12); this.bus.scale.setScalar(Math.max(0.01, k * 1.1))
    }
    for (const g of this.guests) {
      if (g.leaving) g.leaving += dt * 2
      else if (g.delay > 0) { g.delay -= dt; continue }
      else g.at += dt * g.speed
      const last = g.route.length - 1, at = Math.min(g.at, last), i = Math.floor(at), f = at - i
      const a = g.route[i], b = g.route[Math.min(last, i + 1)]
      const there = at >= last, side = there ? 0.4 + Math.min(1, Math.max(0, g.at - last) * 0.6) * 0.6 : 0.4
      const x = xOf(a) + 0.5 + (xOf(b) - xOf(a)) * f + g.ox * side, z = yOf(a) + 0.5 + (yOf(b) - yOf(a)) * f + g.oz * side
      const beat = g.at * 6 + g.ox * 9
      if (g.joy > 0) g.joy = Math.max(0, g.joy - dt * 0.55)
      // Now and then someone points at the animals. A happy moment gets everyone's arms up.
      const point = there && !calm ? Math.max(0, Math.sin(now / 1700 + g.ox * 60)) ** 8 * 0.55 : 0
      const joy = calm ? 0 : Math.min(1, g.joy * 3), hop = there ? joy * Math.abs(Math.sin(now / 130 + g.oz * 30)) * 0.1 : calm ? 0 : Math.abs(Math.sin(beat)) * 0.035
      this.people.add(g.look, {
        x, y: 0.05 + hop, z, face: there ? g.view : Math.atan2(-(yOf(b) - yOf(a)), xOf(b) - xOf(a)),
        scale: 1.16 * (g.leaving ? Math.max(0, 1 - g.leaving) : 1), stride: there || calm ? 0 : Math.sin(beat) * 0.7,
        arms: Math.max(point, joy), sway: calm ? 0 : Math.sin(now / 700 + g.ox * 20) * 0.12,
      })
    }
    this.people.end()
    this.guests = this.guests.filter((g) => g.leaving < 1)
  }
}

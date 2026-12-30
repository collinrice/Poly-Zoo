/** Animals and guests: everything that moves. */
import * as THREE from 'three'
import { familiesOf, isSpecial, wayOf, type Derived } from '../sim/derive.ts'
import { GATE, GW, N4, PLAZA, xOf, yOf } from '../sim/grid.ts'
import type { Event, Zoo } from '../sim/types.ts'
import type { Outfit } from '../data/regulars.ts'
import type { TraitId } from '../data/traits.ts'
import type { Moment } from '../sim/moments.ts'
import type { Lead } from './film.ts'
import { MOVES, animalGeometry, goldenGeometry } from './animals.ts'
import { People, dressedAs, makeLook, type Look } from './people.ts'
import { FORECOURT, noise, propsOf, type Props } from './board.ts'
import { EMOTES, PLINTH, SLIDE, beachBallGeometry, busGeometry, rainbowGeometry } from './scenery.ts'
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
  /** Time on a slide or under a waterfall, from 1 down to 0, and where it set off from. */
  play: number; px: number; pz: number
}
/** A ball in a home. `k` runs from 0 to 1 as it flies from `f` to `t`. */
interface Ball { x: number; z: number; fx: number; fz: number; tx: number; tz: number; tile: number; k: number; dur: number; high: number; roll: number; turn: number; rest: number }
/** What to point the camera at for a picture: a spot, how many tiles to show and how long until the best moment, in milliseconds. */
export interface Pose { x: number; y: number; z: number; tiles: number; wait: number }
type Sign = keyof typeof EMOTES
/** Drops fly off along `v`. Everything else drifts straight up. */
interface Emote { kind: Sign; x: number; y: number; z: number; age: number; v?: [number, number, number] }
/** `at` runs along the route and back again. `joy` is how much cheering is left, `view` the way they face at the fence, `sx` and `sz` where on the square they start, `lift` how high they stand at the end. */
interface Guest { route: number[]; at: number; delay: number; speed: number; ox: number; oz: number; sx: number; sz: number; lift: number; view: number; look: Look; ex: number; age: number; back: boolean; joy: number; /** Where they were drawn last. */ spot?: [number, number] }
/** Steps past the end of a route in which a guest moves up to the fence. */
const SETTLE = 1.6

const MAX_GUESTS = 90
const HERD_MAX = 200, MAX_SIGNS = 80
/** Seconds that a turn on the slide or under the waterfall takes. */
const TURN = { slide: 2.5, falls: 3.2 }
/** Seconds until the first guests set off when the camera is at the gate, just after the doors swing open. */
export const DOORS = 0.95

export class Life {
  private actors = new Map<number, Actor>()
  private group = new THREE.Group()
  private mat = new THREE.MeshLambertMaterial({ vertexColors: true, flatShading: true })
  /** Animals carry both of their colors, plain and golden, and turn to stone below zero, so that a whole kind and its statue are drawn in one go. */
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
  /** What stands in each home, and when someone there next wants to play. */
  private props = new Map<number, Props>()
  private bored = new Map<number, number>()
  private balls = new Map<number, Ball>()
  private ballMesh = new THREE.InstancedMesh(beachBallGeometry(), this.mat, 80)

  constructor(scene: THREE.Scene) {
    this.coat.onBeforeCompile = (s) => { s.vertexShader = `attribute vec3 gilt;\nattribute float golden;\n${s.vertexShader.replace('#include <color_vertex>', '#include <color_vertex>\nif (golden < 0.0) vColor.rgb = vec3(0.74, 0.71, 0.62) * (0.6 + 0.6 * sqrt(dot(vColor.rgb, vec3(0.3, 0.59, 0.11)))); else vColor.rgb = mix(vColor.rgb, gilt, golden);')}` }
    this.people = new People(this.group, this.mat, MAX_GUESTS)
    this.bus = new THREE.Mesh(busGeometry(), this.mat)
    this.bus.castShadow = true; this.bus.visible = false
    this.group.add(this.bus)
    this.rainbow = new THREE.Mesh(rainbowGeometry(), this.mat)
    this.rainbow.visible = false
    this.ballMesh.castShadow = true; this.ballMesh.frustumCulled = false; this.ballMesh.count = 0
    this.group.add(this.rainbow, this.ballMesh)
    const sign = (k: Sign) => { const m = new THREE.InstancedMesh(EMOTES[k](), this.mat, MAX_SIGNS); m.frustumCulled = false; m.count = 0; m.visible = false; this.group.add(m); return m }
    this.signs = { heart: sign('heart'), zzz: sign('zzz'), spark: sign('spark'), drop: sign('drop') }
    // Flips and tumbles turn an animal about its own axes, whichever way it faces.
    this.dummy.rotation.order = 'YXZ'
    scene.add(this.group)
  }

  private spots(ex: number, species: string): number[] {
    const e = this.z!.exhibits.find((x) => x.id === ex)!
    const g = this.z!.ground, how = MOVES[species] ?? 'walk'
    const ok = (t: number) => (how === 'swim' ? g[t] === 3 : how === 'both' ? g[t] <= 3 : g[t] <= 2)
    // A glass tunnel is for guests.
    const taken = this.props.get(ex)?.taken, clear = e.tiles.filter((t) => !this.z!.over[t]), room = clear.filter((t) => !taken?.has(t)), open = room.length ? room : clear, good = open.filter(ok)
    if (good.length) return good
    const dry = open.filter((t) => g[t] !== 3)
    return dry.length ? dry : open.length ? open : e.tiles
  }

  sync(z: Zoo, d: Derived, quiet: boolean) {
    this.z = z; this.d = d
    this.props = new Map(z.exhibits.map((e) => [e.id, propsOf(z, e, d)]))
    for (const e of z.exhibits) {
      const p = this.props.get(e.id)!, b = this.balls.get(e.id)
      if (e.toy !== 'ball' || p.toy < 0) { this.balls.delete(e.id); continue }
      if (b && e.tiles.includes(b.tile) && !quiet) continue
      const x = xOf(p.toy) + 0.5, zz = yOf(p.toy) + 0.5
      this.balls.set(e.id, { x, z: zz, fx: x, fz: zz, tx: x, tz: zz, tile: p.toy, k: quiet ? 1 : 0, dur: 0.9, high: 1.6, roll: noise(e.id, 70) * 6, turn: 0, rest: 1 })
    }
    for (const id of this.balls.keys()) if (!this.props.has(id)) this.balls.delete(id)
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
        o.dur = Math.min(2.4, o.dur * 0.35); o.nap = o.play = 0
      }
      const size = a.baby ? 0.58 : 1
      if (!o) {
        const spots = this.spots(e.id, species)
        const used = new Set([...this.actors.values()].filter((x) => x.ex === e.id).map((x) => x.tile))
        const free = spots.filter((t) => !used.has(t))
        const pickFrom = free.length ? free : spots
        const t = pickFrom[Math.floor(noise(a.id, 20) * pickFrom.length)]
        const [x, zz] = this.home(t, a.id)
        o = { ex: e.id, species, tile: t, x, z: zz, fx: x, fz: zz, tx: x, tz: zz, hop: 1, dur: 1, wait: noise(a.id, 21) * 3, face: noise(a.id, 22) * 6.28, size: quiet ? size : 0.01, sizeGoal: size, pop: quiet ? 1 : 0, leap: 0, trait: a.trait, golden: !!a.golden, flip: 0, spin: 0, roll: 0, nap: 0, sign: noise(a.id, 25) * 3, play: 0, px: x, pz: zz }
        this.actors.set(a.id, o)
      }
      o.sizeGoal = size; o.trait = a.trait; o.golden = !!a.golden
    }
    for (const [id, o] of this.actors) {
      if (!alive.has(id)) { this.actors.delete(id); continue }
      const spots = this.spots(o.ex, o.species)
      if (!spots.includes(o.tile) && !o.play) this.send(o, id, spots[Math.floor(Math.random() * spots.length)])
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
  /** The home that a picture is being taken of. */
  private focus = 0
  private emote(kind: Sign, o: Actor, lift = 0) {
    // Nobody else gets in the way of a picture.
    if (this.hush && o.ex !== this.focus) return
    const top = animalGeometry(o.species).boundingBox!.max.y * o.size, wet = this.z!.ground[o.tile] === 3
    if (this.emotes.length < MAX_SIGNS) this.emotes.push({ kind, x: o.x, y: top + lift + (wet ? 0 : 0.14), z: o.z, age: 0 })
  }
  /** Water flies off to all sides. */
  private splash(x: number, y: number, z: number, n: number, push = 1) {
    for (let i = 0; i < n && this.emotes.length < MAX_SIGNS; i++) { const a = Math.random() * 6.28, r = (0.35 + Math.random() * 0.5) * push; this.emotes.push({ kind: 'drop', x, y, z, age: 0, v: [Math.cos(a) * r, 0.9 + Math.random() * 0.7 * push, Math.sin(a) * r] }) }
  }
  private inHome = (ex: number) => [...this.actors].filter(([, o]) => o.ex === ex)
  /** Sends the ball of a home flying to another tile, away from whoever kicked it. */
  private kick(ex: number, b: Ball, by: Actor, high = 0) {
    const e = this.z!.exhibits.find((x) => x.id === ex)!, g = this.z!.ground, taken = this.props.get(ex)?.taken, ok = e.tiles.filter((t) => t !== b.tile && !this.z!.over[t] && !(taken?.has(t) && t !== this.props.get(ex)!.toy) && g[t] <= 3)
    const at = (t: number) => [xOf(t) + 0.5 - b.x, yOf(t) + 0.5 - b.z], near = ok.filter((t) => { const [x, z] = at(t); return Math.hypot(x, z) < 3.3 && x * (b.x - by.x) + z * (b.z - by.z) >= -0.3 }), list = near.length ? near : ok
    if (!list.length) return
    const t = list[Math.floor(Math.random() * list.length)]
    b.fx = b.x; b.fz = b.z; b.tx = xOf(t) + 0.5; b.tz = yOf(t) + 0.5; b.tile = t; b.k = 0; b.rest = 0.8 + Math.random()
    const far = Math.hypot(b.tx - b.fx, b.tz - b.fz)
    b.dur = high ? 1.3 : 0.55 + far * 0.16; b.high = high || 0.35 + far * 0.2; b.turn = Math.atan2(b.tx - b.fx, b.tz - b.fz)
  }
  /** Every so often someone in a happy home with a toy has a go. */
  private playtime(dt: number) {
    for (const e of this.z?.exhibits ?? []) {
      if (!e.toy || this.d?.byId[e.id]?.face !== 'green') continue
      const left = (this.bored.get(e.id) ?? noise(e.id, 71) * 3) - dt
      this.bored.set(e.id, left)
      if (left > 0) continue
      const all = this.inHome(e.id), idle = all.filter(([, o]) => o.nap <= 0 && !o.play && o.hop >= 1), ball = this.balls.get(e.id)
      this.bored.set(e.id, e.toy === 'ball' ? 1.5 + Math.random() * 2 : 3 + Math.random() * 3.5)
      if (!idle.length || (!ball && all.some(([, o]) => o.play))) continue
      if (ball) {
        // Whoever is closest runs after it.
        const [id, o] = idle.reduce((a, b) => (Math.hypot(b[1].x - ball.x, b[1].z - ball.z) < Math.hypot(a[1].x - ball.x, a[1].z - ball.z) ? b : a)), can = this.spots(e.id, o.species), to = [ball.tile, ...N4[ball.tile]].find((t) => can.includes(t))
        if (to !== undefined && ball.k >= 1) { if (to !== o.tile) { this.send(o, id, to); o.dur *= 0.6 } else { this.kick(e.id, ball, o); o.leap = 0.8 } }
      } else { const [, o] = idle[Math.floor(Math.random() * idle.length)]; o.play = 1; o.px = o.x; o.pz = o.z }
    }
  }
  /** Where someone is while they play: up, down the slide, and off again, or in and out of the waterfall. */
  private playing(o: Actor, now: number): { x: number; y: number; z: number; face: number; pitch: number } {
    const p = this.props.get(o.ex)!, e = this.z!.exhibits.find((x) => x.id === o.ex)!, cx = xOf(p.toy) + 0.5, cz = yOf(p.toy) + 0.5, ux = xOf(p.toward) + 0.5 - cx, uz = yOf(p.toward) + 0.5 - cz
    const k = 1 - o.play, low = (t: number) => (this.z!.ground[t] === 3 ? -0.16 : 0), base = low(p.toy), out = low(p.toward), away = Math.atan2(-uz, ux)
    const leap = (q: number, a: [number, number, number], b: [number, number, number], h: number) => ({ x: a[0] + (b[0] - a[0]) * q, y: a[1] + (b[1] - a[1]) * q + Math.sin(q * Math.PI) * h, z: a[2] + (b[2] - a[2]) * q })
    const on = (along: number, y: number): [number, number, number] => [cx + ux * along, base + y, cz + uz * along], start: [number, number, number] = [o.px, low(Math.floor(o.pz) * GW + Math.floor(o.px)), o.pz], land: [number, number, number] = [cx + ux, out, cz + uz]
    const there = (q: number, to: [number, number, number]) => { const w = Math.atan2(-(to[2] - o.pz), to[0] - o.px), t = away - w; return w + Math.atan2(Math.sin(t), Math.cos(t)) * Math.max(0, q * 2 - 1) }
    if (e.toy === 'slide') {
      const top = on(SLIDE.top[0], SLIDE.top[1]), end = on(SLIDE.end[0], SLIDE.end[1])
      if (k < 0.3) return { ...leap(k / 0.3, start, top, 0.45), face: there(k / 0.3, top), pitch: 0 }
      if (k < 0.42) return { x: top[0], y: top[1] + Math.abs(Math.sin(((k - 0.3) / 0.12) * Math.PI)) * 0.08, z: top[2], face: away, pitch: 0 }
      if (k < 0.7) { const q = ((k - 0.42) / 0.28) ** 1.6; return { ...leap(q, top, end, 0), face: away, pitch: -Math.atan2(SLIDE.top[1] - SLIDE.end[1], SLIDE.end[0] - SLIDE.top[0]) * Math.min(1, q * 6) } }
      return { ...leap((k - 0.7) / 0.3, end, land, 0.3), face: away, pitch: 0 }
    }
    const under = on(0.42, 0.04)
    if (k < 0.2) return { ...leap(k / 0.2, start, under, 0.35), face: there(k / 0.2, under), pitch: 0 }
    if (k < 0.82) return { x: under[0], y: under[1] + Math.abs(Math.sin(now / 150)) * 0.05, z: under[2], face: away + Math.sin(now / 75) * 0.28, pitch: 0 }
    return { ...leap((k - 0.82) / 0.18, under, land, 0.25), face: away, pitch: 0 }
  }
  /** Where an animal can be seen best: nothing tall in front of it, plenty of zoo behind it, and not far off, or close to a light. */
  private stand(o: Actor, dry: boolean, lamps: { x: number; z: number }[] = []): number {
    const z = this.z!, taken = this.props.get(o.ex)?.taken, x = Math.floor(o.x), y = Math.floor(o.z)
    const tall = (t: number) => (z.ground[t] === 4 || z.ground[t] === 5 || taken?.has(t) || (z.over[t] && z.owner[t]) ? 1 : 0)
    const cost = (t: number) => tall(t + 1 + GW) * 6 + (tall(t + 1) + tall(t + GW)) * 3 + tall(t) * 9 + (isSpecial(z, t) && z.ground[t] === 0 ? 1.5 : 0) + (dry && z.ground[t] === 3 ? 4 : 0) + (z.ground[t - 1 - GW] >= 0 ? 0 : 2) + (lamps.length ? Math.min(...lamps.map((l) => Math.hypot(xOf(t) + 0.5 - l.x, yOf(t) + 0.5 - l.z))) * 4 : Math.hypot(xOf(t) - x, yOf(t) - y) * 0.4)
    return this.spots(o.ex, o.species).reduce((a, b) => (cost(b) < cost(a) ? b : a))
  }
  /** Gets everyone in place for a picture, as if by luck. Null if the star has left. */
  pose(m: Moment, lamps: { x: number; z: number }[]): Pose | null {
    const o = this.actors.get(m.animal), mate = m.mate ? this.actors.get(m.mate) : undefined
    if (!o) return null
    const size = Math.max(...[o, mate].map((a) => (a ? animalGeometry(a.species).boundingBox!.max.y * a.sizeGoal : 0))), p = this.props.get(o.ex), wet = this.z!.ground[o.tile] === 3, calm = reducedMotion()
    const camera = -Math.PI / 4, spot = this.stand(o, m.id === 'nap', m.id === 'lights' ? lamps : [])
    this.focus = o.ex; this.emotes = []
    o.tile = spot; o.hop = 1; o.x = o.tx = o.fx = xOf(spot) + 0.5; o.z = o.tz = o.fz = yOf(spot) + 0.5; o.wait = 6; o.nap = 0; o.face = camera + 0.55; o.play = 0
    const shot: Pose = { x: o.x, y: size * 0.5, z: o.z, tiles: Math.max(2.1, size * 2.6), wait: 700 }
    const beside = (a: Actor, id: number) => {
      // Side by side as the camera sees it, and turned a little toward each other.
      const wide = (n: Actor) => { const b = animalGeometry(n.species).boundingBox!; return ((b.max.x - b.min.x) * 0.48 + (b.max.z - b.min.z) * 0.88) * 0.5 * n.sizeGoal }
      const gap = (wide(o) + wide(a)) * 0.9 * Math.SQRT1_2, [x, z] = [o.x + gap, o.z - gap]
      a.fx = a.x; a.fz = a.z; a.tx = x; a.tz = z; a.hop = 0; a.dur = calm ? 0.05 : 0.5; a.wait = 6; a.nap = a.play = 0; a.tile = Math.floor(z) * GW + Math.floor(x)
      if (!this.z!.exhibits.find((e) => e.id === o.ex)!.tiles.includes(a.tile)) { a.tile = o.tile }
      o.face = camera + 0.5; this.after(560, () => { a.face = camera - 0.6; if (this.actors.get(id) === a) this.emote('heart', a, 0.1); this.emote('heart', o, 0.1); if (!a.nap) a.leap = 0.5 })
      shot.x += gap / 2; shot.z -= gap / 2; shot.tiles = Math.max(shot.tiles, gap * 2.9 + 1); shot.wait = 950
    }
    // Everyone else in the home makes room.
    if (m.id !== 'herd') for (const [id, a] of this.inHome(o.ex)) {
      if (a === o || a === mate || Math.hypot(a.x - o.x, a.z - o.z) > 1.5) continue
      const far = this.spots(a.ex, a.species).filter((t) => Math.hypot(xOf(t) + 0.5 - o.x, yOf(t) + 0.5 - o.z) > 1.5 && t !== spot + 1 + GW && t !== spot + 2 + 2 * GW), t = far[Math.floor(noise(id, 31) * far.length)]
      if (t === undefined) continue
      a.tile = t; a.hop = 1; a.play = 0; [a.x, a.z] = this.home(t, id); a.fx = a.tx = a.x; a.fz = a.tz = a.z
    }
    if (m.id === 'nap') { o.nap = 9; o.sign = 0.25; shot.wait = 850 }
    else if (m.id === 'flip') { this.after(250, () => { o.flip = 1 }); shot.y += 0.4; shot.tiles += 0.7; shot.wait = 620 }
    else if (m.id === 'tumble') { this.after(250, () => { o.roll = 1 }); shot.wait = 680 }
    else if (m.id === 'laps') { this.after(300, () => { o.spin = 1 }); shot.wait = 620 }
    else if (m.id === 'splash') { this.after(250, () => { o.flip = 1 }); this.after(470, () => this.splash(o.x, 0, o.z, 18, 1.3)); shot.y += 0.4; shot.tiles += 0.9; shot.wait = 680 }
    else if (m.id === 'gold' || m.id === 'secret') { for (const d of [350, 550, 700]) this.after(d, () => this.emote('spark', o, -0.2)); o.leap = 0; shot.wait = 850 }
    else if (m.id === 'hello') { this.after(300, () => { o.leap = 1; this.emote('heart', o, 0.3) }); shot.y += 0.12; shot.wait = 640 }
    else if ((m.id === 'hug' || m.id === 'pals' || m.id === 'baby') && mate) beside(mate, m.mate!)
    else if (m.id === 'herd') {
      const s = p?.statues.find((x) => x.species === o.species) ?? p?.statues[0], t = s?.tile ?? o.tile
      this.after(450, () => { for (const [, a] of this.inHome(o.ex)) { a.leap = 1; a.nap = 0 } })
      return { x: xOf(t) + 0.1, y: 0.55, z: yOf(t) + 0.1, tiles: 5, wait: 760 }
    } else if (m.id === 'ball') {
      const b = this.balls.get(o.ex)
      if (b) { b.x = b.fx = b.tx = o.x + 0.42; b.z = b.fz = b.tz = o.z + 0.1; b.k = 1; this.after(300, () => { this.kick(o.ex, b, o, 1.1); b.tx = b.fx + 0.3; b.tz = b.fz - 0.1; o.leap = 1 }) }
      shot.y += 0.45; shot.tiles += 0.9; shot.wait = 720
    } else if ((m.id === 'slide' || m.id === 'falls') && p && p.toy >= 0) {
      o.px = o.x; o.pz = o.z; o.play = m.id === 'slide' ? 0.72 : 0.84
      const f = m.id === 'slide' ? 0.15 : 0.3, cx = xOf(p.toy) + 0.5, cz = yOf(p.toy) + 0.5
      return { x: cx + (xOf(p.toward) + 0.5 - cx) * f, y: 0.5, z: cz + (yOf(p.toward) + 0.5 - cz) * f, tiles: 2.7, wait: m.id === 'slide' ? 700 : 900 }
    } else if (m.id === 'tunnel') {
      const e = this.z!.exhibits.find((x) => x.id === o.ex)!, t = e.tiles.filter((n) => this.z!.over[n]).sort((a, b) => Math.hypot(xOf(a) + 0.5 - o.x, yOf(a) + 0.5 - o.z) - Math.hypot(xOf(b) + 0.5 - o.x, yOf(b) + 0.5 - o.z))[0]
      if (t !== undefined) { this.after(350, () => { o.leap = 1 }); return { x: (xOf(t) + 0.5 + o.x) / 2, y: 0.4, z: (yOf(t) + 0.5 + o.z) / 2, tiles: 3.6, wait: 650 } }
    } else if (m.id === 'lights') {
      // The closest lantern is in the picture too.
      const l = [...lamps].sort((a, b) => Math.hypot(a.x - o.x, a.z - o.z) - Math.hypot(b.x - o.x, b.z - o.z))[0]
      if (l) { shot.x += (l.x - o.x) * 0.45; shot.z += (l.z - o.z) * 0.45 }
      shot.tiles = 4.2; shot.wait = 950
    }
    if (wet) shot.y -= 0.15
    return shot
  }
  private soon: { at: number; f: () => void }[] = []
  /** Runs something a little later, in step with the animals. */
  after(ms: number, f: () => void) { this.soon.push({ at: ms, f }) }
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
    if (reducedMotion() || o.play) return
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
  open(z: Zoo, d: Derived, star = 0, fan?: { ex: number; outfit: Outfit }): { first: Map<number, number>; last: number } {
    this.guests = []; this.followed = null
    // With the camera at the gate, a crowd waits for the doors, streams in and takes its time.
    const wait = star ? DOORS : 0.25
    const from = new Map<number, number>([[GATE, PLAZA[1]], [PLAZA[1], PLAZA[0]]]), first = new Map<number, number>()
    let front = [GATE], last = 0
    while (front.length) {
      const next: number[] = []
      for (const t of front) for (const n of N4[t]) if (d.linked.has(n) && !from.has(n)) { from.set(n, t); next.push(n) }
      front = next
    }
    const way = (spot: number) => { const route: number[] = []; for (let t = spot; t >= 0; t = from.get(t) ?? -1) route.unshift(t); return route }
    // Someone goes to every home, and the rest are shared out, so the last homes never go without.
    const homes = d.list.filter((e) => e.guests).length, share = Math.min(1, Math.max(0, MAX_GUESTS - homes) / Math.max(1, d.guests - homes)), far = Math.max(1, ...d.list.filter((e) => e.guests).map((e) => way(e.spotTiles[0]).length))
    // A walk takes longer the farther it goes, but nobody has to wait long in a big zoo.
    const time = (steps: number) => (reducedMotion() ? 0.1 : star ? Math.min(steps / 4.4, 1.5 + (2.4 * steps) / far) : Math.min(steps / 6.5, 0.5 + steps / far)), spreadOut = (0.2 + 0.35 * Math.min(1, d.guests / 60)) * (star ? 1.6 : 1)
    let k = 0, owed = 0
    for (const e of d.list) {
      // What rounding leaves over goes to the next home.
      const part = e.guests ? (e.guests - 1) * share + owed + 1e-6 : 0, n = e.guests ? 1 + Math.floor(part) : 0
      if (e.guests) owed = part % 1
      for (let i = 0; i < n && this.guests.length < MAX_GUESTS; i++, k++) {
        const seed = k + z.day * 31, r = (c: number) => noise(seed, 30 + c)
        // Every third visitor is a child, walking beside the grown-up just ahead.
        const parent = i % 3 === 2 ? this.guests[this.guests.length - 1] : null
        const spot = e.spotTiles[(parent ? i - 1 : i) % e.spotTiles.length], route = way(spot), walk = time(route.length)
        const beside = N4[spot].filter((t) => z.owner[t] === e.id), mine = beside.find((t) => !z.over[t]) ?? beside[0] ?? spot, form = wayOf(z, spot), dx = xOf(mine) - xOf(spot), dz = yOf(mine) - yOf(spot)
        const along = parent ? 0.17 : (r(0) - 0.5) * 0.56, deep = form === 'tunnel' ? (parent ? 0.05 : 0.12 + r(1) * 0.12) : parent ? 0.29 : 0.1 + r(1) * 0.2
        this.guests.push({
          route, at: 0, delay: parent ? parent.delay + 0.03 : wait + (e.id === star && i < 3 ? i * 0.1 : r(2) * spreadOut), speed: route.length / walk, ex: e.id,
          sx: parent ? parent.sx + 0.2 : (r(5) - 0.5) * 2.2, sz: parent ? parent.sz : (r(6) - 0.6) * 0.7,
          ox: dx * deep + (parent && !dx ? parent.ox + (parent.ox > 0 ? -along : along) : dz ? along : 0), oz: dz * deep + (parent && !dz ? parent.oz + (parent.oz > 0 ? -along : along) : dx ? along : 0),
          lift: form === 'lookout' ? 0.12 : 0, view: Math.atan2(-dz, dx) + (r(3) - 0.5) * 0.5, look: this.dressed(makeLook((c) => r(4 + c), !!parent), r(20), d.plazas.length > 0), age: 0, back: false, joy: 0,
        })
        const g = this.guests[this.guests.length - 1]
        if (e.id === star && !i) this.followed = g
        if (e.id === fan?.ex && !i) g.look = dressedAs(fan.outfit)
        if (star && ((e.id === star && i < 3) || k < 14)) g.age = 1
        const here = g.delay + walk
        first.set(e.id, Math.min(first.get(e.id) ?? 99, here)); last = Math.max(last, here)
      }
    }
    return { first, last }
  }
  /** Someone from the family that the camera goes along with. */
  private followed: Guest | null = null
  /** Where that family will be in `ahead` seconds, once they are through the gate. */
  lead(ahead: number): Lead | null {
    const g = this.followed
    if (!g || g.at < 0.9) return null
    const last = g.route.length - 1, at = Math.min(last, g.at + g.speed * ahead), i = Math.min(last - 1, Math.floor(at)), a = g.route[i], b = g.route[i + 1], f = at - i
    return { x: xOf(a) + 0.5 + (xOf(b) - xOf(a)) * f, z: yOf(a) + 0.5 + (yOf(b) - yOf(a)) * f, speed: g.speed, left: last - at }
  }
  /** Just over the head of whoever the camera goes along with, once they are through the gate. */
  leader(): [number, number, number] | null { const g = this.followed; return g && g.at >= 0.9 && g.age > 0 && g.spot ? [g.spot[0], 0.72, g.spot[1]] : null }
  /** Evening: everyone walks back out through the gate. Returns how long that takes, in seconds. */
  close(): number {
    let last = 0
    const calm = reducedMotion()
    for (const [i, g] of this.guests.entries()) {
      const end = g.route.length - 1
      g.at = calm ? 0 : Math.min(g.at, end + SETTLE); g.back = true; g.speed = Math.max(g.speed * 1.3, end / 1.8); g.delay = calm ? 0 : noise(i - (i % 3), 60) * 0.3
      last = Math.max(last, g.delay + g.at / g.speed)
    }
    this.busHere = false
    return last
  }
  /** Plazas sell balloons as well, and grown-ups like them too. */
  private dressed(l: Look, chance: number, sold: boolean): Look { return { ...l, balloon: !sold ? 0 : l.balloon || (chance < 0.12 ? 0xe9584f : 0) } }
  /** The day is over at once: nobody is left in the zoo. */
  skip() { this.guests = []; this.busHere = false }
  /** Holds everyone at the fence still while a picture is taken. */
  hush = false

  tick(dt: number, now: number) {
    const calm = reducedMotion()
    for (const h of this.herds.values()) h.count = 0
    if (this.soon.length) { for (const s of this.soon) s.at -= dt * 1000; const due = this.soon.filter((s) => s.at <= 0); this.soon = this.soon.filter((s) => s.at > 0); for (const s of due) s.f() }
    if (!calm) this.playtime(dt)
    this.drawBalls(dt, calm)
    for (const [id, o] of this.actors) {
      const how = MOVES[o.species] ?? 'walk', mood = this.d?.byId[o.ex]?.face ?? 'none'
      const toy = o.play > 0 ? this.z?.exhibits.find((e) => e.id === o.ex)?.toy : undefined
      if (o.play > 0) {
        o.play = toy === 'slide' || toy === 'falls' ? Math.max(0, o.play - dt / TURN[toy]) : 0
        if (toy === 'falls' && o.play > 0.18 && o.play < 0.8 && Math.random() < dt * 14) this.splash(o.x, 0.3 * o.size, o.z, 1, 0.8)
        if (!o.play) {
          // Back on the ground, and pleased with themselves.
          const t = this.props.get(o.ex)?.toward ?? o.tile
          if (toy) { o.tile = t; o.x = o.tx = o.fx = xOf(t) + 0.5; o.z = o.tz = o.fz = yOf(t) + 0.5; o.hop = 1; o.wait = 0.8; if (Math.random() < 0.5) this.emote('heart', o); if (this.z!.ground[t] === 3) this.splash(o.x, 0, o.z, 6) }
        }
      } else if (o.hop < 1) {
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
      if (o.species === 'dolphin' && o.hop >= 1 && o.dur > 0.9 && !calm) { o.dur = 0; this.splash(o.x, -0.05, o.z, 5, 0.7) }
      const at = o.play > 0 && toy ? this.playing(o, now) : null
      if (at) { o.x = at.x; o.z = at.z; o.face = at.face; y = at.y; pitch = at.pitch }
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
    // A great herd's statue is one more of its kind, in stone.
    for (const p of this.props.values()) for (const { species, tile } of p.statues) {
      const herd = this.herd(species), m = this.dummy
      if (herd.count >= HERD_MAX) continue
      m.position.set(xOf(tile) + 0.5, PLINTH + (this.z!.ground[tile] === 3 ? -0.12 : 0), yOf(tile) + 0.5); m.rotation.set(0, -0.35, 0); m.scale.setScalar(1.3); m.updateMatrix()
      ;(herd.geometry.attributes.golden as THREE.InstancedBufferAttribute).setX(herd.count, -1); herd.setMatrixAt(herd.count++, m.matrix)
    }
    for (const h of this.herds.values()) { h.visible = h.count > 0; h.instanceMatrix.needsUpdate = h.geometry.attributes.golden.needsUpdate = true }
    this.drawSigns(dt)
    this.drawGuests(dt, now, calm)
  }
  /** Balls bounce where they land, float on water and wait for the next kick. */
  private drawBalls(dt: number, calm: boolean) {
    const m = this.dummy
    let n = 0
    for (const [ex, b] of this.balls) {
      if (b.k < 1) {
        b.k = calm ? 1 : Math.min(1, b.k + dt / b.dur)
        const q = b.k, x = b.fx + (b.tx - b.fx) * q, z = b.fz + (b.tz - b.fz) * q
        b.roll += (Math.hypot(x - b.x, z - b.z) / 0.19) * 0.7 + dt * 2; b.x = x; b.z = z
      } else if (!calm && (b.rest -= dt) <= 0) {
        // Anyone who runs into it kicks it on.
        const by = this.inHome(ex).find(([, o]) => !o.play && o.nap <= 0 && Math.hypot(o.x - b.x, o.z - b.z) < 0.5)?.[1]
        if (by) { this.kick(ex, b, by); by.leap = Math.max(by.leap, 0.6) }
      }
      // One high arc, and one small bounce at the end.
      const q = b.k, arc = q < 0.72 ? Math.sin((q / 0.72) * Math.PI) * b.high : Math.sin(((q - 0.72) / 0.28) * Math.PI) * b.high * 0.22, wet = this.z!.ground[Math.floor(b.z) * GW + Math.floor(b.x)] === 3
      m.position.set(b.x, (wet ? -0.02 : 0.2) + arc, b.z); m.rotation.set(b.roll, b.turn, 0.4); m.scale.setScalar(1.05); m.updateMatrix()
      if (n < 80) this.ballMesh.setMatrixAt(n++, m.matrix)
    }
    this.ballMesh.count = n; this.ballMesh.visible = n > 0; this.ballMesh.instanceMatrix.needsUpdate = true
  }
  /** Hearts, Zs and sparkles drift up and shrink away. */
  private drawSigns(dt: number) {
    for (const s of Object.values(this.signs)) s.count = 0
    const m = this.dummy
    for (const e of this.emotes) {
      e.age += dt / 1.6
      const s = this.signs[e.kind], k = Math.min(1, e.age * 6) * Math.min(1, (1 - e.age) * 3)
      const t = e.age * 1.6
      if (e.v) m.position.set(e.x + e.v[0] * t, Math.max(-0.15, e.y + e.v[1] * t - 2.6 * t * t), e.z + e.v[2] * t); else m.position.set(e.x, e.y + e.age * 0.55, e.z)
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
      if (this.hush) { /* Everyone looks this way. */ } else if (g.delay > 0) g.delay -= dt
      else if (g.back) g.at -= dt * g.speed
      else g.at = Math.min(g.at + dt * g.speed, last + SETTLE)
      // People appear on the square a moment before they set off, and slip away there in the evening.
      if (g.back && g.at <= 0) g.age = Math.min(1, g.age) - dt * 5
      else if (g.delay < 0.3) g.age += dt * 6
      if (g.age <= 0) continue
      const at = Math.max(0, Math.min(g.at, last)), i = Math.min(last - 1, Math.floor(at)), f = at - i, a = g.route[i], b = g.route[i + 1]
      const there = at >= last && !(g.back && g.delay <= 0), side = 0.4 + Math.min(1, Math.max(0, g.at - last) / SETTLE) * 0.6, loose = Math.max(0, 1 - at / 1.2)
      const x = xOf(a) + 0.5 + (xOf(b) - xOf(a)) * f + g.ox * side * (1 - loose) + g.sx * loose, z = yOf(a) + 0.5 + (yOf(b) - yOf(a)) * f + g.oz * side * (1 - loose) + g.sz * loose
      g.spot = [x, z]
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

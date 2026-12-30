/** Draws the land, paths and fences from the zoo state. */
import * as THREE from 'three'
import { BIOMES } from '../data/biomes.ts'
import type { BiomeId } from '../data/species.ts'
import type { Time } from '../data/times.ts'
import { HABITATS } from '../data/habitats.ts'
import { familiesOf, hasNest, isSpecial, kindsOf, knows, suits, wayOf, type Derived } from '../sim/derive.ts'
import { CELLS, GATE, GW, N4, PLOT, SLOTS, xOf, yOf } from '../sim/grid.ts'
import type { Exhibit, Terrain, Zoo } from '../sim/types.ts'
import { reducedMotion } from './stage.ts'
import { MOVES } from './animals.ts'
import { DOORWAY, POSTER, beachGeometry, denGeometry, domeGeometry, doorGeometry, easelGeometry, eggGeometry, fallsGeometry, gateGeometry, glowGeometry, iceGeometry, lanternGeometry, lookoutGeometry, nestGeometry, plazaGeometry, plinthGeometry, postGeometry, railGeometry, reedsGeometry, stoneColor, stoneOf, ribGeometry, rockGeometry, slideGeometry, treeGeometry, tuftGeometry, underGeometry, vaultGeometry } from './scenery.ts'

export const FACE_COLOR = { green: 0x7ddc4a, yellow: 0xffcb2e, red: 0xf0614a, none: 0xfff3d2 } as const

const TOPS: Record<number, [number, number]> = { 0: [0x7fae4e, 0x77a647], 1: [0xeccb77, 0xe6c36c], 2: [0xf1f5f4, 0xe6eeef], 3: [0x3fa3c9, 0x3b9cc3], 4: [0x6a9b43, 0x64943e], 5: [0xa9a48e, 0xa29d87] }
const GRASS: Partial<Record<BiomeId, [number, number]>> = { rainforest: [0x5f9c4a, 0x589444], savanna: [0xaeb552, 0xa7ae4b], bamboo: [0x86b066, 0x7ea95e], wetlands: [0x7a9c50, 0x739549], outback: [0xa3a95a, 0x9ca253], arctic: [0xa9c08a, 0xa2b983] }
/** The same ground once it has turned into its special form. Rock keeps its color. */
const RICH: Partial<Record<Terrain, [number, number]>> = { 0: [0x5c9147, 0x568a42], 1: [0xf2dca8, 0xedd69f], 2: [0xc3e6f2, 0xbae0ee], 3: [0x2b7fae, 0x2878a6], 4: [0x4d8235, 0x487c31] }
/** Paths are one smooth surface without seams, in a color that is never mistaken for sand. Those that do not reach the gate are still bare dirt. */
const PAVE = { edge: 0x9a8f8a, top: 0xd3cac4, plaza: 0xe5dfda, dirt: 0x7d6248, trail: 0x96785a, wood: 0x8a5a34, plank: [0xad7644, 0xb67f4c] }
const SAND: Partial<Record<BiomeId, [number, number]>> = { outback: [0xe59a4c, 0xde9144] }

/** Paved square outside the gate, where guests come and go. */
export const FORECOURT = { x: xOf(GATE) + 0.5, z: yOf(GATE) + 1.92, d: 1.8 }
const GATE_Z = yOf(GATE) + 1.2
/** The poster stands to the right of the gate, turned a little toward whoever walks up. */
const EASEL: [number, number, number, number, number] = [xOf(GATE) + 0.5 + 1.62, 0, yOf(GATE) + 1.92 + 0.1, 0xffffff, 0.35]
/** How far the square reaches to either side of the gate. It grows when the bus needs a stop on lantern nights. */
export const forecourtSides = (z: Zoo) => [z.research.includes('lanterns') ? 3.6 : 2.1, 2.3]

const m = new THREE.Matrix4(), q = new THREE.Quaternion(), v = new THREE.Vector3(), s = new THREE.Vector3(), c = new THREE.Color()
const UP = new THREE.Vector3(0, 1, 0)
/** How far neighboring pieces of path overlap, so that nothing dark shines through between them. */
const HAIR = 0.012
const LANDS = Object.keys(BIOMES) as (keyof typeof BIOMES)[]
/** Little things that grow in the grass: how often there is a flower, and in which colors. */
const FLOWERS: Record<Time, [often: number, colors: number[]]> = { spring: [0.6, [0xef8fae, 0xf5f0e2, 0xf9cbd9, 0xf6d653]], summer: [0.3, [0xf6d653, 0xf5f0e2, 0xef8fae]], autumn: [0.4, [0xe08a35, 0xc9552c, 0xf0b545]], winter: [0.35, [0xeef5f6, 0xd6e8ee]] }
/** What drifts through the air: how much of it, and in which colors. In summer the air is clear. */
const DRIFT: Record<Time, [many: number, colors: number[]]> = { spring: [26, [0xf9cbd9, 0xf5b3c8, 0xfff3f0]], summer: [0, []], autumn: [26, [0xe08a35, 0xd8622c, 0xf0b545]], winter: [80, [0xffffff, 0xeef7fb]] }
/** How far inside its own land a fence stands. */
const INSET = 0.075
/** How long one tile takes to turn into its special form. */
const GROW = 480
/** Stable pseudo-random value per tile. */
export const noise = (i: number, k = 0) => { const n = Math.sin(i * 127.1 + k * 311.7) * 43758.5453; return n - Math.floor(n) }

/** Colors of paper lanterns: gold, orange, pink and a little green. */
const PAPER = [0xffc14a, 0xff8f3f, 0xff7f9a, 0xffc14a, 0xb6dc6a]
/** Where the nest stands in a home: on soft ground if there is some. */
export function nestTile(z: Zoo, e: Exhibit): number {
  const free = e.tiles.filter((t) => !z.over[t]), rank = (t: number) => (z.ground[t] < 3 ? (isSpecial(z, t) ? 1 : 0) : z.ground[t] === 3 ? 2 : 3)
  return (free.length ? free : e.tiles).reduce((a, b) => (rank(b) < rank(a) ? b : a))
}

/** Everything that stands in a home, and where. A slide and a waterfall point at the tile they lead to, and statues are named by what they show. */
export interface Props { nest: number; toy: number; toward: number; statues: { species: string; tile: number }[]; taken: Set<number> }
export function propsOf(z: Zoo, e: Exhibit, d: Derived): Props {
  const taken = new Set<number>(), out: Props = { nest: -1, toy: -1, toward: -1, statues: [], taken }, i = d.byId[e.id]
  if (!i?.families.length) return out
  const put = (t: number) => { taken.add(t); return t }, best = (list: number[], cost: (t: number) => number) => list.reduce((a, b) => (cost(b) < cost(a) ? b : a))
  const free = () => { const left = e.tiles.filter((t) => !z.over[t] && !taken.has(t)); return left.length ? left : e.tiles }
  // Plain soft ground first, so that nothing the animals love is covered up.
  const plain = (t: number) => (z.ground[t] < 3 ? (isSpecial(z, t) ? 1 : 0) : z.ground[t] === 3 ? 2 : 3)
  if (hasNest(z, e.id)) out.nest = put(nestTile(z, e))
  // Statues stand up front, where guests see them.
  for (const [k, f] of familiesOf(e).entries()) if (i.families[k].great) out.statues.push({ species: f.species, tile: put(best(free(), (t) => plain(t) * 50 - xOf(t) - yOf(t))) })
  if (e.toy) {
    const cx = e.tiles.reduce((n, t) => n + xOf(t), 0) / e.tiles.length, cy = e.tiles.reduce((n, t) => n + yOf(t), 0) / e.tiles.length, open = new Set(free())
    // It leads down to where whoever lives here can stand, and faces the camera if it can.
    const wet = kindsOf(e).some((id) => MOVES[id] === 'swim'), lands = (t: number) => [t + 1, t + GW, t - 1, t - GW].filter((n) => open.has(n) && N4[t].includes(n)).sort((a, b) => landing(a) - landing(b))
    const landing = (n: number) => (wet ? (z.ground[n] === 3 ? 0 : 6) : z.ground[n] > 3 ? 6 : z.ground[n] === 3 ? 1 : 0)
    const cost = (t: number) => { const to = lands(t)[0]; return (e.toy === 'falls' ? (z.ground[t] === 3 ? 0 : 0.5 + plain(t)) : plain(t)) * 3 + (to === undefined ? 40 : landing(to) * 3 + (to > t ? 0 : 2)) + Math.hypot(xOf(t) - cx, yOf(t) - cy) }
    out.toy = put(best([...open], cost)); out.toward = lands(out.toy)[0] ?? out.toy + 1
  }
  return out
}

class Pool {
  mesh: THREE.InstancedMesh
  n = 0
  constructor(parent: THREE.Object3D, geo: THREE.BufferGeometry, mat: THREE.Material, max: number, shadow: { cast?: boolean; receive?: boolean } = {}) {
    this.mesh = new THREE.InstancedMesh(geo, mat, max)
    this.mesh.frustumCulled = false
    this.mesh.castShadow = !!shadow.cast; this.mesh.receiveShadow = !!shadow.receive
    this.mesh.setColorAt(0, c.set(0xffffff))
    parent.add(this.mesh)
  }
  start() { this.n = 0 }
  add(x: number, y: number, z: number, color = 0xffffff, turn = 0, sx = 1, sy = sx, sz = sx) {
    if (this.n >= this.mesh.instanceMatrix.count) return
    this.mesh.setMatrixAt(this.n, m.compose(v.set(x, y, z), q.setFromAxisAngle(UP, turn), s.set(sx, sy, sz)))
    this.mesh.setColorAt(this.n++, c.set(color))
  }
  end() { this.mesh.count = this.n; this.mesh.visible = this.n > 0; this.mesh.instanceMatrix.needsUpdate = true; this.mesh.instanceColor!.needsUpdate = true }
}

/** Lit tiles. The ones to paint also get a frame, so they stand out on any ground. */
export interface Hint { tiles: Iterable<number>; color: number; frame?: boolean }

export class Board {
  group = new THREE.Group()
  private flat = new THREE.MeshLambertMaterial({ flatShading: true })
  private painted = new THREE.MeshLambertMaterial({ vertexColors: true, flatShading: true })
  private bright = new THREE.MeshBasicMaterial({ toneMapped: false })
  private glass = new THREE.MeshBasicMaterial({ transparent: true, opacity: 0.55, depthWrite: false })
  private lit = new THREE.MeshBasicMaterial({ vertexColors: true, toneMapped: false })
  /** The glass of a tunnel, and the light that lanterns throw on the ground. */
  private pane = new THREE.MeshLambertMaterial({ transparent: true, opacity: 0.3, depthWrite: false, flatShading: true, emissive: 0x5b8797, side: THREE.DoubleSide })
  private shine = new THREE.MeshBasicMaterial({ transparent: true, opacity: 0, depthWrite: false, toneMapped: false, vertexColors: true, blending: THREE.AdditiveBlending })
  private pools: Record<string, Pool> = {}
  private lantern: Pool; private glow: Pool; private sky: Pool
  /** Path tiles with a lantern beside them tonight, and where each lantern hangs. */
  lamps: { t: number; x: number; z: number }[] = []
  /** Whether tonight's lanterns are still up while guests visit, how dark it is, and when the first ones flew. */
  party = false
  dusk = 0
  private hung = false
  private flew = 0
  private dirt: Pool; private tops: Pool; private water: Pool; private path: Pool; private wood: Pool; private rail: Pool; private hint: Pool; private frame: Pool; private glint: Pool; private tuft: Pool; private ghost: Pool; private door: Pool
  /** The picture on this season's poster, beside the gate. */
  private paper: THREE.Mesh<THREE.PlaneGeometry, THREE.MeshBasicMaterial>
  /** Where water runs down in front of a waterfall, and the way it faces. */
  private pours: [number, number, number, number][] = []
  /** 0 with the gate shut, 1 with both doors wide open. */
  private ajar = 0
  gateOpen = false
  private then = 0
  private glints: number[] = []
  /** Tiles that drop in after being painted: tile -> start time. */
  private drops = new Map<number, number>()
  /** Tiles that turn into their special form one after another: tile -> start time. */
  private blooms = new Map<number, number>()
  private zoo: Zoo | null = null
  private d: Derived | null = null
  selected = 0
  private hints: Hint[] = []
  private ghostSlot = -1

  constructor(scene: THREE.Scene) {
    const cube = new THREE.BoxGeometry(1, 1, 1).translate(0, 0.5, 0)
    const g = this.group
    this.dirt = new Pool(g, cube, this.flat, 16)
    this.tops = new Pool(g, cube, this.flat, CELLS, { receive: true })
    this.water = new Pool(g, cube, this.flat, CELLS, { receive: true })
    this.path = new Pool(g, cube, this.flat, CELLS * 3, { receive: true, cast: false })
    this.wood = new Pool(g, cube, this.flat, 9000, { cast: true })
    this.rail = new Pool(g, cube, this.bright, 3000)
    this.hint = new Pool(g, cube, this.glass, CELLS)
    this.frame = new Pool(g, cube, this.bright, 240)
    this.ghost = new Pool(g, cube, this.bright, 120)
    this.glint = new Pool(g, cube, this.bright, 380)
    this.tuft = new Pool(g, tuftGeometry(), this.painted, 420)
    this.hint.mesh.renderOrder = 2
    for (const b of LANDS) {
      // No kind of land has more than one plot, and a plot can be painted from edge to edge.
      const full = PLOT * PLOT
      this.pools[`tree-${b}`] = new Pool(g, treeGeometry(b, this.time), this.painted, full, { cast: true, receive: true })
    }
    for (const k of ['plain', 'arctic'] as const) {
      const most = k === 'plain' ? CELLS : PLOT * PLOT
      this.pools[`rock-${k}`] = new Pool(g, rockGeometry(k), this.painted, most, { cast: true, receive: true })
      this.pools[`den-${k}`] = new Pool(g, denGeometry(k), this.painted, most, { cast: true, receive: true })
    }
    this.pools.pave = new Pool(g, new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2), this.flat, CELLS * 4, { receive: true })
    this.pools.reeds = new Pool(g, reedsGeometry(), this.painted, CELLS / 2, { cast: true, receive: true })
    this.pools.beach = new Pool(g, beachGeometry(), this.painted, CELLS / 2, { receive: true })
    this.pools.ice = new Pool(g, iceGeometry(), this.painted, CELLS / 2, { cast: true, receive: true })
    this.pools.under = new Pool(g, underGeometry(), this.painted, CELLS / 2, { receive: true })
    this.pools.plaza = new Pool(g, plazaGeometry(), this.painted, 60, { cast: true, receive: true })
    this.pools.lookout = new Pool(g, lookoutGeometry(), this.painted, 120, { cast: true, receive: true })
    this.pools.rail = new Pool(g, railGeometry(), this.painted, 800)
    this.pools.rib = new Pool(g, ribGeometry(), this.painted, 500, { cast: true })
    this.pools.nest = new Pool(g, nestGeometry(), this.painted, 12, { cast: true, receive: true })
    // Small and thin things go without a shadow, which halves what they cost to draw.
    this.pools.egg = new Pool(g, eggGeometry(), this.painted, 24)
    this.pools.slide = new Pool(g, slideGeometry(), this.painted, 80, { cast: true })
    this.pools.falls = new Pool(g, fallsGeometry(), this.painted, 80, { cast: true })
    this.pools.plinth = new Pool(g, plinthGeometry(), this.painted, 40, { cast: true, receive: true })
    this.pools.easel = new Pool(g, easelGeometry(), this.painted, 1, { cast: true })
    this.paper = new THREE.Mesh(new THREE.PlaneGeometry(POSTER.w, POSTER.h), new THREE.MeshBasicMaterial({ toneMapped: false }))
    this.paper.visible = false
    g.add(this.paper)
    this.pools.post = new Pool(g, postGeometry(), this.painted, 200)
    this.pools.vault = new Pool(g, vaultGeometry(), this.pane, 600)
    this.pools.dome = new Pool(g, domeGeometry(), this.pane, 160)
    this.pools.vault.mesh.renderOrder = this.pools.dome.mesh.renderOrder = 3
    this.lantern = new Pool(g, lanternGeometry(), this.lit, 200)
    this.sky = new Pool(g, lanternGeometry(), this.lit, 60)
    this.glow = new Pool(g, glowGeometry(), this.shine, 200)
    this.glow.mesh.renderOrder = 1
    this.pools.gate = new Pool(g, gateGeometry(), this.painted, 1, { cast: true })
    this.door = new Pool(g, doorGeometry(), this.painted, 2, { cast: true })
    this.swing()
    scene.add(g)
  }

  biomeAt(i: number): BiomeId {
    const slot = SLOTS.findIndex(([x, y]) => x === Math.floor(xOf(i) / PLOT) && y === Math.floor(yOf(i) / PLOT))
    return this.zoo?.plots[slot] ?? 'home'
  }

  setHints(h: Hint[]) { this.hints = h; this.drawHints() }
  /** Takes the outline of land for sale out of view, which is for the player and not part of the zoo. */
  candid(on: boolean) { this.ghost.mesh.visible = !on && this.ghost.n > 0 }
  setSelected(id: number) { if (id !== this.selected) { this.selected = id; this.drawFences() } }
  showGhostPlot(slot: number) { this.ghostSlot = slot; this.drawGhost() }
  drop(tiles: number[], now: number) { tiles.forEach((t, i) => this.drops.set(t, now + i * 25)) }
  /** Every spot for an upgrade that has just been learned changes, in a wave that rolls out from the gate. Returns how long it takes. */
  bloom(z: Zoo, id: string, now: number, only?: Set<number>): number {
    const paint = HABITATS.findIndex((h) => h.id === id)
    const spots = paint >= 0 ? z.ground.flatMap((g, t) => (g === paint && isSpecial(z, t) ? [t] : [])) : id === 'nest' ? z.exhibits.filter((e) => hasNest(z, e.id)).map((e) => nestTile(z, e))
      : id === 'props' ? z.exhibits.filter((e) => this.d?.byId[e.id]).flatMap((e) => [...propsOf(z, e, this.d!).taken])
      : id === 'plaza' ? (this.d?.plazas ?? []) : z.over.flatMap((o, t) => (o === 1 && wayOf(z, t) === id ? [t] : []))
    const near = (t: number) => !only || [t, t + 1, t + GW, t + GW + 1].some((n) => only.has(n)), all = spots.filter(near), far = (t: number) => Math.hypot(xOf(t) - xOf(GATE), yOf(t) - yOf(GATE))
    const pace = Math.min(70, 1500 / Math.max(1, ...all.map(far)))
    for (const t of all) this.blooms.set(t, now + far(t) * pace)
    return all.length ? Math.max(...all.map(far)) * pace + GROW : 0
  }

  private time: Time = 'summer'
  /** Trees change their colors with the time of the year. The ground never does, so that every kind of it stays easy to tell. */
  setTime(t: Time) {
    if (t === this.time) return
    this.time = t
    for (const b of LANDS) this.pools[`tree-${b}`].mesh.geometry = treeGeometry(b, t)
  }
  /** Where petals, leaves or snow come down. */
  private sources: number[] = []
  sync(z: Zoo, d: Derived) {
    this.zoo = z; this.d = d
    this.drawLand(performance.now())
    this.drawFences()
    this.drawHints()
    this.drawGhost()
  }

  private drawLand(now: number) {
    const z = this.zoo!, d = this.d!
    const all = [this.dirt, this.tops, this.water, this.path, this.tuft, ...Object.values(this.pools)]
    all.forEach((p) => p.start())
    this.glints = []; this.sources = []
    z.plots.forEach((b, slot) => {
      const [px, py] = SLOTS[slot]
      this.dirt.add((px + 0.5) * PLOT, -0.95, (py + 0.5) * PLOT, b === 'arctic' ? 0x8fa9b5 : b === 'outback' ? 0xa5583a : 0x9a6b41, 0, PLOT - 0.02, 0.75, PLOT - 0.02)
    })
    // The gate and the bus stop sit just outside the zoo, where they never take up land.
    const wide = 0.78, lip = (1 - wide) / 2
    const [left, right] = forecourtSides(z), mid = FORECOURT.x + (right - left) / 2
    this.dirt.add(mid, -0.95, FORECOURT.z, 0x9a6b41, 0, left + right, 0.75, FORECOURT.d)
    this.path.add(mid, -0.2, FORECOURT.z, PAVE.top, 0, left + right, 0.2, FORECOURT.d)
    // A lighter walk leads from the edge to the doors.
    this.path.add(FORECOURT.x, -0.19, FORECOURT.z, PAVE.plaza, 0, DOORWAY * 2, 0.2, FORECOURT.d)
    this.pools.gate.add(FORECOURT.x, 0, GATE_Z)
    // Paving joins up under a plaza. The stands take turns with their corners, so no two in a row look the same.
    const paved = new Set(d.plazas.flatMap((t) => [t, t + 1, t + GW, t + GW + 1]))
    /** Things that just turned up grow a little too big, then settle. */
    const spring = (t: number) => { const k = this.blooms.has(t) ? Math.min(1, Math.max(0, (now - this.blooms.get(t)!) / GROW)) : 1; return k < 1 ? k * (0.6 + Math.sin(k * Math.PI) * 0.45) + k * k * 0.4 : 1 }
    for (const t of d.plazas) { const k = spring(t); if (k > 0) this.pools.plaza.add(xOf(t) + 1, 0, yOf(t) + 1, 0xffffff, (Math.floor(noise(t, 71) * 3) - 1) * Math.PI / 2, k) }
    if (this.paper.visible) this.pools.easel.add(...EASEL)
    const nests = new Set<number>()
    this.pours = []
    for (const e of z.exhibits) {
      const props = propsOf(z, e, d)
      for (const t of props.taken) nests.add(t)
      const low = (t: number) => (z.ground[t] === 3 ? -0.12 : 0), kt = spring(props.toy)
      for (const { tile } of props.statues) { const k = spring(tile); if (k > 0) this.pools.plinth.add(xOf(tile) + 0.5, low(tile), yOf(tile) + 0.5, 0xffffff, 0, k) }
      if ((e.toy === 'slide' || e.toy === 'falls') && props.toy >= 0 && kt > 0) {
        const t = props.toy, x = xOf(t) + 0.5, zz = yOf(t) + 0.5, turn = Math.atan2(-(yOf(props.toward) - yOf(t)), xOf(props.toward) - xOf(t))
        this.pools[e.toy].add(x, low(t), zz, 0xffffff, turn, kt)
        if (e.toy === 'falls' && kt === 1) this.pours.push([x, low(t), zz, turn])
      }
      if (props.nest < 0) continue
      const t = props.nest, k = spring(t), wet = z.ground[t] === 3, y = wet ? -0.14 : isSpecial(z, t) && z.ground[t] === 2 ? 0.08 : 0
      if (k <= 0) continue
      const x = xOf(t) + 0.5, zz = yOf(t) + 0.5, eggs = d.byId[e.id].canBreed ? (z.research.includes('twins') ? 2 : 1) : 0
      this.pools.nest.add(x, y, zz, 0xffffff, noise(e.id, 40) * 6, k * 1.12)
      for (let i = 0; i < eggs; i++) this.pools.egg.add(x + (eggs > 1 ? i * 0.2 - 0.1 : 0), y + 0.1, zz + (eggs > 1 ? 0.07 - i * 0.14 : 0), z.rainbow === e.id ? 0xffc936 : 0xfff3df, i, k * 1.15)
    }
    const known = HABITATS.map((h) => knows(z, h.paint))
    for (let i = 0; i < CELLS; i++) {
      const t = z.ground[i] as Terrain
      if (t < 0) continue
      const x = xOf(i) + 0.5, y = yOf(i) + 0.5, odd = (xOf(i) + yOf(i)) % 2, b = this.biomeAt(i)
      const bloom = this.blooms.has(i) ? (now - this.blooms.get(i)!) / GROW : 1, rich = !z.over[i] && !nests.has(i) && known[t] && bloom > 0 && suits(z, i, t)
      const tone = (rich && RICH[t]) || (t === 0 || t === 4 ? GRASS[b] ?? TOPS[t] : t === 1 ? SAND[b] ?? TOPS[1] : t === 5 && (b === 'outback' || b === 'savanna') ? SAND[b] ?? TOPS[1] : t === 5 && b === 'arctic' ? TOPS[2] : TOPS[t])
      // A freshly painted tile falls into place.
      const age = this.drops.has(i) ? (now - this.drops.get(i)!) / 260 : 1
      if (age < 0) continue
      const k = Math.min(1, Math.max(0, age)), lift = (1 - k) * (1 - k) * 0.7
      const grow = k < 1 ? 0.4 + 0.6 * k : 1
      if (t === 3) {
        this.water.add(x, -0.2, y, tone[odd], 0, 1, 0.1 + lift * 0.2, 1)
        if (noise(i, 1) > 0.45 && !z.over[i]) this.glints.push(i)
      } else this.tops.add(x, -0.2 + lift, y, tone[odd], 0, 1, 0.2, 1)
      const over = z.over[i]
      if (over === 1) {
        const linked = d.linked.has(i), wet = t === 3, way = linked ? wayOf(z, i) : 'path', risen = way === 'path' ? 1 : spring(i)
        const toward = (n: number) => Math.atan2(-(yOf(n) - yOf(i)), xOf(n) - xOf(i))
        if (way === 'lookout') this.pools.lookout.add(x, 0, y, 0xffffff, toward(N4[i].find((n) => z.owner[n])!), 1, risen, 1)
        else if (way === 'boardwalk') for (const n of [i - 1, i + 1, i - GW, i + GW]) { if (Math.abs(xOf(n) - xOf(i)) <= 1 && z.over[n] !== 1) this.pools.rail.add(x, 0, y, 0xffffff, toward(n), 1, risen, 1) }
        else if (way === 'tunnel') {
          const on = N4[i].filter((n) => z.over[n] === 1), straight = on.length === 2 && Math.abs(on[0] - on[1]) !== GW + 1 && Math.abs(on[0] - on[1]) !== GW - 1
          for (const n of on) {
            const a = toward(n)
            this.pools.vault.add(x, 0.03, y, 0xd8f4fc, a, 1, risen, 1)
            // One frame stands on every edge the tunnel crosses.
            if (n > i || !z.owner[n]) this.pools.rib.add(x + Math.cos(a) * 0.5, 0.03, y - Math.sin(a) * 0.5, z.owner[n] ? 0xf7fcfd : 0xffffff, a, 1, risen, 1)
          }
          if (!straight) this.pools.dome.add(x, 0.03, y, 0xd8f4fc, 0, 1, risen, 1)
        }
        const base = !linked ? PAVE.dirt : wet ? PAVE.wood : PAVE.edge, top = !linked ? PAVE.trail : wet ? PAVE.plank[odd] : PAVE.top
        if (wet) {
          this.path.add(x, -0.12, y, base, 0, 1, 0.13, 1)
          for (const o of [-0.34, 0, 0.34]) this.path.add(x + o, 0.01, y, top, 0, 0.27, 0.035, 0.96)
        } else {
          this.path.add(x, 0, y, base, 0, 1, 0.045, 1)
          // The top runs on into every path tile beside it, and closes the corner where four of them meet. These are flat sheets that overlap by a hair: the sides of a box would show as a dotted line at every seam.
          const runs = (dx: number, dy: number) => z.over[i + dx + dy * GW] === 1 && Math.abs(xOf(i) + dx - xOf(i + dx + dy * GW)) === 0
          if (paved.has(i)) { this.pools.pave.add(x, 0.053, y, PAVE.plaza, 0, 1 + HAIR, 1, 1 + HAIR); continue }
          this.pools.pave.add(x, 0.052, y, top, 0, wide, 1, wide)
          const out = 0.5 - lip / 2
          for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) if (runs(dx, dy)) this.pools.pave.add(x + dx * out, 0.052, y + dy * out, top, 0, dx ? lip + HAIR : wide, 1, dy ? lip + HAIR : wide)
          for (const dx of [-1, 1]) for (const dy of [-1, 1]) if (runs(dx, 0) && runs(0, dy) && runs(dx, dy)) this.pools.pave.add(x + dx * out, 0.052, y + dy * out, top, 0, lip + HAIR, 1, lip + HAIR)
        }
        continue
      }
      // Whatever stands here needs the ground to itself.
      if (nests.has(i)) continue
      // The wind draws ripples in dry sand.
      if (t === 1 && !rich) for (const [k, s] of [[-1, 0.42], [1, 0.3]]) this.path.add(x + (noise(i, 11 + k) - 0.5) * 0.4, lift, y + k * 0.2 + (noise(i, 14 + k) - 0.5) * 0.16, tone[0] - 0x18170f, 0.25, s * grow, 0.014, 0.05)
      // Special ground springs up a little too big, then settles.
      if (t === 4 || this.time === 'winter') this.sources.push(i)
      const turn = noise(i, 5) * 6.28, up = grow * (bloom < 1 ? 0.35 + 0.65 * bloom + Math.sin(Math.min(1, Math.max(0, bloom)) * Math.PI) * 0.35 : 1)
      if (rich && t < 3) { this.pools[['reeds', 'beach', 'ice'][t]].add(x, lift, y, 0xffffff, t === 2 ? Math.floor(noise(i, 5) * 4) * (Math.PI / 2) : turn, up); continue }
      const jx = (noise(i, 2) - 0.5) * 0.16, jz = (noise(i, 3) - 0.5) * 0.16, size = (0.88 + noise(i, 4) * 0.24) * (rich ? up : grow)
      if (t === 4) { this.pools[`tree-${b}`].add(x + jx, lift, y + jz, 0xffffff, turn, size * (rich ? 1.3 : 1)); if (rich) this.pools.under.add(x, lift, y, 0xffffff, turn, up) }
      else if (t === 5 && rich) this.pools[`den-${stoneOf(b)}`].add(x, lift, y, stoneColor(b), (noise(i, 5) - 0.2) * 0.9, size)
      else if (t === 5) this.pools[`rock-${stoneOf(b)}`].add(x + jx * 0.5, lift, y + jz * 0.5, stoneColor(b), turn, size * 1.05)
      else if (t === 0 && noise(i, 6) > 0.72) this.tuft.add(x + (noise(i, 7) - 0.5) * 0.6, 0, y + (noise(i, 8) - 0.5) * 0.6, noise(i, 9) > 1 - FLOWERS[this.time][0] && b !== 'savanna' ? FLOWERS[this.time][1][Math.floor(noise(i, 10) * FLOWERS[this.time][1].length)] : tone[0] - 0x101808, turn)
    }
    this.hang(z.lanterns || this.party)
    all.forEach((p) => p.end())
  }
  /** Puts up lanterns along the paths for the evening, or takes them down. */
  private hang(on: boolean) {
    const z = this.zoo!, taken = new Set<number>()
    this.hung = on; this.lamps = []
    this.lantern.start(); this.glow.start()
    if (on) for (const t of [...this.d!.linked].sort((a, b) => noise(a, 50) - noise(b, 50))) {
      // Never two in a row, and never where they would stand in the way.
      if (t === GATE || taken.has(t) || wayOf(z, t) === 'tunnel' || this.lamps.length >= 160) continue
      for (const n of [t, ...N4[t]]) taken.add(n)
      const side = [t - 1, t - GW, t + GW, t + 1].find((n) => z.over[n] !== 1) ?? t - 1, dx = xOf(side) - xOf(t), dz = yOf(side) - yOf(t), x = xOf(t) + 0.5 + dx * 0.44, zz = yOf(t) + 0.5 + dz * 0.44, turn = Math.atan2(dz, -dx)
      this.pools.post.add(x, 0, zz, 0xffffff, turn)
      const at = { t, x: x + Math.cos(turn) * 0.19, z: zz - Math.sin(turn) * 0.19 }
      this.lamps.push(at)
      this.lantern.add(at.x, 0.82, at.z, PAPER[Math.floor(noise(t, 51) * PAPER.length)], noise(t, 52), 1.1)
      this.glow.add(at.x, 0.07, at.z, 0xffa53a, 0, 1.35)
    }
    this.lantern.end(); this.glow.end()
  }

  /**
   * A wooden fence along the inside of a home, with a top rail in the color of the face. Homes that touch each have their own.
   * `bold` makes it bigger, for the home that is open and for an outline that is still being drawn.
   */
  private fence(tiles: Set<number>, color: number, bold: boolean) {
    const wood = this.wood
    const over = this.zoo?.over ?? [], has = (x: number, y: number) => x >= 0 && x < GW && tiles.has(y * GW + x), posts = new Map<string, [number, number]>()
    const high = bold ? 0.4 : 0.33, thick = (bold ? 0.15 : 0.11) + (this.far ? 0.06 : 0), stout = bold ? 0.13 : 0.1
    const post = (x: number, z: number) => posts.set(`${x.toFixed(2)},${z.toFixed(2)}`, [x, z])
    for (const t of tiles) for (const [nx, ny] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const x = xOf(t), y = yOf(t), n = t + nx + ny * GW
      // A fence opens where a tunnel goes through.
      if (has(x + nx, y + ny) || (over[t] === 1 && over[n] === 1)) continue
      // Each end stops short at a corner that points out, and runs on into one that points in, so that rails always meet at a post.
      const [ax, ay] = [Math.abs(ny), Math.abs(nx)], reach = (s: number) => 0.5 + (!has(x + ax * s, y + ay * s) ? -INSET : has(x + ax * s + nx, y + ay * s + ny) ? INSET : 0)
      const a = reach(-1), b = reach(1), cx = x + 0.5 + nx * (0.5 - INSET), cz = y + 0.5 + ny * (0.5 - INSET), mid = (b - a) / 2, long = a + b
      post(cx - ax * a, cz - ay * a); post(cx + ax * b, cz + ay * b)
      // The sides of the top rail take light and shade, and its top is as bright as the tag.
      wood.add(cx + ax * mid, high - 0.1, cz + ay * mid, color, 0, ax ? long : thick, 0.1, ay ? long : thick)
      this.rail.add(cx + ax * mid, high, cz + ay * mid, color, 0, ax ? long : thick, 0.012, ay ? long : thick)
      wood.add(cx + ax * mid, high - 0.23, cz + ay * mid, 0x9a6b41, 0, ax ? long : 0.045, 0.055, ay ? long : 0.045)
    }
    // Posts reach down into water.
    for (const [x, z] of posts.values()) { wood.add(x, -0.22, z, 0x8a5a34, 0, stout, high + 0.26, stout); wood.add(x, high + 0.04, z, 0xf6e2b4, 0, stout + 0.03, 0.035, stout + 0.03) }
  }
  /** From far away, the rails are drawn thicker so that they stay easy to see. */
  private far = false
  distance(zoom: number) { const far = zoom < 26; if (far !== this.far) { this.far = far; this.drawFences() } }
  /** The outline of a home that is being drawn, which stands in for its fence. */
  private plan: { tiles: Set<number>; color: number } | null = null
  private drawFences() {
    if (!this.zoo) return
    this.wood.start(); this.rail.start()
    for (const e of this.zoo.exhibits) {
      const on = e.id === this.selected
      if (!on || !this.plan) this.fence(new Set(e.tiles), FACE_COLOR[this.d!.byId[e.id]?.face ?? 'none'], on)
    }
    if (this.plan) this.fence(this.plan.tiles, this.plan.color, true)
    this.wood.end(); this.rail.end()
  }
  private drawHints() {
    this.hint.start(); this.frame.start()
    for (const h of this.hints) for (const t of h.tiles) {
      const x = xOf(t) + 0.5, y = yOf(t) + 0.5
      this.hint.add(x, 0.045, y, h.color, 0, 0.9, 0.02, 0.9)
      if (h.frame) for (const s of [-0.42, 0.42]) { this.frame.add(x + s, 0.05, y, 0xffffff, 0, 0.08, 0.05, 0.92); this.frame.add(x, 0.05, y + s, 0xffffff, 0, 0.92, 0.05, 0.08) }
    }
    this.hint.end(); this.frame.end()
  }
  /** Outline of a tile set that is still being drawn, or nothing. */
  outline(tiles: Set<number> | null, color = 0) { if (!tiles && !this.plan) return; this.plan = tiles?.size ? { tiles, color } : null; this.drawFences() }
  private drawGhost() {
    this.ghost.start()
    const at = this.ghostSlot
    if (at >= 0 && at < SLOTS.length) {
      const [px, py] = SLOTS[at]
      for (let i = 0; i < PLOT * 2; i++) {
        const o = i * 0.5 + 0.25
        for (const k of [0, 1]) {
          this.ghost.add(px * PLOT + o, -0.2, (py + k) * PLOT, 0x7f9a80, 0, 0.28, 0.05, 0.07)
          this.ghost.add((px + k) * PLOT, -0.2, py * PLOT + o, 0x7f9a80, 0, 0.07, 0.05, 0.28)
        }
      }
    }
    this.ghost.end()
  }

  /** As the evening gets dark, the lanterns light the paths, and more of them drift up into the sky. */
  private fly(now: number) {
    this.shine.opacity = this.hung ? this.dusk * 0.6 : 0
    this.sky.start()
    if (!this.hung || !this.party || !this.dusk || reducedMotion()) this.flew = 0
    else {
      this.flew ||= now
      const n = Math.min(44, Math.max(14, this.lamps.length * 1.6))
      for (let i = 0; i < n; i++) {
        const age = (now - this.flew) / 1000 - noise(i, 60) * 2.6, k = age / (3.6 + noise(i, 61) * 1.6), from = this.lamps[i % this.lamps.length]
        if (age < 0 || k > 1 || !from) continue
        const sway = Math.sin(now / 700 + i) * 0.18
        this.sky.add(from.x + (noise(i, 62) - 0.5) * 1.6 + sway, 0.9 + k * (5 + noise(i, 63) * 3), from.z + (noise(i, 64) - 0.5) * 1.6 - sway, PAPER[i % PAPER.length], i + k * 2, Math.min(1, age * 3) * Math.min(1, (1 - k) * 4) * 1.7)
      }
    }
    this.sky.end()
  }
  /** Draws the doors as far open as they are. */
  private swing() {
    const a = this.ajar * this.ajar * (3 - 2 * this.ajar) * 1.85
    this.door.start()
    this.door.add(FORECOURT.x - DOORWAY, 0, GATE_Z, 0xffffff, -a); this.door.add(FORECOURT.x + DOORWAY, 0, GATE_Z, 0xffffff, Math.PI + a)
    this.door.end()
  }
  tick(now: number) {
    const dt = Math.min(0.06, (now - this.then) / 1000), to = this.gateOpen ? 1 : 0
    this.then = now
    if (this.ajar !== to) { this.ajar = reducedMotion() ? to : to ? Math.min(1, this.ajar + dt * 2.4) : Math.max(0, this.ajar - dt * 2); this.swing() }
    // Framed tiles breathe, so the eye finds them.
    this.glass.opacity = this.frame.n && !reducedMotion() ? 0.55 + Math.sin(now / 260) * 0.2 : 0.55
    if ((this.drops.size || this.blooms.size) && this.zoo) {
      this.drawLand(now)
      for (const [t, at] of this.blooms) if (now - at > GROW) this.blooms.delete(t)
      for (const [t, at] of this.drops) if (now - at > 300) this.drops.delete(t)
    }
    if (this.zoo && this.hung !== (this.zoo.lanterns || this.party)) this.drawLand(now)
    this.fly(now)
    this.glint.start()
    for (const i of this.glints) {
      const p = (now / 2600 + noise(i, 11)) % 1, w = Math.sin(p * Math.PI)
      if (w < 0.25) continue
      this.glint.add(xOf(i) + 0.3 + noise(i, 12) * 0.4 + p * 0.12, -0.098, yOf(i) + 0.25 + noise(i, 13) * 0.5, 0xa9dcea, Math.PI / 4, 0.26 * w, 0.004, 0.035)
    }
    // Bright streaks run down every waterfall.
    if (!reducedMotion()) for (const [k, [x, y, z, turn]] of this.pours.entries()) for (let i = 0; i < 5; i++) {
      const p = (now / 620 + noise(k * 7 + i, 14)) % 1, side = (noise(k * 7 + i, 15) - 0.5) * 0.24
      this.glint.add(x + Math.cos(turn) * 0.13 + Math.sin(turn) * side, y + 0.72 - p * p * 0.62, z - Math.sin(turn) * 0.13 + Math.cos(turn) * side, 0xffffff, turn, 0.02, 0.1 + p * 0.06, 0.03)
    }
    // Petals, leaves and snow drift down, each time from somewhere else.
    const [many, colors] = DRIFT[this.time]
    if (this.sources.length && !reducedMotion()) for (let i = 0; i < many; i++) {
      const life = 5200 + noise(i, 81) * 2600, at = now / life + noise(i, 82), k = at % 1, turn = Math.floor(at), t = this.sources[Math.floor(noise(i * 53 + turn, 83) * this.sources.length)], snow = this.time === 'winter', high = snow ? 2.6 : 0.8
      const sway = Math.sin(k * 9 + i) * 0.16 + k * (snow ? 0.4 : 0.9), size = Math.min(1, k * 8, (1 - k) * 8) * (snow ? 0.05 : 0.075)
      this.glint.add(xOf(t) + noise(i + turn, 84) + sway, 0.06 + high * (1 - k), yOf(t) + noise(i + turn, 85) - sway * 0.4, colors[i % colors.length], k * 7 + i, size, snow ? size : 0.012, snow ? size : size * 0.65)
    }
    this.glint.end()
  }
  /** Hangs a picture beside the gate, or takes it down. */
  setPoster(picture: HTMLCanvasElement | null) {
    const m = this.paper.material
    m.map?.dispose(); m.map = null
    if (picture) { m.map = new THREE.CanvasTexture(picture); m.map.colorSpace = THREE.SRGBColorSpace; m.map.anisotropy = 4 }
    m.needsUpdate = true
    this.paper.visible = !!picture
    this.paper.position.set(EASEL[0] + Math.sin(EASEL[4]) * 0.04, POSTER.y + POSTER.h / 2, EASEL[2] + Math.cos(EASEL[4]) * 0.04); this.paper.rotation.y = EASEL[4]
    if (this.zoo) this.drawLand(performance.now())
  }
}

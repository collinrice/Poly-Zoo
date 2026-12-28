/** Draws the land, paths and fences from the zoo state. */
import * as THREE from 'three'
import { BIOMES } from '../data/biomes.ts'
import type { BiomeId } from '../data/species.ts'
import type { Derived } from '../sim/derive.ts'
import { CELLS, GATE, GW, N4, PLOT, SLOTS, xOf, yOf } from '../sim/grid.ts'
import type { Zoo } from '../sim/types.ts'
import { reducedMotion } from './stage.ts'
import { DOORWAY, cartGeometry, doorGeometry, gateGeometry, rockGeometry, treeGeometry, tuftGeometry } from './scenery.ts'

export const FACE_COLOR = { green: 0x7ddc4a, yellow: 0xffcb2e, none: 0xfff3d2 } as const

const TOPS: Record<number, [number, number]> = { 0: [0x7fae4e, 0x77a647], 1: [0xe3c583, 0xdcbc77], 2: [0xf1f5f4, 0xe6eeef], 3: [0x3fa3c9, 0x3b9cc3], 4: [0x6a9b43, 0x64943e], 5: [0xa9a48e, 0xa29d87] }
const GRASS: Partial<Record<BiomeId, [number, number]>> = { rainforest: [0x5f9c4a, 0x589444], savanna: [0xaeb552, 0xa7ae4b], bamboo: [0x86b066, 0x7ea95e], wetlands: [0x7a9c50, 0x739549], outback: [0xa3a95a, 0x9ca253], arctic: [0xa9c08a, 0xa2b983] }
const SAND: Partial<Record<BiomeId, [number, number]>> = { outback: [0xd98a55, 0xd2824d] }

/** Paved square outside the gate, where guests come and go. */
export const FORECOURT = { x: xOf(GATE) + 0.5, z: yOf(GATE) + 1.92, d: 1.8 }
const GATE_Z = yOf(GATE) + 1.2
/** How far the square reaches to either side of the gate. It grows when the bus needs a stop. */
export const forecourtSides = (z: Zoo) => [z.research.includes('bus') ? 3.6 : 2.1, 2.3]

const m = new THREE.Matrix4(), q = new THREE.Quaternion(), v = new THREE.Vector3(), s = new THREE.Vector3(), c = new THREE.Color()
const UP = new THREE.Vector3(0, 1, 0)
/** Stable pseudo-random value per tile. */
export const noise = (i: number, k = 0) => { const n = Math.sin(i * 127.1 + k * 311.7) * 43758.5453; return n - Math.floor(n) }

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

export class Board {
  group = new THREE.Group()
  private flat = new THREE.MeshLambertMaterial({ flatShading: true })
  private painted = new THREE.MeshLambertMaterial({ vertexColors: true, flatShading: true })
  private bright = new THREE.MeshBasicMaterial({ toneMapped: false })
  private glass = new THREE.MeshBasicMaterial({ transparent: true, opacity: 0.55, depthWrite: false })
  private pools: Record<string, Pool> = {}
  private dirt: Pool; private tops: Pool; private water: Pool; private path: Pool; private dash: Pool; private hint: Pool; private glint: Pool; private tuft: Pool; private ghost: Pool; private door: Pool
  /** 0 with the gate shut, 1 with both doors wide open. */
  private ajar = 0
  gateOpen = false
  private then = 0
  private glints: number[] = []
  /** Tiles that drop in after being painted: tile -> start time. */
  private drops = new Map<number, number>()
  private zoo: Zoo | null = null
  private d: Derived | null = null
  selected = 0
  private hints: { tiles: Iterable<number>; color: number }[] = []
  private ghostSlot = -1

  constructor(scene: THREE.Scene) {
    const cube = new THREE.BoxGeometry(1, 1, 1).translate(0, 0.5, 0)
    const g = this.group
    this.dirt = new Pool(g, cube, this.flat, 16)
    this.tops = new Pool(g, cube, this.flat, CELLS, { receive: true })
    this.water = new Pool(g, cube, this.flat, CELLS, { receive: true })
    this.path = new Pool(g, cube, this.flat, CELLS * 2, { receive: true, cast: false })
    this.dash = new Pool(g, cube, this.bright, 3000)
    this.hint = new Pool(g, cube, this.glass, CELLS)
    this.ghost = new Pool(g, cube, this.bright, 120)
    this.glint = new Pool(g, cube, this.bright, 260)
    this.tuft = new Pool(g, tuftGeometry(), this.painted, 420)
    this.hint.mesh.renderOrder = 2
    for (const b of Object.keys(BIOMES) as BiomeId[]) {
      this.pools[`tree-${b}`] = new Pool(g, treeGeometry(b), this.painted, 200, { cast: true, receive: true })
      this.pools[`rock-${b}`] = new Pool(g, rockGeometry(b), this.painted, 120, { cast: true, receive: true })
    }
    this.pools.cart = new Pool(g, cartGeometry(), this.painted, 1, { cast: true, receive: true })
    this.pools.gate = new Pool(g, gateGeometry(), this.painted, 1, { cast: true })
    this.door = new Pool(g, doorGeometry(), this.painted, 2, { cast: true })
    this.swing()
    scene.add(g)
  }

  biomeAt(i: number): BiomeId {
    const slot = SLOTS.findIndex(([x, y]) => x === Math.floor(xOf(i) / PLOT) && y === Math.floor(yOf(i) / PLOT))
    return this.zoo?.plots[slot] ?? 'home'
  }

  setHints(h: { tiles: Iterable<number>; color: number }[]) { this.hints = h; this.drawHints() }
  setSelected(id: number) { if (id !== this.selected) { this.selected = id; this.drawFences() } }
  showGhostPlot(slot: number) { this.ghostSlot = slot; this.drawGhost() }
  drop(tiles: number[], now: number) { tiles.forEach((t, i) => this.drops.set(t, now + i * 25)) }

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
    this.glints = []
    z.plots.forEach((b, slot) => {
      const [px, py] = SLOTS[slot]
      this.dirt.add((px + 0.5) * PLOT, -0.95, (py + 0.5) * PLOT, b === 'arctic' ? 0x8fa9b5 : b === 'outback' ? 0xa5583a : 0x9a6b41, 0, PLOT - 0.02, 0.75, PLOT - 0.02)
    })
    // The gate, the snack cart and the bus stop sit just outside the zoo, where they never take up land.
    const wide = z.research.includes('wide') ? 0.94 : 0.78, lip = (1 - wide) / 2
    const [left, right] = forecourtSides(z), mid = FORECOURT.x + (right - left) / 2
    this.dirt.add(mid, -0.95, FORECOURT.z, 0x9a6b41, 0, left + right, 0.75, FORECOURT.d)
    this.path.add(mid, -0.2, FORECOURT.z, 0xd9bd8c, 0, left + right, 0.2, FORECOURT.d)
    // A lighter walk leads from the edge to the doors.
    this.path.add(FORECOURT.x, -0.19, FORECOURT.z, 0xecd09a, 0, DOORWAY * 2, 0.2, FORECOURT.d)
    this.pools.gate.add(FORECOURT.x, 0, GATE_Z)
    if (z.research.includes('snacks')) this.pools.cart.add(FORECOURT.x + 1.62, 0, FORECOURT.z + 0.25, 0xffffff, 0.25, 1.1)
    for (let i = 0; i < CELLS; i++) {
      const t = z.ground[i]
      if (t < 0) continue
      const x = xOf(i) + 0.5, y = yOf(i) + 0.5, odd = (xOf(i) + yOf(i)) % 2, b = this.biomeAt(i)
      const tone = t === 0 || t === 4 ? GRASS[b] ?? TOPS[t] : t === 1 ? SAND[b] ?? TOPS[1] : t === 5 && (b === 'outback' || b === 'savanna') ? SAND[b] ?? TOPS[1] : t === 5 && b === 'arctic' ? TOPS[2] : TOPS[t]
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
        const linked = d.linked.has(i), wet = t === 3
        const base = !linked ? 0x9a958a : wet ? 0x8a5a34 : 0xc79a5e, top = !linked ? (odd ? 0xb9b4a8 : 0xb1aca0) : wet ? (odd ? 0xb67f4c : 0xad7644) : odd ? 0xecd09a : 0xe6c88f
        if (wet) {
          this.path.add(x, -0.12, y, base, 0, 1, 0.13, 1)
          for (const o of [-0.34, 0, 0.34]) this.path.add(x + o, 0.01, y, top, 0, 0.27, 0.035, 0.96)
        } else {
          this.path.add(x, 0, y, base, 0, 1, 0.03, 1)
          // The pale middle joins up with neighboring path tiles.
          this.path.add(x, 0.025, y, top, 0, wide, 0.03, wide)
          for (const n of N4[i]) if (z.over[n] === 1) {
            const dx = xOf(n) - xOf(i), dy = yOf(n) - yOf(i)
            this.path.add(x + dx * (0.5 - lip / 2), 0.025, y + dy * (0.5 - lip / 2), top, 0, dx ? lip : wide, 0.03, dy ? lip : wide)
          }
        }
        continue
      }
      const jx = (noise(i, 2) - 0.5) * 0.16, jz = (noise(i, 3) - 0.5) * 0.16, size = (0.88 + noise(i, 4) * 0.24) * grow
      if (t === 4) this.pools[`tree-${b}`].add(x + jx, lift, y + jz, 0xffffff, noise(i, 5) * 6.28, size)
      else if (t === 5) this.pools[`rock-${b}`].add(x + jx * 0.5, lift, y + jz * 0.5, 0xffffff, noise(i, 5) * 6.28, size * 1.05)
      else if (t === 0 && noise(i, 6) > 0.72) this.tuft.add(x + (noise(i, 7) - 0.5) * 0.6, 0, y + (noise(i, 8) - 0.5) * 0.6, noise(i, 9) > 0.7 && b !== 'savanna' ? [0xf6d653, 0xf5f0e2, 0xef8fae][Math.floor(noise(i, 10) * 3)] : tone[0] - 0x101808, noise(i, 5) * 6.28)
    }
    all.forEach((p) => p.end())
  }

  private edges(tiles: Set<number>, f: (x: number, z: number, alongX: boolean) => void) {
    for (const t of tiles) {
      const x = xOf(t), y = yOf(t)
      if (!tiles.has(t - 1) || x === 0) f(x, y + 0.5, false)
      if (!tiles.has(t + 1) || x === GW - 1) f(x + 1, y + 0.5, false)
      if (!tiles.has(t - GW)) f(x + 0.5, y, true)
      if (!tiles.has(t + GW)) f(x + 0.5, y + 1, true)
    }
  }
  private dashes(p: Pool, tiles: Set<number>, color: number, h: number, w: number, y = 0.02) {
    this.edges(tiles, (x, z, along) => {
      for (const o of [-0.25, 0.25]) p.add(x + (along ? o : 0), y, z + (along ? 0 : o), color, 0, along ? 0.3 : w, h, along ? w : 0.3)
    })
  }
  private drawFences() {
    if (!this.zoo) return
    this.dash.start()
    for (const e of this.zoo.exhibits) {
      const on = e.id === this.selected
      this.dashes(this.dash, new Set(e.tiles), FACE_COLOR[this.d!.byId[e.id]?.face ?? 'none'], on ? 0.2 : 0.15, on ? 0.12 : 0.085)
    }
    this.dash.end()
  }
  private drawHints() {
    this.hint.start()
    for (const h of this.hints) for (const t of h.tiles) this.hint.add(xOf(t) + 0.5, 0.045, yOf(t) + 0.5, h.color, 0, 0.9, 0.02, 0.9)
    this.hint.end()
  }
  /** Outline of a tile set that is still being drawn. */
  outline(tiles: Set<number>, color: number) {
    this.drawFences()
    if (!tiles.size) return
    this.dash.n = this.dash.mesh.count
    this.dashes(this.dash, tiles, color, 0.2, 0.12)
    this.dash.end()
  }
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
    if (this.drops.size && this.zoo) {
      this.drawLand(now)
      for (const [t, at] of this.drops) if (now - at > 300) this.drops.delete(t)
    }
    this.glint.start()
    for (const i of this.glints) {
      const p = (now / 2600 + noise(i, 11)) % 1, w = Math.sin(p * Math.PI)
      if (w < 0.25) continue
      this.glint.add(xOf(i) + 0.3 + noise(i, 12) * 0.4 + p * 0.12, -0.098, yOf(i) + 0.25 + noise(i, 13) * 0.5, 0xa9dcea, Math.PI / 4, 0.26 * w, 0.004, 0.035)
    }
    this.glint.end()
  }
}

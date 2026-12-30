/** Renderer, camera and frame loop. */
import * as THREE from 'three'

const ELEV = 0.66
const DIR = new THREE.Vector3(Math.SQRT1_2 * Math.cos(ELEV), Math.sin(ELEV), Math.SQRT1_2 * Math.cos(ELEV))
const SIN = Math.sin(ELEV), COS = Math.cos(ELEV)

export const reducedMotion = () => matchMedia('(prefers-reduced-motion: reduce)').matches

export class Stage {
  renderer: THREE.WebGLRenderer
  scene = new THREE.Scene()
  camera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0.1, 200)
  sun = new THREE.DirectionalLight(0xfff0d2, 2.0)
  sky = new THREE.HemisphereLight(0xfff8e8, 0xa9946f, 1.75)
  /** Ground point in the middle of the open part of the screen. */
  x = 42; z = 30
  /** Pixels per tile edge. */
  zoom = 40
  minZoom = 14; maxZoom = 130
  w = 1; h = 1
  /** Space covered by the top bar and dock. */
  top = 0; bottom = 0
  /** Follows `bottom` smoothly, so the board glides when the coach comes and goes. */
  eased = 0
  bounds = { x0: 0, x1: 48, z0: 0, z1: 36 }
  private goal: { x: number; z: number; zoom: number; t: number; dur: number; from: [number, number, number] } | null = null
  private vx = 0; private vz = 0
  private last = 0; private busyUntil = 0
  /** True while something hides the whole board. */
  covered = false
  frame: (dt: number, now: number) => void = () => {}
  /** Moves the camera each frame until someone else does. */
  drive: ((dt: number) => void) | null = null
  moved: () => void = () => {}

  constructor(canvas: HTMLCanvasElement) {
    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'low-power' })
    this.renderer.setClearColor(0x2f4636)
    this.renderer.shadowMap.enabled = true
    this.renderer.shadowMap.type = THREE.PCFShadowMap
    this.sun.castShadow = true
    this.sun.shadow.mapSize.set(2048, 2048)
    this.sun.shadow.bias = -0.0012
    this.sun.shadow.normalBias = 0.02
    this.scene.add(this.sun, this.sun.target, this.sky)
    new ResizeObserver(() => this.resize()).observe(canvas)
    document.addEventListener('visibilitychange', () => { if (!document.hidden) { this.last = 0; this.wake() } })
    this.resize()
    requestAnimationFrame(this.loop)
  }

  resize() {
    // Measure the canvas itself: an installed iPhone app can report the wrong window height at launch.
    const box = this.renderer.domElement.getBoundingClientRect()
    this.w = box.width || innerWidth; this.h = box.height || innerHeight
    this.renderer.setPixelRatio(Math.min(devicePixelRatio, 2))
    this.renderer.setSize(this.w, this.h, false)
    this.wake()
  }
  /** Keep drawing at full rate for a moment. */
  wake(ms = 600) { this.busyUntil = Math.max(this.busyUntil, performance.now() + ms) }

  get midX() { return this.w / 2 }
  get midY() { return this.top + (this.h - this.top - this.eased) / 2 }

  private place() {
    const c = this.camera, u = this.zoom
    c.left = -this.midX / u; c.right = (this.w - this.midX) / u
    c.top = this.midY / u; c.bottom = -(this.h - this.midY) / u
    c.position.set(this.x + DIR.x * 60, DIR.y * 60, this.z + DIR.z * 60)
    c.lookAt(this.x, 0, this.z)
    c.updateProjectionMatrix(); c.updateMatrixWorld()
    // The shadow box follows the view and snaps to whole tiles so edges stay still.
    const r = Math.min(32, Math.max(7, (Math.max(this.w, this.h) / u) * 0.62)), s = this.sun.shadow.camera
    const sx = Math.round(this.x), sz = Math.round(this.z)
    this.sun.target.position.set(sx, 0, sz)
    this.sun.position.set(sx - 9, 22, sz + 13)
    if (Math.abs(s.right - r) > 0.5) { s.left = s.bottom = -r; s.right = s.top = r; s.near = 1; s.far = 80; s.updateProjectionMatrix() }
  }

  /** Screen point to ground point. */
  ground(px: number, py: number): [number, number] {
    const a = (px - this.midX) / this.zoom, b = (py - this.midY) / this.zoom / SIN
    return [this.x + (a + b) * Math.SQRT1_2, this.z + (b - a) * Math.SQRT1_2]
  }
  tile(px: number, py: number): [number, number] {
    const [x, z] = this.ground(px, py)
    return [Math.floor(x), Math.floor(z)]
  }
  /** World point to screen point. */
  screen(x: number, y: number, z: number): [number, number] {
    const dx = x - this.x, dz = z - this.z
    return [this.midX + (dx - dz) * Math.SQRT1_2 * this.zoom, this.midY + ((dx + dz) * Math.SQRT1_2 * SIN - y * COS) * this.zoom]
  }

  /** The ground point to look at so that a point in the air lands in the middle of the view. */
  under(x: number, y: number, z: number): [number, number] { const k = (y * COS) / SIN / Math.SQRT2; return [x - k, z - k] }
  private clamp() {
    const b = this.bounds
    this.x = Math.min(b.x1, Math.max(b.x0, this.x)); this.z = Math.min(b.z1, Math.max(b.z0, this.z))
    this.zoom = Math.min(this.maxZoom, Math.max(this.minZoom, this.zoom))
  }
  panPixels(dx: number, dy: number) {
    this.goal = this.drive = null
    const a = -dx / this.zoom, b = -dy / this.zoom / SIN
    this.x += (a + b) * Math.SQRT1_2; this.z += (b - a) * Math.SQRT1_2
    this.clamp(); this.wake()
  }
  fling(vx: number, vy: number) { if (!reducedMotion()) { this.vx = vx; this.vz = vy } }
  stop() { this.vx = this.vz = 0; this.goal = this.drive = null }
  zoomAt(px: number, py: number, factor: number) {
    this.goal = this.drive = null
    const [gx, gz] = this.ground(px, py)
    this.zoom = Math.min(this.maxZoom, Math.max(this.minZoom, this.zoom * factor))
    const [nx, nz] = this.ground(px, py)
    this.x += gx - nx; this.z += gz - nz
    this.clamp(); this.wake()
  }
  go(x: number, z: number, zoom = this.zoom, dur = 420) {
    this.vx = this.vz = 0; this.drive = null
    if (reducedMotion()) dur = 1
    this.goal = { x, z, zoom: Math.min(this.maxZoom, Math.max(this.minZoom, zoom)), t: 0, dur, from: [this.x, this.z, this.zoom] }
    this.wake(dur + 200)
  }
  /** Fly so that a set of ground points fills the open area. */
  fit(points: [number, number][], pad = 40, max = 74, lift = 1) {
    let l = 1e9, r = -1e9, t = 1e9, b = -1e9
    for (const [x, z] of points) {
      const a = (x - z) * Math.SQRT1_2, c = (x + z) * Math.SQRT1_2 * SIN
      l = Math.min(l, a); r = Math.max(r, a); t = Math.min(t, c); b = Math.max(b, c)
    }
    t -= lift
    const zoom = Math.min(max, (this.w - pad) / (r - l), (this.h - this.top - this.bottom - pad) / (b - t))
    const a = (l + r) / 2, c = (t + b) / 2 / SIN
    return { x: (a + c) * Math.SQRT1_2, z: (c - a) * Math.SQRT1_2, zoom }
  }

  /** Takes a square picture of what is around a point, `tiles` wide. The board itself never flickers: both views are drawn within one frame. */
  snap(x: number, y: number, z: number, tiles: number, out = 560): string {
    const r = this.renderer, c = this.camera, el = r.domElement, side = Math.min(el.width, el.height), pr = r.getPixelRatio(), half = tiles / 2, picture = document.createElement('canvas')
    this.place()
    c.left = c.bottom = -half; c.right = c.top = half
    c.position.set(x + DIR.x * 60, y + DIR.y * 60, z + DIR.z * 60); c.lookAt(x, y, z)
    c.updateProjectionMatrix(); c.updateMatrixWorld()
    r.setViewport(0, 0, side / pr, side / pr)
    r.render(this.scene, c)
    picture.width = picture.height = out
    picture.getContext('2d')!.drawImage(el, 0, el.height - side, side, side, 0, 0, out, out)
    r.setViewport(0, 0, this.w, this.h)
    this.place(); r.render(this.scene, c)
    return picture.toDataURL('image/jpeg', 0.84)
  }

  private loop = (now: number) => {
    requestAnimationFrame(this.loop)
    if (document.hidden || this.covered) { this.last = 0; return }
    const busy = now < this.busyUntil
    // Idle scenes breathe at a lower rate to save battery.
    if (!busy && now - this.last < 32) return
    const dt = Math.min(0.06, this.last ? (now - this.last) / 1000 : 0.016)
    this.last = now
    if (this.eased !== this.bottom) {
      this.eased += (this.bottom - this.eased) * (reducedMotion() ? 1 : Math.min(1, dt * 12))
      if (Math.abs(this.bottom - this.eased) < 0.5) this.eased = this.bottom
      this.wake(100)
    }
    if (this.drive) { this.drive(dt); this.wake(100) }
    else if (this.goal) {
      const g = this.goal
      g.t += dt * 1000
      const k = Math.min(1, g.t / g.dur), e = 1 - Math.pow(1 - k, 3)
      this.x = g.from[0] + (g.x - g.from[0]) * e; this.z = g.from[1] + (g.z - g.from[1]) * e; this.zoom = g.from[2] + (g.zoom - g.from[2]) * e
      if (k >= 1) this.goal = null
    } else if (Math.abs(this.vx) + Math.abs(this.vz) > 8) {
      const vx = this.vx, vz = this.vz
      this.panPixels(vx * dt, vz * dt)
      const f = Math.pow(0.02, dt); this.vx = vx * f; this.vz = vz * f
    }
    this.frame(dt, now)
    this.place()
    this.moved()
    this.renderer.render(this.scene, this.camera)
  }
}

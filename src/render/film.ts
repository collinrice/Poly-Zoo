/** The camera work of a day: close on the gate as it opens, along with one family to a home worth seeing, and back out over the zoo for the evening. */
import type { Stage } from './stage.ts'

/** What to look at: a ground point and how close, in pixels per tile. */
export interface View { x: number; z: number; zoom: number }
/** Where the family that is followed will be in a moment, how fast they go and how many steps they have left. */
export interface Lead { x: number; z: number; speed: number; left: number }
type Scene = 'gate' | 'walk' | 'home' | 'zoo'

/** Seconds that the camera takes to catch up in each scene. */
const EASE: Record<Scene, number> = { gate: 0.3, walk: 0.42, home: 0.5, zoo: 0.62 }
/** Steps before the end of the walk at which the camera turns to the home itself. */
const NEAR = 5

/** Pixels per tile that the camera never rises above on the way. */
const LOW = 32

export class Film {
  scene: Scene = 'gate'
  private speed = [0, 0, 0]
  private age = 0
  private stage: Stage
  private views: { gate: View; home: View; zoo: View }
  /** Looks up where the family is, a little ahead of time. Null before they set off. */
  private lead: (ahead: number) => Lead | null

  constructor(stage: Stage, views: Film['views'], lead: Film['lead']) { this.stage = stage; this.views = views; this.lead = lead }

  play(scene: Scene) { this.scene = scene; this.age = 0; this.speed = [0, 0, 0]; this.stage.drive = this.step }
  get playing() { return this.stage.drive === this.step }
  /** Close to the ground, where tags would be in the way. */
  get close() { return this.playing && this.scene !== 'zoo' }
  /** On to the next scene, unless the player has taken the camera. */
  cut(scene: Scene) { if (this.playing) { this.scene = scene; this.age = 0 } }

  private aim(): View {
    const { gate, home, zoo } = this.views
    if (this.scene === 'gate' || this.scene === 'walk') {
      const l = this.lead(EASE.walk)
      if (!l) return gate
      this.scene = 'walk'
      // Long walks are quick ones, so the camera rises to take them in.
      const high = Math.max(LOW, Math.min(58, 340 / l.speed)), k = Math.max(0, Math.min(1, 1 - l.left / NEAR)), e = k * k * (3 - 2 * k)
      if (l.left <= 0) { this.scene = 'home'; this.age = 0 }
      return { x: l.x + (home.x - l.x) * e, z: l.z + (home.z - l.z) * e, zoom: high + (home.zoom - high) * e }
    }
    // Never quite still: it goes on moving in, very slowly.
    return this.scene === 'home' ? { ...home, zoom: home.zoom * (1 + Math.min(0.1, this.age * 0.025)) } : zoo
  }
  private step = (dt: number) => {
    const s = this.stage, v = this.aim(), t = EASE[this.scene]
    this.age += dt
    // A spring without any bounce keeps the pace smooth from one scene to the next.
    const glide = (i: number, from: number, to: number) => {
      const w = 2 / t, q = w * dt, f = 1 / (1 + q + 0.48 * q * q + 0.235 * q * q * q), d = from - to, m = (this.speed[i] + w * d) * dt
      this.speed[i] = (this.speed[i] - w * m) * f
      return to + (d + m) * f
    }
    s.x = glide(0, s.x, v.x); s.z = glide(1, s.z, v.z); s.zoom = Math.exp(glide(2, Math.log(s.zoom), Math.log(v.zoom)))
  }
}

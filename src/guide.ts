/** The coach: walks a new player from the first tap to running a zoo, then pops in with one-time tips. */
import type { Game } from './game.ts'
import { BAL } from './data/balance.ts'
import { profile, save } from './save/store.ts'
import { TERRAIN_NAMES, type Exhibit, type Terrain, type Zoo } from './sim/types.ts'
import { babyPoints, canLearn, fenceProblem, priceOf, researchCost, researchOpen, suitors, toyCost } from './sim/reduce.ts'
import { kindsOf } from './sim/derive.ts'
import type { SiteKind } from './sim/plan.ts'
import { GW } from './sim/grid.ts'
import { boxOf } from './sim/plan.ts'
import { advise } from './ui/advice.ts'

/** What the coach shows right now. */
export interface Cue {
  text: string
  /** Selector of the button to press: in the dock, or anywhere if it starts with #. */
  tap?: string
  /** Tiles to slide over or tap. */
  tiles?: number[]
  /** Outline gesture to demonstrate. */
  drag?: 'move' | 'stretch'
  /** Label of the coach's own button, for steps that only explain. */
  next?: string
}
interface Step { cue: (g: Game) => Cue; done: (g: Game) => boolean }

const act = (a: string) => `[data-act="${a}"]`
const first = (g: Game): Exhibit | undefined => g.z.exhibits[0]
const second = (g: Game): Exhibit | undefined => g.z.exhibits[1]
const at = (g: Game, e?: Exhibit) => !!e && g.mode === 'exhibit' && g.ex === e.id
const center = (e: Exhibit) => { const b = boxOf(e.tiles), x = (b.x0 + b.x1) / 2, y = (b.y0 + b.y1) / 2; return e.tiles.reduce((a, t) => (Math.hypot((t % GW) - x, Math.floor(t / GW) - y) < Math.hypot((a % GW) - x, Math.floor(a / GW) - y) ? t : a)) }
/** A grass tile at the back that zebras can do without. */
const spare = (g: Game, e: Exhibit) => { const grass = e.tiles.filter((t) => !g.z.ground[t]).sort((a, b) => (a % GW) + Math.floor(a / GW) - (b % GW) - Math.floor(b / GW)); return [grass[0] ?? e.tiles[0]] }
/** Gets back to one exhibit from wherever the player is. */
const goTo = (g: Game, e: Exhibit): Cue => (g.mode === 'fence' && g.reshaping && g.ex === e.id ? placing(g, 12, 'That fits a family! Tap Save.') : g.mode === 'idle' || g.mode === 'exhibit' ? { text: 'Tap your exhibit to open it.', tiles: [center(e)] } : { text: 'Tap Done to go back.', tap: act('cancel') })
const earn = (g: Game, coins: number): Cue => (g.mode === 'idle' ? { text: `You need ${coins} coins for this. Open the gates to earn more.`, tap: act('open') } : { text: `You need ${coins} coins for this. Tap Done, then earn some more.`, tap: act('cancel') })

/** Both first families need 12 tiles. */
const small = (e: Exhibit): Cue | null => (e.tiles.length < 12 ? { text: 'This home is too small for a family. Tap Edit to make it bigger.', tap: act('reshape') } : null)
function placing(g: Game, need: number, ready: string): Cue {
  const why = fenceProblem(g.z, [...g.outline], g.reshaping ? g.ex : null)
  if (g.pen !== 'move') return { text: 'Tap Move for now. Draw and Trim are for later.', tap: act('pen:move') }
  if (g.outline.size < need) return { text: `Make it at least ${need} tiles. Pull the gold grip down.`, drag: 'stretch' }
  if (why) return { text: 'Red tiles are taken. Drag the outline to open land.', drag: 'move' }
  return { text: ready, tap: act('confirmFence') }
}
/** Opens the drawer, then picks from it. */
const pick = (g: Game, t: Terrain, intro: string): Cue => (g.land ? { text: `Pick ${TERRAIN_NAMES[t]}.`, tap: `#side ${act(`paint:${t}`)}` } : { text: intro, tap: `#side ${act('land')}` })
/** Next thing to do until an exhibit is happy. */
function fix(g: Game, e: Exhibit, intro: string): Cue {
  const i = g.d.byId[e.id], a = advise(e, i, g.z)
  if (!at(g, e)) return goTo(g, e)
  if (a.fix !== 'paint') return { text: i.face === 'green' ? 'They are happy!' : 'They are comfy!', tap: act('cancel') }
  const t = a.paint!
  if (g.paint !== t) return pick(g, t, intro)
  const tiles = g.wanted(t)
  if (!g.z.coins) return earn(g, tiles.length)
  return { text: tiles.length > 1 ? 'Now slide over the glowing tiles.' : 'Now tap the glowing tile.', tiles }
}
function lead(g: Game, e: Exhibit, intro: string): Cue {
  if (g.mode === 'path') { const tiles = g.lane(); return !g.z.coins ? earn(g, tiles.length) : { text: tiles.length > 1 ? 'Slide your thumb along the glowing tiles.' : 'Tap the glowing tile.', tiles } }
  if (g.mode === 'erase') return { text: 'Tap Path to draw again.', tap: act('mode:path') }
  if (at(g, e)) return { text: intro, tap: act('watch') }
  return g.mode === 'idle' ? { text: intro, tap: act('mode:path') } : goTo(g, e)
}
const green = (g: Game, e?: Exhibit) => !!e && g.d.byId[e.id]?.face === 'green'
/** Nothing they need is missing. What they love may have to wait for Research. */
const comfy = (g: Game, e?: Exhibit) => green(g, e) || (!!e && g.d.byId[e.id]?.face === 'yellow')
const inReeds = (g: Game) => second(g)?.species === 'flamingo'
const seen = (g: Game, e?: Exhibit) => !!e && (g.d.byId[e.id]?.spots ?? 0) >= 2
const home = (g: Game, cue: Cue): Cue => (g.mode === 'idle' ? cue : g.mode === 'fence' ? { text: 'Tap Cancel to go back.', tap: act('cancel') } : { text: 'Tap Done when you are finished here.', tap: act('cancel') })
const say = (text: string, next: string): Step => ({ cue: () => ({ text, next }), done: () => false })

export const STEPS: Step[] = [
  { cue: (g) => ({ text: `Welcome to ${g.z.name}! I'm Pip. Let's build a home for your first animals.`, next: "Let's go" }), done: () => false },
  { cue: (g) => (g.mode === 'fence' ? (g.pen !== 'move' ? placing(g, 12, '') : { text: 'This is your exhibit. Drag it to move it around.', drag: 'move' }) : { text: 'Tap New exhibit.', tap: act('mode:fence') }), done: (g) => g.guide.has('move') || g.guide.has('stretch') || !!first(g) },
  { cue: (g) => (g.mode === 'fence' ? (g.pen !== 'move' ? placing(g, 12, '') : { text: 'Now pull the gold grip down to give them more room.', drag: 'stretch' }) : { text: 'Tap New exhibit.', tap: act('mode:fence') }), done: (g) => g.guide.has('stretch') || !!first(g) },
  { cue: (g) => (g.mode === 'fence' ? placing(g, 12, 'Plenty of room! Tap Build it.') : { text: 'Tap New exhibit.', tap: act('mode:fence') }), done: (g) => !!first(g) },
  { cue: (g) => (!at(g, first(g)) ? goTo(g, first(g)!) : small(first(g)!) ?? { text: 'Who should live here? Zebras love open grass.', tap: act('adopt:zebra') }), done: (g) => !!first(g)?.animals.length },
  { cue: (g) => {
    const e = first(g)!
    if (!green(g, e)) return fix(g, e, 'A red face means something is missing. Tap Landscape to add it.')
    // Already happy, so landscaping is taught as decorating.
    if (!at(g, e)) return goTo(g, e)
    if (g.paint !== 4) return pick(g, 4, 'They have what they need! You can still add to their home. Tap Landscape.')
    return { text: 'Now tap the glowing tile to plant it.', tiles: spare(g, e) }
  }, done: (g) => green(g, first(g)) && (g.guide.has('paint') || !g.z.coins) },
  { cue: (g) => { const i = g.d.byId[first(g)?.id ?? 0], n = i?.guests ?? 0; return { text: n ? `A green face means they are happy! The tag says ${n} ${n === 1 ? 'guest' : 'guests'} a day.${n < i.draw ? ' More path lets more in.' : ''}` : 'A green face means they are happy! But the tag says 0 guests, because no path leads to them yet.', next: 'Next' } }, done: () => false },
  { cue: (g) => lead(g, first(g)!, 'Guests walk in at the gate. They need a path to stand on beside the fence. Tap Path.'), done: (g) => seen(g, first(g)) },
  { cue: (g) => home(g, { text: 'See the number on the tag? That many guests will come today. Tap Open gates!', tap: act('open') }), done: (g) => g.z.day > 1 || g.z.season > 1 },
  say('That was your first day! Every guest paid 1 coin. Build a little, then open the gates again.', 'Next'),
  { cue: (g) => {
    const cost = 12 + priceOf(g.z, 'flamingo', null) * 3
    if (g.mode === 'fence') return placing(g, 12, 'Drag it if you like, then tap Build it.')
    if (g.z.coins < cost) return earn(g, cost)
    return home(g, { text: "Time for a second exhibit. Flamingos love water. Tap New exhibit.", tap: act('mode:fence') })
  }, done: (g) => !!second(g) },
  { cue: (g) => {
    if (!at(g, second(g))) return goTo(g, second(g)!)
    const more = small(second(g)!)
    if (more) return more
    const cost = priceOf(g.z, 'flamingo', null) * 3
    return cost > g.z.coins ? earn(g, cost) : { text: 'Pick the flamingos. They come as a flock of three.', tap: act('adopt:flamingo') }
  }, done: (g) => !!second(g)?.animals.length },
  { cue: (g) => (comfy(g, second(g)) ? lead(g, second(g)!, 'They have what they need! Now give them a path too.') : fix(g, second(g)!, 'See what they need? Tap Landscape to lay it.')), done: (g) => comfy(g, second(g)) && seen(g, second(g)) },
  { cue: (g) => home(g, { text: 'The bar on top fills up with stars. Tap it to see how to earn them.', tap: '#hud .meter' }), done: (g) => g.sheet === 'stars' },
  say('You have until day 15. Then you pick new land, with new animals. Tap the bar whenever you wonder.', 'Next'),
  { cue: (g) => home(g, { text: 'Open the gates again. Research opens on day 3.', tap: act('open') }), done: (g) => researchOpen(g.z) },
  { cue: (g) => (g.mode === 'idle' && g.z.coins < researchCost(g.z, 'reeds') ? earn(g, researchCost(g.z, 'reeds')) : home(g, { text: inReeds(g) && !green(g, second(g)) ? 'Yellow means comfy, not happy. Flamingos would love reeds! Research is open now, so learn them there.' : 'Research is open! It teaches you habitats that animals love. Learn reeds first.', tap: act('sheet:research') })), done: (g) => g.z.research.length > 0 && !g.sheet },
  { cue: (g) => fix(g, second(g)!, 'Reeds grow where grass is beside water. Tap Landscape to add more.'), done: (g) => !inReeds(g) || !g.z.research.includes('reeds') || green(g, second(g)) },
  say('Green means happy! All their guests come, babies can arrive, and you earn a point every day.', 'Next'),
  say('Big goal: dolphins! They need 18 tiles by the lagoon, and they love deep water.', 'Got it'),
  say("You're all set. If animals need help, a note pops up right here. Have fun!", 'Play'),
]
const LAST = STEPS.length

/** One-time tips after the walkthrough. */
const TIPS: { id: string; when: (g: Game) => boolean; text: (g: Game) => string }[] = [
  { id: 'trait', when: (g) => g.z.exhibits.some((e) => e.animals.length), text: () => 'Every animal has a personality. Open an exhibit, then tap one to say hello.' },
  { id: 'love', when: (g) => g.z.exhibits.some((e) => e.species && canLearn(g.z, advise(e, g.d.byId[e.id], g.z).learn ?? '')), text: () => 'A yellow face means they are comfy, but miss a habitat they love. Tap them to see which, then learn it in Research.' },
  { id: 'baby', when: (g) => g.d.list.some((i) => i.babies), text: (g) => `A baby! That is ${babyPoints(g.z)} points toward your stars. Tap its exhibit, then Family, to see its name.` },
  { id: 'land', when: (g) => g.z.plots.length > 1, text: () => 'New land! A free road leads there from your paths. Drag to look around, or pinch to zoom.' },
  { id: 'poster', when: (g) => !!g.z.poster, text: () => 'Your poster hangs by the gate. Whatever it shows earns double points all season. The star bar says what that is.' },
  { id: 'why', when: (g) => g.z.day > 4 && g.d.list.some((i) => i.guests < i.best), text: () => 'Wondering about a number? Tap an exhibit, then its guests, to see what draws them.' },
  { id: 'shape', when: (g) => g.z.exhibits.length > 2, text: () => 'Exhibits can be any shape. Tap one, then Edit fence, to move it or draw it bigger.' },
  { id: 'landscape', when: (g) => g.z.day > 3 && !g.sheet, text: () => 'Landscape works anywhere in your zoo, not just inside a fence. Try a pond or a few trees by a path.' },
  { id: 'share', when: (g) => g.z.research.includes('share') && !g.z.exhibits.some((e) => e.friend) && g.d.list.some((i) => i.face === 'green' && suitors(g.z, g.z.exhibits.find((e) => e.id === i.id)!).length), text: () => 'Happy families can share their home now. Tap one, then Friends, to see who would like to move in.' },
  { id: 'friends', when: (g) => g.z.exhibits.some((e) => e.friend), text: () => `Friends share the ground and the space. Once both are happy, ${BAL.bond} more guests come to see them together.` },
  { id: 'toys', when: (g) => g.z.research.includes('toys') && !g.z.exhibits.some((e) => e.toy) && g.d.list.some((i) => i.face === 'green' && toyCost(g.z, g.z.exhibits.find((e) => e.id === i.id)!, 'ball') <= g.z.coins), text: () => 'Toys turn coins into stars. Tap a happy home, then Family, to pick one.' },
  { id: 'great', when: (g) => g.z.research.includes('great') && !g.d.list.some((i) => i.families.some((f) => f.great)), text: () => 'Dreaming of a great herd? Tap a big family, then Family, to see how close they are.' },
  { id: 'full', when: (g) => g.d.list.some((i) => i.full), text: () => 'The kids are grown, and that home is full. Give it more tiles with Edit fence, or send someone to a partner zoo from Family.' },
  { id: 'again', when: (g) => new Set(g.z.exhibits.flatMap(kindsOf)).size < g.z.exhibits.reduce((n, e) => n + kindsOf(e).length, 0) && g.z.exhibits.every((e) => e.species), text: () => 'A second exhibit of the same animal costs more to fill. New kinds are the better deal.' },
]

export class Guide {
  private g: Game
  /** Gestures tried since the walkthrough began. */
  private tried = new Set<string>()
  constructor(g: Game) { this.g = g }

  /** Starts the walkthrough with a new zoo, unless it was already finished. */
  begin(z: Zoo) { this.tried.clear(); profile.guide = profile.guideDone ? null : { seed: z.seed, step: 0 } }
  get on() { return !!profile.guide && profile.guide.seed === this.g.z.seed }
  get step() { return this.on ? profile.guide!.step : LAST }
  /** Tiles the coach wants touched, so the board can light them up. */
  glow(): number[] { return this.on && !this.g.running ? this.cue()?.tiles ?? [] : [] }
  has(gesture: string) { return this.tried.has(gesture) }
  did(gesture: string) { if (this.on) this.tried.add(gesture) }

  /** Moves past everything already done, and back if a first exhibit was removed. */
  tick() {
    if (!this.on || this.g.running) return
    const p = profile.guide!, was = p.step
    if (p.step > 3 && p.step < 9 && !first(this.g)?.animals.length) p.step = first(this.g) ? 4 : 1
    if (p.step > 10 && p.step < 13 && !second(this.g)?.animals.length) p.step = second(this.g) ? 11 : 10
    while (p.step < LAST && STEPS[p.step].done(this.g)) p.step++
    if (p.step >= LAST) this.finish()
    else if (p.step !== was) save()
  }
  private tip() {
    const g = this.g
    if (this.on || g.mode !== 'idle' || g.paint !== null || g.z.phase !== 'build' && g.z.phase !== 'sandbox') return undefined
    return TIPS.find((t) => !profile.tips.includes(t.id) && t.when(g))
  }
  cue(): Cue | null {
    const g = this.g
    if (g.running || g.sheet || !profile.zoos[profile.active]) return null
    if (this.on) return STEPS[profile.guide!.step].cue(g)
    const t = this.tip()
    return t ? { text: t.text(g), next: 'Got it' } : null
  }
  /** The coach's own button. */
  next() {
    if (this.on) { profile.guide!.step++; this.tick(); save() } else { const t = this.tip(); if (t) { profile.tips.push(t.id); save() } }
  }
  finish() { profile.guide = null; profile.guideDone = true; save() }

  /** Tools appear as they are taught, so the first minutes stay simple. */
  allows(tool: 'fence' | 'land' | 'path' | 'open' | 'research' | 'album'): boolean {
    const s = this.step
    if (tool === 'fence') return s !== 0 && (s < 4 || s >= 10)
    if (tool === 'land') return s >= 5
    if (tool === 'path') return s >= 7
    if (tool === 'open') return s >= 8
    return s >= 16
  }
  /** Where the next outline should land while teaching. */
  site(): SiteKind | null { return this.step >= 1 && this.step <= 3 ? 'meadow' : this.step === 10 ? 'lagoon' : null }
}

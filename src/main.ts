import '@fontsource-variable/fredoka/wght.css'
import './style.css'
import { Game, type Mode, type Pen, type SheetId } from './game.ts'
import { makeThumbs } from './render/thumbs.ts'
import { load, parseBackup, profile, restore, save, saved, type Profile } from './save/store.ts'
import { loadPictures, pictures, picturesSaved, readPictures, setPictures, type Picture } from './save/photos.ts'
import { PHOTO_BY_ID } from './data/photos.ts'
import type { ToyId } from './data/toys.ts'
import type { Terrain } from './sim/types.ts'
import { GW } from './sim/grid.ts'
import { reduce, researchOpen } from './sim/reduce.ts'
import { BAL } from './data/balance.ts'
import { coach, dock, hud, side } from './ui/dock.ts'
import { fillScreen, holdStill } from './ui/screen.ts'
import { FIXED, isInstalled, sheet, ui, type AlbumTab } from './ui/sheets.ts'
import { TreeMap, nextUp } from './ui/tree.ts'

const $ = (id: string) => document.getElementById(id)!
const els = { hud: $('hud'), dock: $('dock'), side: $('side'), sheet: $('sheet'), shade: $('shade'), tree: $('tree'), toast: $('toast'), coach: $('coach'), file: $('file') as HTMLInputElement }

fillScreen()
holdStill()
await Promise.all([load(), loadPictures()])
makeThumbs()
const g = new Game($('board') as HTMLCanvasElement, $('layer'))

/* ---------- drawing the interface ---------- */
const tree = new TreeMap(els.tree)
/** When the open panel appeared, so a tap meant for what was there before cannot choose something in it. */
let shownAt = 0
const last = { hud: '', dock: '', side: '', main: '', sheet: '', coach: '', id: '' as string | null, guests: 0, zoo: -1 }
function render() {
  g.guide.tick()
  const h = hud(g), d = dock(g), s = sheet(g), c = coach(g)
  if (h !== last.hud) {
    els.hud.innerHTML = last.hud = h
    // More guests a day than a moment ago: the number hops, so the reason is easy to spot.
    if (g.d.guests > last.guests && last.zoo === g.z.seed) els.hud.querySelector('.visitors')?.classList.add('up')
    last.guests = g.d.guests; last.zoo = g.z.seed
  }
  if (d !== last.dock) {
    const scroll = els.dock.querySelector('.cards')?.scrollLeft ?? 0
    // The bottom row stays put unless it changes itself. A busy day counts guests many times a second, and a tap on Skip must not land on a button that is just being replaced.
    const cut = d.indexOf('<div class="main'), main = d.slice(cut), body = els.dock.querySelector('.body')
    if (body && main === last.main) body.outerHTML = d.slice(0, cut)
    else els.dock.innerHTML = d
    last.dock = d; last.main = main
    const cards = els.dock.querySelector('.cards')
    if (cards) cards.scrollLeft = scroll
  }
  const l = side(g)
  if (l.html !== last.side) els.side.innerHTML = last.side = l.html
  els.side.classList.toggle('show', l.show); els.side.classList.toggle('out', l.show && g.land)
  if (c !== last.coach) els.coach.innerHTML = last.coach = c
  if (s && s !== last.sheet) {
    const scroll = last.id === g.sheet ? els.sheet.querySelector('.scroll')?.scrollTop ?? 0 : 0
    els.sheet.innerHTML = last.sheet = s
    const list = els.sheet.querySelector('.scroll')
    if (list) list.scrollTop = scroll
  }
  if (!g.sheet) last.sheet = ''
  const map = g.sheet === 'research'
  if (map) {
    if (last.id !== 'research') { ui.node = ui.want || nextUp(g.z); ui.want = tree.fresh = '' }
    tree.render(g, ui.node)
    if (last.id !== 'research') { tree.open(g.z, ui.node); tree.render(g, ui.node) }
  }
  if (g.sheet !== last.id) shownAt = performance.now()
  last.id = g.sheet
  els.tree.classList.toggle('show', map)
  // The board rests while the map covers it.
  g.stage.covered = map
  els.sheet.classList.toggle('show', !!g.sheet && !map)
  els.shade.classList.toggle('show', !!g.sheet && !map && g.sheet !== 'title')
  els.shade.classList.toggle('light', g.sheet === 'day')
  document.body.classList.toggle('fresh', !profile.zoos[profile.active])
  measure()
  point()
}
/** Aims the coach's hand at a button, or along tiles on the board. */
let aimed: Element | null = null
function point() {
  const c = g.guide.cue()
  const el = c?.tap ? document.querySelector(c.tap.startsWith('#') ? c.tap : `#dock ${c.tap}`) : null
  if (el !== aimed) aimed?.classList.remove('aim')
  el?.classList.add('aim')
  aimed = el
  const mid = (r: DOMRect): [number, number] => [r.left + r.width * 0.5 + Math.min(16, r.width * 0.2), r.top + r.height * 0.74]
  g.over.setHand(!c || c.next ? null : () => {
    if (el) return [mid(el.getBoundingClientRect())]
    if (c.tiles?.length) return c.tiles.map((t) => g.stage.screen((t % GW) + 0.5, 0, Math.floor(t / GW) + 0.5))
    const grip = g.over.gripPoint(), z = g.stage.zoom
    if (!c.drag || !grip || g.busyThumb) return null
    if (c.drag === 'stretch') return [grip, [grip[0], grip[1] + z * 0.9], [grip[0], grip[1] + z * 0.9]]
    return [[grip[0], grip[1] - z * 1.6], [grip[0] - z * 1.5, grip[1] - z * 1.6], [grip[0] - z * 1.5, grip[1] - z * 1.6]]
  })
}
function measure() {
  const top = els.hud.getBoundingClientRect().bottom, dockH = els.dock.getBoundingClientRect().height
  const tab = els.dock.querySelector('.needs span')?.getBoundingClientRect().height ?? 0
  document.documentElement.style.setProperty('--dock', `${dockH + tab}px`)
  // The drawer sits on top of whatever the coach is saying.
  const note = els.coach.firstElementChild
  document.documentElement.style.setProperty('--low', `${dockH + tab + (note ? note.getBoundingClientRect().height + (note.querySelector('.quit') ? 30 : 8) : 0)}px`)
  const card = els.coach.querySelector('.say'), bottom = dockH + (card ? card.getBoundingClientRect().height + 8 : 0)
  if (top !== g.stage.top || bottom !== g.stage.bottom) { g.stage.top = top; g.stage.bottom = bottom; g.stage.wake() }
}
let toastTimer = 0, toastBox = [0, 0]
/** A message goes under the camera bubble when it would cover it, also while the view still moves. */
function dodge() {
  const c = g.over.cameraPoint(), [top, tall] = toastBox, to = c && c[1] > top - 40 && c[1] < top + tall + 40 ? `${Math.round(c[1] + 66)}px` : ''
  if (els.toast.style.top !== to) els.toast.style.top = to
}
const queue: string[] = []
function nextToast() {
  const t = queue.shift()
  els.toast.classList.toggle('show', !!t)
  if (!t) return void (toastTimer = 0)
  els.toast.innerHTML = t
  els.toast.style.top = ''
  toastBox = [els.toast.offsetTop, els.toast.offsetHeight]
  dodge()
  toastTimer = window.setTimeout(() => { els.toast.classList.remove('show'); toastTimer = window.setTimeout(nextToast, 160) }, queue.length ? 1100 : 1900)
}
g.onChange = render
g.over.onMove = dodge
tree.onZoom = () => { if (g.sheet === 'research') tree.render(g, ui.node) }
g.onToast = (t) => { if (queue.at(-1) === t || (toastTimer && els.toast.innerHTML === t)) return; queue.push(t); if (queue.length > 3) queue.shift(); if (!toastTimer) nextToast() }

/* ---------- buttons ---------- */
let incoming: { profile: Profile; pictures: Picture[] } | null = null
/** Hands a file to the share menu, or saves it where there is none. */
async function hand(file: File) {
  if (navigator.canShare?.({ files: [file] })) { try { await navigator.share({ files: [file] }) } catch { /* closed */ } return }
  const a = document.createElement('a')
  a.href = URL.createObjectURL(file); a.download = file.name; a.click()
  setTimeout(() => URL.revokeObjectURL(a.href), 5000)
}
const show = (id: SheetId | null) => { ui.confirm = ''; ui.message = ''; g.sheet = id; render() }
const acts: Record<string, (arg: string) => void> = {
  mode: (m) => g.setMode(m as Mode),
  sheet: (id) => { if (!g.running) show(id as SheetId) },
  close: () => {
    // Cards on the table have to be played.
    if ((g.sheet === 'day' && g.z.morning) || g.sheet === 'poster') return
    if (g.sheet === 'photo') return g.shot ? g.putAway() : show('album')
    if (!profile.zoos[profile.active]) return show('title')
    if (g.z.phase === 'finale' && g.sheet !== 'finale') return show('finale')
    if (g.z.phase === 'seasonEnd') return show('season')
    show(null)
    g.sprout()
  },
  undo: () => g.undo(), zoom: () => g.toggleZoom(), size: (id) => g.setSize(id), pen: (p) => g.setPen(p as Pen), watch: () => g.watch(), help: (id) => { if (g.sheet) show(null); g.select(Number(id)) },
  road: () => g.road(), fix: (a) => { const [how, n] = a.split(':'); show(null); if (how === 'paint') { if (g.paint !== Number(n)) g.setPaint(Number(n) as Terrain) } else if (how === 'path') g.watch(); else if (how === 'learn') acts.learn(n); else if (how === 'room') g.reshape(); else if (how === 'move') g.moveOut(); else if (how === 'friends') g.invite(); else if (how === 'toy') show('toys'); else if (how === 'block') g.select(Number(n)) },
  coach: () => { g.guide.next(); g.refresh() }, quitGuide: () => { g.guide.finish(); g.toast('You can turn the guide back on in Settings'); g.refresh() },
  replayGuide: () => { profile.guideDone = false; profile.tips = []; save(); show('zoos') },
  open: () => g.openGates(),
  cancel: () => g.cancelTool(), confirmFence: () => g.confirmFence(), reshape: () => g.reshape(),
  demolish: () => { const ex = g.ex; g.setMode('idle'); if (g.act({ type: 'demolish', ex })) g.toast('Removed. Tap Undo to bring it back') },
  adopt: (s) => g.adopt(s),
  land: () => g.toggleLand(), paint: (t) => g.setPaint(Number(t) as Terrain),
  node: (id) => { ui.node = id; render(); tree.reveal(id) },
  treeZoom: () => tree.toggle(ui.node),
  welcome: (id) => { show(null); g.welcome(id) },
  try: (id) => { show(null); g.tryOut(id) },
  plaza: () => g.makePlaza(), lanterns: () => g.lanterns(),
  nest: () => { show(null); g.nest() }, moveOut: () => { show(null); g.moveOut() }, moveIn: (from) => g.moveIn(Number(from)), invite: () => g.invite(),
  research: (id) => { tree.fresh = id; if (!g.learn(id)) tree.fresh = '' },
  learn: (id) => { if (!researchOpen(g.z)) return g.toast(`Research opens on day ${BAL.researchFromDay}`); ui.want = id; show('research') },
  pick: (i) => { if (performance.now() - shownAt > 450) g.choose(Number(i) as 0 | 1) },
  albumPick: (id) => { ui.albumPick = id; render() },
  albumTab: (id) => { ui.albumTab = id as AlbumTab; render() },
  photo: () => g.photo(),
  photoOpen: (i) => { g.picture = pictures[Number(i)] ?? null; show('photo') },
  sharePhoto: () => {
    if (!g.picture) return
    const bytes = Uint8Array.from(atob(g.picture.url.split(',')[1]), (c) => c.charCodeAt(0)), name = PHOTO_BY_ID[g.picture.id].title.toLowerCase().replace(/[^a-z]+/g, '-').replace(/^-|-$/g, '')
    void hand(new File([bytes], `poly-zoo-${name}.jpg`, { type: 'image/jpeg' }))
  },
  toy: (id) => g.toy(id as ToyId), poster: (i) => { if (performance.now() - shownAt > 450) g.choosePoster(Number(i) as 0 | 1) },
  send: (id) => { if (g.act({ type: 'send', ex: g.ex, animal: Number(id) }) && g.sheet !== 'letter' && !g.z.exhibits.find((e) => e.id === g.ex)?.species) show(null) },
  plot: (b) => g.choosePlot(b as never),
  finish: () => g.finish(),
  begin: () => { ui.titleBack = false; if (!isInstalled() && !profile.installSeen) return show('install'); g.start(profile.active) },
  skipInstall: () => { profile.installSeen = true; save(); if (profile.zoos[profile.active]) show(null); else g.start(profile.active) },
  load: (i) => { const z = profile.zoos[Number(i)]; if (z) g.open(z, Number(i)) },
  new: (i) => g.start(Number(i)),
  wipe: (i) => { ui.confirm = `wipe:${i}`; render() },
  no: () => { ui.confirm = ''; incoming = null; render() },
  yes: () => {
    if (ui.confirm.startsWith('wipe')) {
      const i = Number(ui.confirm.slice(5))
      profile.zoos[i] = null
      ui.confirm = ''
      if (i === profile.active) {
        const other = profile.zoos.findIndex(Boolean)
        if (other >= 0) { g.open(profile.zoos[other]!, other); g.sheet = 'zoos' } else g.start(i)
      }
      save(); render()
    } else if (incoming) {
      restore(incoming.profile); setPictures(incoming.pictures); incoming = null; ui.confirm = ''
      const z = profile.zoos[profile.active] ?? profile.zoos.find(Boolean)
      if (z) g.open(z, profile.zoos.indexOf(z)); else g.start(0)
    }
  },
  backup: () => void hand(new File([JSON.stringify({ ...profile, pictures })], 'poly-zoo-backup.json', { type: 'application/json' })),
  restore: () => els.file.click(),
}
// Buttons fire on finger-up by position, so a redraw during the press can never swallow a tap.
// Sharing and file picking need a real click event on iPhone.
const CLICK_ONLY = ['backup', 'restore', 'sharePhoto']
const actAt = (el: Element | null) => el?.closest<HTMLElement>('[data-act]')?.dataset.act ?? ''
const fire = (act: string) => { const [name, ...arg] = act.split(':'); acts[name]?.(arg.join(':')) }
let pressed = '', pressX = 0, pressY = 0
document.addEventListener('pointerdown', (e) => {
  // Pinching the research map never presses what is under the fingers.
  if (!e.isPrimary && els.tree.contains(e.target as Node)) return void (pressed = '')
  pressed = actAt(e.target as Element); pressX = e.clientX; pressY = e.clientY
})
document.addEventListener('pointercancel', () => { pressed = '' })
document.addEventListener('pointerup', (e) => {
  if (!pressed || CLICK_ONLY.includes(pressed)) return
  const act = pressed, moved = Math.hypot(e.clientX - pressX, e.clientY - pressY), reach = els.tree.contains(e.target as Node) ? 10 : 30
  pressed = ''
  if (moved < reach && actAt(document.elementFromPoint(e.clientX, e.clientY)) === act) fire(act)
})
document.addEventListener('click', (e) => {
  const act = actAt(e.target as Element)
  // Keyboard and assistive clicks have no pointer press behind them.
  if (act && (e.detail === 0 || (CLICK_ONLY.includes(act) && act === pressed))) fire(act)
  pressed = ''
})
// Only a press that begins on the backdrop closes a panel, never the tap that opened it.
const dismiss = () => { if (g.sheet && !FIXED.includes(g.sheet)) acts.close('') }
let onShade = false
els.shade.addEventListener('pointerdown', () => { onShade = true })
els.shade.addEventListener('pointerup', () => { if (onShade) dismiss(); onShade = false })
els.dock.addEventListener('pointerdown', (e) => { if (g.running && !(e.target as Element).closest('[data-act]')) g.skipDay() })
els.file.addEventListener('change', async () => {
  const f = els.file.files?.[0]
  els.file.value = ''
  if (!f) return
  const text = await f.text(), found = parseBackup(text)
  incoming = found && { profile: found, pictures: readPictures((JSON.parse(text) as { pictures?: unknown }).pictures) }
  if (incoming) ui.confirm = 'restore'; else ui.message = 'That file is not a Poly Zoo backup.'
  render()
})
els.sheet.addEventListener('focusin', (e) => (e.target as HTMLInputElement).select?.())
els.sheet.addEventListener('keydown', (e) => { if (e.key === 'Enter') (e.target as HTMLElement).blur() })
els.sheet.addEventListener('change', (e) => {
  const t = e.target as HTMLInputElement
  const r = t.dataset.name ? reduce(g.z, { type: 'renameAnimal', ex: g.ex, animal: Number(t.dataset.name), name: t.value }) : 'zoo' in t.dataset ? reduce(g.z, { type: 'renameZoo', name: t.value }) : null
  if (!r?.ok) return
  // Names are not part of undo, so older steps take the new name too.
  g.z = r.state; g.history = []
  profile.zoos[profile.active] = r.state
  save(); g.refresh()
})
addEventListener('keydown', (e) => { if (e.key === 'Escape') { if (g.sheet) dismiss(); else g.cancelTool() } })
addEventListener('resize', () => { fillScreen(); measure(); g.viewAll(1); if (g.sheet === 'research') tree.open(g.z, ui.node) })

/* ---------- start ---------- */
const mine = profile.zoos[profile.active] ?? profile.zoos.find(Boolean)
if (mine) g.open(mine, profile.zoos.indexOf(mine))
else { g.sheet = 'title'; g.refresh(true); render(); g.viewAll(1) }
document.fonts?.ready.then(measure)
if (import.meta.env.DEV || location.search.includes('test')) Object.assign(window, { game: g, profile: () => profile, photos: () => pictures, setPhotos: setPictures, saved: () => Promise.all([saved(), picturesSaved()]), ui, render })

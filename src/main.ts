import '@fontsource-variable/fredoka/wght.css'
import './style.css'
import { Game, type Mode, type SheetId } from './game.ts'
import { makeThumbs } from './render/thumbs.ts'
import { load, parseBackup, profile, restore, save, saved, type Profile } from './save/store.ts'
import type { BuildingKind, Terrain } from './sim/types.ts'
import { reduce } from './sim/reduce.ts'
import { dock, hud } from './ui/dock.ts'
import { fillScreen, holdStill } from './ui/screen.ts'
import { FIXED, isInstalled, sheet, ui } from './ui/sheets.ts'

const $ = (id: string) => document.getElementById(id)!
const els = { hud: $('hud'), dock: $('dock'), sheet: $('sheet'), shade: $('shade'), toast: $('toast'), file: $('file') as HTMLInputElement }

fillScreen()
holdStill()
await load()
makeThumbs()
const g = new Game($('board') as HTMLCanvasElement, $('layer'))

/* ---------- drawing the interface ---------- */
const last = { hud: '', dock: '', sheet: '', id: '' as string | null }
function render() {
  const h = hud(g), d = dock(g), s = sheet(g)
  if (h !== last.hud) els.hud.innerHTML = last.hud = h
  if (d !== last.dock) {
    const scroll = els.dock.querySelector('.cards')?.scrollLeft ?? 0
    els.dock.innerHTML = last.dock = d
    const cards = els.dock.querySelector('.cards')
    if (cards) cards.scrollLeft = scroll
  }
  if (g.sheet && s !== last.sheet) {
    const scroll = last.id === g.sheet ? els.sheet.querySelector('.scroll')?.scrollTop ?? 0 : 0
    els.sheet.innerHTML = last.sheet = s
    const list = els.sheet.querySelector('.scroll')
    if (list) list.scrollTop = scroll
  }
  if (!g.sheet) last.sheet = ''
  last.id = g.sheet
  els.sheet.classList.toggle('show', !!g.sheet)
  els.shade.classList.toggle('show', !!g.sheet && g.sheet !== 'title')
  document.body.classList.toggle('fresh', !profile.zoos[profile.active])
  measure()
}
function measure() {
  const top = els.hud.getBoundingClientRect().bottom, bottom = els.dock.getBoundingClientRect().height
  if (top !== g.stage.top || bottom !== g.stage.bottom) { g.stage.top = top; g.stage.bottom = bottom; g.stage.wake() }
}
let toastTimer = 0
const queue: string[] = []
function nextToast() {
  const t = queue.shift()
  els.toast.classList.toggle('show', !!t)
  if (!t) return void (toastTimer = 0)
  els.toast.innerHTML = t
  toastTimer = window.setTimeout(() => { els.toast.classList.remove('show'); toastTimer = window.setTimeout(nextToast, 160) }, queue.length ? 1100 : 1900)
}
g.onChange = render
g.onToast = (t) => { if (queue.at(-1) === t || (toastTimer && els.toast.innerHTML === t)) return; queue.push(t); if (queue.length > 3) queue.shift(); if (!toastTimer) nextToast() }

/* ---------- buttons ---------- */
let incoming: Profile | null = null
const show = (id: SheetId | null) => { ui.confirm = ''; ui.message = ''; g.sheet = id; render() }
const acts: Record<string, (arg: string) => void> = {
  mode: (m) => g.setMode(m as Mode),
  kind: (k) => { g.kind = k as BuildingKind; render() },
  sheet: (id) => { if (!g.running) show(id as SheetId) },
  close: () => {
    if (!profile.zoos[profile.active]) return show('title')
    if (g.z.phase === 'finale' && g.sheet !== 'finale') return show('finale')
    if (g.z.phase === 'seasonEnd') return show('season')
    show(null)
  },
  undo: () => g.undo(), zoom: () => g.toggleZoom(), next: () => g.next(), open: () => g.openGates(),
  cancel: () => g.cancelTool(), confirmFence: () => g.confirmFence(), reshape: () => g.reshape(),
  demolish: () => { const ex = g.ex; g.act({ type: 'demolish', ex }) },
  adopt: (s) => g.act({ type: 'adopt', ex: g.ex, species: s }),
  paint: (t) => g.setPaint(Number(t) as Terrain),
  node: (id) => { ui.node = id; render() },
  research: (id) => g.act({ type: 'research', id }),
  albumPick: (id) => { ui.albumPick = id; render() },
  send: (id) => { if (g.act({ type: 'send', ex: g.ex, animal: Number(id) }) && !g.z.exhibits.find((e) => e.id === g.ex)?.animals.length) show(null) },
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
      restore(incoming); incoming = null; ui.confirm = ''
      const z = profile.zoos[profile.active] ?? profile.zoos.find(Boolean)
      if (z) g.open(z, profile.zoos.indexOf(z)); else g.start(0)
    }
  },
  backup: async () => {
    const file = new File([JSON.stringify(profile)], 'poly-zoo-backup.json', { type: 'application/json' })
    if (navigator.canShare?.({ files: [file] })) { try { await navigator.share({ files: [file] }) } catch { /* closed */ } return }
    const a = document.createElement('a')
    a.href = URL.createObjectURL(file); a.download = file.name; a.click()
    setTimeout(() => URL.revokeObjectURL(a.href), 5000)
  },
  restore: () => els.file.click(),
}
// Buttons fire on finger-up by position, so a redraw during the press can never swallow a tap.
// Sharing and file picking need a real click event on iPhone.
const CLICK_ONLY = ['backup', 'restore']
const actAt = (el: Element | null) => el?.closest<HTMLElement>('[data-act]')?.dataset.act ?? ''
const fire = (act: string) => { const [name, ...arg] = act.split(':'); acts[name]?.(arg.join(':')) }
let pressed = '', pressX = 0, pressY = 0
document.addEventListener('pointerdown', (e) => { pressed = actAt(e.target as Element); pressX = e.clientX; pressY = e.clientY })
document.addEventListener('pointercancel', () => { pressed = '' })
document.addEventListener('pointerup', (e) => {
  if (!pressed || CLICK_ONLY.includes(pressed)) return
  const act = pressed, moved = Math.hypot(e.clientX - pressX, e.clientY - pressY)
  pressed = ''
  if (moved < 30 && actAt(document.elementFromPoint(e.clientX, e.clientY)) === act) fire(act)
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
  incoming = parseBackup(await f.text())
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
addEventListener('resize', () => { fillScreen(); measure(); g.viewAll(1) })

/* ---------- start ---------- */
const mine = profile.zoos[profile.active] ?? profile.zoos.find(Boolean)
if (mine) g.open(mine, profile.zoos.indexOf(mine))
else { g.sheet = 'title'; g.refresh(true); render(); g.viewAll(1) }
document.fonts?.ready.then(measure)
if (import.meta.env.DEV || location.search.includes('test')) Object.assign(window, { game: g, profile: () => profile, saved, ui, render })

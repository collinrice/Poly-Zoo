/** Panels that answer "where do my stars and my guests come from?", with today's own numbers. */
import { BAL } from '../data/balance.ts'
import { HABITATS, HABITAT_BY_ID } from '../data/habitats.ts'
import { PHOTOS } from '../data/photos.ts'
import { POSTER_BY_ID } from '../data/posters.ts'
import { REGULARS } from '../data/regulars.ts'
import { RESEARCH, RESEARCH_BY_ID } from '../data/research.ts'
import { SPECIES_BY_ID } from '../data/species.ts'
import { TOY_BY_ID } from '../data/toys.ts'
import { cap, type Game } from '../game.ts'
import { posterUrl } from '../render/posters.ts'
import { thumb } from '../render/thumbs.ts'
import { derive, everyone, familiesOf, greatSize, kindsOf, landOf, mover, plazasWanted, starred, toyPoints, wayOf, type Derived } from '../sim/derive.ts'
import { babyPoints, crowdPoints, faraway, lanternCost, lanternGuests, starTargets, starsFor, suitors, totalScore } from '../sim/reduce.ts'
import { TERRAIN_NAMES, type Exhibit, type Zoo } from '../sim/types.ts'
import { advise, folk, type Advice } from './advice.ts'
import { faceIcon, icon, stars } from './icons.ts'

const head = (title: string) => `<header><h2>${title}</h2><button class="x" data-act="close" aria-label="Close">${icon('close')}</button></header>`
const some = (n: number, one: string, many = `${one}s`) => `${n} ${n === 1 ? one : many}`
export const gainChip = (n: number) => (n > 0 ? `<span class="gain">+${n}${icon('guest')}</span>` : '')

/** What this season's poster does, in one line. */
export const theme = (z: Zoo) => { const p = z.poster && POSTER_BY_ID[z.poster]; return p ? `<div class="theme"><img src="${posterUrl(p.id, z)}" alt=""><p><b>${p.name}</b><small>${p.what} earn <b>double points</b> this season.</small></p></div>` : '' }

/* ---------- stars ---------- */
export function starSheet(g: Game): string {
  const z = g.z, s = z.score, total = totalScore(s), t = starTargets(z.season), next = t.find((x) => x > total)
  const care = g.d.list.reduce((n, i) => n + i.points, 0), crowd = g.d.guests / BAL.score.guestsPerPoint
  const end = Math.floor(total + (BAL.daysPerSeason - z.day + 1) * (care + crowd))
  const row = (c: string, ic: string, name: string, how: string, n: number, day: string) => `<div class="${c}-row">${icon(ic)}<p><b>${name}</b><small>${how}</small></p><span><b>${n}</b><small>${day}</small></span></div>`
  return `${head(`Season ${z.season} stars`)}
    <div class="ladder">${t.map((x) => `<span class="${total >= x ? 'on' : ''}">${icon(total >= x ? 'star' : 'starOff')}<b>${x}</b></span>`).join('')}</div>
    <p class="lead"><b>${total} points</b> so far. ${next ? `<b>${next - total} more</b> for the next star.` : 'Every star is yours!'}</p>
    ${theme(z)}<div class="ways">
      ${row('care', 'faceGreen', 'Care', `${some(BAL.score.care, 'point')} a day for each happy family${z.research.includes('toys') ? ', more with toys' : ''}`, s.care, `+${care} a day`)}
      ${row('family', 'heart', 'Family', `${babyPoints(z)} points for a baby, ${BAL.score.species} for a new kind of animal`, s.family, 'as they come')}
      ${row('crowd', 'guest', 'Crowd', `1 point for every ${BAL.score.guestsPerPoint} guests`, crowdPoints(s), `+${crowd < 10 ? crowd.toFixed(1).replace('.0', '') : Math.round(crowd)} a day`)}
    </div>
    <div class="pace"><p>At this pace, day ${BAL.daysPerSeason} ends with</p>${stars(starsFor(z.season, end))}</div>
    <p class="note">${z.season < BAL.seasons ? 'Then you pick new land, and a new score begins.' : 'Then comes the grand finale.'} Stars from all ${BAL.seasons} seasons make your zoo's final rating.</p>`
}

/* ---------- guests ---------- */
const rules = () => `<div class="rules"><div>${icon('paw')}<p><b>More animals</b>draw more guests</p></div><div>${icon('faceGreen')}<p><b>Better homes</b>double the crowd</p></div><div>${icon('path')}<p><b>Path</b>by the fence fits ${BAL.fits.path} on a tile</p></div></div>`
export function guestSheet(g: Game): string {
  const list = g.d.list.map((i) => { const e = g.z.exhibits.find((x) => x.id === i.id)!; return { e, i, a: advise(e, i, g.z) } }).sort((a, b) => Number(!b.e.species) - Number(!a.e.species) || b.a.gain - a.a.gain || b.i.guests - a.i.guests)
  const more = list.reduce((n, x) => n + x.a.gain, 0)
  return `${head(`${some(g.d.guests, 'guest')} a day`)}<p class="lead">Every guest pays <b>1 coin</b>, so that is <b>${some(g.d.guests, 'coin')}</b> a day.${more ? ` The tips below would bring <b>${more} more</b>.` : ''}</p>${rules()}
    ${list.length ? `<div class="scroll rows">${list.map(({ e, i, a }) => `<button data-act="help:${e.id}">${e.species ? `<span class="who2">${kindsOf(e).map((id) => `<img src="${thumb(id)}" alt="">`).join('')}</span>` : icon('faceNone')}<p><b class="${e.friend ? 'long' : ''}">${e.species ? cap(folk(e, ' & ')) : 'Empty exhibit'}</b><small>${a.fix === 'path' && i.spots ? 'Lay more path here' : a.text}</small></p>${gainChip(a.gain)}<b class="${i.guests ? '' : 'zero'}">${i.guests}</b>${icon('go')}</button>`).join('')}</div>` : '<p class="note">Build your first exhibit to welcome guests.</p>'}`
}

/** What the button under a breakdown does about it. */
const FIX: Record<Advice['fix'], [string, string]> = { pick: ['', ''], paint: ['shovel', ''], learn: ['research', ''], path: ['path', 'Lay more path'], room: ['fence', 'Make more room'], move: ['send', 'Build a new home'], block: ['fence', 'Go to that fence'], friends: ['friends', 'See who could join'], toy: ['toy', 'See the toys'], '': ['', ''] }
/** Points toward Care a home earns each day once everyone in it is happy. */
const could = (z: Zoo, e: Exhibit) => familiesOf(e).reduce((n, f) => n + BAL.score.care * (starred(z, f.species, !!e.friend) ? 2 : 1), 0) + toyPoints(z, e)
/** Where those points come from, if it is more than the usual one for each family. */
function extras(z: Zoo, e: Exhibit): string {
  const kin = familiesOf(e).filter((f) => starred(z, f.species, !!e.friend)).length, out = [kin && z.poster ? `the ${POSTER_BY_ID[z.poster].name} poster` : '', e.toy ? `their ${TOY_BY_ID[e.toy].name.toLowerCase()}` : ''].filter(Boolean)
  return out.length ? ` That is thanks to ${out.join(' and ')}.` : ''
}
export function whySheet(g: Game): string {
  const e = g.z.exhibits.find((x) => x.id === g.ex), i = e && g.d.byId[e.id]
  if (!e?.species || !i) return head('Guests')
  const a = advise(e, i, g.z), happy = i.face === 'green', all = familiesOf(e), shared = all.length > 1
  // Friends each have a face of their own, so the text names whoever is not happy yet.
  const sad = i.families.filter((f) => f.face !== 'green'), they = sad.length === 1 && shared ? `The ${SPECIES_BY_ID[sad[0].species].plural}` : 'They', lost = i.families.reduce((n, f) => n + f.best - f.draw, 0)
  const list = (a: string[]) => (a.length < 2 ? a.join('') : `${a.slice(0, -1).join(', ')} and ${a[a.length - 1]}`), missing = list(i.needs.filter((x) => !x.basic).map((x) => { const n = x.want - e.tiles.filter((t) => g.z.ground[t] === x.kind).length; return `${n} more ${TERRAIN_NAMES[x.kind]}${n > 1 && x.kind > 3 ? 's' : ''}` })), loves = list(i.needs.filter((x) => x.loved && !x.ok).map((x) => HABITATS[x.kind].a))
  const row = (art: string, name: string, how: string, value: string, tone = '') => `<div class="${tone}">${art}<p><b>${name}</b><small>${how}</small></p><b>${value}</b></div>`, ok = icon('check'), minus = (k: number) => `−${k}`
  // Path that has turned into something better is named.
  const ways = i.spotTiles.map((t) => wayOf(g.z, t)), of = (w: string, one: string, many = `${one}s`) => { const k = ways.filter((x) => x === w).length; return k ? some(k, one, many) : '' }
  const path = [of('path', 'path tile'), of('boardwalk', 'boardwalk'), of('lookout', 'lookout'), of('tunnel', 'glass tunnel')].filter(Boolean)
  const [ic, label] = FIX[a.fix], what = a.paint ?? a.learn ?? a.block ?? ''
  return `${head(`Why ${some(i.guests, 'guest')}?`)}<div class="sum">
    ${all.map((f, k) => {
      const s = SPECIES_BY_ID[f.species], n = f.animals.length, gold = f.animals.filter((x) => x.golden).length
      return row(`<img src="${thumb(s.id)}" alt="">`, `${n} ${n === 1 ? s.name.toLowerCase() : s.plural}`, n > 1 ? `The first draws ${s.draw}, each other one ${s.extra} more${gold ? `. ${gold > 1 ? 'Golden ones add' : 'The golden one adds'} ${BAL.goldenDraw}${gold > 1 ? ' each' : ''}` : ''}` : `One draws ${s.draw}. Each other one draws ${s.extra} more`, String(i.families[k].best - (i.families[k].great ? BAL.great : 0)))
    }).join('')}
    ${i.families.filter((f) => f.great).map((f) => row(icon('statue'), 'Great herd', `Everyone wants to see so many ${SPECIES_BY_ID[f.species].plural}`, `+${BAL.great}`, 'ok')).join('')}
    ${shared ? row(icon('friends'), 'Good friends', happy ? 'More guests come to see them together' : `${BAL.bond} more guests come once both are happy`, happy ? `+${i.bond}` : '0', happy ? 'ok' : 'less') : ''}
    ${happy ? row(faceIcon('green'), 'Happy', i.needs.some((x) => x.loved) ? 'They have all they need, and what they love' : 'They have all they need', ok, 'ok') : i.face === 'yellow' ? row(faceIcon('yellow'), 'Comfy', `${they === 'They' ? 'Half the' : 'Fewer'} guests come. ${they} would love ${loves}`, minus(lost), 'less') : row(faceIcon('red'), 'Missing something', `${they === 'They' && !shared ? 'Only a quarter of the' : 'Fewer'} guests come. ${they} need ${missing}`, minus(lost), 'less')}
    ${row(icon(i.spots ? 'path' : 'noPath'), i.spots ? cap(path.length > 1 ? `${path.slice(0, -1).join(', ')} and ${path[path.length - 1]}` : `${path[0]} by the fence`) : 'No path by the fence', i.spots ? `Room for ${some(i.room, 'guest')}` : a.fix === 'path' || a.fix === 'block' ? a.text : 'Guests have nowhere to stand', i.guests < i.draw ? minus(i.draw - i.guests) : ok, i.guests < i.draw ? 'less' : 'ok')}
    <div class="total">${icon('guest')}<p><b>${some(i.guests, 'guest')} a day</b><small>${i.guests ? `They pay ${some(i.guests, 'coin')}` : 'No coins yet'}</small></p><b>${i.guests}</b></div></div>
    ${g.z.phase === 'sandbox' ? '' : `<p class="tip-star">${icon(happy ? 'star' : 'starOff')}<span>${happy ? `${shared ? 'Two happy families' : 'Happy families'} also earn <b>${some(could(g.z, e), 'point')} a day</b> toward your stars.` : `Once ${shared ? 'both' : 'they'} are happy, they also earn <b>${some(could(g.z, e), 'point')} a day</b> toward your stars.`}${extras(g.z, e)}</span></p>`}
    ${label || a.fix === 'paint' || a.fix === 'learn' ? `<button class="big go full" data-act="fix:${a.fix}:${what}">${a.paint !== undefined ? icon(`t${a.paint}`, 'chip') : a.learn ? icon(`h${HABITAT_BY_ID[a.learn].paint}`, 'chip') : icon(ic)}<span>${label || (a.learn ? `Learn ${RESEARCH_BY_ID[a.learn].name}` : a.text)}</span>${gainChip(a.gain)}</button>` : ''}`
}

/* ---------- research ---------- */
/** Everyone in the zoo who loves a habitat. */
export const fans = (z: Zoo, id: string) => [...new Set(z.exhibits.flatMap((e) => kindsOf(e).filter((k) => SPECIES_BY_ID[k].loves.includes(HABITAT_BY_ID[id].paint))))]
/** What an upgrade brings on an ordinary day in the zoo as it is now, or an empty string if it cannot be counted. */
export function worth(z: Zoo, d: Derived, id: string): string {
  const own = z.research.includes(id), here = z.exhibits.filter((e) => e.animals.length)
  // A tile's worth of difference shows in the zoo itself, so it is counted exactly.
  const change = (f: (x: Derived) => number) => { const research = own ? z.research.filter((x) => x !== id) : [...z.research, id]; return Math.abs(f(derive({ ...z, research })) - f(d)) }
  if (id in HABITAT_BY_ID) {
    const n = change((x) => x.guests), who = fans(z, id).map((s) => SPECIES_BY_ID[s].plural)
    // With no spot for it yet, it still tells who is waiting.
    return n ? `${some(n, own ? 'guest' : 'more guest')} a day in your zoo` : who.length && !own ? `your ${who.slice(0, 2).join(' and ')} would love it` : ''
  }
  switch (id) {
    case 'plaza': { const n = Math.min(Math.max(1, d.plazas.length), plazasWanted(d.guests)), sold = Math.round(Math.min(d.guests, n * BAL.plaza.serves) * BAL.plaza.snack); return sold ? `about ${some(sold, 'coin')} a day from ${own && n > 1 ? `your ${n} plazas` : 'one plaza'}` : '' }
    case 'lookout': case 'boardwalk': {
      const n = change((x) => x.guests), known = own ? z : { ...z, research: [...z.research, id] }, k = [...d.linked].filter((t) => wayOf(known, t) === id).length
      return n ? `${some(n, own ? 'guest' : 'more guest')} a day in your zoo` : k ? `your paths ${own ? 'have' : 'would get'} ${some(k, id)}` : ''
    }
    case 'lanterns': return d.guests ? `${some(lanternGuests(d.guests), 'more guest')} tonight, for ${lanternCost(d.guests)} coins` : ''
    case 'nest': { const n = new Set(here.filter((e) => d.byId[e.id].face === 'green').map(landOf)).size; return n ? (own ? `your zoo has ${some(n, 'nest')} now` : `${some(n, 'happy home')} could have one today`) : '' }
    case 'share': { const n = here.filter((e) => e.friend).length, open = here.filter((e) => d.byId[e.id].face === 'green' && suitors(z, e).length).length; return n ? `your zoo has ${some(n, 'shared home')}` : open ? `${some(open, 'happy home')} could invite friends now` : '' }
    case 'toys': { const n = here.reduce((k, e) => k + (d.byId[e.id].face === 'green' ? toyPoints(z, e) : 0), 0), open = here.filter((e) => d.byId[e.id].face === 'green' && !e.toy).length; return n ? `your toys earn ${some(n, 'point')} a day` : open ? `${some(open, 'happy home')} could have one now` : '' }
    case 'great': {
      const all = d.list.flatMap((i) => i.families), n = all.filter((f) => f.great).length, top = all.map((f) => ({ f, size: greatSize(f.species) })).sort((a, b) => b.f.adults / b.size - a.f.adults / a.size)[0]
      return n ? `your zoo has ${some(n, 'great herd')}` : top?.f.adults ? `your ${SPECIES_BY_ID[top.f.species].plural} have ${top.f.adults} of ${top.size} grown-ups` : ''
    }
    case 'move': { const who = here.map((e) => mover(e)?.who).filter(Boolean); return who.length ? `${who[0]!.name}${who.length > 1 ? ` and ${who.length - 1} more` : ''} could move out now` : '' }
    case 'pals': { const n = faraway(z).length; return n ? `your zoo has ${some(n, 'animal')} left to meet` : '' }
    case 'golden': { const n = here.flatMap(everyone).filter((a) => a.golden).length; return n ? `your zoo has ${some(n, 'golden animal')}` : '' }
    default: return ''
  }
}

/* ---------- help ---------- */
export function helpSheet(_: Game): string {
  const li = (ic: string, t: string) => `<li>${icon(ic)}<p>${t}</p></li>`
  const learned = (arm: string) => RESEARCH.filter((n) => n.arm === arm).map((n) => li(n.icon, `<b>${n.name}:</b> ${n.text}`)).join('')
  return `${head('How it works')}<div class="scroll howto">
    <h3>Each day</h3><ul>${li('newFence', '<b>Build</b> with your coins for as long as you like.')}${li('gate', '<b>Open the gates.</b> Guests walk in, visit, pay and go home. That ends the day.')}</ul>
    <h3>Guests and coins</h3><ul>${li('guest', 'The number over an exhibit is its guests a day. Each pays <b>1 coin</b>.')}${li('paw', 'More animals draw more guests. Rarer ones draw the most.')}
      ${li('path', `Guests stand on path beside the fence, <b>${BAL.fits.path} on each tile</b>. The path has to lead to the gate.`)}</ul>
    <h3>Happy homes</h3><ul>${li('faceRed', '<b>Missing something:</b> give them the ground they need. Only a quarter of their guests come.')}${li('faceYellow', '<b>Comfy:</b> half their guests come.')}${li('faceGreen', '<b>Happy:</b> they also have the habitat they love. Everyone comes, and babies too.')}</ul>
    <h3>Landscape</h3><ul>${li('shovel', `Tap <b>Landscape</b> on the right, pick what to lay, then slide over any tiles in your zoo. Each costs ${BAL.tileCost} coin.`)}${li('space', 'The ground inside a fence is what counts for a home. Water outside it still makes a shore.')}</ul>
    <h3>Habitats</h3><p class="note">Learn them in Research. Then they grow all over your zoo.</p><ul>${HABITATS.map((h) => li(`h${h.paint}`, `<b>${RESEARCH_BY_ID[h.id].name}:</b> ${RESEARCH_BY_ID[h.id].brief.toLowerCase()}.`)).join('')}</ul>
    <h3>Stars</h3><ul>${li('faceGreen', `<b>Care:</b> 1 point a day for each happy family. Toys add ${Object.values(TOY_BY_ID).map((t) => t.points).join(', ').replace(/, (\d+)$/, ' or $1')} more.`)}${li('heart', `<b>Family:</b> ${BAL.score.baby} points for a baby, ${BAL.score.species} for a new kind of animal.`)}${li('guest', `<b>Crowd:</b> 1 point for every ${BAL.score.guestsPerPoint} guests.`)}${li('friends', '<b>Posters:</b> pick one with each new land. Whatever it shows earns double points all season.')}${li('star', 'Tap the star bar on top to see how you are doing.')}</ul>
    <h3>Babies</h3><ul>${li('baby', 'Two happy grown-ups have a baby every few days. Little ones need no extra room.')}${li('fence', 'Once kids grow up and the home is full, no more babies come. Edit the fence, or send someone to a partner zoo from Family.')}${li('spark', `Now and then a baby is <b>golden</b>. It draws ${BAL.goldenDraw} more guests.`)}</ul>
    <h3>Family upgrades</h3><ul>${learned('family')}</ul>
    <h3>Path upgrades</h3><p class="note">Like habitats, they grow all over your zoo once you learn them.</p><ul>${learned('paths')}</ul>
    <h3>Photos</h3><ul>${li('camera', `Some days a camera pops up over an exhibit. Tap it before the gates close to take a photo. The album has room for <b>${PHOTOS.length} moments</b>.`)}${li('coin', 'The first photo of each moment earns coins, once in every zoo.')}</ul>
    <h3>Regulars</h3><ul>${li('guest', `<b>${REGULARS.length} guests</b> each have a favorite animal. Once it is happy in your zoo, they come back now and then on quiet days. You find them in the album.`)}</ul>
    <h3>Getting around</h3><ul>${li('zoomIn', 'Drag to look around. Pinch to zoom, or tap Closer and See all.')}${li('hand', 'Tap an animal in an open exhibit to say hello.')}</ul></div>`
}

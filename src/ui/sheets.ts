/** Panels that slide up from the bottom. */
import { BAL } from '../data/balance.ts'
import { BIOMES } from '../data/biomes.ts'
import { GAME_NAME } from '../config.ts'
import { friendsOf } from '../data/friends.ts'
import { INVITE_BY_ID } from '../data/invites.ts'
import { PHOTOS, PHOTO_BY_ID } from '../data/photos.ts'
import { POSTER_BY_ID, type PosterId } from '../data/posters.ts'
import { REGULARS } from '../data/regulars.ts'
import { SECRET_HINTS, SPECIES, SPECIES_BY_ID } from '../data/species.ts'
import { TOYS, TOY_BY_ID } from '../data/toys.ts'
import { TRAITS } from '../data/traits.ts'
import { cap, esc, type Game, type SheetId } from '../game.ts'
import { posterUrl } from '../render/posters.ts'
import { thumb } from '../render/thumbs.ts'
import { pictures, picturesOf } from '../save/photos.ts'
import { profile, startedOver, zooStars, zooTotal } from '../save/store.ts'
import { everyone, familiesOf, greatSize, hasNest, kindsOf, landOf, mover, starred, type FamilyInfo } from '../sim/derive.ts'
import { available, crowdPoints, sendPrice, starTargets, toyCost } from '../sim/reduce.ts'
import type { Animal, Family, Invite, Terrain, Zoo } from '../sim/types.ts'
import { folk } from './advice.ts'
import { guestSheet, helpSheet, starSheet, whySheet } from './explain.ts'
import { faceIcon, icon, stars } from './icons.ts'

export type AlbumTab = 'animals' | 'photos' | 'regulars'
export const ui = { node: 'reeds', /** Upgrade to show when Research opens. */ want: '', albumPick: '', albumTab: 'animals' as AlbumTab, confirm: '', message: '', titleBack: false }

const head = (title: string, close = true) => `<header><h2>${title}</h2>${close ? `<button class="x" data-act="close" aria-label="Close">${icon('close')}</button>` : ''}</header>`

const some = (n: number, one: string, many = `${one}s`) => `${n} ${n === 1 ? one : many}`

/* ---------- the day in one card ---------- */
/** What a card gives, in a few plain words. */
export function rewardText(c: Invite, plain = false): [string, string] {
  const p = SPECIES_BY_ID[c.species]
  switch (c.reward) {
    case 'coins': return ['coin', `+${c.n} coins`]
    case 'guests': return ['guest', `+${c.n} guests today`]
    case 'baby': return ['baby', plain ? `Baby ${p.name.toLowerCase()} coming today` : 'A baby today']
    case 'join': return ['heart', `${c.names[0]} moves in`]
    case 'sale': return ['tag', 'Half-price animals']
    case 'rainbow': return ['rainbow', 'Golden baby next']
  }
}
function cards(g: Game): string {
  const m = g.z.morning
  if (!m) return ''
  return `<div class="pick"><h3>Pick one for day ${g.z.day}</h3><div>${m.map((c, i) => {
    const p = SPECIES_BY_ID[c.species], [ic, text] = rewardText(c)
    return `<button class="invite ${c.reward}" data-act="pick:${i}">${c.reward === 'sale' ? icon('send', 'art') : `<img src="${thumb(c.species, c.reward === 'rainbow')}" class="${c.reward === 'join' ? 'small' : ''}" alt="">`}
      <b>${esc(INVITE_BY_ID[c.id].title({ n: c.names[0], m: c.names[1], s: p.name.toLowerCase(), p: p.plural }))}</b><span>${icon(ic)}${esc(text)}</span></button>`
  }).join('')}</div></div>`
}
function day(g: Game): string {
  const r = g.report, m = cards(g)
  // Reopened in the morning: only the cards are left to deal with.
  if (!r) return m && `<div class="ribbon">${icon('sun')}Good morning!</div>${m}`
  const tile = (art: string, n: string, name: string, small: string, tone = '') => `<div>${art}<b>${n}</b><span>${name}</span><small class="${tone}">${small}</small></div>`
  const trend = r.extra ? `${r.extra} extra` : r.more === null ? 'your first!' : r.more > 0 ? `${r.more} more` : r.more < 0 ? `${-r.more} fewer` : 'same as before'
  const pips = r.sandbox ? '' : `<div class="pips" role="img" aria-label="Day ${r.day} of ${BAL.daysPerSeason}">${Array.from({ length: BAL.daysPerSeason }, (_, i) => `<i class="${i + 1 < r.day ? 'past' : i + 1 === r.day ? 'now' : ''}"></i>`).join('')}</div>`
  return `<div class="ribbon">${icon('sun')}Day ${r.day} done</div>${pips}
    <div class="tiles">${tile(`<img src="${thumb('guests')}" alt="">`, String(r.guests), r.guests === 1 ? 'guest' : 'guests', trend, r.extra ? 'up' : r.more ? (r.more > 0 ? 'up' : 'down') : '')}
      ${tile(icon('coin'), `+${r.coins}`, 'coins', `${r.purse} in all`)}
      ${r.sandbox ? '' : tile(icon('star'), `+${r.points}`, r.points === 1 ? 'point' : 'points', r.toStar ? `${r.toStar} to next star` : 'every star!')}</div>
    ${r.sandbox ? '' : `<div class="from">${([['care', 'faceGreen', 'care'], ['family', 'heart', 'family'], ['crowd', 'guest', 'crowd']] as const).map(([k, ic, name]) => `<span class="${k}">${icon(ic)}<b>+${r.score[k]}</b>${name}</span>`).join('')}</div>`}
    <div class="stories">${r.stories.slice(0, m ? 1 : 2).map((s) => `<div class="${s.tone}">${s.who ? `<img src="${thumb(s.who)}" alt="">` : s.species ? `<img src="${thumb(s.species, s.golden)}" alt="">` : icon(s.icon!)}<p><b>${esc(s.title)}</b><small>${esc(s.text)}</small></p></div>`).join('')}</div>
    ${m || `<button class="big go full" data-act="close">${icon('sun')}<span>${r.day === BAL.daysPerSeason - 1 && !r.sandbox ? 'Start the final day' : `Start day ${r.day + 1}`}</span></button>`}`
}

/* ---------- album ---------- */
/** One page each for animals, photos and regulars. */
const tabs = () => `<div class="tabs">${([['animals', 'paw', 'Animals', `${profile.album.length}/${SPECIES.length}`], ['photos', 'camera', 'Photos', `${PHOTOS.filter((p) => picturesOf(p.id).length).length}/${PHOTOS.length}`], ['regulars', 'guest', 'Regulars', `${REGULARS.filter((r) => profile.regulars[r.id]).length}/${REGULARS.length}`]] as const).map(([id, ic, name, n]) => `<button class="${ui.albumTab === id ? 'on' : ''}" data-act="albumTab:${id}">${icon(ic)}<span><b>${name}</b><small>${n}</small></span></button>`).join('')}</div>`
function photos(): string {
  return `${head('Album')}${tabs()}<div class="scroll photos">${PHOTOS.map((p) => { const all = picturesOf(p.id), last = all[all.length - 1]
    return last ? `<button class="print" data-act="photoOpen:${pictures.indexOf(last)}"><img src="${last.url}" alt=""><b>${p.title}</b>${all.length > 1 ? `<em>${all.length}</em>` : ''}</button>` : `<div class="print none">${icon('camera')}<b>${p.hint}</b></div>` }).join('')}</div>`
}
/** Those who have not been here yet are shadows, with the animal they would come for. */
function regulars(): string {
  return `${head('Album')}${tabs()}<div class="scroll regulars">${REGULARS.map((r) => { const n = profile.regulars[r.id] ?? 0, s = SPECIES_BY_ID[r.species]
    return `<div class="${n ? '' : 'none'}"><span><img src="${thumb(r.id)}" class="${n ? '' : 'shade'}" alt=""><img src="${thumb(s.id)}" alt=""></span><b>${n ? r.name : `Loves ${s.plural}`}</b>${n ? `<small>${some(n, 'visit')}</small>` : ''}</div>` }).join('')}</div><p class="note">Regulars come on quiet days, once their favorite animals are happy.</p>`
}
/** One picture, as it comes out of the camera or as it lies in the album. */
function photo(g: Game): string {
  const p = g.picture
  if (!p) return ''
  const all = picturesOf(p.id), at = all.indexOf(p), fresh = !!g.shot, turn = (k: number, ic: string, label: string) => `<button class="big plain side ${all[at + k] ? '' : 'off'}" data-act="${all[at + k] ? `photoOpen:${pictures.indexOf(all[at + k])}` : ''}" aria-label="${label}">${icon(ic)}</button>`
  return `${fresh ? '' : head(all.length > 1 ? `Photo ${at + 1} of ${all.length}` : 'Photo')}<figure class="polaroid ${fresh ? 'new' : ''}"><img src="${p.url}" alt=""><figcaption><b>${PHOTO_BY_ID[p.id].title}</b><small>${esc(p.who)} the ${SPECIES_BY_ID[p.species].name.toLowerCase()} · Season ${p.season}, day ${p.day}</small></figcaption></figure>
    ${fresh ? `${g.photoCoins ? `<p class="note big">A magazine printed it and paid <b>${g.photoCoins}</b>${icon('coin')}</p>` : ''}<button class="big go full" data-act="close">${icon('album')}<span>Put it in the album</span></button>` : `<div class="row">${turn(-1, 'back', 'Older photo')}<button class="big go" data-act="sharePhoto">${icon('share')}<span>Share</span></button>${turn(1, 'go', 'Newer photo')}</div>`}`
}
function album(g: Game): string {
  if (ui.albumTab === 'photos') return photos()
  if (ui.albumTab === 'regulars') return regulars()
  const groups = [...Object.values(BIOMES).map((b) => ({ id: b.id as string, name: b.name })), { id: 'secret', name: 'Secret' }]
  const has = (id: string) => profile.album.includes(id), gold = (id: string) => profile.golden.includes(id)
  const p = SPECIES_BY_ID[ui.albumPick]
  const card = p ? `<div class="info album-info"><img src="${thumb(p.id, gold(p.id))}" class="${has(p.id) ? '' : 'shade'}" alt=""><div><b>${has(p.id) ? p.name : p.biome === 'secret' ? '???' : p.name}</b>
      <p>${has(p.id) ? p.fact : p.biome === 'secret' ? SECRET_HINTS[p.id] : available(g.z, p) ? 'Ready to welcome to your zoo.' : `Lives in the ${BIOMES[p.biome as 'home'].name}.`}</p>
      ${p.biome !== 'secret' || has(p.id) ? `<span class="wants">${Object.entries(p.needs).map(([t, n]) => `<i>${icon(`${p.loves.includes(Number(t) as Terrain) ? 'h' : 't'}${t}`)}${n}</i>`).join('')}<i>${icon('paw')}${p.herd}</i><i>${icon('space')}${p.space} each</i></span>` : ''}${p.biome !== 'secret' || has(p.id) ? `<p class="pals"><span>Friends</span>${friendsOf(p.id).filter((id) => SPECIES_BY_ID[id].biome !== 'secret' || has(id)).map((id) => `<img src="${thumb(id)}" class="${has(id) ? '' : 'shade'}" alt="${SPECIES_BY_ID[id].name}">`).join('')}</p>` : ''}${has(p.id) ? `<p class="gilt">${icon('spark')}${gold(p.id) ? 'You met a golden one!' : 'Golden babies draw more guests'}</p>` : ''}</div></div>` : `<div class="info"><p>Tap an animal to learn about it.</p></div>`
  return `${head(`Album${profile.golden.length ? ` <small class="gilt">${icon('spark')}${profile.golden.length} golden</small>` : ''}`)}${tabs()}<div class="scroll album">${groups.map((b) => `<section><h3>${b.name}</h3><div>${SPECIES.filter((s) => s.biome === b.id).map((s) => `<button class="cell ${ui.albumPick === s.id ? 'on' : ''}" data-act="albumPick:${s.id}" aria-label="${has(s.id) ? s.name : 'Undiscovered'}"><img src="${thumb(s.id, gold(s.id))}" class="${has(s.id) ? '' : 'shade'}" alt="">${gold(s.id) ? icon('spark', 'gem') : ''}</button>`).join('')}</div></section>`).join('')}</div>${card}`
}

/* ---------- family ---------- */
function family(g: Game): string {
  const e = g.z.exhibits.find((x) => x.id === g.ex)
  if (!e?.species) return head('Family')
  const all = familiesOf(e), shared = all.length > 1, i = g.d.byId[e.id], z = g.z, nest = hasNest(z, e.id), knows = (id: string) => z.research.includes(id)
  const other = z.exhibits.find((x) => x.id === z.nests[landOf(e)]), kid = knows('move') ? mover(e)?.who : undefined
  // What the Family branch adds: the nest and a home for grown-up kids.
  const perk = (act: string, ic: string, title: string, small: string, art = '') => `<${act ? `button data-act="${act}"` : 'div'} class="perk ${act ? '' : 'have'}">${art ? `<img src="${thumb(art)}" alt="">` : icon(ic)}<p><b>${title}</b><small>${small}</small></p>${act ? icon('go') : ''}</${act ? 'button' : 'div'}>`
  // How far the bigger family is from filling the biggest home.
  const herd = i.families.map((f) => ({ f, size: greatSize(f.species) })).sort((a, b) => b.f.adults / b.size - a.f.adults / a.size)[0], toy = e.toy && TOY_BY_ID[e.toy]
  const gang = !knows('great') || !herd ? '' : herd.f.great ? perk('', 'statue', 'A great herd!', `${BAL.great} more guests come to see them`)
    : `<div class="perk have goal" style="--k:${((herd.f.adults / herd.size) * 100).toFixed(0)}%">${icon('statue')}<p><b>Great herd: ${herd.f.adults} of ${herd.size}</b><i></i><small>${e.tiles.length < BAL.greatFence ? `They would fill ${BAL.greatFence} tiles. This home has ${e.tiles.length}` : 'There is room for all of them here'}</small></p></div>`
  const play = !knows('toys') ? '' : perk('sheet:toys', toy ? '' : 'toy', toy ? `They have a ${toy.name.toLowerCase()}` : 'Pick a toy', z.phase === 'sandbox' ? 'Something to play with' : toy ? (i.face === 'green' ? `It earns ${some(toy.points * (z.poster === 'play' ? 2 : 1), 'point')} a day` : 'They will play once they are happy') : 'Animals at play earn more points', toy ? toy.id : '')
  const perks = `${gang}${play}${!knows('nest') ? '' : nest ? perk('', 'nest', 'The nest is here', 'Babies come twice as fast. Kids without room leave once grown') : i.face === 'green' ? perk('nest', 'nest', 'Bring the nest here', other?.species ? `With the ${folk(other)} now` : 'It is waiting for a family') : perk('', 'nest', 'No nest yet', 'Nests only go in happy homes')}
    ${kid ? perk('moveOut', 'send', `${esc(kid.name)} can move out`, 'A partner joins them for free') : ''}`
  const next = (f: Family, i: FamilyInfo) => i.canBreed ? (f.nest > (nest ? 0 : 1) ? 'A baby could come any day now' : 'Settling in. A baby comes in a few days') : i.full ? 'Full house. More room brings more babies' : i.babies ? 'Busy raising a little one' : i.face === 'green' ? 'Babies need two grown-ups' : i.face === 'yellow' ? 'Give them what they love, then babies come' : 'Give them the ground they need, then babies come'
  const row = (species: string, a: Animal) => `<div class="who"><img src="${thumb(species, a.golden)}" class="${a.baby ? 'small' : ''}" alt="">
    <div><label><input value="${esc(a.name)}" maxlength="14" data-name="${a.id}" aria-label="Name" autocomplete="off" autocapitalize="words" enterkeyhint="done">${icon('pencil')}</label><small><b>${a.golden ? `${icon('spark')}Golden · ` : ''}${TRAITS[a.trait].name}</b>${a.golden ? '' : ` ${TRAITS[a.trait].text.toLowerCase()}`}</small></div>
    ${a.baby ? `<span class="tag">${icon('heart')}${a.baby}d</span>` : ''}<button class="send" data-act="send:${a.id}" aria-label="Send ${esc(a.name)} to a partner zoo">${icon('send')}<span class="price">+${sendPrice(species)}${icon('coin')}</span></button></div>`
  const title = shared ? cap(folk(e)) : `${SPECIES_BY_ID[e.species].name} family`
  // In a shared home, each family has a line of its own above its names.
  return `${head(shared ? `<span class="long">${title}</span>` : title)}${shared ? '' : `<div class="nest">${icon('baby')}<p>${next(all[0], i.families[0])}</p></div>`}<div class="scroll list">${perks}${all.map((f, k) => `${shared ? `<div class="nest kin"><img src="${thumb(f.species)}" alt=""><p><b>${cap(SPECIES_BY_ID[f.species].plural)}</b>${next(f, i.families[k])}</p></div>` : ''}${f.animals.map((a) => row(f.species, a)).join('')}`).join('')}</div><p class="note">The truck takes an animal to a partner zoo.${knows('pals') ? ' Kids born here may write home.' : ''}</p>`
}

/* ---------- toys ---------- */
function toys(g: Game): string {
  const e = g.z.exhibits.find((x) => x.id === g.ex), z = g.z
  if (!e?.species) return head('Toys')
  const happy = g.d.byId[e.id].face === 'green', twice = z.poster === 'play' ? 2 : 1
  return `${head(`<span class="long">Toys for the ${folk(e)}</span>`)}<div class="toys">${TOYS.map((t) => { const cost = toyCost(z, e, t.id), own = e.toy === t.id
    return `<button class="toy ${own ? 'own' : cost > z.coins ? 'dim' : ''}" data-act="${own ? '' : `toy:${t.id}`}"><img src="${thumb(t.id)}" alt=""><b>${t.name}</b><small>${t.text}</small>${z.phase === 'sandbox' ? '' : `<span class="pts">${icon('star')}+${some(t.points * twice, 'point')} a day</span>`}<span class="cost">${own ? `${icon('check')}Theirs` : `<span class="price ${cost > z.coins ? 'short' : ''}">${cost <= 0 ? 'Free' : `${cost}${icon('coin')}`}</span>`}</span></button>` }).join('')}</div>
    <p class="note">${!happy ? `${faceIcon(g.d.byId[e.id].face)}They play once they are happy.` : e.toy ? 'Each home has room for one toy. The old one is traded in for half its price.' : z.phase === 'sandbox' ? 'Each home has room for one toy.' : `Each home has room for one toy. The points go to Care, every day.${twice > 1 ? ' Playtime doubles them!' : ''}`}</p>`
}

/* ---------- season posters ---------- */
/** What a poster would count in the zoo as it is today. */
function today(g: Game, id: PosterId): string {
  const z = g.z, p = POSTER_BY_ID[id], homes = z.exhibits.filter((e) => e.animals.length)
  if (p.paint !== undefined) { const n = homes.flatMap((e) => familiesOf(e)).filter((f) => starred({ ...z, poster: id }, f.species, false)).length; return n ? `${some(n, 'family', 'families')} so far` : 'None so far' }
  if (id === 'friends') { const n = homes.filter((e) => e.friend).length; return n ? `${some(n, 'shared home')} so far` : 'None so far' }
  if (id === 'play') { const n = homes.filter((e) => e.toy).length; return n ? `${some(n, 'toy')} so far` : 'None so far' }
  return id === 'baby' ? `${BAL.score.baby * 2} points each` : 'Any night you like'
}
function poster(g: Game): string {
  const z = g.z
  if (!z.posters) return ''
  return `${head(`A poster for season ${z.season}`, false)}<p class="lead mid">Whatever it shows earns <b>double points</b>.</p><div class="posters">${z.posters.map((id, i) => { const p = POSTER_BY_ID[id]
    return `<button data-act="poster:${i}"><img src="${posterUrl(id, z)}" alt="${p.name}"><b>${icon(p.icon)}<span>${p.what}</span></b><small>${today(g, id)}</small></button>` }).join('')}</div>`
}

/* ---------- season end ---------- */
const bars = (score: Zoo['score']) => {
  const rows = [['care', 'faceGreen', 'Care', score.care, 'happy families'], ['family', 'heart', 'Family', score.family, 'babies, new kinds'], ['crowd', 'guest', 'Crowd', crowdPoints(score), 'guests']] as const
  const max = Math.max(1, ...rows.map((r) => r[3]))
  return `<div class="bars">${rows.map(([c, ic, name, n, from], i) => `<div>${icon(ic)}<span>${name}<small>${from}</small></span><div class="bar"><i class="${c}" style="width:${(n / max) * 100}%;animation-delay:${0.15 + i * 0.25}s"></i></div><b>${n}</b></div>`).join('')}</div>`
}
const herdDraw = (s: (typeof SPECIES)[0]) => s.draw + (s.herd - 1) * s.extra
function season(g: Game): string {
  const r = g.z.results[g.z.results.length - 1], t = starTargets(r.season), more = t.find((x) => x > r.total), best = profile.bestSeason[r.season - 1]
  const finale = g.z.phase === 'finale'
  return `<div class="ribbon">Season ${r.season}</div>${stars(r.stars, 'huge')}<div class="score">${r.total}${g.lastBest ? '<em>New best!</em>' : ''}</div>${bars(r.score)}
    <p class="note">${more ? `${more - r.total} more for the next star` : 'Every star earned!'}${best && !g.lastBest && best.total > r.total ? ` · Best ${best.total}` : ''}</p>
    <button class="big go full" data-act="${finale ? 'sheet:finale' : 'sheet:plot'}">${icon(finale ? 'trophy' : 'gate')}<span>${finale ? 'Grand finale' : 'Choose new land'}</span></button>`
}
function plot(g: Game): string {
  return `${head('Choose your new land', false)}<div class="offers">${g.z.offer.map((id) => { const b = BIOMES[id as 'home']; return `<button class="offer b-${id}" data-act="plot:${id}"><b>${b.name}</b><small>${b.blurb}</small><div>${SPECIES.filter((s) => s.biome === id).map((s) => `<span><img src="${thumb(s.id)}" alt="">${s.name}<em>${icon('guest')}+${herdDraw(s)}${s.loves.map((k) => icon(`h${k}`, 'love')).join('')}</em></span>`).join('')}</div></button>` }).join('')}</div><p class="note">Each new animal is worth ${BAL.score.species} points. Prices rise as your zoo grows, and so do the star goals.</p>`
}
function finale(g: Game): string {
  const z = g.z, st = zooStars(z), avg = Math.round(st / BAL.seasons), kinds = [...new Set(z.exhibits.flatMap(kindsOf))]
  const animals = z.exhibits.flatMap(everyone).length
  const title = st >= 27 ? 'A world-famous zoo' : st >= 21 ? 'A beloved zoo' : st >= 14 ? 'A charming zoo' : 'A little zoo with heart'
  return `<div class="ribbon">Grand finale</div><h2 class="fin">${esc(z.name)}</h2><p class="lead mid">${title}</p>${stars(avg, 'huge')}
    <div class="parade"><div>${[...kinds, ...kinds].map((k, i) => `<img src="${thumb(k)}" style="animation-delay:${-i * 0.13}s" alt="">`).join('')}</div></div>
    <div class="facts"><span><b>${zooTotal(z)}</b>points</span><span><b>${st}/30</b>stars</span><span><b>${kinds.length}</b>species</span><span><b>${animals}</b>animals</span></div>
    <div class="row two"><button class="big plain" data-act="sheet:zoos">${icon('plus')}<span>New zoo</span></button><button class="big go" data-act="finish">${icon('paw')}<span>Keep playing</span></button></div>`
}

/* ---------- records, zoos, settings ---------- */
function records(): string {
  const b = profile.bestZoo
  return `${head('Records')}<div class="scroll"><div class="bestzoo">${icon('trophy')}${b ? `<div><b>${esc(b.zoo)}</b><small>${b.total} points · ${b.stars}/30 stars</small></div>` : '<p>Finish a six-season zoo to set a record.</p>'}</div>
    <div class="recs">${profile.bestSeason.map((r, i) => `<div><span>Season ${i + 1}</span>${r ? `${stars(r.stars)}<b>${r.total}</b>` : '<small>Not played yet</small>'}</div>`).join('')}</div></div>`
}
function zoos(_: Game): string {
  return `${head('Your zoos', !ui.titleBack)}<div class="slots">${profile.zoos.map((z, i) => z ? `<div class="slot ${i === profile.active ? 'on' : ''}"><button data-act="load:${i}"><b>${esc(z.name)}</b><small>${z.phase === 'sandbox' ? 'Free play' : `Season ${z.season}, day ${z.day}`} · ${z.exhibits.flatMap(everyone).length} animals</small></button>
      <button class="mini" data-act="wipe:${i}" aria-label="Delete zoo">${icon('trash')}</button></div>` : `<button class="slot empty" data-act="new:${i}">${icon('plus')}<b>New zoo</b></button>`).join('')}</div>
    ${ui.confirm.startsWith('wipe') ? confirm(`Delete ${esc(profile.zoos[Number(ui.confirm.slice(5))]?.name ?? '')} for good?`, 'Delete') : ''}`
}
const confirm = (q: string, yes: string) => `<div class="confirm"><p>${q}</p><div class="row two"><button class="big plain" data-act="no"><span>Keep it</span></button><button class="big danger" data-act="yes"><span>${yes}</span></button></div></div>`
function settings(g: Game): string {
  return `${head('Settings')}<label class="zooname"><small>Zoo name</small><span><input value="${esc(g.z.name)}" maxlength="24" data-zoo autocomplete="off" autocapitalize="words" enterkeyhint="done">${icon('pencil')}</span></label>
    <button class="big go full" data-act="sheet:help">${icon('info')}<span>How it works</span></button>
    <div class="menu"><button data-act="sheet:zoos">${icon('gate')}<span>Your zoos</span></button><button data-act="sheet:records">${icon('trophy')}<span>Records</span></button>
    <button data-act="backup">${icon('share')}<span>Save a backup</span></button><button data-act="restore">${icon('undo')}<span>Load a backup</span></button><button data-act="replayGuide">${icon('hand')}<span>Guide a new zoo</span></button>
    ${isInstalled() ? '' : `<button data-act="sheet:install">${icon('addHome')}<span>Add to Home Screen</span></button>`}</div>
    ${ui.message ? `<p class="note">${ui.message}</p>` : ''}
    ${ui.confirm === 'restore' ? confirm('Replace all zoos and records with this backup?', 'Replace') : ''}`
}

/* ---------- first launch ---------- */
export const isInstalled = () => matchMedia('(display-mode: standalone)').matches || (navigator as { standalone?: boolean }).standalone === true
export const isIOS = () => /iPhone|iPad|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1)
function title(): string {
  return `<div class="logo"><span>${GAME_NAME}</span></div><div class="friends">${['flamingo', 'zebra', 'dolphin', 'otter'].map((s, i) => `<img src="${thumb(s)}" style="animation-delay:${i * 0.12}s" alt="">`).join('')}</div>
    <p class="lead mid">${startedOver ? 'Your zoo just got bigger! There are new habitats to grow and learn, so everyone starts a fresh zoo. Your album and records are safe.' : 'Build happy homes. Meet the babies. Open the gates.'}</p><button class="big go full" data-act="begin">${icon('gate')}<span>Start your zoo</span></button>`
}
function install(): string {
  return `${head('Put it on your Home Screen')}<p class="lead mid">Do this before you start. The installed game keeps its own save, plays full screen and works offline.</p>
    ${isIOS() ? `<ol class="steps"><li><b>1</b><span>Tap ${icon('share')} <em>Share</em> in Safari</span></li><li><b>2</b><span>Choose ${icon('addHome')} <em>Add to Home Screen</em></span></li><li><b>3</b><span>Open ${GAME_NAME} from your Home Screen</span></li></ol>` : `<ol class="steps"><li><b>1</b><span>Open your browser menu</span></li><li><b>2</b><span>Choose <em>Install</em> or <em>Add to Home Screen</em></span></li></ol>`}
    <button class="big plain full" data-act="skipInstall"><span>Play in the browser</span></button>`
}

/** Research is a map of its own, drawn in tree.ts. */
/* ---------- a letter from someone who moved away ---------- */
function letter(g: Game): string {
  const m = g.mail
  if (!m) return ''
  const p = SPECIES_BY_ID[m.species], who = `<b>${p.plural}</b>`, lines = [`My new zoo is lovely. My best friends here are the ${who}!`, `Guess who lives next door? Some ${who}! They are so nice.`, `I made friends with the ${who} today. We watched the sun go down.`]
  return `<div class="letter"><img src="${thumb(m.species)}" alt="${p.name}"><p>Dear ${esc(g.z.name)},</p><p>${lines[m.from.length % lines.length]} You should meet them.</p><p class="sign">Love, ${esc(m.from)}<small>your ${SPECIES_BY_ID[m.kind].name.toLowerCase()}</small></p></div>
  <p class="note big">You can welcome ${p.plural} now.</p><div class="row two"><button class="big plain" data-act="close">How sweet</button><button class="big go" data-act="welcome:${m.species}"><span>Build a home</span></button></div>`
}

const SHEETS: Record<SheetId, (g: Game) => string> = { letter, toys, poster, photo, research: () => '', day, album, family, season, plot, finale, settings, title, install, zoos, records: () => records(), stars: starSheet, guests: guestSheet, why: whySheet, help: helpSheet }
export const FIXED: SheetId[] = ['season', 'plot', 'poster', 'finale', 'title']
export const sheet = (g: Game) => (g.sheet ? SHEETS[g.sheet](g) : '')

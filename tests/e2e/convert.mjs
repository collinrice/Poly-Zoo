/** Zoos saved by every earlier version open with nothing lost. */
import { readFileSync } from 'node:fs'
import { check, phone } from './lib.mjs'
const t = await phone(process.argv[2]), { p } = t, read = (v) => JSON.parse(readFileSync(`tests/fixtures/${v}-zoos.json`, 'utf8')), v1 = read('v1'), v3 = read('v3'), v4 = read('v4'), olds = [v1[0], v3[2], v4[2]]
await t.begin()
await p.evaluate(async (zoos) => {
  await saved()
  const db = await new Promise((ok, no) => { const r = indexedDB.open('polyzoo'); r.onsuccess = () => ok(r.result); r.onerror = no })
  const store = db.objectStoreNames[0], tx = db.transaction(store, 'readwrite')
  // Exactly what the first version stored: no guide or tips fields.
  tx.objectStore(store).put({ v: 1, active: 0, zoos, album: ['zebra'], bestSeason: Array(6).fill(null), bestZoo: null, installSeen: true }, 'profile')
  await new Promise((ok) => (tx.oncomplete = ok)); db.close()
}, olds)
await p.reload(); await p.waitForFunction('window.game'); await t.still()
for (let i = 0; i < 3; i++) {
  await p.evaluate((i) => game.open(profile().zoos[i], i), i); await t.still(); await t.wait(300)
  const z = await t.z(), o = olds[i]
  check(z.v === 5 && z.exhibits.every((e) => e.animals.every((a) => a.trait)) && z.coins === o.coins + 12 * o.over.filter((x) => x > 1).length && z.exhibits.flatMap((e) => e.animals).length === o.exhibits.flatMap((e) => e.animals).length, `zoo ${i + 1}: every animal and coin came along`)
  check(await p.evaluate(() => game.d.list.every((i) => i.spots > 0)), `zoo ${i + 1}: one gate leads to every exhibit`)
  await t.shot(`converted-${i + 1}`)
  await t.act('open'); await t.morning(); check((await t.z()).day === o.day + 1, `zoo ${i + 1}: and it plays on`)
}
check(!t.errors.length, `no console errors ${t.errors.join('; ')}`)
await t.browser.close()

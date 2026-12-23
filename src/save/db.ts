/** A tiny key-value store on IndexedDB. */
const open = () => new Promise<IDBDatabase>((ok, no) => {
  const r = indexedDB.open('polyzoo', 1)
  r.onupgradeneeded = () => r.result.createObjectStore('kv')
  r.onsuccess = () => ok(r.result)
  r.onerror = () => no(r.error)
})
let db: Promise<IDBDatabase> | null = null
const run = async <T>(mode: IDBTransactionMode, f: (s: IDBObjectStore) => IDBRequest<T>): Promise<T> => {
  const d = await (db ??= open())
  return new Promise((ok, no) => {
    const t = d.transaction('kv', mode), r = f(t.objectStore('kv'))
    t.oncomplete = () => ok(r.result)
    t.onerror = t.onabort = () => no(t.error)
  })
}
export const get = <T>(key: string) => run<T | undefined>('readonly', (s) => s.get(key))
export const put = (key: string, value: unknown) => run('readwrite', (s) => s.put(value, key))

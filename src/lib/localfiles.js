// Книги хранятся прямо в браузере (IndexedDB) — открываются мгновенно и не зависят от размера.
// Копия уходит в приватный репозиторий в фоне, чтобы книга была и на других устройствах.
const DB = 'unik-files', STORE = 'files'
function open() {
  return new Promise((ok, no) => { const r = indexedDB.open(DB, 1); r.onupgradeneeded = () => r.result.createObjectStore(STORE); r.onsuccess = () => ok(r.result); r.onerror = () => no(r.error) })
}
export async function localPut(key, blob) {
  const db = await open()
  await new Promise((ok, no) => { const t = db.transaction(STORE, 'readwrite'); t.objectStore(STORE).put(blob, key); t.oncomplete = ok; t.onerror = () => no(t.error) })
}
export async function localGet(key) {
  try { const db = await open(); return await new Promise((ok) => { const q = db.transaction(STORE).objectStore(STORE).get(key); q.onsuccess = () => ok(q.result || null); q.onerror = () => ok(null) }) } catch { return null }
}
export async function localDel(key) {
  try { const db = await open(); await new Promise((ok) => { const t = db.transaction(STORE, 'readwrite'); t.objectStore(STORE).delete(key); t.oncomplete = ok; t.onerror = ok }) } catch { /* ignore */ }
}

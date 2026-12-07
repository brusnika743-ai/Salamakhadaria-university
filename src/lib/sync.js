// Хранилище «Уника».
// Все данные лежат JSON-файлами в ПРИВАТНОМ репозитории GitHub (по умолчанию brusnika743-ai/unik-data).
// Сайт читает и пишет их через GitHub API твоим личным ключом (fine-grained token),
// поэтому Mac и iPhone видят одно и то же. Копия держится в браузере — работает и офлайн.

export const COLLECTIONS = ['subjects', 'modules', 'lectures', 'assignments', 'folders', 'words', 'sources', 'page_translations', 'settings']

const LS = 'unik:'
const cfgKey = LS + 'github'

export function getConfig() {
  try { return JSON.parse(localStorage.getItem(cfgKey) || 'null') } catch { return null }
}
export function setConfig(cfg) {
  if (cfg) localStorage.setItem(cfgKey, JSON.stringify(cfg))
  else localStorage.removeItem(cfgKey)
}
export const isDemo = () => getConfig()?.demo === true

const uid = () => (crypto.randomUUID ? crypto.randomUUID() : Math.random().toString(36).slice(2) + Date.now().toString(36))
const now = () => new Date().toISOString()

// ---------- GitHub API ----------
function b64encode(str) {
  const bytes = new TextEncoder().encode(str)
  let bin = ''
  for (let i = 0; i < bytes.length; i += 0x8000) bin += String.fromCharCode(...bytes.subarray(i, i + 0x8000))
  return btoa(bin)
}
function bytesToB64(bytes) {
  let bin = ''
  for (let i = 0; i < bytes.length; i += 0x8000) bin += String.fromCharCode(...bytes.subarray(i, i + 0x8000))
  return btoa(bin)
}

async function gh(path, opts = {}) {
  const cfg = getConfig()
  const r = await fetch(`https://api.github.com/repos/${cfg.repo}/${path}`, {
    ...opts,
    headers: {
      Authorization: `Bearer ${cfg.token}`,
      Accept: opts.raw ? 'application/vnd.github.raw+json' : 'application/vnd.github+json',
      'X-GitHub-Api-Version': '2022-11-28',
      ...(opts.body ? { 'Content-Type': 'application/json' } : {}),
    },
    cache: 'no-store',
  })
  return r
}

export async function testConnection(cfg) {
  const r = await fetch(`https://api.github.com/repos/${cfg.repo}`, {
    headers: { Authorization: `Bearer ${cfg.token}`, Accept: 'application/vnd.github+json' },
  })
  if (r.status === 401) throw new Error('Ключ не подошёл. Проверь, что скопировала его целиком.')
  if (r.status === 404) throw new Error('Репозиторий не найден или у ключа нет к нему доступа.')
  if (!r.ok) throw new Error(`GitHub ответил ошибкой ${r.status}`)
  const j = await r.json()
  if (!j.permissions?.push) throw new Error('У ключа нет права записи (Contents: Read and write).')
  return j
}

async function readFile(path) {
  const r = await gh(`contents/${path}`)
  if (r.status === 404) return { data: null, sha: null }
  if (!r.ok) throw new Error(`GitHub ${r.status}`)
  const j = await r.json()
  let text
  if (j.content && j.encoding === 'base64') {
    const bin = atob(j.content.replace(/\n/g, ''))
    text = new TextDecoder().decode(Uint8Array.from(bin, (c) => c.charCodeAt(0)))
  } else {
    const raw = await gh(`contents/${path}`, { raw: true })
    text = await raw.text()
  }
  return { data: JSON.parse(text || 'null'), sha: j.sha }
}

async function writeFile(path, content, sha, message) {
  const body = { message: message || `Уник: ${path}`, content: typeof content === 'string' ? b64encode(content) : content.b64 }
  if (sha) body.sha = sha
  const r = await gh(`contents/${path}`, { method: 'PUT', body: JSON.stringify(body) })
  if (r.status === 409 || r.status === 422) return { conflict: true }
  if (!r.ok) throw new Error(`GitHub ${r.status}: ${(await r.text()).slice(0, 200)}`)
  const j = await r.json()
  return { sha: j.content.sha }
}

// ---------- файлы (книги, вложения) ----------
export async function putBinary(file, folder = 'files') {
  const ext = (file.name?.split('.').pop() || 'bin').toLowerCase().replace(/[^a-z0-9]/g, '') || 'bin'
  const path = `${folder}/${uid()}.${ext}`
  if (isDemo()) { fileCache.set(path, file); return path }
  const bytes = new Uint8Array(await file.arrayBuffer())
  const res = await writeFile(path, { b64: bytesToB64(bytes) }, null, `Уник: файл ${file.name || path}`)
  if (res.conflict) throw new Error('Не удалось сохранить файл')
  return path
}
const fileCache = new Map()
export async function getBinary(path) {
  if (fileCache.has(path)) return fileCache.get(path)
  if (isDemo()) return null
  const r = await gh(`contents/${path}`, { raw: true })
  if (!r.ok) throw new Error(`Файл недоступен (${r.status})`)
  let blob = await r.blob()
  // файлы, сохранённые старой версией сайта, были закодированы дважды — чиним на лету
  const head = await blob.slice(0, 8).text()
  if (/^(JVBER|UEsDB|AAAA|iVBOR|\/9j\/)/.test(head)) {
    const bin = atob((await blob.text()).replace(/\s/g, ''))
    blob = new Blob([Uint8Array.from(bin, (c) => c.charCodeAt(0))], { type: blob.type })
  }
  fileCache.set(path, blob)
  return blob
}
export async function deleteBinary(path) {
  if (isDemo() || !path) return
  const r = await gh(`contents/${path}`)
  if (!r.ok) return
  const { sha } = await r.json()
  await gh(`contents/${path}`, { method: 'DELETE', body: JSON.stringify({ message: `Уник: удалён ${path}`, sha }) })
}

// ---------- коллекции ----------
// Каждая коллекция = data/<name>.json: массив записей. Удаление = «надгробие» {id, deleted:true},
// чтобы два устройства правильно сливали изменения.
const state = {}
const listeners = new Set()
let statusListeners = new Set()
export let syncStatus = 'idle' // idle | loading | saving | offline | error
function setStatus(s) { syncStatus = s; statusListeners.forEach((f) => f(s)) }
export function onStatus(f) { statusListeners.add(f); return () => statusListeners.delete(f) }
export function subscribe(f) { listeners.add(f); return () => listeners.delete(f) }
const emit = () => listeners.forEach((f) => f())

function coll(name) {
  if (!state[name]) {
    let cached = null
    try { cached = JSON.parse(localStorage.getItem(LS + 'c:' + name) || 'null') } catch {}
    state[name] = { rows: new Map((cached?.rows || []).map((r) => [r.id, r])), sha: cached?.sha || null, timer: null, saving: null, dirty: false }
  }
  return state[name]
}
function cache(name) {
  const c = coll(name)
  try { localStorage.setItem(LS + 'c:' + name, JSON.stringify({ sha: c.sha, rows: [...c.rows.values()] })) } catch (e) { console.warn('кэш переполнен', e) }
}

function merge(local, remoteRows) {
  for (const r of remoteRows || []) {
    const l = local.get(r.id)
    if (!l || (r.updated_date || '') >= (l.updated_date || '')) local.set(r.id, r)
  }
}

export async function loadAll() {
  if (isDemo()) { COLLECTIONS.forEach(coll); emit(); return }
  setStatus('loading')
  try {
    await Promise.all(COLLECTIONS.map(async (name) => {
      const c = coll(name)
      const { data, sha } = await readFile(`data/${name}.json`)
      if (c.dirty) merge(c.rows, data); else c.rows = new Map((data || []).map((r) => [r.id, r]))
      c.sha = sha
      cache(name)
    }))
    setStatus('idle')
  } catch (e) {
    console.error(e)
    setStatus(navigator.onLine ? 'error' : 'offline')
  }
  emit()
}

function schedule(name) {
  const c = coll(name)
  c.dirty = true
  cache(name)
  emit()
  if (isDemo()) return
  clearTimeout(c.timer)
  c.timer = setTimeout(() => save(name), 1200)
}

async function save(name, attempt = 0) {
  const c = coll(name)
  if (c.saving) { c.timer = setTimeout(() => save(name), 800); return }
  c.saving = true; setStatus('saving')
  try {
    const rows = [...c.rows.values()]
    const res = await writeFile(`data/${name}.json`, JSON.stringify(rows), c.sha)
    if (res.conflict) {
      const { data, sha } = await readFile(`data/${name}.json`)
      merge(c.rows, data); c.sha = sha
      c.saving = false
      if (attempt < 4) return save(name, attempt + 1)
      throw new Error('Не удалось слить изменения')
    }
    c.sha = res.sha; c.dirty = false; cache(name)
    setStatus(Object.values(state).some((x) => x.dirty) ? 'saving' : 'idle')
  } catch (e) {
    console.error(e); setStatus(navigator.onLine ? 'error' : 'offline')
    c.timer = setTimeout(() => save(name), 8000)
  } finally { c.saving = false }
}

export function flushAll() {
  for (const name of Object.keys(state)) if (state[name].dirty && !isDemo()) { clearTimeout(state[name].timer); save(name) }
}
if (typeof window !== 'undefined') {
  window.addEventListener('focus', () => { if (getConfig() && !isDemo() && !Object.values(state).some((c) => c.dirty)) loadAll() })
  window.addEventListener('beforeunload', flushAll)
  document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'hidden') flushAll() })
}

// ---------- API в стиле Base44 ----------
function sortRows(rows, sort) {
  if (!sort) return rows
  const desc = sort.startsWith('-'); const key = desc ? sort.slice(1) : sort
  return [...rows].sort((a, b) => {
    const x = a[key] ?? '', y = b[key] ?? ''
    return (x > y ? 1 : x < y ? -1 : 0) * (desc ? -1 : 1)
  })
}
function entity(name) {
  const live = () => [...coll(name).rows.values()].filter((r) => !r.deleted)
  return {
    all: live,
    list: (sort) => sortRows(live(), sort),
    filter: (where = {}, sort) => sortRows(live().filter((r) => Object.entries(where).every(([k, v]) => (r[k] ?? null) === v)), sort),
    get: (id) => { const r = coll(name).rows.get(id); return r && !r.deleted ? r : null },
    create(data) {
      const t = now()
      const row = { id: uid(), created_date: t, ...data, updated_date: t }
      coll(name).rows.set(row.id, row); schedule(name); return row
    },
    bulkCreate(list) {
      const t = now(); const out = []
      for (const d of list) { const row = { id: uid(), created_date: t, ...d, updated_date: t }; coll(name).rows.set(row.id, row); out.push(row) }
      schedule(name); return out
    },
    update(id, patch) {
      const c = coll(name); const r = c.rows.get(id); if (!r) return null
      const row = { ...r, ...patch, updated_date: now() }
      c.rows.set(id, row); schedule(name); return row
    },
    delete(id) {
      const c = coll(name); if (!c.rows.has(id)) return
      c.rows.set(id, { id, deleted: true, updated_date: now() }); schedule(name)
    },
  }
}

export const db = {
  Subject: entity('subjects'), Module: entity('modules'), Lecture: entity('lectures'), Assignment: entity('assignments'),
  Folder: entity('folders'), Word: entity('words'), Source: entity('sources'), PageTranslation: entity('page_translations'),
  Setting: entity('settings'),
}

export function getSetting(key, def = '') {
  const r = db.Setting.all().find((x) => x.key === key)
  return r ? r.value : (localStorage.getItem(LS + 's:' + key) ?? def)
}
export function setSetting(key, value) {
  localStorage.setItem(LS + 's:' + key, value)
  const r = db.Setting.all().find((x) => x.key === key)
  if (r) db.Setting.update(r.id, { value }); else db.Setting.create({ key, value })
}

export function resetLocal() {
  for (const k of Object.keys(localStorage)) if (k.startsWith(LS)) localStorage.removeItem(k)
}

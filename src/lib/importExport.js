// Экспорт / импорт. Понимает: резервную копию Уника, выгрузку Base44 (Атриум),
// экспорт Атриума и выгрузку словаря Lexicon.
import { db, COLLECTIONS, putBinary } from './sync'
import { imageToDataUrl } from './ai'
import { FILE_HOST } from '../components/Editor'

export function exportAll() {
  const data = {}
  for (const c of COLLECTIONS) {
    if (c === 'settings') continue
    const key = { subjects: 'Subject', modules: 'Module', lectures: 'Lecture', assignments: 'Assignment', folders: 'Folder', words: 'Word', sources: 'Source', page_translations: 'PageTranslation' }[c]
    data[c] = db[key].all()
  }
  return { app: 'unik', version: 1, exported_at: new Date().toISOString(), data }
}

const day = (d) => (d ? String(d).slice(0, 10) : null)

export function importAny(json) {
  const n = { s: 0, m: 0, l: 0, a: 0, w: 0, f: 0 }
  // 1) резервная копия Уника
  if (json?.app === 'unik' && json.data) {
    const map = { subjects: 'Subject', modules: 'Module', lectures: 'Lecture', assignments: 'Assignment', folders: 'Folder', words: 'Word', sources: 'Source', page_translations: 'PageTranslation' }
    for (const [c, rows] of Object.entries(json.data)) {
      const e = db[map[c]]; if (!e) continue
      for (const r of rows) if (!e.get(r.id)) { e.bulkCreate([r]); const k = { subjects: 's', modules: 'm', lectures: 'l', assignments: 'a', words: 'w', folders: 'f' }[c]; if (k) n[k]++ }
    }
    return n
  }
  // 2) выгрузка Base44 {Subject:[], Module:[], Lecture:[], Assignment:[]}
  if (json && Array.isArray(json.Subject)) {
    const sMap = {}, mMap = {}
    for (const s of json.Subject) {
      sMap[s.id] = db.Subject.create({ name: s.name || 'Без названия', description: s.description || '', space: s.space || 'university', course: s.course || 1, semester: s.semester || '', theme: s.theme || 'indigo' }).id; n.s++
    }
    for (const m of json.Module || []) if (sMap[m.subject_id]) { mMap[m.id] = db.Module.create({ subject_id: sMap[m.subject_id], name: m.name || '', order_index: m.order_index || 0, pinned: !!m.pinned }).id; n.m++ }
    for (const l of json.Lecture || []) if (sMap[l.subject_id]) { db.Lecture.create({ subject_id: sMap[l.subject_id], module_id: mMap[l.module_id] || null, title: l.title || '', content: l.content || '', tags: l.tags || [], status: l.status || 'draft', due_date: day(l.due_date) }); n.l++ }
    for (const a of json.Assignment || []) if (sMap[a.subject_id]) { db.Assignment.create({ subject_id: sMap[a.subject_id], title: a.title || '', type: a.type || 'question', priority: a.priority || 2, due_date: day(a.due_date), notes: a.notes || '', completed: !!a.completed }); n.a++ }
    return n
  }
  // 3) экспорт Атриума {app:'atrium', library:[...]}
  const lib = Array.isArray(json) ? json : json?.library
  if (Array.isArray(lib)) {
    for (const s of lib) {
      const subj = db.Subject.create({ name: s.name || 'Без названия', description: s.description || '', space: s.space || 'university', course: s.course || 1, semester: s.semester || '', theme: s.theme || 'indigo' }); n.s++
      const add = (l, module_id = null) => { db.Lecture.create({ subject_id: subj.id, module_id, title: l.title || '', content: l.content || '', tags: l.tags || [], status: l.status || 'draft', due_date: day(l.due_date) }); n.l++ }
      ;(s.modules || []).forEach((m, i) => { const mod = db.Module.create({ subject_id: subj.id, name: m.name || 'Модуль', order_index: m.order_index ?? i }); n.m++; (m.lectures || []).forEach((l) => add(l, mod.id)) })
      ;(s.lectures || []).forEach((l) => add(l))
      ;(s.assignments || []).forEach((a) => { db.Assignment.create({ subject_id: subj.id, title: a.title || '', type: a.type || 'question', priority: a.priority || 2, due_date: day(a.due_date), notes: a.notes || '', completed: !!a.completed }); n.a++ })
    }
    return n
  }
  // 4) словарь Lexicon {folders:[], words:[]}
  if (json && Array.isArray(json.words)) {
    const fMap = {}
    for (const f of json.folders || []) { fMap[f.id] = db.Folder.create({ name: f.name, color: f.color || 'indigo', order_index: n.f }).id; n.f++ }
    db.Word.bulkCreate(json.words.map((w) => ({ ...w, id: undefined, folder_id: fMap[w.folder_id] || null })).map(({ id, ...r }) => r)); n.w += json.words.length
    return n
  }
  throw new Error('Неизвестный формат файла')
}

// Перенос вложений из Base44 к себе (фото → прямо в конспект, остальное → в приватный репозиторий)
const B44 = /https:\/\/base44\.app\/api\/apps\/[^"'\s)<>]+\/files\/[^"'\s)<>]+/g
export function countBase44Files() {
  const all = db.Lecture.all().map((l) => l.content).concat(db.Assignment.all().map((a) => a.notes)).join(' ')
  return new Set(all.match(B44) || []).size
}
export async function migrateBase44Files(onProgress = () => {}) {
  const moved = new Map(); let done = 0, failed = 0
  async function move(url) {
    if (moved.has(url)) return moved.get(url)
    try {
      const r = await fetch(url); if (!r.ok) throw new Error(r.status)
      const blob = await r.blob()
      const name = decodeURIComponent(url.split('/').pop().split('?')[0])
      let out
      if (blob.type.startsWith('image/')) out = await imageToDataUrl(blob, 1600, 0.8)
      else out = `${FILE_HOST}${await putBinary(new File([blob], name, { type: blob.type }))}?name=${encodeURIComponent(name)}`
      moved.set(url, out); done++; onProgress(done, failed); return out
    } catch { failed++; moved.set(url, url); onProgress(done, failed); return url }
  }
  async function fix(text) {
    let out = text || ''
    for (const url of [...new Set(out.match(B44) || [])]) out = out.split(url).join(await move(url))
    return out
  }
  for (const l of db.Lecture.all()) if (B44.test(l.content || '')) { B44.lastIndex = 0; db.Lecture.update(l.id, { content: await fix(l.content) }) }
  for (const a of db.Assignment.all()) if (B44.test(a.notes || '')) { B44.lastIndex = 0; db.Assignment.update(a.id, { notes: await fix(a.notes) }) }
  return { done, failed }
}

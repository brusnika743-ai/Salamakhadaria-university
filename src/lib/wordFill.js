import { db } from './sync'
import { enrichWords } from './ai'

// Тихо дозаполняет «пустые» карточки слов (если ИИ в момент добавления не ответил).
// Заполняет только пустые поля — ничего, что ты написала сама, не перезаписывает.
const FIELDS = ['translation', 'level', 'explanation_en', 'explanation_ru', 'examples', 'similar_words', 'idioms', 'etymology']
const empty = (v) => (Array.isArray(v) ? v.length === 0 : !v)
let running = false

export function incomplete(w) { return empty(w.examples) || empty(w.explanation_en) || empty(w.level) }

export async function fillMissing(limit = 6) {
  if (running) return
  running = true
  try {
    const day = 24 * 3600 * 1000
    const todo = db.Word.all().filter((w) => incomplete(w) && (!w.fill_tried || Date.now() - new Date(w.fill_tried).getTime() > day)).slice(0, limit)
    for (const w of todo) {
      try {
        const [r] = await enrichWords([w.term])
        if (!r) throw new Error('пусто')
        const cur = db.Word.get(w.id); if (!cur) continue
        const patch = { fill_tried: new Date().toISOString() }
        for (const f of FIELDS) if (empty(cur[f]) && !empty(r[f])) patch[f] = r[f]
        if (cur.source_id && !cur.original_text && r.term && r.term.trim().toLowerCase() !== cur.term.trim().toLowerCase()) { patch.original_text = cur.term; patch.term = r.term.trim() }
        db.Word.update(w.id, patch)
      } catch { db.Word.update(w.id, { fill_tried: new Date().toISOString() }) }
      await new Promise((ok) => setTimeout(ok, 1500))
    }
  } finally { running = false }
}

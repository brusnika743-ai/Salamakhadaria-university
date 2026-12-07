// ИИ через Google Gemini прямо из браузера. Ключ хранится в твоём приватном репозитории
// (data/settings.json) и в браузере — в открытый код сайта он не попадает.
import { getSetting } from './sync'
import { enrichFree } from './free'

export const hasAI = () => !!getSetting('gemini_key')

export const DEFAULT_MODEL = 'gemini-3.6-flash'

function parseJson(text) {
  const clean = String(text || '').trim().replace(/^```(?:json)?\s*/i, '').replace(/```$/, '').trim()
  try { return JSON.parse(clean) } catch {}
  const a = clean.search(/[[{]/), b = Math.max(clean.lastIndexOf('}'), clean.lastIndexOf(']'))
  if (a >= 0 && b > a) return JSON.parse(clean.slice(a, b + 1))
  throw new Error('ИИ вернул ответ не в том формате, попробуй ещё раз')
}

export async function invokeLLM({ prompt, schema, images = [] }) {
  const key = getSetting('gemini_key')
  const model = getSetting('gemini_model') || DEFAULT_MODEL
  if (!key) throw new Error('Распознавание фото работает только с ключом Gemini (Настройки → ключ). Словарь и перевод работают без него.')
  const text = schema ? `${prompt}\n\nОтветь ТОЛЬКО валидным JSON по этой JSON-схеме, без пояснений и markdown:\n${JSON.stringify(schema)}` : prompt
  const parts = [{ text }, ...images.map((i) => ({ inline_data: { mime_type: i.mimeType, data: i.data } }))]
  const r = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', 'x-goog-api-key': key },
    body: JSON.stringify({ contents: [{ role: 'user', parts }], generationConfig: { temperature: 0.3, ...(schema ? { responseMimeType: 'application/json' } : {}) } }),
  })
  const data = await r.json().catch(() => ({}))
  if (!r.ok) {
    const m = data?.error?.message || `Ошибка ${r.status}`
    if (r.status === 404) throw new Error(`Модель «${model}» не найдена. Проверь название в Настройках.`)
    if (r.status === 429) throw new Error('Лимит бесплатного Gemini на сейчас исчерпан — подожди минуту.')
    throw new Error(m)
  }
  const out = (data.candidates?.[0]?.content?.parts || []).map((p) => p.text || '').join('')
  return schema ? parseJson(out) : out
}

/** Сжимает картинку и возвращает {mimeType, data} в base64 */
export async function imageToPart(file, max = 1600, quality = 0.82) {
  const dataUrl = await imageToDataUrl(file, max, quality)
  return { mimeType: 'image/jpeg', data: dataUrl.split(',')[1] }
}
export async function imageToDataUrl(fileOrBlob, max = 1600, quality = 0.82) {
  const url = URL.createObjectURL(fileOrBlob)
  try {
    const img = await new Promise((ok, no) => { const i = new Image(); i.onload = () => ok(i); i.onerror = no; i.src = url })
    const k = Math.min(1, max / Math.max(img.width, img.height))
    const c = document.createElement('canvas')
    c.width = Math.round(img.width * k); c.height = Math.round(img.height * k)
    c.getContext('2d').drawImage(img, 0, 0, c.width, c.height)
    return c.toDataURL('image/jpeg', quality)
  } finally { URL.revokeObjectURL(url) }
}

// ---------- Словарь ----------
const WORD_SCHEMA = {
  type: 'object',
  properties: {
    term: { type: 'string' }, translation: { type: 'string' }, level: { type: 'string', enum: ['A1', 'A2', 'B1', 'B2', 'C1', 'C2'] },
    explanation_en: { type: 'string' }, explanation_ru: { type: 'string' },
    examples: { type: 'array', items: { type: 'string' } }, similar_words: { type: 'array', items: { type: 'string' } },
    idioms: { type: 'array', items: { type: 'string' } }, etymology: { type: 'string' },
  },
  required: ['term', 'translation', 'level'],
}
export async function enrichWords(terms) {
  if (hasAI()) { try { return await enrichWordsAI(terms) } catch { /* без ИИ ниже */ } }
  const out = []
  for (const t of terms) out.push(await enrichFree(t))
  return out
}

async function enrichWordsAI(terms) {
  const r = await invokeLLM({
    schema: { type: 'object', properties: { words: { type: 'array', items: WORD_SCHEMA } }, required: ['words'] },
    prompt: `Ты — составитель словаря для русскоязычной студентки-экономиста (английский язык).
Для КАЖДОГО слова или выражения из списка дай:
- term — слово в нормальной форме (как в списке, исправь опечатку если есть);
- translation — точный русский перевод (1–3 варианта через запятую);
- level — уровень CEFR (A1…C2);
- explanation_en — короткое объяснение на простом английском (1–2 предложения);
- explanation_ru — то же по-русски;
- examples — 2 естественных примера употребления на английском;
- similar_words — 3–5 синонимов или близких слов;
- idioms — 0–2 устойчивых выражения с переводом в формате «idiom — перевод» (если нет, пустой массив);
- etymology — происхождение слова в одном предложении по-русски.

Слова: ${JSON.stringify(terms)}`,
  })
  return r.words || []
}

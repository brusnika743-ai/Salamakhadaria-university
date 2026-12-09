// ИИ через Google Gemini прямо из браузера. Ключ хранится в твоём приватном репозитории
// (data/settings.json) и в браузере — в открытый код сайта он не попадает.
import { getSetting } from './sync'
import { enrichFree, phonetic } from './free'


export const DEFAULT_MODEL = 'gemini-3.6-flash'

function parseJson(text) {
  const clean = String(text || '').trim().replace(/^```(?:json)?\s*/i, '').replace(/```$/, '').trim()
  try { return JSON.parse(clean) } catch {}
  const a = clean.search(/[[{]/), b = Math.max(clean.lastIndexOf('}'), clean.lastIndexOf(']'))
  if (a >= 0 && b > a) return JSON.parse(clean.slice(a, b + 1))
  throw new Error('ИИ вернул ответ не в том формате, попробуй ещё раз')
}

// Бесплатный ИИ без ключа (Pollinations). Используется, когда ключа Gemini нет или Gemini не отвечает.
async function invokeFree({ prompt, schema, images = [] }) {
  const text = schema ? `${prompt}\n\nОтветь ТОЛЬКО валидным JSON по этой JSON-схеме, без пояснений и markdown:\n${JSON.stringify(schema)}` : prompt
  const content = images.length
    ? [{ type: 'text', text }, ...images.map((i) => ({ type: 'image_url', image_url: { url: `data:${i.mimeType};base64,${i.data}` } }))]
    : text
  const body = { model: 'openai', messages: [{ role: 'user', content }], ...(schema ? { response_format: { type: 'json_object' } } : {}), private: true, referrer: 'unik-salamakha' }
  let last
  for (let attempt = 0; attempt < 3; attempt++) {
    try {
      const r = await fetch('https://text.pollinations.ai/openai', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) })
      if (r.status === 429 || r.status >= 500) { last = new Error('Сервис перевода занят, пробую ещё раз…'); await new Promise((ok) => setTimeout(ok, 2500 * (attempt + 1))); continue }
      const data = await r.json().catch(() => ({}))
      if (!r.ok) throw new Error(data?.error?.message || data?.error || `Ошибка ${r.status}`)
      const out = data.choices?.[0]?.message?.content || ''
      return schema ? parseJson(out) : out
    } catch (e) { last = e; if (attempt < 2) await new Promise((ok) => setTimeout(ok, 1500)) }
  }
  // запасной путь того же сервиса (простой GET-запрос)
  if (!images.length) {
    try {
      const r = await fetch(`https://text.pollinations.ai/${encodeURIComponent(text.slice(0, 6000))}?model=openai${schema ? '&json=true' : ''}&private=true&referrer=unik-salamakha`)
      if (r.ok) { const out = await r.text(); return schema ? parseJson(out) : out }
    } catch (e) { last = e }
  }
  throw last || new Error('ИИ сейчас не отвечает, попробуй через минуту')
}

export async function invokeLLM(opts) {
  const key = getSetting('gemini_key')
  if (key) {
    try { return await invokeGemini(opts, key) } catch (e) { if (opts.images?.length && !/402|403|429|billing|quota|limit/i.test(e.message)) throw e }
  }
  return invokeFree(opts)
}

async function invokeGemini({ prompt, schema, images = [] }, key) {
  const model = getSetting('gemini_model') || DEFAULT_MODEL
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
  try {
    const [res, ph] = await Promise.all([enrichWordsAI(terms), Promise.all(terms.map((t) => phonetic(t)))])
    if (res.length) return res.map((w, i) => ({ ...w, phonetic: w.phonetic || ph[i] || '' }))
  } catch { /* запасной вариант ниже */ }
  const out = []
  for (const t of terms) out.push(await enrichFree(t))
  return out
}

async function enrichWordsAI(terms) {
  const r = await invokeLLM({
    schema: { type: 'object', properties: { words: { type: 'array', items: WORD_SCHEMA } }, required: ['words'] },
    prompt: `Ты — опытный лексикограф, составляешь англо-русский учебный словарь уровня Oxford Learner's Dictionary + Cambridge Dictionary + Reverso Context для русскоязычной студентки (международные экономические отношения).
Для КАЖДОГО слова или выражения из списка дай:
- term — слово/выражение в НАЧАЛЬНОЙ словарной форме, как оно стоит в Oxford: глаголы и глагольные фразы — инфинитив с to («he advocates for» → «to advocate for», «was taken aback» → «to be taken aback»), существительные — в единственном числе («commodities» → «commodity»), прилагательные — в положительной степени («cheaper» → «cheap»); убери подлежащие, местоимения и случайные слова из выделения, но сохрани предлоги и частицы, без которых меняется смысл; исправь опечатку, если она есть;
- translation — 2–4 самых точных и употребительных русских эквивалента через запятую, от главного к второстепенному, как в хорошем двуязычном словаре (не дословный машинный перевод); для фраз — естественный русский аналог;
- level — уровень CEFR (A1…C2) по шкале Oxford/Cambridge;
- explanation_en — определение в стиле Oxford Learner's Dictionary: простым английским, 1–2 предложения;
- explanation_ru — то же определение по-русски;
- examples — 3 живых примера употребления, как в Reverso Context (из реальной речи, прессы, деловых текстов), каждый в формате «английское предложение — русский перевод»;
- similar_words — 4–6 синонимов или близких по смыслу слов (на английском);
- idioms — 1–3 устойчивых выражения/коллокации с этим словом в формате «expression — перевод» (если их правда нет — пустой массив);
- etymology — происхождение слова одним-двумя предложениями по-русски.
Будь точен: не выдумывай значения, учитывай многозначность.

Слова: ${JSON.stringify(terms)}`,
  })
  return r.words || []
}

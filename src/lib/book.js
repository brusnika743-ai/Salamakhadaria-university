// Чтение PDF/TXT для «Подстрочника» и перевод страниц через ИИ.
import { invokeLLM } from './ai'
import { translateMany, translateWithNote } from './free'

export async function parseBook(blobOrFile, name = '') {
  const buf = await blobOrFile.arrayBuffer()
  if (/\.pdf$/i.test(name) || blobOrFile.type === 'application/pdf') {
    const pdfjs = await import('pdfjs-dist')
    const worker = (await import('pdfjs-dist/build/pdf.worker.min.mjs?url')).default
    pdfjs.GlobalWorkerOptions.workerSrc = worker
    const doc = await pdfjs.getDocument({ data: new Uint8Array(buf) }).promise
    const pages = []
    for (let i = 1; i <= doc.numPages; i++) {
      const tc = await (await doc.getPage(i)).getTextContent()
      let s = ''
      for (const it of tc.items) { s += it.str; s += it.hasEOL ? '\n' : (it.str.endsWith(' ') ? '' : ' ') }
      pages.push(cleanup(s))
    }
    return { pages, pageCount: pages.length }
  }
  // TXT: режем на «страницы» ~2500 символов по абзацам
  const text = new TextDecoder('utf-8').decode(buf)
  const paras = text.split(/\n\s*\n/)
  const pages = []; let cur = ''
  for (const p of paras) {
    if (cur && cur.length + p.length > 2500) { pages.push(cleanup(cur)); cur = '' }
    cur += (cur ? '\n\n' : '') + p
  }
  if (cur.trim()) pages.push(cleanup(cur))
  return { pages, pageCount: pages.length }
}

function cleanup(s) {
  return s.replace(/-\n(\p{Ll})/gu, '$1').replace(/[ \t]+/g, ' ').replace(/ *\n */g, '\n').trim()
}

/** Делит страницу на предложения (как в оригинале — переводим фрагментами). */
export function splitSentences(page) {
  const flat = page.replace(/\n(?!\n)/g, ' ').replace(/\s+/g, ' ').trim()
  if (!flat) return []
  const parts = flat.split(/(?<=[.!?…]["”’)]?)\s+(?=["“(‘]?[A-Z0-9])/)
  const out = []
  for (const p of parts) {
    if (out.length && (out[out.length - 1].length < 25)) out[out.length - 1] += ' ' + p
    else out.push(p)
  }
  return out
}

const PAGE_SCHEMA = {
  type: 'object',
  properties: {
    sentences: { type: 'array', items: { type: 'object', properties: { i: { type: 'number' }, ru: { type: 'string' } }, required: ['i', 'ru'] } },
    terms: { type: 'array', items: { type: 'object', properties: { en: { type: 'string' }, ru: { type: 'string' } }, required: ['en', 'ru'] } },
  },
  required: ['sentences', 'terms'],
}

export async function translatePage(sentences) {
  const frags = sentences.map((en, i) => ({ i, en }))
  try {
  return await invokeLLM({
    schema: PAGE_SCHEMA,
    prompt: `Ты профессиональный переводчик учебной и научной литературы (английский → русский).

Переведи каждый фрагмент на естественный русский язык, точно передавая смысл в контексте книги. Сохраняй терминологию, имена, числа. Ничего не добавляй и не сокращай.

Фрагменты:
${JSON.stringify(frags)}

Верни JSON: переводы всех фрагментов (поле i — индекс фрагмента) и terms — 12–20 ключевых слов или коротких выражений из этих фрагментов, которые полезно запомнить читателю, с точным переводом по контексту (по-русски, 1–3 слова).`,
  })
  } catch {
    const ru = await translateMany(sentences); return { sentences: ru.map((t, i) => ({ i, ru: t })), terms: [] }
  }
}

export async function translateSelection(text, context) {
  try {
  return await invokeLLM({
    schema: { type: 'object', properties: { translation: { type: 'string' }, note: { type: 'string' } }, required: ['translation'] },
    prompt: `Ты переводчик (английский → русский).

Переведи на русский ТОЛЬКО выделенный фрагмент. Контекст дан лишь для того, чтобы выбрать правильное значение в этом месте текста.

Контекст: «${context || '—'}»
Выделено: «${text}»

Если выделено одно слово — дай перевод в этом контексте (при необходимости 2–3 значения через запятую). В note — краткая пометка по-русски (часть речи, форма, употребление), не более 10 слов, или пустая строка.`,
  })
  } catch { return translateWithNote(text) }
}

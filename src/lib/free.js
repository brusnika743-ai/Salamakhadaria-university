// Бесплатный режим без ключей: Google Переводчик (публичный адрес) + Free Dictionary API.
// Работает прямо из браузера, ничего настраивать не нужно.

const GT = 'https://translate.googleapis.com/translate_a/single?client=gtx&dt=t&dt=bd'

async function gt(text, sl = 'auto', tl = 'ru') {
  const r = await fetch(`${GT}&sl=${sl}&tl=${tl}&q=${encodeURIComponent(text)}`)
  if (!r.ok) throw new Error('Переводчик сейчас не отвечает, попробуй через минуту')
  const d = await r.json()
  const main = (d?.[0] || []).map((x) => x?.[0] || '').join('')
  const alts = (d?.[1] || []).map((pos) => ({ pos: pos?.[0], words: pos?.[1] || [] }))
  return { main, alts }
}

/** Перевод одной строки */
export async function translate(text, tl = 'ru') { return (await gt(text, 'auto', tl)).main }

/** Перевод списка строк пачками (сохраняет порядок) */
export async function translateMany(list, tl = 'ru') {
  const out = new Array(list.length).fill('')
  let batch = [], idx = []
  const flush = async () => {
    if (!batch.length) return
    const res = (await gt(batch.join('\n'), 'auto', tl)).main.split('\n')
    if (res.length === batch.length) res.forEach((t, k) => { out[idx[k]] = t.trim() })
    else for (let k = 0; k < batch.length; k++) out[idx[k]] = (await gt(batch[k], 'auto', tl)).main
    batch = []; idx = []
  }
  for (let i = 0; i < list.length; i++) {
    if (batch.join('\n').length + list[i].length > 3500) await flush()
    batch.push(list[i].replace(/\n/g, ' ')); idx.push(i)
  }
  await flush()
  return out
}

/** Перевод выделенного слова с вариантами значений */
async function myMemory(text) {
  const r = await fetch(`https://api.mymemory.translated.net/get?langpair=en|ru&q=${encodeURIComponent(text.slice(0, 480))}`)
  const d = await r.json()
  const t = d?.responseData?.translatedText
  if (!t || /MYMEMORY WARNING|QUERY LENGTH LIMIT/i.test(t)) throw new Error('нет перевода')
  return t
}

export async function quickTranslate(text) {
  let main, alts = []
  try { ({ main, alts } = await gt(text, 'auto', 'ru')) } catch (e) {
    console.warn('Google Переводчик не ответил, пробую запасной', e)
    main = await myMemory(text)
  }
  const POS = { noun: 'сущ.', verb: 'глаг.', adjective: 'прил.', adverb: 'нареч.', preposition: 'предлог', pronoun: 'местоим.', conjunction: 'союз', phrase: 'фраза', interjection: 'межд.', abbreviation: 'сокр.', article: 'артикль', particle: 'частица' }
  const groups = alts.map((a) => ({ pos: POS[a.pos] || a.pos || '', words: a.words.slice(0, 6) })).filter((g) => g.words.length)
  return { main, groups }
}

export async function translateWithNote(text) {
  const { main, alts } = await gt(text)
  const POS = { noun: 'сущ.', verb: 'глаг.', adjective: 'прил.', adverb: 'нареч.', preposition: 'предлог', pronoun: 'местоим.', conjunction: 'союз', phrase: 'фраза' }
  const note = alts.slice(0, 2).map((a) => `${POS[a.pos] || a.pos}: ${a.words.slice(0, 3).join(', ')}`).join('; ')
  return { translation: main, note }
}

const uniq = (arr) => { const seen = new Set(); return arr.filter((x) => { const k = String(x).toLowerCase().trim(); if (!k || seen.has(k)) return false; seen.add(k); return true }) }

/** Полная карточка слова без ИИ */
export async function enrichFree(term) {
  const clean = term.trim()
  const [g, dict] = await Promise.all([
    gt(clean, 'en', 'ru'),
    fetch(`https://api.dictionaryapi.dev/api/v2/entries/en/${encodeURIComponent(clean.toLowerCase())}`).then((r) => (r.ok ? r.json() : null)).catch(() => null),
  ])
  const altWords = g.alts.flatMap((a) => a.words.slice(0, 2))
  const translation = uniq([g.main, ...altWords]).slice(0, 4).join(', ')
  const entry = Array.isArray(dict) ? dict[0] : null
  const meanings = entry?.meanings || []
  const defs = meanings.flatMap((m) => (m.definitions || []).slice(0, 1).map((d) => ({ pos: m.partOfSpeech, ...d })))
  const explanation_en = defs.slice(0, 2).map((d) => `(${d.pos}) ${d.definition}`).join(' ')
  const exEn = uniq(meanings.flatMap((m) => (m.definitions || []).map((d) => d.example).filter(Boolean))).slice(0, 3)
  const exRu = exEn.length ? await translateMany(exEn).catch(() => []) : []
  const examples = exEn.map((e, i) => (exRu[i] ? `${e} — ${exRu[i]}` : e))
  const similar_words = uniq(meanings.flatMap((m) => [...(m.synonyms || []), ...(m.definitions || []).flatMap((d) => d.synonyms || [])])).slice(0, 6)
  return {
    term: clean, translation: translation || g.main, level: '', explanation_en, explanation_ru: '',
    examples, similar_words, idioms: [], etymology: '', phonetic: entry?.phonetic || '',
  }
}

/** Транскрипция из Free Dictionary API */
export async function phonetic(term) {
  if (/\s/.test(term.trim())) return ''
  try { const r = await fetch(`https://api.dictionaryapi.dev/api/v2/entries/en/${encodeURIComponent(term.trim().toLowerCase())}`); if (!r.ok) return ''; const d = await r.json(); return d?.[0]?.phonetic || d?.[0]?.phonetics?.find((p) => p.text)?.text || '' } catch { return '' }
}

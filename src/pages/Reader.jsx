import { useCallback, useEffect, useRef, useState } from 'react'
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom'
import { Upload, Trash2, ChevronLeft, ChevronRight, Loader2, BookmarkPlus, Check, BookOpen } from 'lucide-react'
import { useStore } from '../lib/store'
import { db, putBinary, getBinary, deleteBinary } from '../lib/sync'
import { parseBook, splitSentences, translatePage, translateSelection } from '../lib/book'
import { Page, Section, Group, Empty } from '../components/ui'

const norm = (s) => (s || '').replace(/[“”„«»]/g, '"').replace(/[’‘]/g, "'").replace(/\s+/g, ' ').trim().toLowerCase()
const bookCache = new Map()

export function booksFolder() {
  let f = db.Folder.all().find((x) => x.system === 'books')
  if (!f) f = db.Folder.create({ name: 'Из книг (Читалка)', color: 'clay', system: 'books', order_index: 99 })
  return f
}

function Library() {
  const { tick } = useStore(); void tick
  const nav = useNavigate()
  const sources = db.Source.list('-updated_date')
  const [busy, setBusy] = useState(false); const [err, setErr] = useState('')
  const input = useRef(null)
  async function onFile(file) {
    if (!file) return
    setBusy(true); setErr('')
    try {
      const parsed = await parseBook(file, file.name)
      const file_uri = await putBinary(file, 'books')
      const s = db.Source.create({ title: file.name.replace(/\.[^.]+$/, ''), file_name: file.name, file_uri, page_count: parsed.pageCount, format: /\.pdf$/i.test(file.name) ? 'pdf' : 'text', last_page: 1 })
      bookCache.set(s.id, parsed.pages); nav(`/reader/${s.id}`)
    } catch (e) { console.error(e); setErr('Не удалось прочитать файл. Подходят PDF и TXT.') }
    setBusy(false)
  }
  function remove(s) { if (confirm(`Удалить «${s.title}»?`)) { db.Source.delete(s.id); deleteBinary(s.file_uri) } }
  return (
    <Page title="Читалка" eyebrow="Английские книги с переводом по предложениям" actions={[{ icon: Upload, text: 'Книга', primary: true, onClick: () => input.current?.click() }]}>
      <input ref={input} type="file" accept=".pdf,.txt,application/pdf,text/plain" hidden onChange={(e) => { onFile(e.target.files?.[0]); e.target.value = '' }} />
      <Section>
        <button onClick={() => input.current?.click()} onDragOver={(e) => e.preventDefault()} onDrop={(e) => { e.preventDefault(); onFile(e.dataTransfer.files?.[0]) }}
          className="flex w-full flex-col items-center gap-2 rounded-[26px] border-2 border-dashed border-hair bg-group px-6 py-10 text-center lg:rounded-[12px]">
          {busy ? <Loader2 size={26} className="animate-spin text-icon" /> : <BookOpen size={26} className="text-icon" />}
          <span className="text-[17px] lg:text-[15px]">Добавь книгу на английском — PDF или TXT</span>
          <span className="max-w-md text-[13px] lg:text-[14px] text-sec">Переводится постранично: пока читаешь страницу, готовится следующая. Выделяй слово или фразу — появится перевод по контексту.</span>
        </button>
        {err && <p className="mt-2 text-[13px] lg:text-[14px] text-due">{err}</p>}
      </Section>
      <Section title="Мои книги">
        {sources.length ? <Group>{sources.map((s) => (
          <div key={s.id} className="row">
            <span className="flex h-9 w-9 items-center justify-center rounded-lg bg-sel text-white"><BookOpen size={17} /></span>
            <Link to={`/reader/${s.id}`} className="min-w-0 flex-1"><span className="block truncate text-[17px] lg:text-[15px] lg:font-medium">{s.title}</span><span className="text-[13px] text-sec lg:text-[13px]">стр. {s.last_page || 1} из {s.page_count} · {s.format === 'pdf' ? 'PDF' : 'TXT'}</span></Link>
            <button aria-label="Удалить книгу" className="p-2 text-ter hover:text-due" onClick={() => remove(s)}><Trash2 size={16} /></button>
          </div>
        ))}</Group> : <Empty>Пока нет книг</Empty>}
      </Section>
    </Page>
  )
}

function Book({ id }) {
  const [params, setParams] = useSearchParams()
  const source = db.Source.get(id)
  const [pages, setPages] = useState(bookCache.get(id) || null)
  const [err, setErr] = useState('')
  const [page, setPage] = useState(Number(params.get('page')) || source?.last_page || 1)
  const [tr, setTr] = useState({})
  const [pop, setPop] = useState(null)
  const busy = useRef(new Set()); const cache = useRef(new Map())
  const [savedKeys, setSavedKeys] = useState(() => new Set(db.Word.all().filter((w) => w.source_id === id).map((w) => norm(w.term))))

  useEffect(() => {
    if (pages || !source) return
    getBinary(source.file_uri).then((b) => { if (!b) throw new Error('Файл книги недоступен'); return parseBook(b, source.file_name) })
      .then((p) => { bookCache.set(id, p.pages); setPages(p.pages) }).catch((e) => setErr(e.message))
  }, [id]) // eslint-disable-line

  const sents = (n) => (pages ? splitSentences(pages[n - 1] || '') : [])
  const ensure = useCallback(async (n) => {
    const s = sents(n); if (!s.length || busy.current.has(n)) return
    busy.current.add(n); setTr((p) => ({ ...p, [n]: { loading: true } }))
    try {
      let row = db.PageTranslation.filter({ source_id: id, page_number: n })[0]
      if (!row) {
        const r = await translatePage(s); const m = new Map((r.sentences || []).map((x) => [x.i, x.ru]))
        row = db.PageTranslation.create({ source_id: id, page_number: n, sentences: s.map((en, i) => ({ en, ru: m.get(i) || '' })), terms: r.terms || [] })
      }
      setTr((p) => ({ ...p, [n]: { sentences: row.sentences, terms: row.terms } }))
    } catch (e) { busy.current.delete(n); setTr((p) => ({ ...p, [n]: { error: e.message } })) }
  }, [pages, id]) // eslint-disable-line

  useEffect(() => { if (!pages) return; ensure(page); if (page < pages.length) ensure(page + 1) }, [pages, page]) // eslint-disable-line

  if (!source) return <Page title="Книга не найдена" back={{ to: '/reader', label: 'Читалка' }} />
  const total = pages?.length || source.page_count
  function go(n) {
    const p = Math.max(1, Math.min(total, n)); setPage(p); setPop(null); window.scrollTo({ top: 0 })
    setParams({ page: String(p) }, { replace: true }); db.Source.update(id, { last_page: p })
  }
  async function onUp() {
    const sel = window.getSelection(); const text = sel?.toString().trim()
    if (!text || text.length > 400) return
    const node = sel.anchorNode?.parentElement?.closest('[data-en]')
    const context = node?.dataset.en || ''
    const rect = sel.getRangeAt(0).getBoundingClientRect(); const key = norm(text)
    const base = { text, context, x: rect.left + rect.width / 2, y: rect.bottom + window.scrollY + 10 }
    if (cache.current.has(key)) return setPop({ ...base, ...cache.current.get(key) })
    setPop({ ...base, loading: true })
    try { const r = await translateSelection(text, context); const v = { main: r.translation, note: r.note || '' }; cache.current.set(key, v); setPop((p) => p && norm(p.text) === key ? { ...p, ...v, loading: false } : p) }
    catch { setPop((p) => p && norm(p.text) === key ? { ...p, loading: false, error: true } : p) }
  }
  function saveWord() {
    if (!pop?.main) return
    const f = booksFolder()
    db.Word.create({ term: pop.text, translation: pop.main, explanation_ru: pop.note, examples: pop.context ? [pop.context] : [], folder_id: f.id, source_id: id, source_title: source.title, page_number: page, level: null, similar_words: [], idioms: [] })
    setSavedKeys((s) => new Set(s).add(norm(pop.text)))
  }

  const cur = tr[page]; const list = sents(page)
  return (
    <Page hideTitle back={{ to: '/reader', label: 'Книги' }} toolbarTitle={source.title}
      actions={[{ node: <span className="text-[12px] lg:text-[13px] text-ter">{cur?.loading ? 'готовлю перевод…' : cur?.error ? '' : cur?.sentences ? 'перевод готов' : ''}</span> }, { icon: ChevronLeft, label: 'Назад', onClick: () => go(page - 1), disabled: page <= 1 }, { text: `${page} / ${total}`, label: 'Страница', onClick: () => { const n = Number(prompt('Перейти на страницу', page)); if (n) go(n) } }, { icon: ChevronRight, label: 'Дальше', onClick: () => go(page + 1), disabled: page >= total }]}
      contentClass="px-5 lg:px-8">
      <div className="mx-auto max-w-[1000px] lg:grid lg:grid-cols-[minmax(0,1fr)_240px] lg:gap-10">
        <article onMouseUp={onUp} onTouchEnd={() => setTimeout(onUp, 50)} className="pt-2 lg:pt-6">
          <div className="text-[15px] text-sec lg:text-[15px]">{source.title}</div>
          {!pages && !err && <p className="mt-6 flex items-center gap-2 text-sec"><Loader2 size={16} className="animate-spin" />Открываю книгу…</p>}
          {err && <p className="mt-6 text-due">{err}</p>}
          {cur?.error && <p className="mt-3 rounded-lg bg-duebg px-3 py-2 text-[13px] lg:text-[14px] text-due">{cur.error}</p>}
          {list.map((en, i) => (
            <div key={i} data-en={en} className="py-2">
              <p className="font-serif text-[19px] leading-[1.5]">{en}</p>
              {cur?.sentences?.[i]?.ru && <p className="mt-0.5 text-[15px] leading-[1.45] text-sec lg:text-[15px]">{cur.sentences[i].ru}</p>}
            </div>
          ))}
          {pages && <div className="mt-8 flex items-center justify-center gap-3 pb-6">
            <button className="btn-plain" disabled={page <= 1} onClick={() => go(page - 1)}><ChevronLeft size={16} />Назад</button>
            <span className="text-[13px] lg:text-[14px] tabular-nums text-sec">стр. {page} из {total}</span>
            <button className="btn-plain" disabled={page >= total} onClick={() => go(page + 1)}>Дальше<ChevronRight size={16} /></button>
          </div>}
        </article>
        <aside className="hidden lg:block lg:pt-6">
          {cur?.terms?.length > 0 && (<>
            <div className="text-[13px] lg:text-[14px] font-semibold">Слова страницы</div><div className="mb-2 text-[12px] lg:text-[13px] text-sec">Подобраны по контексту</div>
            {cur.terms.map((t, i) => <div key={i} className="flex justify-between gap-3 py-1.5 text-[13px] lg:text-[14px]" style={i ? { boxShadow: 'inset 0 0.5px 0 var(--hair)' } : undefined}><span className="font-medium">{t.en}</span><span className="text-right text-sec">{t.ru}</span></div>)}
          </>)}
        </aside>
      </div>

      {pop && (<>
        <div className="fixed inset-0 z-40" onClick={() => setPop(null)} />
        <div className="fixed inset-x-2.5 bottom-[calc(10px+env(safe-area-inset-bottom))] z-50 rounded-[30px] bg-raised p-4 lg:absolute lg:inset-x-auto lg:bottom-auto lg:w-[290px] lg:rounded-[14px]"
          style={{ boxShadow: '0 0 0 0.5px rgba(0,0,0,0.15), 0 10px 30px rgba(0,0,0,0.2)', ...(window.innerWidth >= 1024 ? { left: Math.max(260, Math.min(pop.x - 145, window.innerWidth - 300)), top: pop.y } : {}) }}>
          <div className="mx-auto -mt-1 mb-2 h-[5px] w-9 rounded-full bg-track lg:hidden" />
          <div className="line-clamp-2 text-[14px] text-sec lg:text-[13px]">{pop.text}</div>
          {pop.loading ? <div className="mt-2 flex items-center gap-2 text-[15px]"><Loader2 size={15} className="animate-spin" />перевожу…</div>
            : pop.error ? <div className="mt-2 text-[14px] text-due">Не удалось перевести</div>
            : <>
              <div className="mt-0.5 text-[22px] font-semibold lg:text-[16px]">{pop.main}</div>
              {pop.note && <div className="text-[14px] text-sec lg:text-[13px]">{pop.note}</div>}
              <button onClick={saveWord} disabled={savedKeys.has(norm(pop.text))} className="btn-primary mt-3 !h-11 w-full text-[17px] lg:!h-8 lg:w-auto lg:text-[15px]">
                {savedKeys.has(norm(pop.text)) ? <><Check size={16} />В словаре</> : <><BookmarkPlus size={16} />В словарь</>}
              </button>
            </>}
        </div>
      </>)}
    </Page>
  )
}

export default function Reader() {
  const { id } = useParams()
  return id ? <Book id={id} /> : <Library />
}

import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom'
import { Upload, Trash2, ChevronLeft, ChevronRight, Loader2, BookmarkPlus, Check, BookOpen, CloudOff, ZoomIn, ZoomOut } from 'lucide-react'
import { useStore } from '../lib/store'
import { db, putBinary, getBinary, deleteBinary } from '../lib/sync'
import { localPut, localGet, localDel } from '../lib/localfiles'
import { quickTranslate } from '../lib/free'
import { enrichWords } from '../lib/ai'
import { translateSelection } from '../lib/book'
import { COLORS } from '../lib/utils'
import { Page, Section, Group, Empty } from '../components/ui'

const norm = (s) => (s || '').replace(/[“”„«»]/g, '"').replace(/[’‘]/g, "'").replace(/\s+/g, ' ').trim().toLowerCase()
const docs = new Map() // id -> { kind: 'pdf', doc } | { kind: 'text', pages }
const uploading = new Set() // книги, копия которых сейчас уходит в репозиторий

/** Папка словаря с названием книги */
export function bookFolder(source) {
  let f = db.Folder.all().find((x) => x.source_id === source.id)
  if (!f) {
    const keys = Object.keys(COLORS)
    f = db.Folder.create({ name: source.title, color: keys[db.Folder.all().length % keys.length], source_id: source.id, order_index: db.Folder.all().length })
  }
  return f
}
// для совместимости со старым кодом
export const booksFolder = () => db.Folder.all().find((x) => x.system === 'books')

async function loadPdfjs() {
  const pdfjs = await import('pdfjs-dist')
  if (!pdfjs.GlobalWorkerOptions.workerSrc) pdfjs.GlobalWorkerOptions.workerSrc = (await import('pdfjs-dist/build/pdf.worker.min.mjs?url')).default
  return pdfjs
}
function textPages(text) {
  const paras = text.replace(/\r/g, '').split(/\n\s*\n/)
  const pages = []; let cur = ''
  for (const p of paras) { if (cur && cur.length + p.length > 3000) { pages.push(cur); cur = '' } cur += (cur ? '\n\n' : '') + p.trim() }
  if (cur.trim()) pages.push(cur)
  return pages
}
async function openBook(source) {
  if (docs.has(source.id)) return docs.get(source.id)
  let blob = await localGet(source.id)
  if (blob && source.format === 'pdf' && (await blob.slice(0, 4).text()) !== '%PDF') blob = null // испорченная копия — берём заново
  if (!blob && source.file_uri) { blob = await getBinary(source.file_uri); if (blob) localPut(source.id, blob).catch(() => {}) }
  if (!blob) throw new Error('Файл книги есть только на том устройстве, где его загрузили. Загрузи книгу здесь ещё раз.')
  let d
  if (source.format === 'pdf') {
    const pdfjs = await loadPdfjs()
    d = { kind: 'pdf', doc: await pdfjs.getDocument({ data: new Uint8Array(await blob.arrayBuffer()) }).promise }
  } else d = { kind: 'text', pages: textPages(await blob.text()) }
  docs.set(source.id, d)
  return d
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
      const isPdf = /\.pdf$/i.test(file.name) || file.type === 'application/pdf'
      let pageCount
      if (isPdf) { const pdfjs = await loadPdfjs(); const doc = await pdfjs.getDocument({ data: new Uint8Array(await file.arrayBuffer()) }).promise; pageCount = doc.numPages; doc.destroy() }
      else pageCount = textPages(await file.text()).length
      const s = db.Source.create({ title: file.name.replace(/\.[^.]+$/, ''), file_name: file.name, file_uri: null, page_count: pageCount, format: isPdf ? 'pdf' : 'text', last_page: 1, size: file.size })
      await localPut(s.id, file)
      // копия в приватный репозиторий — в фоне
      uploading.add(s.id)
      putBinary(file, 'books').then((uri) => db.Source.update(s.id, { file_uri: uri, upload_failed: false })).catch(() => db.Source.update(s.id, { upload_failed: true })).finally(() => uploading.delete(s.id))
      nav(`/reader/${s.id}`)
    } catch (e) { console.error(e); setErr('Не удалось открыть файл. Подходят PDF (с текстом, не скан) и TXT.') }
    setBusy(false)
  }
  function remove(s) { if (confirm(`Удалить «${s.title}»? Слова из неё в словаре останутся.`)) { db.Source.delete(s.id); localDel(s.id); docs.delete(s.id); if (s.file_uri) deleteBinary(s.file_uri) } }
  return (
    <Page title="Читалка" eyebrow="Книги на английском — выделяй и сразу видишь перевод" actions={[{ icon: Upload, text: 'Книга', primary: true, onClick: () => input.current?.click() }]}>
      <input ref={input} type="file" accept=".pdf,.txt,application/pdf,text/plain" hidden onChange={(e) => { onFile(e.target.files?.[0]); e.target.value = '' }} />
      <Section>
        <button onClick={() => input.current?.click()} onDragOver={(e) => e.preventDefault()} onDrop={(e) => { e.preventDefault(); onFile(e.dataTransfer.files?.[0]) }}
          className="flex w-full flex-col items-center gap-2 rounded-[26px] border-2 border-dashed border-hair bg-group px-6 py-10 text-center lg:rounded-[12px]">
          {busy ? <Loader2 size={26} className="animate-spin text-icon" /> : <BookOpen size={26} className="text-icon" />}
          <span className="text-[17px] lg:text-[16px]">{busy ? 'Открываю книгу…' : 'Добавь книгу — PDF или TXT, любого размера'}</span>
          <span className="max-w-md text-[13px] lg:text-[14px] text-sec">Книга открывается как есть, в оригинале. Выдели слово, фразу или абзац — сразу появится перевод, и его можно сохранить в словарь, в папку с названием книги.</span>
        </button>
        {err && <p className="mt-2 text-[13px] lg:text-[14px] text-due">{err}</p>}
      </Section>
      <Section title="Мои книги">
        {sources.length ? <Group>{sources.map((s) => (
          <div key={s.id} className="row">
            <span className="flex h-9 w-9 items-center justify-center rounded-lg bg-sel text-white"><BookOpen size={17} /></span>
            <Link to={`/reader/${s.id}`} className="min-w-0 flex-1"><span className="block truncate text-[17px] lg:text-[15px] lg:font-medium">{s.title}</span>
              <span className="flex items-center gap-1.5 text-[13px] text-sec">стр. {s.last_page || 1} из {s.page_count} · {s.format === 'pdf' ? 'PDF' : 'TXT'}{uploading.has(s.id) ? <><Loader2 size={12} className="animate-spin" />сохраняю копию…</> : s.file_uri ? <><Check size={12} />на всех устройствах</> : s.upload_failed ? <><CloudOff size={12} />только на этом устройстве</> : null}</span></Link>
            <button aria-label="Удалить книгу" className="p-2 text-ter hover:text-due" onClick={() => remove(s)}><Trash2 size={16} /></button>
          </div>
        ))}</Group> : <Empty>Пока нет книг</Empty>}
      </Section>
    </Page>
  )
}

/** Одна страница PDF: картинка страницы + невидимый слой текста для выделения */
function PdfPage({ doc, n, width, shown, aspect, active }) {
  const box = useRef(null)
  const [h, setH] = useState(null)
  const [ready, setReady] = useState(false)
  useEffect(() => {
    if (!active) { setReady(false); if (box.current) box.current.innerHTML = ''; return }
    let cancelled = false, task, tl
    ;(async () => {
      const pdfjs = await loadPdfjs()
      const page = await doc.getPage(n)
      const base = page.getViewport({ scale: 1 })
      const scale = width / base.width
      const vp = page.getViewport({ scale })
      if (cancelled) return
      setH(vp.height)
      const el = box.current; el.innerHTML = ''
      el.style.setProperty('--scale-factor', scale); el.style.setProperty('--total-scale-factor', scale)
      const canvas = document.createElement('canvas'); const dpr = window.devicePixelRatio || 1
      canvas.width = Math.floor(vp.width * dpr); canvas.height = Math.floor(vp.height * dpr)
      canvas.style.width = `${vp.width}px`; canvas.style.height = `${vp.height}px`; canvas.style.display = 'block'
      el.appendChild(canvas)
      task = page.render({ canvasContext: canvas.getContext('2d'), viewport: vp, transform: dpr !== 1 ? [dpr, 0, 0, dpr, 0, 0] : undefined })
      await task.promise
      if (cancelled) return
      const layer = document.createElement('div'); layer.className = 'textLayer'; el.appendChild(layer)
      tl = new pdfjs.TextLayer({ textContentSource: page.streamTextContent(), container: layer, viewport: vp })
      await tl.render()
      if (!cancelled) setReady(true)
    })().catch((e) => { if (e?.name !== 'RenderingCancelledException') console.error(e) })
    return () => { cancelled = true; try { task?.cancel() } catch { /* */ } try { tl?.cancel() } catch { /* */ } }
  }, [doc, n, width, active])
  return (
    <div data-page={n} className="relative mx-auto mb-4 overflow-hidden rounded-[6px] bg-white shadow-[0_0_0_0.5px_rgba(0,0,0,0.12),0_6px_24px_rgba(20,30,60,0.10)]" style={{ width: shown, height: (h ? h * (shown / width) : shown * aspect) }}>
      <div ref={box} className="relative origin-top-left" style={shown !== width ? { transform: `scale(${shown / width})` } : undefined} />
      {!ready && <div className="absolute inset-0 flex items-center justify-center text-[13px] text-ter">{active ? <Loader2 size={20} className="animate-spin" /> : `стр. ${n}`}</div>}
    </div>
  )
}

function Book({ id }) {
  const { tick } = useStore(); void tick
  const [params, setParams] = useSearchParams()
  const source = db.Source.get(id)
  const [book, setBook] = useState(docs.get(id) || null)
  const [err, setErr] = useState('')
  const [page, setPage] = useState(Number(params.get('page')) || source?.last_page || 1)
  const [pop, setPop] = useState(null)
  const [baseW, setBaseW] = useState(800)
  const [zoom, setZoomRaw] = useState(() => Number(localStorage.getItem('unik:readerZoom')) || 1)
  const shownW = Math.round(baseW * zoom)
  const [width, setWidth] = useState(shownW) // ширина, в которой реально отрисованы страницы
  const setZoom = (fn) => setZoomRaw((z) => { const v = Math.min(3, Math.max(0.6, typeof fn === 'function' ? fn(z) : fn)); try { localStorage.setItem('unik:readerZoom', String(v)) } catch { /* */ } return v })
  const outer = useRef(null)
  const anchor = useRef(null)
  const rangeRef = useRef(null)
  const wrap = useRef(null)
  const cache = useRef(new Map())
  const [aspect, setAspect] = useState(1.3)
  const scrolledInit = useRef(false)
  const [savedKeys, setSavedKeys] = useState(() => new Set(db.Word.all().filter((w) => w.source_id === id).map((w) => norm(w.term))))

  useEffect(() => { if (!book && source) openBook(source).then(setBook).catch((e) => setErr(e.message)) }, [id]) // eslint-disable-line
  useEffect(() => { if (book?.kind === 'pdf') book.doc.getPage(1).then((p) => { const v = p.getViewport({ scale: 1 }); setAspect(v.height / v.width) }) }, [book])
  // при открытии — прокрутить к странице, где остановилась
  useEffect(() => {
    if (!book || scrolledInit.current) return
    const t = setTimeout(() => { scrolledInit.current = true; if (page > 1) document.querySelector(`[data-page="${page}"]`)?.scrollIntoView({ block: 'start' }); window.scrollBy(0, -64) }, 150)
    return () => clearTimeout(t)
  }, [book, aspect]) // eslint-disable-line
  // какая страница сейчас на экране
  useEffect(() => {
    if (!book) return
    let raf = 0, saveT = 0
    const onScroll = () => {
      cancelAnimationFrame(raf)
      raf = requestAnimationFrame(() => {
        const y = window.innerHeight * 0.4
        const el = [...document.querySelectorAll('[data-page]')].find((e) => { const r = e.getBoundingClientRect(); return r.top <= y && r.bottom >= y })
        if (!el) return
        const n = Number(el.dataset.page)
        setPage((p) => (p === n ? p : n))
        clearTimeout(saveT); saveT = setTimeout(() => { if (scrolledInit.current) { db.Source.update(id, { last_page: n }); setParams({ page: String(n) }, { replace: true }) } }, 1200)
      })
    }
    window.addEventListener('scroll', onScroll, { passive: true }); onScroll()
    return () => { window.removeEventListener('scroll', onScroll); cancelAnimationFrame(raf); clearTimeout(saveT) }
  }, [book]) // eslint-disable-line
  useEffect(() => {
    const el = outer.current; if (!el) return
    let t; const ro = new ResizeObserver(([e]) => { clearTimeout(t); t = setTimeout(() => setBaseW(Math.min(860, Math.floor(e.contentRect.width))), 150) })
    ro.observe(el); return () => { ro.disconnect(); clearTimeout(t) }
  }, [book])
  // перерисовываем страницы в новом масштабе, когда масштаб перестал меняться
  useEffect(() => { const t = setTimeout(() => setWidth(shownW), 220); return () => clearTimeout(t) }, [shownW])
  // при смене масштаба остаёмся на том же месте страницы
  const prevShown = useRef(shownW)
  useLayoutEffect(() => {
    const a = anchor.current; const old = prevShown.current; prevShown.current = shownW
    if (!a || old === shownW) return
    const el = document.querySelector(`[data-page="${a.n}"]`); if (!el) return
    const r = el.getBoundingClientRect()
    window.scrollTo({ top: window.scrollY + r.top + a.frac * r.height - a.y })
    const w = wrap.current; if (w) w.scrollLeft = (w.scrollWidth - w.clientWidth) / 2
  }, [shownW])
  // щипок на тачпаде / Cmd+ и Cmd− — масштабируем книгу, а не весь сайт
  useEffect(() => {
    const remember = () => {
      const y = window.innerHeight * 0.4
      const el = [...document.querySelectorAll('[data-page]')].find((e) => { const r = e.getBoundingClientRect(); return r.top <= y && r.bottom >= y })
      if (el) { const r = el.getBoundingClientRect(); anchor.current = { n: el.dataset.page, frac: (y - r.top) / r.height, y } }
    }
    const wheel = (e) => { if (!e.ctrlKey) return; e.preventDefault(); remember(); setZoom((z) => z * Math.exp(-Math.max(-25, Math.min(25, e.deltaY)) * 0.012)) }
    const key = (e) => {
      if (!(e.metaKey || e.ctrlKey)) return
      if (e.key === '=' || e.key === '+') { e.preventDefault(); remember(); setZoom((z) => z * 1.15) }
      else if (e.key === '-') { e.preventDefault(); remember(); setZoom((z) => z / 1.15) }
      else if (e.key === '0') { e.preventDefault(); remember(); setZoom(1) }
    }
    window.addEventListener('wheel', wheel, { passive: false }); window.addEventListener('keydown', key)
    return () => { window.removeEventListener('wheel', wheel); window.removeEventListener('keydown', key) }
  }, []) // eslint-disable-line
  // окошко перевода держится у выделенного текста при прокрутке и масштабе
  useEffect(() => {
    if (!pop) return
    let raf = 0
    const upd = () => { cancelAnimationFrame(raf); raf = requestAnimationFrame(() => {
      const rg = rangeRef.current
      if (!rg || !rg.startContainer?.isConnected) return
      const r = rg.getBoundingClientRect(); if (!r.width && !r.height) return
      setPop((p) => (p ? { ...p, x: r.left + r.width / 2, y: r.bottom + 10 } : p))
    }) }
    window.addEventListener('scroll', upd, { passive: true }); window.addEventListener('resize', upd)
    return () => { window.removeEventListener('scroll', upd); window.removeEventListener('resize', upd); cancelAnimationFrame(raf) }
  }, [!!pop]) // eslint-disable-line
  // телефон: перевод после долгого нажатия и выделения
  useEffect(() => {
    let t; const f = () => { clearTimeout(t); t = setTimeout(() => { if (window.matchMedia('(pointer: coarse)').matches) onUp() }, 700) }
    document.addEventListener('selectionchange', f); return () => { document.removeEventListener('selectionchange', f); clearTimeout(t) }
  }) // eslint-disable-line

  if (!source) return <Page title="Книга не найдена" back={{ to: '/reader', label: 'Читалка' }} />
  const total = book?.kind === 'pdf' ? book.doc.numPages : book?.pages?.length || source.page_count
  function go(n) {
    const p = Math.max(1, Math.min(total, n)); setPage(p); setPop(null); window.getSelection()?.removeAllRanges()
    const el = document.querySelector(`[data-page="${p}"]`)
    if (el) window.scrollTo({ top: el.getBoundingClientRect().top + window.scrollY - 64, behavior: Math.abs(p - page) > 3 ? 'auto' : 'smooth' })
    setParams({ page: String(p) }, { replace: true }); db.Source.update(id, { last_page: p })
  }
  useEffect(() => {
    const k = (e) => { if (e.target.closest?.('input,textarea')) return; if (e.key === 'ArrowRight') go(page + 1); if (e.key === 'ArrowLeft') go(page - 1) }
    window.addEventListener('keydown', k); return () => window.removeEventListener('keydown', k)
  })

  async function onUp() {
    const sel = window.getSelection(); const text = sel?.toString().replace(/\s+/g, ' ').trim()
    if (!text || text.length > 4000 || !wrap.current?.contains(sel.anchorNode)) return
    const rect = sel.getRangeAt(0).getBoundingClientRect(); const key = norm(text)
    if (pop && norm(pop.text) === key) return
    const pg = Number(sel.anchorNode?.parentElement?.closest('[data-page]')?.dataset.page) || page
    rangeRef.current = sel.getRangeAt(0).cloneRange()
    const base = { text, page: pg, x: rect.left + rect.width / 2, y: rect.bottom + 10 }
    if (cache.current.has(key)) return setPop({ ...base, ...cache.current.get(key) })
    setPop({ ...base, loading: true })
    try {
      let r
      try { r = await quickTranslate(text) } catch (e) { console.warn(e); const t = await translateSelection(text, ''); r = { main: t.translation, groups: [] } }
      const v = { main: r.main, groups: text.split(' ').length <= 3 ? r.groups : [] }
      cache.current.set(key, v); setPop((p) => (p && norm(p.text) === key ? { ...p, ...v, loading: false } : p))
    } catch (e) { console.error(e); setPop((p) => (p && norm(p.text) === key ? { ...p, loading: false, error: true } : p)) }
  }
  function saveWord() {
    if (!pop?.main) return
    const f = bookFolder(source)
    const alts = (pop.groups || []).flatMap((g) => g.words.slice(0, 2))
    const translation = [...new Set([pop.main, ...alts].map((x) => x.trim()).filter(Boolean))].slice(0, 4).join(', ')
    const w = db.Word.create({ term: pop.text, translation, folder_id: f.id, source_id: id, source_title: source.title, page_number: pop.page || page, level: null, examples: [], similar_words: [], idioms: [] })
    setSavedKeys((s) => new Set(s).add(norm(pop.text)))
    // короткие слова и фразы: в фоне ставим начальную форму (to advocate for) и дополняем карточку
    if (pop.text.split(' ').length <= 7) enrichWords([pop.text]).then(([r]) => { if (r) db.Word.update(w.id, { ...r, term: (r.term || pop.text).trim(), original_text: pop.text, folder_id: f.id, source_id: id, source_title: source.title, page_number: pop.page || page }) }).catch(() => {})
  }

  const wide = typeof window !== 'undefined' && window.innerWidth >= 1024
  return (
    <Page hideTitle back={{ to: '/reader', label: 'Книги' }} toolbarTitle={source.title}
      actions={[{ icon: ZoomOut, label: 'Уменьшить', onClick: () => setZoom((z) => z / 1.15) }, { text: `${Math.round(zoom * 100)}%`, label: 'Обычный размер', onClick: () => setZoom(1) }, { icon: ZoomIn, label: 'Увеличить', onClick: () => setZoom((z) => z * 1.15) }, { icon: ChevronLeft, label: 'Назад', onClick: () => go(page - 1), disabled: page <= 1 }, { text: `${page} / ${total}`, label: 'Перейти на страницу', onClick: () => { const n = Number(prompt('Перейти на страницу', page)); if (n) go(n) } }, { icon: ChevronRight, label: 'Дальше', onClick: () => go(page + 1), disabled: page >= total }]}
      contentClass="px-3 lg:px-8">
      <div ref={outer} className="mx-auto max-w-[860px]" />
      <div ref={wrap} onMouseUp={() => setTimeout(onUp, 10)} className="overflow-x-auto pt-2 lg:pt-5">
      <div className="mx-auto w-max min-w-full">
        {!book && !err && <p className="mt-10 flex items-center justify-center gap-2 text-sec"><Loader2 size={16} className="animate-spin" />Открываю книгу…</p>}
        {err && <p className="mt-6 rounded-lg bg-duebg px-3 py-2 text-[14px] text-due">{err}</p>}
        {book?.kind === 'pdf' && Array.from({ length: book.doc.numPages }, (_, i) => i + 1).map((n) => (
          <PdfPage key={n} doc={book.doc} n={n} width={width} shown={shownW} aspect={aspect} active={n >= page - 1 && n <= page + 1} />
        ))}
        {book?.kind === 'text' && (
          <article className="mx-auto rounded-[6px] bg-white px-6 py-8 font-serif text-[19px] leading-[1.6] text-[#1d1d1f] shadow-[0_0_0_0.5px_rgba(0,0,0,0.12),0_6px_24px_rgba(20,30,60,0.10)] lg:px-12 lg:py-12" style={{ maxWidth: shownW, fontSize: 19 * zoom }}>
            {book.pages.map((pg, k) => (
              <section key={k} data-page={k + 1}>
                {k > 0 && <div className="my-6 text-center text-[12px] text-[#8a8f99]">· {k + 1} ·</div>}
                {pg.split('\n\n').map((p, i) => <p key={i} className="mb-4 whitespace-pre-line">{p}</p>)}
              </section>
            ))}
          </article>
        )}
        {book && <div className="py-8 text-center text-[13px] text-ter">Конец книги</div>}
      </div>
      </div>

      {pop && (<>
        <div className="fixed inset-0 z-40" onClick={() => setPop(null)} />
        <div className="fixed inset-x-2.5 bottom-[calc(10px+env(safe-area-inset-bottom))] z-50 max-h-[60vh] overflow-y-auto rounded-[30px] bg-raised p-4 lg:inset-x-auto lg:bottom-auto lg:max-h-[420px] lg:rounded-[14px] lg:p-4"
          style={{ boxShadow: '0 0 0 0.5px rgba(0,0,0,0.15), 0 10px 30px rgba(0,0,0,0.2)', ...(wide ? { width: pop.text.length > 80 ? 440 : 320, left: Math.max(270, Math.min(pop.x - (pop.text.length > 80 ? 220 : 160), window.innerWidth - (pop.text.length > 80 ? 460 : 340))), top: Math.max(64, Math.min(pop.y, window.innerHeight - 240)) } : {}) }}>
          <div className="mx-auto -mt-1 mb-2 h-[5px] w-9 rounded-full bg-track lg:hidden" />
          <div className="line-clamp-2 text-[14px] text-sec">{pop.text}</div>
          {pop.loading ? <div className="mt-2 flex items-center gap-2 text-[15px]"><Loader2 size={15} className="animate-spin" />перевожу…</div>
            : pop.error ? <div className="mt-2 text-[14px] text-due">Переводчик сейчас не ответил — выдели ещё раз через пару секунд</div>
            : <>
              <div className={pop.text.length > 80 ? 'mt-1 text-[16px] leading-relaxed' : 'mt-0.5 text-[21px] font-semibold leading-snug lg:text-[19px]'} style={pop.text.length > 80 ? undefined : { color: 'var(--link)' }}>{pop.main}</div>
              {pop.groups?.length > 0 && <div className="mt-2 space-y-1 border-t border-hair pt-2">{pop.groups.map((g) => (
                <div key={g.pos} className="text-[14px] leading-snug"><span className="mr-1.5 text-[12px] font-semibold uppercase tracking-wide text-ter">{g.pos}</span>{g.words.join(', ')}</div>
              ))}</div>}
              <button onClick={saveWord} disabled={savedKeys.has(norm(pop.text))} className="btn-primary mt-3 !h-11 w-full text-[17px] lg:!h-9 lg:w-auto lg:text-[15px]">
                {savedKeys.has(norm(pop.text)) ? <><Check size={16} />В словаре · «{source.title.slice(0, 24)}»</> : <><BookmarkPlus size={16} />Сохранить в словарь</>}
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

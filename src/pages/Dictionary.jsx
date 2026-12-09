import { useEffect, useMemo, useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { ListPlus, Plus, ArrowUpDown, CircleCheck, Layers2, Volume2, ChevronDown, Pencil, Trash2, FolderInput, Search as SearchIcon, Folder, FolderPlus, MoreHorizontal, Loader2, X, Circle, CheckCircle2 } from 'lucide-react'
import { useStore } from '../lib/store'
import { db } from '../lib/sync'
import { enrichWords } from '../lib/ai'
import { fillMissing } from '../lib/wordFill'
import { COLORS, COLOR_NAMES, LEVELS, speak, cn, plural } from '../lib/utils'
import { Page, Group, Level, Modal, Field, Empty } from '../components/ui'

const norm = (x) => (x || '').toLowerCase().replace(/\s+/g, ' ').trim()
const SORTS = { newest: 'Сначала новые', oldest: 'Сначала старые', alpha: 'По алфавиту', lvlAsc: 'Уровень: A1 → C2', lvlDesc: 'Уровень: C2 → A1' }
const fcolor = (f) => COLORS[f?.color] || COLORS.indigo

function useWide() {
  const q = '(min-width: 1024px)'
  const [w, setW] = useState(() => window.matchMedia(q).matches)
  useEffect(() => { const m = window.matchMedia(q); const f = () => setW(m.matches); m.addEventListener('change', f); return () => m.removeEventListener('change', f) }, [])
  return w
}

/** Полная карточка слова: в правой панели (Mac) или раскрытой строкой (iPhone) */
function WordDetail({ w, big }) {
  const [edit, setEdit] = useState(false)
  const [d, setD] = useState(w)
  useEffect(() => { setD(w); setEdit(false) }, [w])
  const save = () => { db.Word.update(w.id, { term: d.term, translation: d.translation, explanation_en: d.explanation_en, explanation_ru: d.explanation_ru, examples: (d.examplesText ?? (w.examples || []).join('\n')).split('\n').map((x) => x.trim()).filter(Boolean) }); setEdit(false) }
  const blk = (title, body) => body && (Array.isArray(body) ? body.length > 0 : true) ? (
    <div><div className="mb-1 text-[12px] font-semibold uppercase tracking-wide text-ter">{title}</div><div className={cn('leading-relaxed', big ? 'text-[16px]' : 'text-[15px]')}>{Array.isArray(body) ? body.join(' · ') : body}</div></div>) : null
  if (edit) return (
    <div className={cn('grid gap-3', big ? 'max-w-2xl' : 'px-4 pb-4 lg:grid-cols-2')}>
      <Field label="Слово"><input className="input" value={d.term} onChange={(e) => setD({ ...d, term: e.target.value })} /></Field>
      <Field label="Перевод"><input className="input" value={d.translation || ''} onChange={(e) => setD({ ...d, translation: e.target.value })} /></Field>
      <Field label="Объяснение (EN)"><textarea rows={3} className="input !h-auto py-2" value={d.explanation_en || ''} onChange={(e) => setD({ ...d, explanation_en: e.target.value })} /></Field>
      <Field label="Объяснение (RU)"><textarea rows={3} className="input !h-auto py-2" value={d.explanation_ru || ''} onChange={(e) => setD({ ...d, explanation_ru: e.target.value })} /></Field>
      <Field label="Примеры (по одному на строке)"><textarea rows={4} className="input !h-auto py-2" value={d.examplesText ?? (w.examples || []).join('\n')} onChange={(e) => setD({ ...d, examplesText: e.target.value })} /></Field>
      <div className="flex items-end gap-2"><button className="btn-primary" onClick={save}>Сохранить</button><button className="btn-plain" onClick={() => setEdit(false)}>Отмена</button></div>
    </div>
  )
  if (big) {
    const sec = (title, body) => body ? <section className="border-t border-hair pt-4"><div className="mb-2 text-[11px] font-semibold uppercase tracking-[0.08em] text-ter">{title}</div>{body}</section> : null
    const has = (x) => (Array.isArray(x) ? x.length > 0 : !!x)
    return (
      <div>
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0">
            <h2 className="break-words font-serif text-[40px] font-semibold leading-[1.05] tracking-[-0.02em]">{w.term}</h2>
            {w.phonetic && <div className="mt-1 text-[15px] text-ter">{w.phonetic}</div>}
          </div>
          <div className="flex shrink-0 items-center gap-2 pt-2"><Level level={w.level} />
            <button aria-label="Произнести" className="flex h-9 w-9 items-center justify-center rounded-full bg-raised text-sec shadow-[0_0_0_0.5px_var(--hair),0_1px_2px_rgba(0,0,0,0.06)] hover:text-ink" onClick={() => speak(w.term)}><Volume2 size={17} /></button>
          </div>
        </div>
        <div className="mb-6 mt-3 text-[28px] font-semibold leading-snug tracking-[-0.01em]" style={{ color: 'var(--link)' }}>{w.translation || '—'}</div>
        <div className="space-y-5">
          {sec('Значение', has(w.explanation_en) && <p className="text-[16px] leading-relaxed">{w.explanation_en}</p>)}
          {sec('Примеры', has(w.examples) && <div className="space-y-3">{w.examples.map((e, i) => { const [en, ru] = e.split(' — '); return (
            <div key={i} className="border-l-2 pl-3" style={{ borderColor: 'var(--btn)' }}><div className="font-serif text-[17px] italic leading-snug">{en}</div>{ru && <div className="mt-0.5 text-[14px] text-sec">{ru}</div>}</div>) })}</div>)}
          {sec('Похожие слова', has(w.similar_words) && <div className="flex flex-wrap gap-1.5">{w.similar_words.map((x) => <span key={x} className="rounded-full bg-raised px-3 py-1 text-[14px] shadow-[0_0_0_0.5px_var(--hair)]">{x}</span>)}</div>)}
          {sec('Идиомы', has(w.idioms) && <div className="space-y-1.5">{w.idioms.map((x, i) => { const [en, ru] = x.split(' — '); return <div key={i} className="text-[15px] leading-snug"><span className="font-medium">{en}</span>{ru && <span className="text-sec"> — {ru}</span>}</div> })}</div>)}
          {sec('Происхождение', has(w.etymology) && <p className="text-[15px] leading-relaxed text-sec">{w.etymology}</p>)}
          {w.source_title && sec('Из книги', <p className="text-[15px] text-sec">{w.original_text && norm(w.original_text) !== norm(w.term) && <span className="font-serif italic text-ink">«{w.original_text}» · </span>}{w.source_title}{w.page_number ? `, стр. ${w.page_number}` : ''}</p>)}
        </div>
        <div className="mt-7 flex gap-5 border-t border-hair pt-4">
          <button className="btn-text" onClick={() => setEdit(true)}><Pencil size={14} />Редактировать</button>
          <button className="btn-text !text-due" onClick={() => db.Word.delete(w.id)}><Trash2 size={14} />Удалить</button>
        </div>
      </div>
    )
  }
  return (
    <div className="px-4 pb-4">
      <div className="mb-3 text-[22px] font-semibold leading-snug" style={{ color: 'var(--link)' }}>{w.translation || '—'}</div>
      <div className="grid gap-y-3">
        {blk('Значение', w.explanation_en)}
        {w.examples?.length > 0 && <div><div className="mb-1 text-[12px] font-semibold uppercase tracking-wide text-ter">Примеры</div>{w.examples.map((e, i) => <div key={i} className="mb-1 font-serif text-[15px] italic leading-snug">{e}</div>)}</div>}
        {blk('Похожие слова', w.similar_words)}{blk('Идиомы', w.idioms)}{blk('Происхождение', w.etymology)}
        {w.source_title && blk('Из книги', `${w.source_title}${w.page_number ? `, стр. ${w.page_number}` : ''}`)}
      </div>
      <div className="mt-3 flex gap-5">
        <button className="btn-text" onClick={() => setEdit(true)}><Pencil size={14} />Редактировать</button>
        <button className="btn-text !text-due" onClick={() => db.Word.delete(w.id)}><Trash2 size={14} />Удалить</button>
      </div>
    </div>
  )
}

function WordRow({ w, open, onToggle, selectMode, selected, onSelect, wide, dv }) {
  const click = () => (selectMode ? onSelect() : onToggle())
  const check = selectMode && (selected ? <CheckCircle2 size={20} className="shrink-0 text-sel" /> : <Circle size={20} strokeWidth={1.5} className="shrink-0 text-ter" />)
  if (wide) {
    const on = open && !selectMode
    return (
      <button onClick={click} className={cn('group/row relative flex w-full items-center gap-3 px-5 py-3 text-left transition-colors', on ? 'bg-[rgba(75,86,110,0.11)] dark:bg-white/10' : 'hover:bg-black/[0.025] dark:hover:bg-white/5')}>
        {on && <span className="absolute inset-y-2 left-0 w-[3px] rounded-r-full bg-sel" />}
        {check}
        <span className="grid min-w-0 flex-1 items-baseline gap-5" style={{ gridTemplateColumns: 'minmax(0,1fr) minmax(0,1.35fr)' }}>
          <span className={cn('truncate text-[17px] font-semibold tracking-[-0.01em]', on && 'text-link')}>{w.term}</span>
          <span className="truncate text-[16px] text-ink/70">{w.translation || '—'}</span>
        </span>
        <span className="w-8 text-right"><Level level={w.level} /></span>
        <span className="pointer-events-none absolute bottom-0 left-5 right-0 h-px bg-hair group-last/row:hidden" />
      </button>
    )
  }
  return (
    <div className={cn(open && 'bg-tint')}>
      <div className="row cursor-pointer" onClick={click}>
        {check}
        <span className="min-w-0 flex-1">
          <span className="block truncate font-serif text-[18px] font-semibold">{w.term}</span>
          <span className="block truncate text-[15px] text-sec">{w.translation || '—'}</span>
        </span>
        <Level level={w.level} />
        {!selectMode && <>
          <button aria-label="Произнести" className="p-1 text-ter" onClick={(e) => { e.stopPropagation(); speak(w.term) }}><Volume2 size={18} /></button>
          <ChevronDown size={16} className={cn('text-ter transition', open && 'rotate-180')} />
        </>}
      </div>
      {open && !selectMode && <WordDetail w={w} />}
    </div>
  )
}

/** Быстрое добавление: впиши слово → Enter. ИИ сам заполнит перевод, уровень и примеры */
function QuickAdd({ folderId, onAdded }) {
  const [t, setT] = useState(''); const [busy, setBusy] = useState(false); const [err, setErr] = useState('')
  async function go() {
    const term = t.trim(); if (!term || busy) return
    setBusy(true); setErr('')
    const m = term.match(/^(.+?)\s+[—–-]\s+(.+)$/)
    try {
      if (m) { const w = db.Word.create({ term: m[1], translation: m[2], folder_id: folderId, examples: [], similar_words: [], idioms: [] }); onAdded?.(w.id) }
      else { const [res] = await enrichWords([term]); const w = db.Word.create({ ...res, term: res?.term || term, folder_id: folderId }); onAdded?.(w.id) }
      setT('')
    } catch (e) {
      const w = db.Word.create({ term, translation: '', folder_id: folderId, examples: [], similar_words: [], idioms: [] }); onAdded?.(w.id); setT('')
      setErr('Нет связи с переводчиком — слово добавлено, перевод можно вписать вручную')
    }
    setBusy(false)
  }
  return (
    <div className="min-w-0 flex-1">
      <div className="flex h-12 items-center gap-2 rounded-xl bg-raised pl-4 pr-1.5 lg:h-14 lg:rounded-2xl lg:pl-5 lg:pr-2" style={{ boxShadow: '0 0 0 0.5px var(--hair), 0 2px 8px rgba(30,40,70,0.07)' }}>
        <input value={t} onChange={(e) => setT(e.target.value)} onKeyDown={(e) => e.key === 'Enter' && go()} disabled={busy}
          placeholder="Новое слово…" className="min-w-0 flex-1 bg-transparent text-[18px] lg:text-[19px] text-ink outline-none placeholder:text-[15px] placeholder:text-ter" />
        <button onClick={go} disabled={busy} aria-label="Добавить слово" className="flex h-9 shrink-0 items-center gap-1.5 rounded-lg bg-btn px-3.5 text-[15px] font-semibold text-btnink disabled:opacity-60 lg:h-10 lg:rounded-xl lg:px-4">
          {busy ? <Loader2 size={17} className="animate-spin" /> : <Plus size={18} strokeWidth={2.4} />}{busy ? 'Перевожу…' : 'Добавить'}
        </button>
      </div>
      {err && <div className="mt-1 px-1 text-[13px] text-sec">{err}</div>}
    </div>
  )
}

export function FolderForm({ open, onClose, folder }) {
  const [name, setName] = useState(''); const [color, setColor] = useState('indigo')
  useEffect(() => { if (open) { setName(folder?.name || ''); setColor(folder?.color || 'indigo') } }, [open]) // eslint-disable-line
  function save() { if (!name.trim()) return; if (folder) db.Folder.update(folder.id, { name: name.trim(), color }); else db.Folder.create({ name: name.trim(), color, order_index: db.Folder.all().length }); onClose() }
  return (
    <Modal open={open} onClose={onClose} title={folder ? 'Папка' : 'Новая папка'}>
      <div className="space-y-4">
        <Field label="Название"><input className="input" value={name} onChange={(e) => setName(e.target.value)} autoFocus onKeyDown={(e) => e.key === 'Enter' && save()} /></Field>
        <div className="flex gap-2.5">{Object.entries(COLORS).map(([k, c]) => <button key={k} aria-label={COLOR_NAMES[k]} onClick={() => setColor(k)} className={cn('h-8 w-8 rounded-full', color === k && 'ring-2 ring-offset-2 ring-offset-raised')} style={{ background: c, '--tw-ring-color': c }} />)}</div>
        <div className="flex justify-between">
          {folder ? <button className="btn-text !text-due" onClick={() => { if (confirm('Удалить папку? Слова останутся во «Всех словах».')) { db.Word.filter({ folder_id: folder.id }).forEach((w) => db.Word.update(w.id, { folder_id: null })); db.Folder.delete(folder.id); onClose() } }}>Удалить папку</button> : <span />}
          <button className="btn-primary" onClick={save}>Сохранить</button>
        </div>
      </div>
    </Modal>
  )
}

function AddDialog({ mode, onClose, folderId }) {
  const [text, setText] = useState(''); const [tr, setTr] = useState(''); const [busy, setBusy] = useState(false); const [msg, setMsg] = useState('')
  useEffect(() => { setText(''); setTr(''); setMsg('') }, [mode])
  async function run() {
    setBusy(true); setMsg('')
    try {
      if (mode === 'import') {
        const pairs = text.split('\n').map((l) => l.match(/^\s*(.+?)\s*[—\-–:]\s*(.+?)\s*$/)).filter(Boolean).slice(0, 500)
        if (!pairs.length) throw new Error('Формат: слово — перевод, по одному на строке')
        db.Word.bulkCreate(pairs.map((m) => ({ term: m[1], translation: m[2], folder_id: folderId, examples: [], similar_words: [], idioms: [] })))
        onClose(); return
      }
      const terms = mode === 'one' ? [text.trim()] : text.split(/[\n,;]+/).map((s) => s.trim()).filter(Boolean).slice(0, 200)
      if (!terms.length || !terms[0]) throw new Error('Впиши слово')
      if (mode === 'one' && tr.trim()) { db.Word.create({ term: terms[0], translation: tr.trim(), folder_id: folderId, examples: [], similar_words: [], idioms: [] }); onClose(); return }
      let ok = 0, fail = 0
      for (let i = 0; i < terms.length; i += 8) {
        const chunk = terms.slice(i, i + 8)
        try { const res = await enrichWords(chunk); db.Word.bulkCreate(res.map((w) => ({ ...w, folder_id: folderId }))); ok += res.length }
        catch (e) { if (mode === 'one') throw e; fail += chunk.length }
        setMsg(`Обработано ${ok}${fail ? `, ошибок ${fail}` : ''} из ${terms.length}`)
      }
      if (!fail) onClose()
    } catch (e) { setMsg(e.message) }
    setBusy(false)
  }
  const titles = { one: 'Новое слово', many: 'Несколько слов', import: 'Импорт «слово — перевод»' }
  return (
    <Modal open={!!mode} onClose={onClose} title={titles[mode]}>
      <div className="space-y-3">
        {mode === 'one' ? (<>
          <input className="input !h-12 font-serif text-[20px]" placeholder="Английское слово или выражение" value={text} onChange={(e) => setText(e.target.value)} autoFocus onKeyDown={(e) => e.key === 'Enter' && !busy && run()} />
          <input className="input" placeholder="Перевод (необязательно — ИИ заполнит всё сам)" value={tr} onChange={(e) => setTr(e.target.value)} />
        </>) : (<>
          <p className="text-[13px] lg:text-[14px] text-sec">{mode === 'many' ? 'По одному на строке или через запятую — ИИ заполнит перевод, уровень, примеры и остальное для каждого.' : 'Пары «слово — перевод», по одной на строке. Без ИИ, мгновенно.'}</p>
          <textarea rows={10} className="input !h-auto py-2 font-mono text-[13px] lg:text-[14px]" value={text} onChange={(e) => setText(e.target.value)} placeholder={mode === 'many' ? 'scarcity\ncommodity\nsurplus value' : 'serene — безмятежный\nlinger — задерживаться'} autoFocus />
        </>)}
        {msg && <p className="text-[13px] lg:text-[14px] text-sec">{msg}</p>}
        <div className="flex justify-end gap-2"><button className="btn-plain" onClick={onClose}>Отмена</button><button className="btn-primary" onClick={run} disabled={busy}>{busy && <Loader2 size={14} className="animate-spin" />}{busy ? 'Обрабатываю…' : 'Добавить'}</button></div>
      </div>
    </Modal>
  )
}

export default function Dictionary() {
  const { words, folders, dictFolder: folder, setDictFolder: setFolder, setFolderForm: setFForm } = useStore()
  const [params] = useSearchParams()
  const [q, setQ] = useState(params.get('q') || '')
  const [sort, setSort] = useState('newest')
  const [lv, setLv] = useState(null)
  const [open, setOpen] = useState(null)
  const [selectMode, setSelectMode] = useState(false)
  const [sel, setSel] = useState(new Set())
  const [add, setAdd] = useState(null)
  const [addMenu, setAddMenu] = useState(false)
  const [sortMenu, setSortMenu] = useState(false)

  useEffect(() => { const t = setTimeout(() => fillMissing(), 2500); return () => clearTimeout(t) }, [])
  const wide = useWide()
  const cur = folders.find((f) => f.id === folder)
  const list = useMemo(() => {
    let l = words.filter((w) => folder === 'all' || w.folder_id === folder)
    if (lv) l = l.filter((w) => w.level === lv)
    if (q) { const s = q.toLowerCase(); l = l.filter((w) => `${w.term} ${w.translation}`.toLowerCase().includes(s)) }
    const li = (w) => (LEVELS.indexOf(w.level) + 1) || 9
    const cmp = { newest: (a, b) => (b.created_date || '').localeCompare(a.created_date || ''), oldest: (a, b) => (a.created_date || '').localeCompare(b.created_date || ''), alpha: (a, b) => a.term.localeCompare(b.term), lvlAsc: (a, b) => li(a) - li(b), lvlDesc: (a, b) => (li(b) % 9) - (li(a) % 9) }[sort]
    return [...l].sort(cmp)
  }, [words, folder, lv, q, sort])

  const shown = list.find((w) => w.id === open) || (wide ? list[0] : null)
  const toggleSel = (id) => setSel((s) => { const n = new Set(s); n.has(id) ? n.delete(id) : n.add(id); return n })
  const exitSel = () => { setSelectMode(false); setSel(new Set()) }
  const fid = folder === 'all' ? null : folder
  const menu = 'absolute right-0 top-10 z-30 w-60 overflow-hidden rounded-[12px] bg-raised p-1 text-[13px] lg:text-[14px]'
  const menuShadow = { boxShadow: '0 0 0 0.5px var(--hair), 0 10px 30px rgba(0,0,0,0.18)' }

  const folderList = (
    <>
      <button onClick={() => setFolder('all')} className={cn('flex h-[32px] w-full items-center justify-between rounded-[8px] px-2.5 text-[14px]', folder === 'all' ? 'bg-tint font-medium' : 'hover:bg-tint')}><span className="flex items-center gap-2"><Folder size={15} className="text-icon" />Все слова</span><span className="text-[12px] lg:text-[13px] text-sec">{words.length}</span></button>
      {folders.map((f) => (
        <div key={f.id} className={cn('group flex h-[32px] items-center rounded-[8px] pl-2.5 pr-1 text-[14px]', folder === f.id ? 'bg-tint font-medium' : 'hover:bg-tint')}>
          <button className="flex flex-1 items-center gap-2 truncate text-left" onClick={() => setFolder(f.id)}><Folder size={15} style={{ color: fcolor(f) }} /><span className="truncate">{f.name}</span></button>
          <span className="text-[12px] lg:text-[13px] text-sec group-hover:hidden">{words.filter((w) => w.folder_id === f.id).length}</span>
          <button aria-label="Изменить папку" className="hidden p-1 text-sec group-hover:block" onClick={() => setFForm({ folder: f })}><MoreHorizontal size={14} /></button>
        </div>
      ))}
      <button onClick={() => setFForm({})} className="flex h-[32px] w-full items-center gap-2 px-2.5 text-[14px] text-sec"><FolderPlus size={15} />Новая папка</button>
    </>
  )

  return (
    <Page title="Словарь" hideTitle toolbarTitle={<span className="flex items-baseline gap-2">Словарь<span className="text-[12px] lg:text-[13px] font-normal text-sec">{cur?.name || 'Все слова'} · {list.length} {plural(list.length, 'слово', 'слова', 'слов')}</span></span>}
      actions={[
        { node: <span className="relative"><button aria-label="Сортировка" title="Сортировка" className="glass flex h-11 w-11 items-center justify-center rounded-full lg:h-8 lg:w-8" onClick={() => setSortMenu(!sortMenu)}><ArrowUpDown size={16} /></button>
          {sortMenu && <span className={menu} style={menuShadow}>{Object.entries(SORTS).map(([k, l]) => <button key={k} onClick={() => { setSort(k); setSortMenu(false) }} className="flex w-full items-center justify-between rounded-md px-2.5 py-1.5 text-left hover:bg-tint">{l}{sort === k && <CircleCheck size={14} className="text-sel" />}</button>)}</span>}</span> },
        { node: <span className="relative"><button aria-label="Добавить списком" title="Добавить списком или импорт" className="glass flex h-11 w-11 items-center justify-center rounded-full lg:h-8 lg:w-8" onClick={() => setAddMenu(!addMenu)}><ListPlus size={17} /></button>
          {addMenu && <span className={menu} style={menuShadow}>{[['many', 'Добавить сразу несколько слов'], ['import', 'Импорт «слово — перевод»']].map(([k, l]) => <button key={k} onClick={() => { setAdd(k); setAddMenu(false) }} className="block w-full rounded-md px-2.5 py-1.5 text-left hover:bg-tint">{l}</button>)}</span>}</span> },
        { icon: CircleCheck, label: selectMode ? 'Готово' : 'Выделить', onClick: () => (selectMode ? exitSel() : setSelectMode(true)) },
        { node: <Link to="/dictionary/train" className="btn-primary !hidden lg:!inline-flex"><Layers2 size={15} strokeWidth={2.2} />Тренировка</Link> },
      ]}
      contentClass="px-0 lg:px-0">
      <h1 className="px-4 pt-1 text-[34px] font-bold leading-tight lg:hidden">Словарь</h1>
      <div className="lg:flex lg:items-start lg:gap-6 lg:px-6 lg:pt-3">
        <div className="min-w-0 flex-1">
          {/* iPhone: папки лентой */}
          <div className="flex gap-2 overflow-x-auto px-4 pb-2 pt-3 no-scrollbar lg:hidden">
            {[{ id: 'all', name: 'Все слова' }, ...folders].map((f) => (
              <button key={f.id} onClick={() => setFolder(f.id)} onContextMenu={(e) => { if (f.id !== 'all') { e.preventDefault(); setFForm({ folder: f }) } }}
                className={cn('flex h-9 shrink-0 items-center gap-1.5 rounded-full px-4 text-[15px]', folder === f.id ? 'font-semibold' : 'bg-group')} style={folder === f.id ? { background: (f.id === 'all' ? COLORS.slate : fcolor(f)) + '2E' } : undefined}>
                {f.id !== 'all' && <span className="h-2 w-2 rounded-sm" style={{ background: fcolor(f) }} />}{f.name}
              </button>
            ))}
            <button aria-label="Новая папка" onClick={() => setFForm({})} className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-group"><FolderPlus size={16} /></button>
          </div>
          <div className="flex flex-col gap-2 px-4 lg:flex-row lg:gap-3 lg:px-0">
            <QuickAdd folderId={fid} onAdded={(id) => setOpen(id)} />
            <label className="flex h-11 items-center gap-2 rounded-xl bg-tint px-3.5 text-ter lg:h-14 lg:w-48 lg:shrink-0 lg:rounded-2xl"><SearchIcon size={18} /><input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Поиск" className="w-full bg-transparent text-[17px] text-ink outline-none placeholder:text-ter" /></label>
          </div>
          <Link to={`/dictionary/train?folder=${folder}`} className="mx-4 mt-3 flex h-[50px] items-center justify-center gap-2 rounded-full bg-btn text-[17px] font-semibold text-btnink lg:hidden"><Layers2 size={18} />Тренировка · {list.length}</Link>
          <div className="flex items-center gap-3 px-4 pb-2.5 pt-4 lg:px-1">
            <div className="flex flex-wrap items-center gap-1.5">
              <button onClick={() => setLv(null)} className={cn('h-7 rounded-[7px] px-3 text-[13px] font-semibold transition lg:text-[14px]', lv ? 'bg-tint text-sec hover:text-ink' : 'bg-ink text-page dark:bg-[#E6EAF3] dark:text-[#151A27]')}>Все</button>
              {LEVELS.map((l) => <Level key={l} big level={l} active={lv ? lv === l : undefined} onClick={() => setLv(lv === l ? null : l)} />)}
            </div>
            <span className="flex-1" />
            <span className="text-[13px] tabular-nums text-sec lg:text-[14px]">{list.length} {plural(list.length, 'слово', 'слова', 'слов')}</span>
          </div>
          <div className="px-4 lg:px-0 lg:pb-8">
            {list.length ? (wide
              ? <div className="overflow-hidden rounded-[14px] bg-group">{list.map((w) => <WordRow key={w.id} wide w={w} open={shown?.id === w.id} onToggle={() => setOpen(w.id)} selectMode={selectMode} selected={sel.has(w.id)} onSelect={() => toggleSel(w.id)} />)}</div>
              : <Group>{list.map((w) => <WordRow key={w.id} w={w} open={open === w.id} onToggle={() => setOpen(open === w.id ? null : w.id)} selectMode={selectMode} selected={sel.has(w.id)} onSelect={() => toggleSel(w.id)} />)}</Group>)
              : <Empty>Здесь пока пусто — впиши слово в поле сверху.</Empty>}
          </div>
        </div>
        {/* Mac: карточка слова */}
        {wide && (
          <aside className="sticky top-[64px] max-h-[calc(100vh-80px)] w-[440px] shrink-0 overflow-y-auto rounded-[18px] bg-group px-8 py-7 xl:w-[500px]">
            {shown ? <WordDetail w={shown} big /> : <div className="py-20 text-center text-[15px] text-ter">Выбери слово в списке</div>}
          </aside>
        )}
      </div>

      {selectMode && (
        <div className="glass fixed inset-x-3 bottom-[calc(86px+env(safe-area-inset-bottom))] z-40 flex h-14 items-center gap-2 rounded-full px-4 lg:bottom-6 lg:left-[calc(252px+50%-170px)] lg:right-auto lg:w-[340px]">
          <span className="text-[14px] font-medium">Выбрано: {sel.size}</span><span className="flex-1" />
          <label className="relative flex items-center gap-1 text-[14px] text-link"><FolderInput size={16} />Переместить
            <select className="absolute inset-0 opacity-0" value="" onChange={(e) => { const v = e.target.value === '__none' ? null : e.target.value; sel.forEach((id) => db.Word.update(id, { folder_id: v })); exitSel() }}>
              <option value="" disabled>Куда?</option><option value="__none">— Все слова —</option>{folders.map((f) => <option key={f.id} value={f.id}>{f.name}</option>)}
            </select></label>
          <button className="ml-2 text-due" aria-label="Удалить выбранные" onClick={() => { if (confirm(`Удалить ${sel.size} слов?`)) { sel.forEach((id) => db.Word.delete(id)); exitSel() } }}><Trash2 size={18} /></button>
          <button aria-label="Готово" onClick={exitSel} className="ml-1 text-sec"><X size={18} /></button>
        </div>
      )}
      <AddDialog mode={add} onClose={() => setAdd(null)} folderId={fid} />
      {(addMenu || sortMenu) && <div className="fixed inset-0 z-10" onClick={() => { setAddMenu(false); setSortMenu(false) }} />}
    </Page>
  )
}

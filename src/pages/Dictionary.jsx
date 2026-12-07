import { useEffect, useMemo, useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { Plus, ArrowUpDown, CircleCheck, Layers2, Volume2, ChevronDown, Pencil, Trash2, FolderInput, Search as SearchIcon, Folder, FolderPlus, MoreHorizontal, Loader2, X, Circle, CheckCircle2 } from 'lucide-react'
import { useStore } from '../lib/store'
import { db } from '../lib/sync'
import { enrichWords } from '../lib/ai'
import { COLORS, COLOR_NAMES, LEVELS, speak, cn, plural } from '../lib/utils'
import { Page, Group, Level, Modal, Field, Empty } from '../components/ui'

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
  return (
    <div className={big ? 'max-w-3xl' : 'px-4 pb-4'}>
      {big && (
        <div className="mb-6">
          <div className="flex items-center gap-3">
            <h2 className="font-serif text-[36px] font-semibold leading-tight">{w.term}</h2>
            <button aria-label="Произнести" className="flex h-9 w-9 items-center justify-center rounded-full bg-tint text-sec hover:text-ink" onClick={() => speak(w.term)}><Volume2 size={18} /></button>
            <Level level={w.level} />
          </div>
          <div className="mt-1 text-[21px] text-sec">{w.translation || '—'}</div>
        </div>
      )}
      <div className={cn('grid gap-x-10 gap-y-5', !big && 'lg:grid-cols-2 gap-y-3')}>
        {blk('Объяснение', w.explanation_ru)}{blk('Explanation', w.explanation_en)}
        {w.examples?.length > 0 && <div><div className="mb-1 text-[12px] font-semibold uppercase tracking-wide text-ter">Примеры</div>{w.examples.map((e, i) => <div key={i} className={cn('font-serif italic leading-snug', big ? 'mb-1.5 text-[17px]' : 'text-[15px]')}>{e}</div>)}</div>}
        {blk('Похожие слова', w.similar_words)}{blk('Идиомы', w.idioms)}{blk('Происхождение', w.etymology)}
        {w.source_title && blk('Из книги', `${w.source_title}${w.page_number ? `, стр. ${w.page_number}` : ''}`)}
      </div>
      <div className={cn('flex gap-5', big ? 'mt-8' : 'mt-3')}>
        <button className="btn-text" onClick={() => setEdit(true)}><Pencil size={14} />Редактировать</button>
        <button className="btn-text !text-due" onClick={() => db.Word.delete(w.id)}><Trash2 size={14} />Удалить</button>
      </div>
    </div>
  )
}

function WordRow({ w, open, onToggle, selectMode, selected, onSelect, wide }) {
  const click = () => (selectMode ? onSelect() : onToggle())
  const check = selectMode && (selected ? <CheckCircle2 size={20} className="shrink-0 text-sel" /> : <Circle size={20} strokeWidth={1.5} className="shrink-0 text-ter" />)
  if (wide) return (
    <button onClick={click} className={cn('flex w-full items-center gap-2.5 rounded-[8px] px-3 py-2 text-left', open && !selectMode ? 'bg-sel text-white' : 'hover:bg-tint')}>
      {check}
      <span className="min-w-0 flex-1">
        <span className="block truncate text-[15px] font-semibold">{w.term}</span>
        <span className={cn('block truncate text-[13px]', open && !selectMode ? 'text-white/75' : 'text-sec')}>{w.translation || '—'}</span>
      </span>
      <Level level={w.level} />
    </button>
  )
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

function FolderForm({ open, onClose, folder }) {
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
  const { words, folders } = useStore()
  const [params] = useSearchParams()
  const [folder, setFolder] = useState(localStorage.getItem('unik:folder') || 'all')
  const [q, setQ] = useState(params.get('q') || '')
  const [sort, setSort] = useState('newest')
  const [lv, setLv] = useState(null)
  const [open, setOpen] = useState(null)
  const [selectMode, setSelectMode] = useState(false)
  const [sel, setSel] = useState(new Set())
  const [add, setAdd] = useState(null)
  const [addMenu, setAddMenu] = useState(false)
  const [sortMenu, setSortMenu] = useState(false)
  const [fForm, setFForm] = useState(null)
  useEffect(() => { localStorage.setItem('unik:folder', folder) }, [folder])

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
    <Page title="Словарь" toolbarTitle={<span className="flex items-baseline gap-2">Словарь<span className="text-[12px] lg:text-[13px] font-normal text-sec">{cur?.name || 'Все слова'} · {list.length} {plural(list.length, 'слово', 'слова', 'слов')}</span></span>}
      actions={[
        { node: <span className="relative"><button aria-label="Сортировка" className="glass flex h-11 w-11 items-center justify-center rounded-full lg:h-8 lg:w-8" onClick={() => setSortMenu(!sortMenu)}><ArrowUpDown size={16} /></button>
          {sortMenu && <span className={menu} style={menuShadow}>{Object.entries(SORTS).map(([k, l]) => <button key={k} onClick={() => { setSort(k); setSortMenu(false) }} className="flex w-full items-center justify-between rounded-md px-2.5 py-1.5 text-left hover:bg-tint">{l}{sort === k && <CircleCheck size={14} className="text-sel" />}</button>)}</span>}</span> },
        { icon: CircleCheck, label: selectMode ? 'Готово' : 'Выделить', onClick: () => (selectMode ? exitSel() : setSelectMode(true)) },
        { node: <span className="relative"><button className="btn-primary !hidden lg:!inline-flex" onClick={() => setAddMenu(!addMenu)}><Plus size={15} strokeWidth={2.2} />Слово</button>
          <button aria-label="Добавить" className="flex h-11 w-11 items-center justify-center rounded-full bg-btn text-btnink lg:hidden" onClick={() => setAddMenu(!addMenu)}><Plus size={21} strokeWidth={2.2} /></button>
          {addMenu && <span className={menu} style={menuShadow}>{[['one', 'Одно слово'], ['many', 'Добавить сразу несколько'], ['import', 'Импорт «слово — перевод»']].map(([k, l]) => <button key={k} onClick={() => { setAdd(k); setAddMenu(false) }} className="block w-full rounded-md px-2.5 py-1.5 text-left hover:bg-tint">{l}</button>)}</span>}</span> },
      ]}
      contentClass="px-0 lg:px-0">
      <div className="lg:flex lg:items-start">
        {/* Mac: колонка папок */}
        <div className="sticky top-[52px] hidden w-[220px] shrink-0 flex-col gap-px px-2 pt-1 lg:flex">
          <div className="px-2.5 pb-1 text-[11px] lg:text-[12px] font-semibold text-ter">Папки</div>{folderList}
          <Link to={`/dictionary/train?folder=${folder}`} className="btn-primary mx-1 mt-3"><Layers2 size={15} />Тренировка</Link>
          <div className="px-2.5 pt-3 text-[13px] leading-snug text-ter">Слова из Читалки попадают в папку «Из книг» сами.</div>
        </div>
        <div className="min-w-0 flex-1 lg:w-[360px] lg:flex-none lg:self-stretch lg:border-r lg:border-hair">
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
          <div className="px-4 lg:px-3 lg:pt-1"><label className="flex h-10 items-center gap-2 rounded-xl bg-tint px-3 text-sec lg:h-9 lg:rounded-lg"><SearchIcon size={16} /><input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Поиск слова или перевода" className="w-full bg-transparent text-[17px] text-ink outline-none lg:text-[15px]" /></label></div>
          <Link to={`/dictionary/train?folder=${folder}`} className="mx-4 mt-3 flex h-[50px] items-center justify-center gap-2 rounded-full bg-btn text-[17px] font-semibold text-btnink lg:hidden"><Layers2 size={18} />Тренировка · {list.length}</Link>
          <div className="flex flex-wrap items-center gap-1.5 px-4 py-3 text-[13px] text-sec lg:px-4 lg:py-2.5">
            {LEVELS.map((l) => <Level key={l} level={l} active={!lv || lv === l} onClick={() => setLv(lv === l ? null : l)} />)}
            <span className="flex-1" /><span className="tabular-nums">{list.length}</span>
          </div>
          <div className="px-4 lg:px-2 lg:pb-6">
            {list.length ? (wide
              ? <div className="flex flex-col gap-px">{list.map((w) => <WordRow key={w.id} wide w={w} open={shown?.id === w.id} onToggle={() => setOpen(w.id)} selectMode={selectMode} selected={sel.has(w.id)} onSelect={() => toggleSel(w.id)} />)}</div>
              : <Group>{list.map((w) => <WordRow key={w.id} w={w} open={open === w.id} onToggle={() => setOpen(open === w.id ? null : w.id)} selectMode={selectMode} selected={sel.has(w.id)} onSelect={() => toggleSel(w.id)} />)}</Group>)
              : <Empty action={<button className="btn-primary" onClick={() => setAdd('one')}>Добавить слово</button>}>Здесь пока пусто. Добавь первое слово.</Empty>}
          </div>
        </div>
        {/* Mac: карточка слова */}
        {wide && (
          <div className="sticky top-[52px] max-h-[calc(100vh-52px)] min-w-0 flex-1 overflow-y-auto px-10 py-6">
            {shown ? <WordDetail w={shown} big /> : <div className="pt-20 text-center text-[15px] text-ter">Выбери слово слева</div>}
          </div>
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
      <FolderForm open={!!fForm} folder={fForm?.folder} onClose={() => setFForm(null)} />
      {(addMenu || sortMenu) && <div className="fixed inset-0 z-10" onClick={() => { setAddMenu(false); setSortMenu(false) }} />}
    </Page>
  )
}

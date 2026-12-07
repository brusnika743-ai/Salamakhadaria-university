import { useEffect, useMemo, useRef, useState } from 'react'
import { db } from '../lib/sync'
import { Link, useNavigate } from 'react-router-dom'
import { Pin, ChevronRight, FileText, Search as SearchIcon, Plus, CheckCircle2 } from 'lucide-react'
import { useStore } from '../lib/store'
import { subjectColor, relDate, cn } from '../lib/utils'
import { Page, Empty, SubjectGlyph } from '../components/ui'
import { newLecture } from './Notes'

/** Модули: карточки предметов, модуль раскрывается списком конспектов — всё в один-два клика */
export default function Modules() {
  const nav = useNavigate()
  const { subjects, modules, lectures } = useStore()
  const [q, setQ] = useState('')
  const [open, setOpen] = useState(() => { try { return JSON.parse(localStorage.getItem('unik:openMods') || '{}') } catch { return {} } })
  const toggle = (id) => setOpen((o) => { const n = { ...o, [id]: !o[id] }; try { localStorage.setItem('unik:openMods', JSON.stringify(n)) } catch { /* ignore */ } return n })

  const [ctrl, setCtrl] = useState(false)
  const [drag, setDrag] = useState(null) // { subId, id, order: [ids] }
  const justDragged = useRef(false)
  useEffect(() => {
    const k = (e) => setCtrl(e.ctrlKey || e.metaKey); const off = () => setCtrl(false)
    window.addEventListener('keydown', k); window.addEventListener('keyup', k); window.addEventListener('blur', off)
    return () => { window.removeEventListener('keydown', k); window.removeEventListener('keyup', k); window.removeEventListener('blur', off) }
  }, [])
  function startDrag(e, subId, id, ids) {
    if (!(e.ctrlKey || e.metaKey) || e.button > 0) return
    e.preventDefault()
    let order = ids
    setDrag({ subId, id, order })
    const move = (ev) => {
      const rows = [...document.querySelectorAll(`[data-mod-row="${subId}"]`)].filter((r) => r.dataset.id !== id)
      let idx = rows.findIndex((r) => { const b = r.getBoundingClientRect(); return ev.clientY < b.top + b.height / 2 })
      if (idx < 0) idx = rows.length
      const rest = rows.map((r) => r.dataset.id)
      const next = [...rest.slice(0, idx), id, ...rest.slice(idx)]
      if (next.join() !== order.join()) { order = next; setDrag({ subId, id, order }) }
    }
    const up = () => {
      window.removeEventListener('pointermove', move); window.removeEventListener('pointerup', up)
      order.forEach((mid, i) => db.Module.update(mid, { order_index: i }))
      setDrag(null); justDragged.current = true; setTimeout(() => { justDragged.current = false }, 50)
    }
    window.addEventListener('pointermove', move); window.addEventListener('pointerup', up)
  }

  const s = q.trim().toLowerCase()
  const data = useMemo(() => subjects.map((sub) => {
    let mods = modules.filter((m) => m.subject_id === sub.id).sort((a, b) => (a.order_index ?? 0) - (b.order_index ?? 0))
    if (drag?.subId === sub.id) mods = drag.order.map((id) => mods.find((m) => m.id === id)).filter(Boolean)
    const lecs = lectures.filter((l) => l.subject_id === sub.id)
    const groups = [...mods.map((m) => ({ m, list: lecs.filter((l) => l.module_id === m.id) })),
      { m: null, list: lecs.filter((l) => !l.module_id || !mods.some((m) => m.id === l.module_id)) }]
      .map((g) => ({ ...g, list: [...g.list].sort((a, b) => (b.updated_date || '').localeCompare(a.updated_date || '')) }))
      .map((g) => (s && !sub.name.toLowerCase().includes(s) && !(g.m?.name || '').toLowerCase().includes(s)
        ? { ...g, list: g.list.filter((l) => (l.title || '').toLowerCase().includes(s)), filtered: true } : g))
      .filter((g) => (g.m || g.list.length) && (!g.filtered || g.list.length))
    return { sub, groups }
  }).filter((x) => !s || x.groups.length), [subjects, modules, lectures, s, drag])

  return (
    <Page title="Модули">
      <div className="px-4 pt-2 lg:px-0">
        <label className="flex h-10 items-center gap-2 rounded-xl bg-tint px-3 text-sec lg:max-w-md">
          <SearchIcon size={16} /><input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Найти модуль или конспект" className="w-full bg-transparent text-[17px] text-ink outline-none lg:text-[15px]" />
        </label>
        <p className="mt-2 hidden text-[13px] text-ter lg:block">Чтобы поменять модули местами, зажми <kbd className="rounded border border-hair px-1 font-sans">Ctrl</kbd> или <kbd className="rounded border border-hair px-1 font-sans">⌘</kbd> и перетащи модуль.</p>
      </div>
      {!subjects.length && <div className="mt-4"><Empty>Модули появятся, когда создашь предметы.</Empty></div>}
      {s && !data.length && <div className="mt-4"><Empty>Ничего не нашлось</Empty></div>}

      <div className="mt-4 px-4 lg:mt-5 lg:columns-2 lg:gap-5 lg:px-0 2xl:columns-3">
        {data.map(({ sub, groups }) => {
          const c = subjectColor(sub)
          return (
            <section key={sub.id} className="group-box mb-4 break-inside-avoid lg:mb-5">
              <div className="flex items-center gap-3 px-4 pb-2 pt-3.5">
                <SubjectGlyph subject={sub} size={30} />
                <Link to={`/subjects/${sub.id}`} className="min-w-0 flex-1 truncate text-[19px] font-semibold hover:underline lg:text-[17px]">{sub.name}</Link>
                <button className="flex items-center gap-1 text-[14px] text-link" onClick={() => newLecture(nav, sub.id)}><Plus size={15} />Лекция</button>
              </div>
              {groups.map(({ m, list }) => {
                const key = m?.id || `none-${sub.id}`
                const isOpen = !!s || !!open[key]
                return (
                  <div key={key} data-mod-row={m ? sub.id : undefined} data-id={m?.id}
                    className={cn('relative transition-shadow', drag?.id === m?.id && m && 'z-10 rounded-[10px] bg-raised shadow-[0_0_0_0.5px_var(--hair),0_8px_24px_rgba(20,30,60,0.16)]')}
                    style={drag?.id === m?.id && m ? undefined : { boxShadow: 'inset 0 0.5px 0 var(--hair)' }}>
                    <button onClick={() => { if (!justDragged.current) toggle(key) }}
                      onPointerDown={(e) => m && startDrag(e, sub.id, m.id, groups.filter((g) => g.m).map((g) => g.m.id))}
                      onContextMenu={(e) => { if (m && (e.ctrlKey || e.metaKey)) e.preventDefault() }}
                      className={cn('flex w-full select-none items-center gap-2.5 px-4 py-2.5 text-left hover:bg-tint', m && (ctrl || drag) && 'cursor-grab', drag && 'cursor-grabbing')}>
                      <ChevronRight size={16} className={cn('shrink-0 text-ter transition', isOpen && 'rotate-90')} />
                      <span className="h-2.5 w-2.5 shrink-0 rounded-[3px]" style={{ background: m ? c : 'var(--track)' }} />
                      <span className={cn('min-w-0 flex-1 truncate text-[17px] lg:text-[15px]', m ? 'font-medium' : 'text-sec')}>{m ? m.name : 'Без модуля'}</span>
                      {m?.pinned && <Pin size={13} className="shrink-0 text-icon" />}
                      <span className="shrink-0 text-[14px] tabular-nums text-sec">{list.length}</span>
                    </button>
                    {isOpen && (
                      <div className="pb-1.5">
                        {list.length ? list.map((l) => (
                          <Link key={l.id} to={`/lectures/${l.id}`} className="flex items-center gap-2.5 py-1.5 pl-[46px] pr-4 hover:bg-tint">
                            <FileText size={15} className="shrink-0" style={{ color: c }} />
                            <span className="min-w-0 flex-1 truncate text-[16px] lg:text-[14px]">{l.title || 'Без названия'}</span>
                            {l.status === 'completed' && <CheckCircle2 size={14} className="shrink-0 text-sel" />}
                            <span className="shrink-0 text-[13px] text-ter">{relDate(l.updated_date)}</span>
                          </Link>
                        )) : <div className="py-1.5 pl-[46px] pr-4 text-[14px] text-ter">Пока пусто</div>}
                      </div>
                    )}
                  </div>
                )
              })}
              {!groups.length && <div className="px-4 py-3 text-[14px] text-ter" style={{ boxShadow: 'inset 0 0.5px 0 var(--hair)' }}>Модулей пока нет</div>}
            </section>
          )
        })}
      </div>
    </Page>
  )
}

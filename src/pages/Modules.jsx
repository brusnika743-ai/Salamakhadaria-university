import { useMemo, useState } from 'react'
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

  const s = q.trim().toLowerCase()
  const data = useMemo(() => subjects.map((sub) => {
    const mods = modules.filter((m) => m.subject_id === sub.id).sort((a, b) => (b.pinned - a.pinned) || (a.order_index ?? 0) - (b.order_index ?? 0))
    const lecs = lectures.filter((l) => l.subject_id === sub.id)
    const groups = [...mods.map((m) => ({ m, list: lecs.filter((l) => l.module_id === m.id) })),
      { m: null, list: lecs.filter((l) => !l.module_id || !mods.some((m) => m.id === l.module_id)) }]
      .map((g) => ({ ...g, list: [...g.list].sort((a, b) => (b.updated_date || '').localeCompare(a.updated_date || '')) }))
      .map((g) => (s && !sub.name.toLowerCase().includes(s) && !(g.m?.name || '').toLowerCase().includes(s)
        ? { ...g, list: g.list.filter((l) => (l.title || '').toLowerCase().includes(s)), filtered: true } : g))
      .filter((g) => (g.m || g.list.length) && (!g.filtered || g.list.length))
    return { sub, groups }
  }).filter((x) => !s || x.groups.length), [subjects, modules, lectures, s])

  return (
    <Page title="Модули">
      <div className="px-4 pt-2 lg:px-0">
        <label className="flex h-10 items-center gap-2 rounded-xl bg-tint px-3 text-sec lg:max-w-md">
          <SearchIcon size={16} /><input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Найти модуль или конспект" className="w-full bg-transparent text-[17px] text-ink outline-none lg:text-[15px]" />
        </label>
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
                  <div key={key} style={{ boxShadow: 'inset 0 0.5px 0 var(--hair)' }}>
                    <button onClick={() => toggle(key)} className="flex w-full items-center gap-2.5 px-4 py-2.5 text-left hover:bg-tint">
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

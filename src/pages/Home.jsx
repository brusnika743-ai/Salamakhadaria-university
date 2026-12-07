import { Link, useNavigate } from 'react-router-dom'
import { Plus, ListPlus, ChevronRight, FileText, GraduationCap, Layers, BookOpen, ScanText, Upload, Settings } from 'lucide-react'
import { useStore } from '../lib/store'
import { greeting, todayLine, subjectColor, dayMonth, isSoon, relDate, stripHtml, plural } from '../lib/utils'
import { Page, Section, Group, Dot, Empty, Segmented, SubjectGlyph } from '../components/ui'

export function SubjectRows({ subjects, lectures, assignments, phone }) {
  return subjects.map((s) => {
    const ls = lectures.filter((l) => l.subject_id === s.id)
    const as = assignments.filter((a) => a.subject_id === s.id)
    const pct = ls.length ? Math.round((ls.filter((l) => l.status === 'completed').length / ls.length) * 100) : 0
    const c = subjectColor(s)
    return phone ? (
      <Link key={s.id} to={`/subjects/${s.id}`} className="row !py-2.5">
        <SubjectGlyph subject={s} />
        <span className="min-w-0 flex-1">
          <span className="block truncate text-[17px]">{s.name}</span>
          <span className="mt-1 flex items-center gap-2"><span className="h-1 w-[90px] rounded-full bg-track"><span className="block h-1 rounded-full" style={{ width: `${pct}%`, background: c }} /></span><span className="text-[12px] lg:text-[13px] text-sec">{ls.length} конс. · {as.length} зад.</span></span>
        </span>
        <ChevronRight size={18} className="text-ter" />
      </Link>
    ) : (
      <Link key={s.id} to={`/subjects/${s.id}`} className="row grid grid-cols-[minmax(0,1fr)_64px_64px_120px] hover:bg-tint">
        <span className="flex min-w-0 items-center gap-2.5"><Dot color={c} /><span className="truncate text-[13px] lg:text-[14px] font-medium">{s.name}</span></span>
        <span className="text-[12px] lg:text-[13px] tabular-nums text-sec">{ls.length} конс.</span>
        <span className="text-[12px] lg:text-[13px] tabular-nums text-sec">{as.length} зад.</span>
        <span className="flex items-center gap-2"><span className="h-1 flex-1 rounded-full bg-track"><span className="block h-1 rounded-full" style={{ width: `${pct}%`, background: c }} /></span><span className="w-8 text-right text-[11px] lg:text-[12px] tabular-nums text-ter">{pct}%</span></span>
      </Link>
    )
  })
}

export function DeadlineRows({ list, subjectById, setAssignDialog, limit = 4 }) {
  return list.slice(0, limit).map((a) => {
    const [d, m] = dayMonth(a.due_date); const urgent = a.priority === 3 || isSoon(a.due_date)
    return (
      <button key={a.id} onClick={() => setAssignDialog({ assignment: a })} className="row w-full text-left hover:bg-tint">
        <span className="flex w-10 flex-col items-center leading-tight"><span className={`text-[20px] font-semibold tabular-nums lg:text-[16px] ${urgent ? 'text-due' : ''}`}>{d || '—'}</span><span className="text-[11px] text-sec lg:text-[11px]">{m}</span></span>
        <span className="min-w-0 flex-1"><span className="block truncate text-[17px] lg:text-[15px] lg:font-medium">{a.title}</span><span className="text-[13px] text-sec lg:text-[13px]">{subjectById[a.subject_id]?.name}</span></span>
        {a.priority === 3 && <span className="rounded-md bg-duebg px-2 py-0.5 text-[11px] lg:text-[12px] font-semibold text-due">высокий</span>}
      </button>
    )
  })
}

export default function Home() {
  const { subjects, lectures, assignments, subjectById, setAssignDialog, space, setSpace, setImportOpen, setSettingsOpen } = useStore()
  const nav = useNavigate()
  const tags = new Set(lectures.flatMap((l) => l.tags || []))
  const open = assignments.filter((a) => !a.completed)
  const upcoming = open.filter((a) => a.due_date).sort((a, b) => a.due_date.localeCompare(b.due_date))
  const monthEnd = new Date(); monthEnd.setMonth(monthEnd.getMonth() + 1, 0)
  const thisMonth = open.filter((a) => a.due_date && new Date(a.due_date) <= monthEnd).length

  const stats = [[lectures.length, plural(lectures.length, 'конспект', 'конспекта', 'конспектов')], [subjects.length, plural(subjects.length, 'предмет', 'предмета', 'предметов')], [tags.size, 'тем и тегов'], [thisMonth, 'сдать до конца месяца']]

  const tools = [[GraduationCap, 'Курсы', '/courses'], [Layers, 'Модули', '/modules'], [FileText, 'Все конспекты', '/notes'], [BookOpen, 'Читалка', '/reader'], [ScanText, 'Распознать фото', '/upload']]

  return (
    <Page title={<><span className="lg:hidden">Главная</span><span className="hidden lg:inline">{greeting()}, Дарья</span></>} toolbarTitle="Главная" eyebrow={todayLine()}
      actions={[{ icon: ListPlus, label: 'Новое задание', onClick: () => setAssignDialog({}) }, { icon: Plus, text: 'Конспект', label: 'Новый конспект', primary: true, onClick: () => nav('/notes?new=1') }]}>
      <div className="px-4 pt-3 lg:hidden"><Segmented value={space} onChange={setSpace} options={[['university', 'Университет'], ['personal', 'Личное']]} /></div>

      {/* цифры */}
      <div className="mx-4 mt-4 grid grid-cols-3 gap-2.5 lg:mx-0 lg:mt-5 lg:flex lg:gap-0 lg:rounded-[10px] lg:bg-group lg:py-3">
        {stats.map(([n, l], i) => (
          <div key={l} className={`rounded-[20px] bg-group px-3.5 py-3 lg:rounded-none lg:bg-transparent lg:px-6 lg:py-0.5 ${i === 2 ? 'hidden lg:block' : ''} ${i ? 'lg:border-l lg:border-hair' : ''}`}>
            <div className="text-[22px] font-semibold tabular-nums lg:text-[24px]">{n}</div><div className="text-[12px] lg:text-[13px] text-sec">{l}</div>
          </div>
        ))}
      </div>

      {!subjects.length ? (
        <div className="mt-6"><Empty action={<Link to="/courses" className="btn-primary">К курсам</Link>}>Здесь пока пусто. Открой «Курсы», выбери курс и создай первый предмет.</Empty></div>
      ) : (
        <div className="lg:mt-6 lg:grid lg:grid-cols-[minmax(0,1.35fr)_minmax(0,1fr)] lg:gap-5">
          <Section title="Сроки" right={<Link to="/assignments" className="text-link">Все задания</Link>} className="lg:order-2 lg:!mt-0">
            {upcoming.length ? <Group><DeadlineRows list={upcoming} subjectById={subjectById} setAssignDialog={setAssignDialog} /></Group>
              : <Empty>Ближайших сроков нет</Empty>}
          </Section>
          <Section title="Предметы" right={<Link to="/subjects" className="text-link">Все предметы</Link>} className="lg:order-1 lg:!mt-0">
            <Group><div className="lg:hidden"><SubjectRows subjects={subjects} lectures={lectures} assignments={assignments} phone /></div><div className="hidden lg:block"><SubjectRows subjects={subjects} lectures={lectures} assignments={assignments} /></div></Group>
          </Section>
        </div>
      )}

      {lectures.length > 0 && (
        <Section title="Недавние конспекты">
          <Group>
            {lectures.slice(0, 5).map((l) => {
              const s = subjectById[l.subject_id]; const c = subjectColor(s)
              return (
                <Link key={l.id} to={`/lectures/${l.id}`} className="row hover:bg-tint">
                  <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg lg:h-7 lg:w-7" style={{ background: c + '22', color: c }}><FileText size={16} /></span>
                  <span className="min-w-0 flex-1"><span className="block truncate text-[17px] lg:text-[15px] lg:font-medium">{l.title || 'Без названия'}</span><span className="block truncate text-[13px] text-sec lg:text-[13px]">{stripHtml(l.content).slice(0, 90) || 'пустой конспект'}</span></span>
                  <span className="hidden w-40 truncate text-[12px] lg:text-[13px] text-sec lg:block">{s?.name}</span>
                  <span className="w-16 text-right text-[12px] lg:text-[13px] text-ter">{relDate(l.updated_date)}</span>
                </Link>
              )
            })}
          </Group>
        </Section>
      )}

      {/* iPhone: всё остальное */}
      <Section title="Ещё" className="lg:hidden">
        <Group>
          {tools.map(([Icon, label, to]) => (
            <Link key={to} to={to} className="row"><span className="flex h-[30px] w-[30px] items-center justify-center rounded-lg bg-sel text-white"><Icon size={17} /></span><span className="flex-1 text-[17px]">{label}</span><ChevronRight size={18} className="text-ter" /></Link>
          ))}
          <button onClick={() => setImportOpen(true)} className="row w-full text-left"><span className="flex h-[30px] w-[30px] items-center justify-center rounded-lg bg-[#7984A2] text-white"><Upload size={17} /></span><span className="flex-1 text-[17px]">Импорт и экспорт</span><ChevronRight size={18} className="text-ter" /></button>
          <button onClick={() => setSettingsOpen(true)} className="row w-full text-left"><span className="flex h-[30px] w-[30px] items-center justify-center rounded-lg bg-[#8E8E93] text-white"><Settings size={17} /></span><span className="flex-1 text-[17px]">Настройки</span><ChevronRight size={18} className="text-ter" /></button>
        </Group>
      </Section>
    </Page>
  )
}

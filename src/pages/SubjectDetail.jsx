import { useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { Plus, Pencil, Trash2, Pin, PinOff, Download, MoreHorizontal, FolderPlus, ListPlus, CheckCircle2, Circle, FileText } from 'lucide-react'
import { useStore } from '../lib/store'
import { db } from '../lib/sync'
import { sortAssignments, subjectColor, stripHtml, fmtDate, ASSIGN_TYPES, cn } from '../lib/utils'
import { exportPdf } from '../lib/pdf'
import { Page, Section, Group, Empty, Tags, SubjectGlyph } from '../components/ui'
import SubjectForm from '../components/SubjectForm'
import { newLecture } from './Notes'

export function AssignmentRow({ a, showSubject, subjectById, setAssignDialog }) {
  return (
    <div className={cn('row', a.completed && 'opacity-50')}>
      <button aria-label={a.completed ? 'Вернуть в работу' : 'Отметить сделанным'} onClick={() => db.Assignment.update(a.id, { completed: !a.completed })} className="text-ter hover:text-sel">
        {a.completed ? <CheckCircle2 size={22} className="text-sel" /> : <Circle size={22} strokeWidth={1.5} />}
      </button>
      <button className="min-w-0 flex-1 text-left" onClick={() => setAssignDialog({ assignment: a })}>
        <span className={cn('block truncate text-[17px] lg:text-[15px] lg:font-medium', a.completed && 'line-through')}>{a.title}</span>
        <span className="text-[13px] text-sec lg:text-[13px]">{ASSIGN_TYPES[a.type] || 'Задание'}{showSubject && subjectById[a.subject_id] ? ` · ${subjectById[a.subject_id].name}` : ''}</span>
      </button>
      {a.priority === 3 && !a.completed && <span className="rounded-md bg-duebg px-2 py-0.5 text-[11px] lg:text-[12px] font-semibold text-due">высокий</span>}
      {a.due_date && <span className="w-14 text-right text-[13px] text-sec lg:text-[13px]">{fmtDate(a.due_date)}</span>}
    </div>
  )
}

export default function SubjectDetail() {
  const { id } = useParams()
  const nav = useNavigate()
  const { tick, setAssignDialog, subjectById } = useStore()
  const [edit, setEdit] = useState(false)
  const [moduleName, setModuleName] = useState('')
  const [menu, setMenu] = useState(null)
  const [over, setOver] = useState(null)
  void tick

  const subject = db.Subject.get(id)
  if (!subject) return <Page title="Предмет не найден" back={{ to: '/subjects', label: 'Предметы' }} />
  const c = subjectColor(subject)
  const modules = db.Module.filter({ subject_id: id }, 'order_index')
  const lectures = db.Lecture.filter({ subject_id: id }, '-updated_date')
  const assignments = sortAssignments(db.Assignment.filter({ subject_id: id }))
  const done = lectures.filter((l) => l.status === 'completed').length

  function addModule() {
    if (!moduleName.trim()) return
    db.Module.create({ subject_id: id, name: moduleName.trim(), order_index: modules.length, pinned: false }); setModuleName('')
  }
  function delModule(m) {
    setMenu(null); if (!confirm('Удалить модуль? Его лекции останутся в разделе «Без модуля».')) return
    lectures.filter((l) => l.module_id === m.id).forEach((l) => db.Lecture.update(l.id, { module_id: null })); db.Module.delete(m.id)
  }
  function delSubject() {
    if (!confirm(`Удалить «${subject.name}» со всеми конспектами и заданиями?`)) return
    lectures.forEach((l) => db.Lecture.delete(l.id)); modules.forEach((m) => db.Module.delete(m.id)); assignments.forEach((a) => db.Assignment.delete(a.id))
    db.Subject.delete(id); nav('/subjects')
  }

  const loose = lectures.filter((l) => !l.module_id || !modules.some((m) => m.id === l.module_id))
  const block = (key, title, list, m) => (
    <Section key={key} title={<span className="flex items-center gap-2">{m?.pinned && <Pin size={13} className="text-icon" />}{title}<span className="text-ter">{list.length}</span></span>}
      right={
        <span className="relative flex items-center gap-3">
          <button className="text-link" onClick={() => newLecture(nav, id, m?.id || null)}>+ Лекция</button>
          {m && <button aria-label="Действия с модулем" className="text-sec" onClick={() => setMenu(menu === m.id ? null : m.id)}><MoreHorizontal size={18} /></button>}
          {m && menu === m.id && (
            <span className="absolute right-0 top-7 z-30 w-60 overflow-hidden rounded-[12px] bg-raised p-1 text-[13px] lg:text-[14px]" style={{ boxShadow: '0 0 0 0.5px var(--hair), 0 10px 30px rgba(0,0,0,0.18)' }}>
              {[[Pencil, 'Переименовать', () => { const n = prompt('Название модуля', m.name); setMenu(null); if (n?.trim()) db.Module.update(m.id, { name: n.trim() }) }],
                [m.pinned ? PinOff : Pin, m.pinned ? 'Открепить' : 'Закрепить', () => { setMenu(null); db.Module.update(m.id, { pinned: !m.pinned }) }],
                [Download, 'Скачать модуль в PDF', () => { setMenu(null); exportPdf(`${subject.name} — ${m.name}`, list) }],
                [Trash2, 'Удалить модуль', () => delModule(m), true]].map(([Icon, l, f, danger]) => (
                <button key={l} onClick={f} className={cn('flex w-full items-center gap-2.5 rounded-md px-2.5 py-1.5 text-left hover:bg-tint', danger && 'text-due')}><Icon size={15} />{l}</button>
              ))}
            </span>
          )}
        </span>
      }>
      <div onDragOver={(e) => { e.preventDefault(); setOver(key) }} onDragLeave={() => setOver(null)}
        onDrop={(e) => { e.preventDefault(); setOver(null); const lid = e.dataTransfer.getData('lecture'); if (lid) db.Lecture.update(lid, { module_id: m?.id || null }) }}
        className={cn('rounded-[26px] transition lg:rounded-[10px]', over === key && 'ring-2 ring-[var(--btn)]')}>
        <Group>
          {list.length ? list.map((l) => (
            <Link key={l.id} to={`/lectures/${l.id}`} draggable onDragStart={(e) => e.dataTransfer.setData('lecture', l.id)} className="row items-start hover:bg-tint">
              <span className="mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-lg" style={{ background: c + '22', color: c }}><FileText size={15} /></span>
              <span className="min-w-0 flex-1">
                <span className="flex items-center gap-2"><span className="truncate text-[17px] lg:text-[15px] lg:font-medium">{l.title || 'Без названия'}</span>{l.status === 'completed' && <CheckCircle2 size={14} className="shrink-0 text-sel" />}</span>
                <span className="block truncate text-[13px] text-sec lg:text-[13px]">{stripHtml(l.content).slice(0, 140) || 'пустой конспект'}</span>
                {l.tags?.length > 0 && <span className="mt-1 block"><Tags tags={l.tags} /></span>}
              </span>
            </Link>
          )) : <div className="row text-[15px] text-sec lg:text-[15px]">{m ? 'Перетащи сюда лекцию или нажми «+ Лекция»' : 'Пусто'}</div>}
        </Group>
      </div>
    </Section>
  )

  return (
    <Page hideTitle back={{ to: `/courses/${subject.course || 1}`, label: `${subject.course || 1} курс` }} toolbarTitle={subject.name}
      actions={[{ icon: Pencil, label: 'Изменить предмет', onClick: () => setEdit(true) }, { icon: ListPlus, label: 'Новое задание', onClick: () => setAssignDialog({ subjectId: id }) }, { icon: Trash2, label: 'Удалить предмет', danger: true, onClick: delSubject }, { icon: Plus, text: 'Лекция', primary: true, onClick: () => newLecture(nav, id) }]}>
      <div className="flex items-center gap-4 px-4 pt-2 lg:px-0 lg:pt-3">
        <SubjectGlyph subject={subject} size={56} />
        <div className="min-w-0">
          <h1 className="truncate text-[30px] font-bold leading-tight lg:text-[28px]">{subject.name}</h1>
          <div className="text-[14px] text-sec lg:text-[15px]">{subject.course || 1} курс{subject.semester ? ` · ${subject.semester}` : ''} · {lectures.length} лекций · {done} завершено{subject.description ? ` · ${subject.description}` : ''}</div>
        </div>
      </div>

      <Section title="Задания" right={<button className="text-link" onClick={() => setAssignDialog({ subjectId: id })}>+ Задание</button>}>
        {assignments.length ? <Group>{assignments.map((a) => <AssignmentRow key={a.id} a={a} subjectById={subjectById} setAssignDialog={setAssignDialog} />)}</Group> : <Empty>Заданий нет</Empty>}
      </Section>

      <div className="xl:grid xl:grid-cols-2 xl:gap-x-6">
        {modules.map((m) => block(m.id, m.name, lectures.filter((l) => l.module_id === m.id), m))}
        {(loose.length > 0 || !modules.length) && block('none', 'Без модуля', loose, null)}
      </div>

      <Section>
        <div className="flex gap-2">
          <input className="input !h-10 lg:!h-9" value={moduleName} onChange={(e) => setModuleName(e.target.value)} onKeyDown={(e) => e.key === 'Enter' && addModule()} placeholder="Новый модуль, например «Раздел I. Спрос и предложение»" />
          <button className="btn-plain !h-10 shrink-0 lg:!h-9" onClick={addModule}><FolderPlus size={15} />Модуль</button>
        </div>
      </Section>
      <SubjectForm open={edit} onClose={() => setEdit(false)} subject={subject} />
    </Page>
  )
}

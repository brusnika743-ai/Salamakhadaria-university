import { useEffect, useRef, useState } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import { BookOpen, Download, Trash2, X, ChevronsUpDown, Calendar } from 'lucide-react'
import { useStore } from '../lib/store'
import { db } from '../lib/sync'
import { exportPdf } from '../lib/pdf'
import { Page, Tags, Toggle } from '../components/ui'
import Editor from '../components/Editor'

export default function Lecture() {
  const { id } = useParams()
  const nav = useNavigate()
  const { status } = useStore()
  const [l, setL] = useState(() => db.Lecture.get(id))
  const [tag, setTag] = useState('')
  const [reading, setReading] = useState(false)
  const timer = useRef(null); const pending = useRef({})

  useEffect(() => { setL(db.Lecture.get(id)); return () => flush() }, [id]) // eslint-disable-line
  function flush() { clearTimeout(timer.current); if (Object.keys(pending.current).length) { db.Lecture.update(id, pending.current); pending.current = {} } }
  function change(patch, now) {
    setL((p) => ({ ...p, ...patch })); pending.current = { ...pending.current, ...patch }
    clearTimeout(timer.current); timer.current = setTimeout(flush, now ? 0 : 700)
  }

  if (!l) return <Page title="Конспект не найден" back={{ to: '/notes', label: 'Конспекты' }} />
  const subject = db.Subject.get(l.subject_id)
  const modules = db.Module.filter({ subject_id: l.subject_id }, 'order_index')
  const module = modules.find((m) => m.id === l.module_id)

  function addTag() { const v = tag.trim().replace(/^#/, ''); if (v && !(l.tags || []).includes(v)) change({ tags: [...(l.tags || []), v] }, true); setTag('') }
  function remove() { if (!confirm('Удалить конспект?')) return; clearTimeout(timer.current); pending.current = {}; db.Lecture.delete(id); nav(subject ? `/subjects/${subject.id}` : '/notes') }

  const pill = 'relative inline-flex h-7 items-center gap-1.5 rounded-full bg-tint px-3 text-[13px] lg:text-[14px] lg:rounded-[7px] lg:bg-raised lg:shadow-[0_0.5px_1px_rgba(0,0,0,0.12),0_0_0_0.5px_var(--hair)]'
  return (
    <Page hideTitle back={{ to: subject ? `/subjects/${subject.id}` : '/notes', label: subject?.name || 'Конспекты' }}
      toolbarTitle={<span className="flex items-center gap-3">{module && <span className="font-normal text-ter">{module.name}&nbsp;/</span>}<span>{l.title}</span><span className="text-[12px] lg:text-[13px] font-normal text-ter">{status === 'saving' ? 'Сохраняю…' : 'Сохранено'}</span></span>}
      actions={[{ icon: BookOpen, label: 'Режим чтения', onClick: () => { flush(); setReading(true) } }, { icon: Download, label: 'Скачать PDF', onClick: () => exportPdf(l.title, [l]) }, { icon: Trash2, label: 'Удалить', danger: true, onClick: remove }]}
      contentClass="px-5 lg:px-8">
      <div className="mx-auto max-w-[680px] pt-2 lg:pt-6">
        <textarea rows={1} value={l.title || ''} onChange={(e) => change({ title: e.target.value })} placeholder="Название"
          onInput={(e) => { e.target.style.height = 'auto'; e.target.style.height = e.target.scrollHeight + 'px' }}
          className="w-full resize-none bg-transparent font-serif text-[30px] font-semibold leading-tight outline-none placeholder:text-ter lg:text-[32px]" />
        <div className="mt-3 flex flex-wrap items-center gap-1.5">
          <label className={pill}>
            <span>{module?.name || 'Без модуля'}</span><ChevronsUpDown size={12} className="text-sec" />
            <select aria-label="Модуль" className="absolute inset-0 opacity-0" value={l.module_id || ''} onChange={(e) => change({ module_id: e.target.value || null }, true)}>
              <option value="">Без модуля</option>{modules.map((m) => <option key={m.id} value={m.id}>{m.name}</option>)}
            </select>
          </label>
          <label className={pill}><Calendar size={13} className="text-sec" />
            <input type="date" aria-label="Дата" className="bg-transparent text-[13px] lg:text-[14px] outline-none" value={l.due_date || ''} onChange={(e) => change({ due_date: e.target.value || null }, true)} />
          </label>
          <span className={pill}>Завершено<Toggle on={l.status === 'completed'} label="Завершено" onChange={(v) => change({ status: v ? 'completed' : 'draft' }, true)} /></span>
          <span className="w-1" />
          <Tags tags={l.tags} onRemove={(t) => change({ tags: l.tags.filter((x) => x !== t) }, true)} />
          <input value={tag} onChange={(e) => setTag(e.target.value)} onBlur={addTag} onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ',') { e.preventDefault(); addTag() } }} placeholder="добавить тег…" className="min-w-[7rem] bg-transparent text-[13px] lg:text-[14px] outline-none placeholder:text-ter" />
        </div>
        <div className="mt-4 border-t border-hair">
          <Editor value={l.content} onChange={(html) => change({ content: html })} placeholder="Ключевые мысли лекции, цитаты, #хештеги…" />
        </div>
      </div>

      {reading && (
        <div className="fixed inset-0 z-50 overflow-y-auto bg-page">
          <div className="sticky top-0 flex justify-end p-4 pt-[calc(16px+env(safe-area-inset-top))]"><button className="btn-plain" onClick={() => setReading(false)}><X size={15} />Закрыть</button></div>
          <article className="mx-auto max-w-[680px] px-6 pb-24">
            <div className="text-[13px] lg:text-[14px] text-sec">{subject?.name}{module ? ` · ${module.name}` : ''}</div>
            <h1 className="mt-1 font-serif text-[36px] font-semibold leading-tight">{l.title}</h1>
            <div className="mt-3"><Tags tags={l.tags} /></div>
            <div className="prose-note mt-6 text-[18px]" dangerouslySetInnerHTML={{ __html: l.content || '' }} />
          </article>
        </div>
      )}
    </Page>
  )
}

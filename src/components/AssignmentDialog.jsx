import { useEffect, useState } from 'react'
import { Trash2 } from 'lucide-react'
import { useStore } from '../lib/store'
import { db } from '../lib/sync'
import { ASSIGN_TYPES, PRIORITY, cn } from '../lib/utils'
import { Modal, Field } from './ui'
import Editor from './Editor'

const EMPTY = { subject_id: '', title: '', type: 'question', priority: 2, due_date: '', notes: '', completed: false }

export default function AssignmentDialog() {
  const { assignDialog, setAssignDialog, subjects } = useStore()
  const [f, setF] = useState(EMPTY)
  const [err, setErr] = useState('')
  const editing = assignDialog?.assignment

  useEffect(() => {
    if (!assignDialog) return
    setErr('')
    setF(editing ? { ...EMPTY, ...editing, due_date: editing.due_date || '', notes: editing.notes || '' } : { ...EMPTY, subject_id: assignDialog.subjectId || subjects[0]?.id || '' })
  }, [assignDialog]) // eslint-disable-line

  const close = () => setAssignDialog(null)
  const set = (k) => (v) => setF((p) => ({ ...p, [k]: v?.target ? v.target.value : v }))

  function save() {
    if (!f.title.trim()) return setErr('Укажи название задания')
    if (!f.subject_id) return setErr('Выбери предмет')
    const data = { subject_id: f.subject_id, title: f.title.trim(), type: f.type, priority: Number(f.priority), due_date: f.due_date || null, notes: f.notes, completed: !!f.completed }
    if (editing) db.Assignment.update(editing.id, data); else db.Assignment.create(data)
    close()
  }
  function remove() { if (confirm('Удалить задание?')) { db.Assignment.delete(editing.id); close() } }

  return (
    <Modal open={!!assignDialog} onClose={close} title={editing ? 'Задание' : 'Новое задание'} wide>
      {!subjects.length ? <p className="text-sec">Сначала создай предмет в разделе «Курсы».</p> : (
        <div className="space-y-4">
          <Field label="Название"><input className="input" value={f.title} onChange={set('title')} placeholder="Например: эссе по главе III" autoFocus /></Field>
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Предмет"><select className="input" value={f.subject_id} onChange={set('subject_id')}>{subjects.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}</select></Field>
            <Field label="Тип"><select className="input" value={f.type} onChange={set('type')}>{Object.entries(ASSIGN_TYPES).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select></Field>
          </div>
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Срок сдачи">
              <div className="flex gap-2"><input type="date" className="input" value={f.due_date} onChange={set('due_date')} />{f.due_date && <button className="btn-text shrink-0" onClick={() => set('due_date')('')}>Убрать</button>}</div>
            </Field>
            <div className="space-y-1.5"><span className="label">Приоритет</span>
              <div className="grid grid-cols-3 rounded-lg bg-tint p-0.5">
                {[1, 2, 3].map((p) => <button key={p} onClick={() => set('priority')(p)} className={cn('rounded-md py-1.5 text-[12px] lg:text-[13px]', Number(f.priority) === p ? 'bg-raised font-medium shadow-[0_1px_2px_rgba(0,0,0,0.12)]' : 'text-sec')}>{PRIORITY[p]}</button>)}
              </div>
            </div>
          </div>
          <div className="space-y-1.5"><span className="label">Заметки</span><Editor compact value={f.notes} onChange={set('notes')} placeholder="Требования преподавателя, план, материалы…" /></div>
          {err && <p className="text-[13px] lg:text-[14px] text-due">{err}</p>}
          <div className="flex items-center justify-between gap-2 pt-1">
            <div>{editing && <button className="btn-text !text-due" onClick={remove}><Trash2 size={14} />Удалить</button>}</div>
            <div className="flex gap-2">
              {editing && <button className="btn-plain" onClick={() => set('completed')(!f.completed)}>{f.completed ? 'Вернуть в работу' : 'Сделано'}</button>}
              <button className="btn-primary" onClick={save}>Сохранить</button>
            </div>
          </div>
        </div>
      )}
    </Modal>
  )
}

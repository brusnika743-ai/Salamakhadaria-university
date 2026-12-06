import { useEffect, useState } from 'react'
import { useStore } from '../lib/store'
import { db } from '../lib/sync'
import { COLORS, COLOR_NAMES, colorKey, cn } from '../lib/utils'
import { Modal, Field, Segmented } from './ui'

export default function SubjectForm({ open, onClose, subject, defaultCourse = 1, onSaved }) {
  const { space } = useStore()
  const [f, setF] = useState({})
  useEffect(() => {
    if (!open) return
    setF(subject ? { ...subject, theme: colorKey(subject.theme) } : { name: '', description: '', space, course: defaultCourse, semester: '', theme: 'indigo' })
  }, [open]) // eslint-disable-line
  const set = (k) => (e) => setF((p) => ({ ...p, [k]: e?.target ? e.target.value : e }))

  function save() {
    if (!f.name?.trim()) return
    const data = { name: f.name.trim(), description: f.description || '', space: f.space, course: Number(f.course), semester: f.semester || '', theme: f.theme }
    const s = subject ? db.Subject.update(subject.id, data) : db.Subject.create(data)
    onSaved?.(s); onClose()
  }

  return (
    <Modal open={open} onClose={onClose} title={subject ? 'Предмет' : 'Новый предмет'}>
      <div className="space-y-4">
        <Field label="Название"><input className="input" value={f.name || ''} onChange={set('name')} placeholder="Например, Мікроекономіка" autoFocus /></Field>
        <Field label="Описание"><input className="input" value={f.description || ''} onChange={set('description')} placeholder="Преподаватель, аудитория…" /></Field>
        <div className="space-y-1.5"><span className="label">Пространство</span>
          <Segmented value={f.space} onChange={set('space')} options={[['university', 'Университет'], ['personal', 'Личное']]} />
        </div>
        <div className="grid grid-cols-2 gap-3">
          <Field label="Курс"><select className="input" value={f.course} onChange={set('course')}>{[1, 2, 3, 4].map((c) => <option key={c} value={c}>{c} курс</option>)}</select></Field>
          <Field label="Семестр"><input className="input" value={f.semester || ''} onChange={set('semester')} placeholder="1 семестр" /></Field>
        </div>
        <div className="space-y-2"><span className="label">Цвет</span>
          <div className="flex flex-wrap gap-2.5">
            {Object.entries(COLORS).map(([k, c]) => (
              <button key={k} title={COLOR_NAMES[k]} aria-label={COLOR_NAMES[k]} onClick={() => set('theme')(k)}
                className={cn('h-8 w-8 rounded-full transition', f.theme === k && 'ring-2 ring-offset-2 ring-offset-raised')} style={{ background: c, '--tw-ring-color': c }} />
            ))}
          </div>
        </div>
        <div className="flex justify-end gap-2 pt-1">
          <button className="btn-plain" onClick={onClose}>Отмена</button>
          <button className="btn-primary" onClick={save} disabled={!f.name?.trim()}>{subject ? 'Сохранить' : 'Создать'}</button>
        </div>
      </div>
    </Modal>
  )
}

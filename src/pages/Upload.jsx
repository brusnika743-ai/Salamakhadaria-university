import { useRef, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { ImagePlus, Loader2, X, Sparkles } from 'lucide-react'
import { useStore } from '../lib/store'
import { db } from '../lib/sync'
import { invokeLLM, imageToPart } from '../lib/ai'
import { Page, Section, Group, Tags, Field } from '../components/ui'
import Editor from '../components/Editor'

const SCHEMA = { type: 'object', properties: { subject_id: { type: 'string' }, suggested_subject_name: { type: 'string' }, module_name: { type: 'string' }, lecture_title: { type: 'string' }, content_html: { type: 'string' }, tags: { type: 'array', items: { type: 'string' } }, summary: { type: 'string' } }, required: ['module_name', 'lecture_title', 'content_html', 'tags'] }
const PROMPT = (subjects) => `Ты умный помощник студента. Твоя задача — НЕ просто распознать буквы, а ПОНЯТЬ содержание рукописного конспекта и восстановить его ПОЛНОСТЬЮ.

ГЛАВНОЕ ПРАВИЛО: перенеси ВСЁ содержание с фотографий. Ни одна мысль, тема, пример или определение не должны пропасть. Если на фото 2,5 страницы текста — в content_html должно быть столько же, а не меньше.

Если где-то почерк неразборчив — НЕ пропускай. Используй контекст (тему, соседний текст, предмет), чтобы понять, о чём речь, и запиши смысл своими словами в стиле студенческого конспекта. Лучше понятное предложение со смыслом, чем пропуск.

Если видишь структуру (заголовки, списки, нумерацию, формулы, определения, примеры) — сохрани её в HTML. Сокращения раскрой. Стрелки и схемы передай текстом.

Задачи:
1. Восстанови ПОЛНОЕ содержание всех фотографий в HTML (<h2>, <h3>, <p>, <ul>, <ol>, <li>, <strong>, <blockquote>). Формулы сохраняй как есть.
2. Из списка предметов выбери подходящий. Если ни один не подходит — subject_id пустой, предложи название в suggested_subject_name.
3. Содержательное название модуля — по сути, не «Лекция 1», а например «Спрос и предложение».
4. Понятное название конспекта по главной теме.
5. 3–7 тегов (без #).
6. Краткое содержание в 2–3 предложения.

Названия и теги — на языке записей. Контент — на языке записей, ПОЛНЫЙ и осмысленный.

Существующие предметы:
${JSON.stringify(subjects)}`

export default function Upload() {
  const { subjects, space } = useStore()
  const nav = useNavigate()
  const [files, setFiles] = useState([])
  const [step, setStep] = useState('upload')
  const [err, setErr] = useState('')
  const [res, setRes] = useState(null)
  const [f, setF] = useState({})
  const [tag, setTag] = useState('')
  const input = useRef(null)
  const add = (list) => setFiles((p) => [...p, ...[...list].filter((x) => x.type.startsWith('image/')).map((file) => ({ file, url: URL.createObjectURL(file) }))])
  const set = (k) => (e) => setF((p) => ({ ...p, [k]: e?.target ? e.target.value : e }))

  async function analyze() {
    setStep('busy'); setErr('')
    try {
      const images = await Promise.all(files.map((x) => imageToPart(x.file)))
      const r = await invokeLLM({ prompt: PROMPT(subjects.map((s) => ({ id: s.id, name: s.name }))), schema: SCHEMA, images })
      const known = subjects.some((s) => s.id === r.subject_id)
      setRes(r); setF({ subject_id: known ? r.subject_id : (r.suggested_subject_name ? '__new' : ''), new_name: r.suggested_subject_name || '', module_name: r.module_name || '', title: r.lecture_title || '', tags: r.tags || [], content: r.content_html || '' })
      setStep('result')
    } catch (e) { setErr(e.message); setStep('upload') }
  }
  function save() {
    let sid = f.subject_id === '__new' ? '' : f.subject_id
    if (!sid && f.new_name.trim()) sid = db.Subject.create({ name: f.new_name.trim(), space, course: 1, theme: 'indigo' }).id
    if (!sid) return setErr('Выбери предмет или впиши название нового')
    const mods = db.Module.filter({ subject_id: sid })
    let mod = mods.find((m) => m.name === f.module_name)
    if (!mod && f.module_name.trim()) mod = db.Module.create({ subject_id: sid, name: f.module_name.trim(), order_index: mods.length })
    const l = db.Lecture.create({ subject_id: sid, module_id: mod?.id || null, title: f.title, content: f.content, tags: f.tags, status: 'draft' })
    nav(`/lectures/${l.id}`)
  }

  return (
    <Page title="Распознать фото" eyebrow="Сфотографируй записи — ИИ перепишет их в конспект">
      {step !== 'result' ? (
        <Section>
          <button onClick={() => input.current?.click()} onDragOver={(e) => e.preventDefault()} onDrop={(e) => { e.preventDefault(); add(e.dataTransfer.files) }}
            className="flex w-full flex-col items-center gap-2 rounded-[26px] border-2 border-dashed border-hair bg-group px-6 py-12 text-center lg:rounded-[12px]">
            <ImagePlus size={28} className="text-icon" /><span className="text-[17px] lg:text-[15px]">Выбери или перетащи фотографии</span>
            <span className="text-[13px] lg:text-[14px] text-sec">Можно несколько страниц — ИИ соберёт их в один конспект</span>
          </button>
          <input ref={input} type="file" accept="image/*" multiple hidden onChange={(e) => { add(e.target.files); e.target.value = '' }} />
          {files.length > 0 && (<>
            <div className="mt-4 grid grid-cols-3 gap-2.5 sm:grid-cols-5">
              {files.map((x, i) => (
                <div key={x.url} className="relative aspect-[3/4] overflow-hidden rounded-xl"><img src={x.url} alt="" className="h-full w-full object-cover" />
                  <button aria-label="Убрать" onClick={() => setFiles((p) => p.filter((_, j) => j !== i))} className="absolute right-1.5 top-1.5 flex h-6 w-6 items-center justify-center rounded-full bg-black/55 text-white"><X size={13} /></button></div>
              ))}
            </div>
            <div className="mt-4 flex gap-2">
              <button className="btn-primary !h-10" onClick={analyze} disabled={step === 'busy'}>{step === 'busy' ? <Loader2 size={16} className="animate-spin" /> : <Sparkles size={16} />}{step === 'busy' ? 'Распознаю…' : 'Распознать'}</button>
              <button className="btn-plain !h-10" onClick={() => setFiles([])} disabled={step === 'busy'}>Очистить</button>
            </div>
          </>)}
          {err && <p className="mt-3 text-[13px] lg:text-[14px] text-due">{err}</p>}
        </Section>
      ) : (
        <Section>
          <div className="space-y-4">
            <div className="grid gap-4 sm:grid-cols-2">
              <Field label="Предмет"><select className="input" value={f.subject_id} onChange={set('subject_id')}><option value="">Выбери предмет</option>{subjects.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}<option value="__new">+ Новый предмет</option></select></Field>
              {f.subject_id === '__new' ? <Field label="Новый предмет"><input className="input" value={f.new_name} onChange={set('new_name')} /></Field> : <div />}
              <Field label="Модуль"><input className="input" value={f.module_name} onChange={set('module_name')} /></Field>
              <Field label="Название"><input className="input" value={f.title} onChange={set('title')} /></Field>
            </div>
            <div className="flex flex-wrap items-center gap-2"><Tags tags={f.tags} onRemove={(t) => setF((p) => ({ ...p, tags: p.tags.filter((x) => x !== t) }))} />
              <input value={tag} onChange={(e) => setTag(e.target.value)} onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); const v = tag.trim().replace(/^#/, ''); if (v) setF((p) => ({ ...p, tags: [...p.tags, v] })); setTag('') } }} placeholder="+ тег" className="bg-transparent text-[13px] lg:text-[14px] outline-none" /></div>
            {res?.summary && <Group className="p-4 text-[14px]"><span className="label block">Кратко</span>{res.summary}</Group>}
            <div className="rounded-[14px] bg-raised px-4" style={{ boxShadow: '0 0 0 0.5px var(--hair)' }}><Editor value={f.content} onChange={set('content')} /></div>
            {err && <p className="text-[13px] lg:text-[14px] text-due">{err}</p>}
            <div className="flex gap-2"><button className="btn-primary !h-10" onClick={save}>Сохранить конспект</button><button className="btn-plain !h-10" onClick={() => setStep('upload')}>Назад</button></div>
          </div>
        </Section>
      )}
    </Page>
  )
}

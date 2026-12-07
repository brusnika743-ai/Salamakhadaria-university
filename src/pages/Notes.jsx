import { useEffect, useState } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router-dom'
import { Plus, FileText } from 'lucide-react'
import { useStore } from '../lib/store'
import { db } from '../lib/sync'
import { subjectColor, stripHtml, relDate } from '../lib/utils'
import { Page, Section, Group, Modal, Empty, Tags, SubjectGlyph } from '../components/ui'

export function newLecture(nav, subject_id, module_id = null) {
  const l = db.Lecture.create({ subject_id, module_id, title: 'Новая лекция', content: '', tags: [], status: 'draft' })
  nav(`/lectures/${l.id}`)
}

export default function Notes() {
  const { lectures, subjects, subjectById } = useStore()
  const [params, setParams] = useSearchParams()
  const [pick, setPick] = useState(false)
  const nav = useNavigate()
  useEffect(() => { if (params.get('new')) { setPick(true); setParams({}, { replace: true }) } }, [params]) // eslint-disable-line

  return (
    <Page title="Конспекты" actions={[{ icon: Plus, text: 'Конспект', primary: true, onClick: () => setPick(true) }]}>
      <Section>
        {lectures.length ? (
          <Group>
            {lectures.map((l) => {
              const s = subjectById[l.subject_id]; const c = subjectColor(s)
              return (
                <Link key={l.id} to={`/lectures/${l.id}`} className="row items-start !py-3 hover:bg-tint">
                  <span className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-lg lg:h-7 lg:w-7" style={{ background: c + '22', color: c }}><FileText size={16} /></span>
                  <span className="min-w-0 flex-1">
                    <span className="flex items-baseline justify-between gap-3"><span className="truncate text-[17px] font-medium lg:text-[15px]">{l.title || 'Без названия'}</span><span className="shrink-0 text-[12px] lg:text-[13px] text-ter">{relDate(l.updated_date)}</span></span>
                    <span className="block text-[13px] text-sec lg:text-[13px]">{s?.name}</span>
                    <span className="mt-0.5 line-clamp-2 block text-[14px] text-sec lg:text-[15px]">{stripHtml(l.content).slice(0, 200)}</span>
                    {l.tags?.length > 0 && <span className="mt-1.5 block"><Tags tags={l.tags} /></span>}
                  </span>
                </Link>
              )
            })}
          </Group>
        ) : <Empty>Пока нет ни одного конспекта.</Empty>}
      </Section>
      <Modal open={pick} onClose={() => setPick(false)} title="Для какого предмета?">
        {subjects.length ? (
          <div className="overflow-hidden rounded-[14px] bg-tint">
            {subjects.map((s) => <button key={s.id} onClick={() => newLecture(nav, s.id)} className="row w-full text-left text-[15px] hover:bg-tint"><SubjectGlyph subject={s} size={26} />{s.name}</button>)}
          </div>
        ) : <p className="text-sec">Сначала создай предмет в разделе «Курсы».</p>}
      </Modal>
    </Page>
  )
}

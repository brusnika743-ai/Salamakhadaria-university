import { Link } from 'react-router-dom'
import { ChevronRight } from 'lucide-react'
import { useStore } from '../lib/store'
import { subjectColor, plural } from '../lib/utils'
import { Page, Section, Group, Dot } from '../components/ui'

export default function Courses() {
  const { subjects, lectures, space } = useStore()
  return (
    <Page title="Курсы" eyebrow={space === 'personal' ? 'Личное' : 'Университет'}>
      <Section>
        <Group>
          {[1, 2, 3, 4].map((c) => {
            const subs = subjects.filter((s) => (s.course || 1) === c)
            const ids = new Set(subs.map((s) => s.id)); const n = lectures.filter((l) => ids.has(l.subject_id)).length
            return (
              <Link key={c} to={`/courses/${c}`} className="row !py-3.5 hover:bg-tint">
                <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-sel text-[17px] font-semibold text-white">{c}</span>
                <span className="min-w-0 flex-1">
                  <span className="block text-[17px] font-medium lg:text-[15px]">{c} курс</span>
                  <span className="text-[13px] lg:text-[14px] text-sec">{subs.length ? `${subs.length} ${plural(subs.length, 'предмет', 'предмета', 'предметов')} · ${n} ${plural(n, 'конспект', 'конспекта', 'конспектов')}` : 'пока пусто'}</span>
                </span>
                <span className="hidden gap-1.5 sm:flex">{subs.slice(0, 8).map((s) => <Dot key={s.id} color={subjectColor(s)} />)}</span>
                <ChevronRight size={18} className="text-ter" />
              </Link>
            )
          })}
        </Group>
      </Section>
    </Page>
  )
}

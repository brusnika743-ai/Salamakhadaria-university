import { Link } from 'react-router-dom'
import { Pin, ChevronRight } from 'lucide-react'
import { useStore } from '../lib/store'
import { subjectColor } from '../lib/utils'
import { Page, Section, Group, Dot, Empty } from '../components/ui'

export default function Modules() {
  const { subjects, modules, lectures, subjectById } = useStore()
  const count = (m) => lectures.filter((l) => l.module_id === m.id).length
  const pinned = modules.filter((m) => m.pinned)
  return (
    <Page title="Модули">
      {pinned.length > 0 && (
        <Section title="Закреплённые">
          <Group>
            {pinned.map((m) => (
              <Link key={m.id} to={`/subjects/${m.subject_id}`} className="row hover:bg-tint">
                <Pin size={15} className="text-icon" /><span className="flex-1 text-[17px] lg:text-[13px] lg:font-medium">{m.name}</span>
                <span className="text-[13px] text-sec">{subjectById[m.subject_id]?.name}</span><span className="w-6 text-right text-[13px] text-ter">{count(m)}</span>
              </Link>
            ))}
          </Group>
        </Section>
      )}
      {!subjects.length && <div className="mt-4"><Empty>Модули появятся, когда создашь предметы.</Empty></div>}
      {subjects.map((s) => {
        const mods = modules.filter((m) => m.subject_id === s.id)
        return (
          <Section key={s.id} title={<span className="flex items-center gap-2"><Dot color={subjectColor(s)} />{s.name}</span>}>
            <Group>
              {mods.length ? mods.map((m) => (
                <Link key={m.id} to={`/subjects/${s.id}`} className="row hover:bg-tint">
                  <span className="flex-1 text-[17px] lg:text-[13px]">{m.name}</span><span className="text-[13px] text-ter">{count(m)}</span><ChevronRight size={16} className="text-ter" />
                </Link>
              )) : <div className="row text-[15px] text-sec lg:text-[13px]">Модулей пока нет</div>}
            </Group>
          </Section>
        )
      })}
    </Page>
  )
}

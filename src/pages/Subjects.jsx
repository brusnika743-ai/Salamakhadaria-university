import { useState } from 'react'
import { Plus } from 'lucide-react'
import { useStore } from '../lib/store'
import { Page, Section, Group, Empty } from '../components/ui'
import SubjectForm from '../components/SubjectForm'
import { SubjectRows } from './Home'

export default function Subjects() {
  const { subjects, lectures, assignments } = useStore()
  const [open, setOpen] = useState(false)
  const courses = [...new Set(subjects.map((s) => s.course || 1))].sort()
  return (
    <Page title="Предметы" actions={[{ icon: Plus, text: 'Предмет', primary: true, onClick: () => setOpen(true) }]}>
      {!subjects.length && <div className="mt-4"><Empty>Предметов пока нет.</Empty></div>}
      {courses.map((c) => {
        const subs = subjects.filter((s) => (s.course || 1) === c)
        return (
          <Section key={c} title={`${c} курс`}>
            <Group>
              <div className="lg:hidden"><SubjectRows subjects={subs} lectures={lectures} assignments={assignments} phone /></div>
              <div className="hidden lg:block"><SubjectRows subjects={subs} lectures={lectures} assignments={assignments} /></div>
            </Group>
          </Section>
        )
      })}
      <SubjectForm open={open} onClose={() => setOpen(false)} />
    </Page>
  )
}

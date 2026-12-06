import { useState } from 'react'
import { useParams } from 'react-router-dom'
import { Plus } from 'lucide-react'
import { useStore } from '../lib/store'
import { Page, Section, Group, Empty } from '../components/ui'
import SubjectForm from '../components/SubjectForm'
import { SubjectRows } from './Home'

export default function CourseDetail() {
  const c = Number(useParams().course) || 1
  const { subjects, lectures, assignments } = useStore()
  const [open, setOpen] = useState(false)
  const subs = subjects.filter((s) => (s.course || 1) === c)
  return (
    <Page title={`${c} курс`} back={{ to: '/courses', label: 'Курсы' }} toolbarTitle={`${c} курс`} actions={[{ icon: Plus, text: 'Предмет', primary: true, onClick: () => setOpen(true) }]}>
      <Section>
        {subs.length ? (
          <Group>
            <div className="lg:hidden"><SubjectRows subjects={subs} lectures={lectures} assignments={assignments} phone /></div>
            <div className="hidden lg:block"><SubjectRows subjects={subs} lectures={lectures} assignments={assignments} /></div>
          </Group>
        ) : <Empty action={<button className="btn-primary" onClick={() => setOpen(true)}>Создать предмет</button>}>На этом курсе пока пусто.</Empty>}
      </Section>
      <SubjectForm open={open} onClose={() => setOpen(false)} defaultCourse={c} />
    </Page>
  )
}

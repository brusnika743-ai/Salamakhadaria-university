import { useState } from 'react'
import { Plus } from 'lucide-react'
import { useStore } from '../lib/store'
import { sortAssignments } from '../lib/utils'
import { Page, Section, Group, Empty, Segmented } from '../components/ui'
import { AssignmentRow } from './SubjectDetail'

export default function Assignments() {
  const { assignments, setAssignDialog, subjectById } = useStore()
  const [show, setShow] = useState('open')
  const list = sortAssignments(assignments)
  const open = list.filter((a) => !a.completed); const done = list.filter((a) => a.completed)
  const withDate = open.filter((a) => a.due_date); const noDate = open.filter((a) => !a.due_date)
  return (
    <Page title="Задания" actions={[{ icon: Plus, text: 'Задание', primary: true, onClick: () => setAssignDialog({}) }]}>
      <div className="px-4 pt-3 lg:max-w-xs lg:px-0"><Segmented value={show} onChange={setShow} options={[['open', `В работе · ${open.length}`], ['done', `Сделано · ${done.length}`]]} /></div>
      {show === 'open' ? (<>
        {!open.length && <div className="mt-4"><Empty>Всё сдано. Можно выдохнуть.</Empty></div>}
        {withDate.length > 0 && <Section title="По сроку"><Group>{withDate.map((a) => <AssignmentRow key={a.id} a={a} showSubject subjectById={subjectById} setAssignDialog={setAssignDialog} />)}</Group></Section>}
        {noDate.length > 0 && <Section title="Без срока"><Group>{noDate.map((a) => <AssignmentRow key={a.id} a={a} showSubject subjectById={subjectById} setAssignDialog={setAssignDialog} />)}</Group></Section>}
      </>) : (
        <Section>{done.length ? <Group>{done.map((a) => <AssignmentRow key={a.id} a={a} showSubject subjectById={subjectById} setAssignDialog={setAssignDialog} />)}</Group> : <Empty>Пока ничего не сделано</Empty>}</Section>
      )}
    </Page>
  )
}

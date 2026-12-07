import { useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { Search as SearchIcon, X, FileText, Languages } from 'lucide-react'
import { useStore } from '../lib/store'
import { stripHtml, subjectColor, cn } from '../lib/utils'
import { Page, Section, Group, Level } from '../components/ui'

const esc = (w) => w.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')

export default function Search() {
  const { allLectures, subjectById, words } = useStore()
  const [q, setQ] = useState('')
  const [tag, setTag] = useState(null)
  const docs = useMemo(() => allLectures.map((l) => ({ l, text: stripHtml(l.content || '') })), [allLectures])
  const tags = useMemo(() => { const m = {}; allLectures.forEach((l) => (l.tags || []).forEach((t) => (m[t] = (m[t] || 0) + 1))); return Object.entries(m).sort((a, b) => b[1] - a[1]) }, [allLectures])
  const ws = q.toLowerCase().split(/\s+/).filter(Boolean)
  const res = docs.filter(({ l, text }) => (!tag || (l.tags || []).includes(tag)) && (!ws.length || ws.every((w) => `${l.title} ${text} ${(l.tags || []).join(' ')} ${subjectById[l.subject_id]?.name || ''}`.toLowerCase().includes(w))))
  const wres = ws.length ? words.filter((w) => ws.every((x) => `${w.term} ${w.translation}`.toLowerCase().includes(x))).slice(0, 8) : []
  const hl = (s) => !ws.length ? s : s.split(new RegExp(`(${ws.map(esc).join('|')})`, 'gi')).map((p, i) => (i % 2 ? <mark key={i} className="rounded bg-[rgba(154,166,198,0.45)] text-inherit">{p}</mark> : p))
  const snip = (t) => { if (!ws.length) return t.slice(0, 160); const i = Math.max(0, t.toLowerCase().indexOf(ws[0]) - 50); return (i ? '…' : '') + t.slice(i, i + 180) }

  return (
    <Page title="Поиск">
      <div className="px-4 pt-3 lg:px-0">
        <label className="flex h-11 items-center gap-2 rounded-xl bg-tint px-3 text-sec lg:h-9 lg:max-w-xl lg:rounded-lg">
          <SearchIcon size={17} /><input autoFocus value={q} onChange={(e) => setQ(e.target.value)} placeholder="Где я писала про инфляцию?" className="w-full bg-transparent text-[17px] text-ink outline-none placeholder:text-ter lg:text-[15px]" />
          {q && <button onClick={() => setQ('')} aria-label="Очистить"><X size={16} /></button>}
        </label>
      </div>
      {tags.length > 0 && (
        <div className="flex gap-1.5 overflow-x-auto px-4 pt-3 no-scrollbar lg:flex-wrap lg:px-0">
          {tags.map(([t, n]) => <button key={t} onClick={() => setTag(tag === t ? null : t)} className={cn('chip shrink-0', tag === t && '!bg-sel !text-white')}>#{t} <span className="opacity-60">{n}</span></button>)}
        </div>
      )}
      {wres.length > 0 && (
        <Section title="В словаре"><Group>{wres.map((w) => (
          <Link key={w.id} to={`/dictionary?q=${encodeURIComponent(w.term)}`} className="row hover:bg-tint"><Languages size={16} className="text-icon" /><span className="flex-1 font-serif text-[17px] font-semibold lg:text-[15px]">{hl(w.term)}</span><span className="text-[14px] text-sec lg:text-[15px]">{w.translation}</span><Level level={w.level} /></Link>
        ))}</Group></Section>
      )}
      <Section title={`${res.length} конспектов`}>
        <Group>{res.slice(0, 80).map(({ l, text }) => {
          const s = subjectById[l.subject_id]; const c = subjectColor(s)
          return (
            <Link key={l.id} to={`/lectures/${l.id}`} className="row items-start hover:bg-tint">
              <span className="mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-lg" style={{ background: c + '22', color: c }}><FileText size={15} /></span>
              <span className="min-w-0 flex-1"><span className="flex justify-between gap-3"><span className="truncate text-[17px] font-medium lg:text-[15px]">{hl(l.title || 'Без названия')}</span><span className="shrink-0 text-[12px] lg:text-[13px] text-ter">{s?.name}</span></span>
                <span className="line-clamp-2 block text-[14px] text-sec lg:text-[13px]">{hl(snip(text))}</span></span>
            </Link>
          )
        })}</Group>
      </Section>
    </Page>
  )
}

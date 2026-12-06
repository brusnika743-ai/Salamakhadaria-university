import { NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom'
import { useEffect } from 'react'
import {
  House, GraduationCap, BookMarked, Layers, FileText, ListChecks, Search, ScanText, BookOpen, Languages,
  Upload, Settings, PanelLeft, CloudOff, RefreshCw, Check,
} from 'lucide-react'
import { useStore } from '../lib/store'
import { cn } from '../lib/utils'
import { Segmented } from './ui'
import AssignmentDialog from './AssignmentDialog'
import ImportDialog from './ImportDialog'
import SettingsDialog from './SettingsDialog'

const LIB = [
  { to: '/', icon: House, label: 'Главная', end: true },
  { to: '/courses', icon: GraduationCap, label: 'Курсы' },
  { to: '/subjects', icon: BookMarked, label: 'Предметы' },
  { to: '/modules', icon: Layers, label: 'Модули' },
  { to: '/notes', icon: FileText, label: 'Конспекты' },
  { to: '/assignments', icon: ListChecks, label: 'Задания', count: true },
]
const TOOLS = [
  { to: '/search', icon: Search, label: 'Поиск' },
  { to: '/upload', icon: ScanText, label: 'Распознать фото' },
  { to: '/reader', icon: BookOpen, label: 'Читалка' },
  { to: '/dictionary', icon: Languages, label: 'Словарь' },
]
const TABS = [
  { to: '/', icon: House, label: 'Главная', end: true },
  { to: '/subjects', icon: BookMarked, label: 'Предметы' },
  { to: '/assignments', icon: ListChecks, label: 'Задания' },
  { to: '/dictionary', icon: Languages, label: 'Словарь' },
]

function SyncBadge() {
  const { status } = useStore()
  const map = { saving: [RefreshCw, 'Сохраняю…', 'animate-spin'], loading: [RefreshCw, 'Загружаю…', 'animate-spin'], offline: [CloudOff, 'Нет сети — сохраню позже', ''], error: [CloudOff, 'Ошибка синхронизации', ''], idle: [Check, 'Синхронизировано', ''] }
  const [Icon, text, cls] = map[status] || map.idle
  return <span className="flex items-center gap-1.5 text-[11px] text-ter"><Icon size={12} className={cls} />{text}</span>
}

function Sidebar() {
  const { space, setSpace, assignments, setImportOpen, setSettingsOpen } = useStore()
  const open = assignments.filter((a) => !a.completed).length
  const item = ({ to, icon: Icon, label, end, count }) => (
    <NavLink key={to} to={to} end={end}
      className={({ isActive }) => cn('flex h-[30px] items-center justify-between rounded-[8px] px-2.5 text-[13px]', isActive ? 'bg-sel font-medium text-white' : 'text-ink hover:bg-tint')}>
      {({ isActive }) => (<>
        <span className="flex items-center gap-2.5"><Icon size={16} strokeWidth={1.8} className={isActive ? 'text-white' : 'text-icon'} />{label}</span>
        {count && open > 0 && <span className={cn('text-[12px]', isActive ? 'text-white/80' : 'text-sec')}>{open}</span>}
      </>)}
    </NavLink>
  )
  return (
    <aside className="fixed bottom-2.5 left-2.5 top-2.5 z-30 hidden w-[232px] flex-col gap-3 rounded-[18px] p-2.5 lg:flex"
      style={{ background: 'var(--side)', backdropFilter: 'blur(30px) saturate(150%)', WebkitBackdropFilter: 'blur(30px) saturate(150%)', boxShadow: '0 0 0 0.5px var(--hair), inset 0 1px 0 var(--glass-hi), 0 4px 16px rgba(10,20,60,0.06)' }}>
      <div className="flex items-center justify-between px-1.5 pt-0.5">
        <span className="flex items-baseline gap-2"><span className="text-[15px] font-bold">Уник</span><span className="text-[11px] text-sec">Дарья Саламаха</span></span>
        <PanelLeft size={16} className="text-sec" />
      </div>
      <Segmented value={space} onChange={setSpace} options={[['university', 'Университет'], ['personal', 'Личное']]} />
      <nav className="flex flex-col gap-px overflow-y-auto no-scrollbar">
        <div className="px-2.5 pb-1 pt-0.5 text-[11px] font-semibold text-ter">Библиотека</div>
        {LIB.map(item)}
        <div className="px-2.5 pb-1 pt-3 text-[11px] font-semibold text-ter">Инструменты</div>
        {TOOLS.map(item)}
      </nav>
      <div className="mt-auto flex flex-col gap-1">
        <button onClick={() => setImportOpen(true)} className="flex h-[30px] items-center gap-2.5 rounded-[8px] px-2.5 text-[12px] text-sec hover:bg-tint"><Upload size={15} />Импорт и экспорт</button>
        <button onClick={() => setSettingsOpen(true)} className="flex h-[30px] items-center gap-2.5 rounded-[8px] px-2.5 text-[12px] text-sec hover:bg-tint"><Settings size={15} />Настройки</button>
        <div className="flex items-center gap-2.5 px-2.5 pb-1 pt-2" style={{ boxShadow: 'inset 0 0.5px 0 var(--hair)' }}>
          <span className="flex h-7 w-7 items-center justify-center rounded-full bg-sel text-[11px] font-semibold text-white">ДС</span>
          <span className="flex min-w-0 flex-col"><span className="text-[12px] font-semibold">Дарья Саламаха</span><SyncBadge /></span>
        </div>
      </div>
    </aside>
  )
}

const HIDE_TABS = [/^\/lectures\//, /^\/dictionary\/train/, /^\/reader\/.+/]

export default function Shell() {
  const loc = useLocation()
  const nav = useNavigate()
  const hideTabs = HIDE_TABS.some((r) => r.test(loc.pathname))
  useEffect(() => { window.scrollTo(0, 0) }, [loc.pathname])

  return (
    <div className="min-h-screen">
      {/* обои за боковой панелью (Mac) */}
      <div aria-hidden="true" className="fixed inset-y-0 left-0 hidden w-[252px] overflow-hidden lg:block" style={{ background: 'var(--page)' }}>
        {[[18, 120, 520, '#C9D0E3', '#7984A2', '#3F4A60'], [120, 40, 640, '#3F4A60', '#9AA6C6', '#E3E7F1'], [40, 620, 420, '#9AA6C6', '#4B566E', '#C9D0E3']].map(([x, y, h, a, b, c], i) => (
          <span key={i} className="absolute w-[110px] rounded-full opacity-80" style={{ left: x, top: y, height: h, background: `linear-gradient(180deg,${a},${b} 50%,${c})` }} />
        ))}
      </div>
      <Sidebar />
      <main className="relative min-h-screen bg-page lg:ml-[252px] lg:border-l lg:border-hair">
        <Outlet />
      </main>

      {/* iPhone: плавающее меню */}
      {!hideTabs && (
        <div className="fixed inset-x-3 bottom-[calc(12px+env(safe-area-inset-bottom))] z-40 flex gap-2.5 lg:hidden">
          <nav className="glass flex h-[62px] flex-1 items-center gap-0.5 rounded-full px-1">
            {TABS.map(({ to, icon: Icon, label, end }) => (
              <NavLink key={to} to={to} end={end} className={({ isActive }) => cn('flex flex-1 flex-col items-center gap-0.5 rounded-full py-1.5', isActive ? 'bg-tint text-sel dark:text-[#B4BED8]' : 'text-ink')}>
                {({ isActive }) => (<><Icon size={22} strokeWidth={isActive ? 2.1 : 1.8} /><span className={cn('text-[10px]', isActive ? 'font-semibold' : 'font-medium')}>{label}</span></>)}
              </NavLink>
            ))}
          </nav>
          <button aria-label="Поиск" onClick={() => nav('/search')} className="glass flex h-[62px] w-[62px] items-center justify-center rounded-full text-ink"><Search size={22} strokeWidth={2} /></button>
        </div>
      )}

      <AssignmentDialog />
      <ImportDialog />
      <SettingsDialog />
    </div>
  )
}

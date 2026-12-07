import { useEffect } from 'react'
import { Link } from 'react-router-dom'
import { ChevronLeft, X, BookMarked } from 'lucide-react'
import { cn, subjectColor } from '../lib/utils'

/** Страница: панель инструментов (Mac) / стеклянные кнопки (iPhone) + крупный заголовок */
export function Page({ title, eyebrow, back, actions = [], children, hideTitle, toolbarTitle, className, contentClass }) {
  const plain = actions.filter((a) => !a.primary && !a.node)
  const nodes = actions.filter((a) => a.node)
  const primary = actions.filter((a) => a.primary)
  return (
    <div className={cn('min-h-full', className)}>
      {/* Mac: тулбар */}
      <div className="sticky top-0 z-20 hidden h-[52px] items-center justify-between gap-4 bg-page/80 px-5 backdrop-blur-xl lg:flex">
        <div className="flex min-w-0 items-center gap-1 text-[14px]">
          {back && <Link to={back.to} className="flex items-center gap-0.5 text-sec hover:text-ink"><ChevronLeft size={17} />{back.label}</Link>}
          {back && toolbarTitle && <span className="text-ter">&nbsp;/&nbsp;</span>}
          <span className="truncate font-semibold">{toolbarTitle ?? (back ? '' : title)}</span>
        </div>
        <div className="flex items-center gap-2">
          {nodes.map((a, i) => <span key={i}>{a.node}</span>)}
          {plain.length > 0 && (
            <div className="capsule">
              {plain.map((a, i) => (
                <button key={i} className={cn('cap-btn', a.danger && 'hover:!text-due')} title={a.label} aria-label={a.label} onClick={a.onClick} disabled={a.disabled}>
                  {a.icon && <a.icon size={16} strokeWidth={1.8} />}{a.text && <span>{a.text}</span>}
                </button>
              ))}
            </div>
          )}
          {primary.map((a, i) => (
            <button key={i} className="btn-primary" onClick={a.onClick} disabled={a.disabled}>{a.icon && <a.icon size={15} strokeWidth={2.2} />}{a.text || a.label}</button>
          ))}
        </div>
      </div>
      {/* iPhone: стеклянные кнопки */}
      <div className="flex h-[52px] items-center justify-between gap-2 px-4 pt-[env(safe-area-inset-top)] lg:hidden" style={{ boxSizing: 'content-box' }}>
        <div>
          {back && <Link to={back.to} className="glass flex h-11 items-center gap-0.5 rounded-full pl-2 pr-4 text-[17px]"><ChevronLeft size={22} strokeWidth={2.2} />{back.label}</Link>}
        </div>
        <div className="flex items-center gap-2">
          {nodes.map((a, i) => <span key={i}>{a.node}</span>)}
          {plain.map((a, i) => (
            <button key={i} aria-label={a.label} onClick={a.onClick} disabled={a.disabled} className={cn('glass flex h-11 min-w-[44px] items-center justify-center rounded-full px-3 text-ink', a.danger && 'text-due')}>
              {a.icon ? <a.icon size={20} strokeWidth={2} /> : <span className="text-[15px]">{a.text}</span>}
            </button>
          ))}
          {primary.map((a, i) => (
            <button key={i} aria-label={a.label || a.text} onClick={a.onClick} disabled={a.disabled} className="flex h-11 w-11 items-center justify-center rounded-full bg-btn text-btnink shadow-[inset_0_1px_0_rgba(255,255,255,0.3)]">
              {a.icon && <a.icon size={21} strokeWidth={2.2} />}
            </button>
          ))}
        </div>
      </div>
      <div className={cn('safe-bottom', contentClass ?? 'px-0 lg:px-8')}>
        {!hideTitle && (
          <div className="px-4 pb-1 pt-1 lg:px-0 lg:pt-3">
            {eyebrow && <div className="text-[15px] text-sec lg:text-[15px] lg:font-medium">{eyebrow}</div>}
            <h1 className="text-[34px] font-bold leading-tight lg:text-[28px]">{title}</h1>
          </div>
        )}
        {children}
      </div>
    </div>
  )
}

export function Section({ title, right, children, className }) {
  return (
    <section className={cn('mt-4 lg:mt-6', className)}>
      {(title || right) && (
        <div className="flex items-baseline justify-between pr-4 lg:pr-0.5">
          <h2 className="sec-title">{title}</h2>{right && <div className="text-[13px] lg:text-[14px]">{right}</div>}
        </div>
      )}
      <div className="px-4 lg:px-0">{children}</div>
    </section>
  )
}

export function Group({ children, className }) {
  return <div className={cn('group-box', className)}>{children}</div>
}

export function Modal({ open, onClose, title, children, wide }) {
  useEffect(() => {
    if (!open) return
    const k = (e) => e.key === 'Escape' && onClose?.()
    window.addEventListener('keydown', k)
    document.body.style.overflow = 'hidden'
    return () => { window.removeEventListener('keydown', k); document.body.style.overflow = '' }
  }, [open, onClose])
  if (!open) return null
  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center lg:items-center">
      <div className="absolute inset-0 bg-black/25 dark:bg-black/50" onClick={onClose} />
      <div className={cn('relative max-h-[92vh] w-full overflow-y-auto rounded-t-[34px] bg-raised p-5 pb-[calc(20px+env(safe-area-inset-bottom))] shadow-2xl lg:rounded-[14px] lg:p-6', wide ? 'lg:max-w-2xl' : 'lg:max-w-[460px]')}
        style={{ boxShadow: '0 0 0 0.5px rgba(0,0,0,0.15), 0 24px 60px rgba(0,0,0,0.25)' }}>
        <div className="mx-auto mb-3 h-[5px] w-9 rounded-full bg-track lg:hidden" />
        <div className="mb-4 flex items-center justify-between gap-4">
          <h2 className="text-[20px] font-semibold lg:text-[15px]">{title}</h2>
          <button className="flex h-8 w-8 items-center justify-center rounded-full bg-tint text-sec" onClick={onClose} aria-label="Закрыть"><X size={16} strokeWidth={2.4} /></button>
        </div>
        {children}
      </div>
    </div>
  )
}

export function SubjectGlyph({ subject, size = 30 }) {
  return (
    <span className="flex shrink-0 items-center justify-center rounded-lg text-white" style={{ width: size, height: size, background: subjectColor(subject), borderRadius: size * 0.27 }}>
      <BookMarked size={size * 0.56} strokeWidth={2} />
    </span>
  )
}
export function Dot({ color, size = 10 }) {
  return <span className="shrink-0" style={{ width: size, height: size, borderRadius: 3, background: color, boxShadow: 'inset 0 1px 0 rgba(255,255,255,0.25)' }} />
}

const LV = { A1: ['#F1F3F8', '#4B566E'], A2: ['#E5E9F2', '#3F4A60'], B1: ['#D5DBEA', '#323B50'], B2: ['#B9C2DA', '#252C3E'], C1: ['#7984A2', '#FFFFFF'], C2: ['#3F4A60', '#FFFFFF'] }
export function Level({ level, onClick, active, big }) {
  if (!level) return null
  const [bg, fg] = LV[level] || LV.B1
  return <span onClick={onClick} className={cn('inline-flex items-center font-semibold tracking-wide transition', big ? 'h-7 rounded-[7px] px-3 text-[13px] lg:text-[14px]' : 'h-[18px] rounded-[5px] px-1.5 text-[10px]', onClick && 'cursor-pointer select-none', active === false && 'opacity-35', active === true && big && 'ring-2 ring-offset-1 ring-offset-[var(--raised)]')} style={{ background: bg, color: fg, '--tw-ring-color': bg }}>{level}</span>
}

export function Tags({ tags = [], onRemove }) {
  if (!tags?.length) return null
  return (
    <div className="flex flex-wrap gap-1.5">
      {tags.map((t) => (
        <span key={t} className="chip">#{t}{onRemove && <button onClick={() => onRemove(t)} className="opacity-60 hover:opacity-100" aria-label="Убрать тег"><X size={11} /></button>}</span>
      ))}
    </div>
  )
}

export function Toggle({ on, onChange, label }) {
  return (
    <button role="switch" aria-checked={on} aria-label={label} onClick={() => onChange(!on)}
      className="relative h-[22px] w-[38px] shrink-0 rounded-full transition-colors" style={{ background: on ? 'var(--sel)' : 'var(--track)' }}>
      <span className="absolute top-[2px] h-[18px] w-[18px] rounded-full bg-white shadow transition-all" style={{ left: on ? 18 : 2 }} />
    </button>
  )
}

export function Segmented({ value, onChange, options }) {
  return (
    <div className="grid rounded-lg bg-tint p-0.5" style={{ gridTemplateColumns: `repeat(${options.length}, minmax(0,1fr))` }}>
      {options.map(([v, l]) => (
        <button key={v} onClick={() => onChange(v)} className={cn('rounded-md px-3 py-1 text-[12px] lg:text-[13px] transition', value === v ? 'bg-raised font-medium text-ink shadow-[0_1px_2px_rgba(0,0,0,0.12)]' : 'text-sec')}>{l}</button>
      ))}
    </div>
  )
}

export function Empty({ children, action }) {
  return (
    <div className="mx-4 flex flex-col items-center gap-3 rounded-[26px] bg-group px-6 py-10 text-center text-[15px] text-sec lg:mx-0 lg:rounded-[10px] lg:text-[15px]">
      <div>{children}</div>{action}
    </div>
  )
}

export function Field({ label, children }) {
  return <label className="block space-y-1.5"><span className="label">{label}</span>{children}</label>
}

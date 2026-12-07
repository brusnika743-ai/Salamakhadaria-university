import { useEffect, useMemo, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import { Volume2, RotateCcw, ChevronsUpDown } from 'lucide-react'
import { useStore } from '../lib/store'
import { db } from '../lib/sync'
import { speak, plural } from '../lib/utils'
import { Page, Level } from '../components/ui'

const shuffle = (a) => { const t = [...a]; for (let i = t.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [t[i], t[j]] = [t[j], t[i]] } return t }

export default function Training() {
  const { words, folders, dictFolder } = useStore()
  const [params, setParams] = useSearchParams()
  const folder = params.get('folder') || dictFolder || 'all'
  const [deck, setDeck] = useState([])
  const [i, setI] = useState(0)
  const [flip, setFlip] = useState(false)
  const [known, setKnown] = useState(0)

  const pool = useMemo(() => words.filter((w) => folder === 'all' || w.folder_id === folder), [words, folder])
  const restart = () => { setDeck(shuffle(pool)); setI(0); setFlip(false); setKnown(0) }
  useEffect(restart, [folder, pool.length]) // eslint-disable-line

  const w = deck[i]; const finished = deck.length > 0 && i >= deck.length
  function answer(ok) {
    if (!w) return
    db.Word.update(w.id, { trained: (w.trained || 0) + 1, known: ok ? (w.known || 0) + 1 : (w.known || 0) })
    if (ok) setKnown((k) => k + 1); else setDeck((d) => [...d, w]) // «Повторить» — в конец колоды
    setFlip(false); setI((x) => x + 1)
  }
  useEffect(() => {
    const k = (e) => {
      if (e.target.closest('input,select,textarea')) return
      if (e.code === 'Space') { e.preventDefault(); setFlip((f) => !f) }
      if (e.key === 'ArrowRight') answer(true)
      if (e.key === 'ArrowLeft') answer(false)
    }
    window.addEventListener('keydown', k); return () => window.removeEventListener('keydown', k)
  })

  const name = folder === 'all' ? 'Все слова' : folders.find((f) => f.id === folder)?.name || 'Папка'
  const picker = (
    <label className="glass relative flex h-11 items-center gap-1.5 rounded-full px-4 text-[15px] lg:h-8 lg:text-[15px]">{name}<ChevronsUpDown size={13} className="text-sec" />
      <select aria-label="Папка" className="absolute inset-0 opacity-0" value={folder} onChange={(e) => setParams({ folder: e.target.value })}>
        <option value="all">Все слова</option>{folders.map((f) => <option key={f.id} value={f.id}>{f.name}</option>)}
      </select></label>
  )
  const done = Math.min(i, deck.length)

  return (
    <Page hideTitle back={{ to: '/dictionary', label: 'Словарь' }} toolbarTitle="Тренировка" actions={[{ node: picker }]} contentClass="px-5">
      <div className="mx-auto flex min-h-[calc(100vh-140px)] max-w-[560px] flex-col items-center justify-center gap-5 pb-10">
        {!pool.length ? <p className="text-center text-sec">В этой папке пока нет слов.</p> : finished ? (
          <div className="text-center">
            <div className="font-serif text-[30px] font-semibold">Отличная тренировка</div>
            <p className="mt-2 text-sec">Знаешь {known} из {pool.length} {plural(pool.length, 'слова', 'слов', 'слов')}</p>
            <button className="btn-primary mt-6 !h-11 px-6 text-[15px]" onClick={restart}><RotateCcw size={16} />Ещё раз</button>
          </div>
        ) : w && (<>
          <div className="flex w-full items-center gap-3"><span className="h-1 flex-1 rounded-full bg-track"><span className="block h-1 rounded-full bg-sel transition-all" style={{ width: `${(done / deck.length) * 100}%` }} /></span><span className="text-[12px] lg:text-[13px] tabular-nums text-sec">{done + 1} из {deck.length}</span></div>
          <div className="relative w-full" style={{ height: 340 }}>
            <div className="absolute inset-x-6 bottom-[-14px] top-4 rounded-[24px] bg-raised opacity-50" style={{ boxShadow: '0 0 0 0.5px var(--hair)' }} />
            <div className="absolute inset-x-3 bottom-[-7px] top-2 rounded-[24px] bg-raised opacity-80" style={{ boxShadow: '0 0 0 0.5px var(--hair)' }} />
            <button onClick={() => setFlip(!flip)} className="absolute inset-0 flex flex-col items-center justify-center gap-3 rounded-[24px] bg-raised px-8 text-center" style={{ boxShadow: '0 0 0 0.5px var(--hair), 0 18px 40px rgba(10,20,60,0.12)' }}>
              {!flip ? (<>
                <Level level={w.level} />
                <span className="font-serif text-[40px] font-semibold leading-tight lg:text-[46px]">{w.term}</span>
                <span className="text-[13px] lg:text-[14px] text-ter">Нажми или пробел — показать перевод</span>
              </>) : (<>
                <span className="text-[28px] font-semibold leading-tight">{w.translation}</span>
                {w.explanation_en && <span className="max-w-md font-serif text-[15px] italic text-sec">{w.explanation_en}</span>}
                {w.examples?.[0] && <span className="max-w-md text-[13px] lg:text-[14px] text-ter">«{w.examples[0]}»</span>}
              </>)}
            </button>
            <button aria-label="Произнести" onClick={() => speak(w.term)} className="absolute right-4 top-4 rounded-full p-2 text-ter hover:text-ink"><Volume2 size={18} /></button>
          </div>
          <div className="mt-3 flex w-full gap-3 lg:w-auto">
            <button className="btn-plain !h-12 flex-1 text-[16px] lg:!h-10 lg:w-44 lg:flex-none lg:text-[15px]" onClick={() => answer(false)}>Повторить <span className="hidden text-ter lg:inline">←</span></button>
            <button className="btn-primary !h-12 flex-1 text-[16px] lg:!h-10 lg:w-44 lg:flex-none lg:text-[15px]" onClick={() => answer(true)}>Знаю <span className="hidden opacity-60 lg:inline">→</span></button>
          </div>
          <div className="hidden text-[12px] lg:text-[13px] text-ter lg:block">Карточки идут в случайном порядке · «Повторить» вернёт слово в конец</div>
        </>)}
      </div>
    </Page>
  )
}

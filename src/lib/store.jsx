import { createContext, useContext, useEffect, useMemo, useState } from 'react'
import { db, subscribe, onStatus, syncStatus, loadAll } from './sync'

const Ctx = createContext(null)
const saved = (k, d) => { try { return localStorage.getItem(k) ?? d } catch { return d } }

export function StoreProvider({ children }) {
  const [tick, setTick] = useState(0)
  const [status, setStatus] = useState(syncStatus)
  const [space, setSpace] = useState(saved('unik:space', 'university'))
  const [theme, setTheme] = useState(saved('unik:theme', 'auto')) // auto | light | dark
  const [assignDialog, setAssignDialog] = useState(null)
  const [importOpen, setImportOpen] = useState(false)
  const [settingsOpen, setSettingsOpen] = useState(false)
  const [dictFolder, setDictFolderRaw] = useState(saved('unik:folder', 'all'))
  const setDictFolder = (v) => { setDictFolderRaw(v); try { localStorage.setItem('unik:folder', v) } catch { /* ignore */ } }
  const [folderForm, setFolderForm] = useState(null)

  useEffect(() => subscribe(() => setTick((t) => t + 1)), [])
  useEffect(() => onStatus(setStatus), [])
  useEffect(() => { loadAll() }, [])
  useEffect(() => { localStorage.setItem('unik:space', space) }, [space])
  useEffect(() => {
    localStorage.setItem('unik:theme', theme)
    const mq = window.matchMedia('(prefers-color-scheme: dark)')
    const apply = () => {
      const dark = theme === 'dark' || (theme === 'auto' && mq.matches)
      document.documentElement.classList.toggle('dark', dark)
      document.querySelector('meta[name=theme-color]')?.setAttribute('content', dark ? '#000000' : '#F2F2F7')
    }
    apply(); mq.addEventListener('change', apply)
    return () => mq.removeEventListener('change', apply)
  }, [theme])

  const view = useMemo(() => {
    const allSubjects = db.Subject.list('-updated_date').sort((a, b) => (a.order_index ?? 1e9) - (b.order_index ?? 1e9))
    const subjects = allSubjects.filter((s) => (s.space || 'university') === space)
    const ids = new Set(subjects.map((s) => s.id))
    const lectures = db.Lecture.list('-updated_date')
    return {
      allSubjects, subjects,
      modules: db.Module.list('order_index').filter((m) => ids.has(m.subject_id)),
      allModules: db.Module.list('order_index'),
      lectures: lectures.filter((l) => ids.has(l.subject_id)),
      allLectures: lectures,
      assignments: db.Assignment.list('-updated_date').filter((a) => ids.has(a.subject_id)),
      allAssignments: db.Assignment.list('-updated_date'),
      folders: db.Folder.list('order_index'),
      words: db.Word.list('-created_date'),
      subjectById: Object.fromEntries(allSubjects.map((s) => [s.id, s])),
    }
  }, [tick, space]) // eslint-disable-line

  const value = { ...view, tick, status, space, setSpace, theme, setTheme, assignDialog, setAssignDialog, importOpen, setImportOpen, settingsOpen, setSettingsOpen, dictFolder, setDictFolder, folderForm, setFolderForm }
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>
}
export const useStore = () => useContext(Ctx)

import { useEffect, useState } from 'react'
import { HashRouter, Route, Routes } from 'react-router-dom'
import { getConfig, getBinary } from './lib/sync'
import { StoreProvider } from './lib/store'
import { FILE_HOST } from './components/Editor'
import Shell from './components/Shell'
import Connect from './pages/Connect'
import Home from './pages/Home'
import Courses from './pages/Courses'
import CourseDetail from './pages/CourseDetail'
import Subjects from './pages/Subjects'
import SubjectDetail from './pages/SubjectDetail'
import Modules from './pages/Modules'
import Notes from './pages/Notes'
import Lecture from './pages/Lecture'
import Assignments from './pages/Assignments'
import Search from './pages/Search'
import Upload from './pages/Upload'
import Reader from './pages/Reader'
import Dictionary from './pages/Dictionary'
import Training from './pages/Training'

// ссылки на файлы из приватного репозитория открываем через GitHub API
function useFileLinks() {
  useEffect(() => {
    const h = async (e) => {
      const a = e.target.closest?.('a[href^="' + FILE_HOST + '"]')
      if (!a) return
      e.preventDefault(); e.stopPropagation()
      const u = new URL(a.href)
      const path = u.pathname.slice(1); const name = u.searchParams.get('name') || path.split('/').pop()
      try {
        const blob = await getBinary(path)
        const url = URL.createObjectURL(blob)
        const link = document.createElement('a'); link.href = url; link.download = name; link.click()
        setTimeout(() => URL.revokeObjectURL(url), 5000)
      } catch (err) { alert(err.message) }
    }
    document.addEventListener('click', h, true)
    return () => document.removeEventListener('click', h, true)
  }, [])
}

export default function App() {
  const [cfg, setCfg] = useState(getConfig())
  useFileLinks()
  if (!cfg) return <Connect onDone={setCfg} />
  return (
    <StoreProvider>
      <HashRouter>
        <Routes>
          <Route element={<Shell />}>
            <Route path="/" element={<Home />} />
            <Route path="/courses" element={<Courses />} />
            <Route path="/courses/:course" element={<CourseDetail />} />
            <Route path="/subjects" element={<Subjects />} />
            <Route path="/subjects/:id" element={<SubjectDetail />} />
            <Route path="/modules" element={<Modules />} />
            <Route path="/notes" element={<Notes />} />
            <Route path="/lectures/:id" element={<Lecture />} />
            <Route path="/assignments" element={<Assignments />} />
            <Route path="/search" element={<Search />} />
            <Route path="/upload" element={<Upload />} />
            <Route path="/reader" element={<Reader />} />
            <Route path="/reader/:id" element={<Reader />} />
            <Route path="/dictionary" element={<Dictionary />} />
            <Route path="/dictionary/train" element={<Training />} />
            <Route path="*" element={<Home />} />
          </Route>
        </Routes>
      </HashRouter>
    </StoreProvider>
  )
}

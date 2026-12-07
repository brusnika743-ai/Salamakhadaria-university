import { useState } from 'react'
import { KeyRound, ExternalLink } from 'lucide-react'
import { setConfig, testConnection } from '../lib/sync'

const DEFAULT_REPO = 'brusnika743-ai/unik-data'
const TOKEN_URL = 'https://github.com/settings/personal-access-tokens/new'

export default function Connect({ onDone }) {
  const [token, setToken] = useState('')
  const [repo, setRepo] = useState(DEFAULT_REPO)
  const [err, setErr] = useState('')
  const [busy, setBusy] = useState(false)

  async function submit(e) {
    e.preventDefault(); setBusy(true); setErr('')
    const cfg = { token: token.trim(), repo: repo.trim() }
    try { await testConnection(cfg); setConfig(cfg); onDone(cfg) }
    catch (e2) { setErr(e2.message) }
    setBusy(false)
  }
  function demo() { const cfg = { demo: true, repo: 'демо' }; setConfig(cfg); onDone(cfg) }

  return (
    <div className="flex min-h-screen items-center justify-center bg-page px-5 py-10">
      <div className="w-full max-w-[400px]">
        <div className="mb-6 flex flex-col items-center text-center">
          <img src="./icon.svg" alt="" className="mb-4 h-20 w-20 rounded-[22px] shadow-lg" />
          <h1 className="text-[28px] font-bold">Уник</h1>
          <p className="text-[15px] text-sec">учёба Дарьи Саламахи</p>
        </div>
        <form onSubmit={submit} className="space-y-3 rounded-[26px] bg-group p-5 lg:rounded-[14px] lg:bg-tint">
          <label className="block space-y-1.5">
            <span className="label">Ключ GitHub</span>
            <input className="input font-mono text-[13px] lg:text-[14px]" type="password" value={token} onChange={(e) => setToken(e.target.value)} placeholder="github_pat_…" required autoComplete="current-password" />
          </label>
          <label className="block space-y-1.5">
            <span className="label">Репозиторий с данными</span>
            <input className="input font-mono text-[13px] lg:text-[14px]" value={repo} onChange={(e) => setRepo(e.target.value)} required />
          </label>
          {err && <p className="text-[13px] lg:text-[14px] text-due">{err}</p>}
          <button className="btn-primary h-10 w-full text-[15px]" disabled={busy}><KeyRound size={16} />{busy ? 'Проверяю…' : 'Войти'}</button>
        </form>
        <div className="mt-4 space-y-2 px-2 text-center text-[13px] lg:text-[14px] text-sec">
          <p>Вход нужен один раз на каждом устройстве. Данные хранятся в приватном репозитории — их видишь только ты.</p>
          <a className="btn-text justify-center" href={TOKEN_URL} target="_blank" rel="noreferrer">Создать ключ на GitHub <ExternalLink size={12} /></a>
          <div><button className="btn-text" onClick={demo}>Посмотреть без входа</button></div>
        </div>
      </div>
    </div>
  )
}

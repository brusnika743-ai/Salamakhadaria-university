import { useEffect, useState } from 'react'
import { useStore } from '../lib/store'
import { getSetting, setSetting, getConfig, setConfig, resetLocal, isDemo } from '../lib/sync'
import { DEFAULT_MODEL } from '../lib/ai'
import { Modal, Field, Segmented } from './ui'

export default function SettingsDialog() {
  const { settingsOpen, setSettingsOpen, theme, setTheme } = useStore()
  const [key, setKey] = useState('')
  const [model, setModel] = useState('')
  useEffect(() => { if (settingsOpen) { setKey(getSetting('gemini_key')); setModel(getSetting('gemini_model') || DEFAULT_MODEL) } }, [settingsOpen])
  const cfg = getConfig()

  function save() { setSetting('gemini_key', key.trim()); setSetting('gemini_model', model.trim() || DEFAULT_MODEL); setSettingsOpen(false) }
  function logout() {
    if (!confirm('Выйти на этом устройстве? Данные останутся в твоём репозитории на GitHub.')) return
    setConfig(null); resetLocal(); location.reload()
  }

  return (
    <Modal open={settingsOpen} onClose={() => setSettingsOpen(false)} title="Настройки">
      <div className="space-y-4">
        <div className="space-y-1.5"><span className="label">Оформление</span>
          <Segmented value={theme} onChange={setTheme} options={[['auto', 'Как в системе'], ['light', 'Светлое'], ['dark', 'Тёмное']]} />
        </div>
        <Field label="Ключ Gemini (для ИИ: фото, перевод, словарь)">
          <input className="input font-mono text-[13px] lg:text-[14px]" type="password" value={key} onChange={(e) => setKey(e.target.value)} placeholder="AIza…" autoComplete="off" />
        </Field>
        <p className="-mt-2 text-[12px] lg:text-[13px] text-sec">Бесплатно на aistudio.google.com → Get API key. Ключ хранится в твоём приватном репозитории и подхватится на всех устройствах.</p>
        <Field label="Модель"><input className="input font-mono text-[13px] lg:text-[14px]" value={model} onChange={(e) => setModel(e.target.value)} /></Field>
        <div className="rounded-[10px] bg-tint px-3 py-2.5 text-[12px] lg:text-[13px] text-sec">
          {isDemo() ? 'Демо-режим: данные только в этом браузере.' : <>Данные: <span className="font-medium text-ink">{cfg?.repo}</span> (приватный репозиторий)</>}
        </div>
        <div className="flex items-center justify-between pt-1">
          <button className="btn-text !text-due" onClick={logout}>Выйти на этом устройстве</button>
          <button className="btn-primary" onClick={save}>Готово</button>
        </div>
      </div>
    </Modal>
  )
}

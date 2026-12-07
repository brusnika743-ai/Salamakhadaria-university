import { useRef, useState } from 'react'
import { Download, Upload, Paperclip } from 'lucide-react'
import { useStore } from '../lib/store'
import { exportAll, importAny, countBase44Files, migrateBase44Files } from '../lib/importExport'
import { downloadBlob } from '../lib/utils'
import { Modal, Group } from './ui'

export default function ImportDialog() {
  const { importOpen, setImportOpen, tick } = useStore()
  const [msg, setMsg] = useState(null)
  const [busy, setBusy] = useState(false)
  const fileRef = useRef(null)
  const b44 = importOpen ? countBase44Files() : 0 // eslint-disable-line no-unused-vars
  void tick

  function doExport() {
    const data = exportAll()
    downloadBlob(new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' }), `unik-backup-${new Date().toISOString().slice(0, 10)}.json`)
    setMsg({ ok: true, text: 'Резервная копия скачана' })
  }
  async function doImport(file) {
    if (!file) return
    setBusy(true); setMsg(null)
    try {
      const n = importAny(JSON.parse(await file.text()))
      setMsg({ ok: true, text: `Готово: предметов ${n.s}, модулей ${n.m}, конспектов ${n.l}, заданий ${n.a}, слов ${n.w}` })
    } catch (e) { setMsg({ ok: false, text: e.message }) }
    setBusy(false); if (fileRef.current) fileRef.current.value = ''
  }
  async function doMigrate() {
    setBusy(true)
    const r = await migrateBase44Files((d, f) => setMsg({ ok: true, text: `Переношу вложения… ${d} готово${f ? `, ${f} не удалось` : ''}` }))
    setMsg({ ok: !r.failed, text: `Перенесено вложений: ${r.done}${r.failed ? `, не удалось: ${r.failed}` : ''}` })
    setBusy(false)
  }

  const row = 'row w-full text-left text-[15px] lg:text-[15px] hover:bg-tint disabled:opacity-50'
  return (
    <Modal open={importOpen} onClose={() => { setImportOpen(false); setMsg(null) }} title="Импорт и экспорт">
      <Group className="!bg-tint lg:!bg-tint">
        <button className={row} onClick={doExport} disabled={busy}><Download size={17} className="text-icon" /><span className="flex-1">Скачать резервную копию<span className="block text-[12px] lg:text-[13px] text-sec">Все конспекты, задания и слова одним файлом</span></span></button>
        <button className={row} onClick={() => fileRef.current?.click()} disabled={busy}><Upload size={17} className="text-icon" /><span className="flex-1">Импортировать файл<span className="block text-[12px] lg:text-[13px] text-sec">Копия Уника, выгрузка Атриума/Base44 или Lexicon</span></span></button>
        {b44 > 0 && <button className={row} onClick={doMigrate} disabled={busy}><Paperclip size={17} className="text-icon" /><span className="flex-1">Перенести вложения из Base44 ({b44})<span className="block text-[12px] lg:text-[13px] text-sec">Фото, документы и видео из старых конспектов — к тебе</span></span></button>}
      </Group>
      <input ref={fileRef} type="file" accept=".json,application/json" hidden onChange={(e) => doImport(e.target.files?.[0])} />
      {msg && <p className={`mt-3 text-[13px] ${msg.ok ? 'text-sec' : 'text-due'}`}>{msg.text}</p>}
    </Modal>
  )
}

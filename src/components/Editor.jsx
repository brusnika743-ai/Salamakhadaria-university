// Редактор (Quill). Картинки встраиваются прямо в конспект (сжатые),
// остальные файлы сохраняются в приватный репозиторий и вставляются ссылкой.
import { useMemo, useRef } from 'react'
import ReactQuill from 'react-quill-new'
import 'react-quill-new/dist/quill.snow.css'
import { putBinary } from '../lib/sync'
import { imageToDataUrl } from '../lib/ai'

export const FILE_HOST = 'https://unik.files/'

export default function Editor({ value, onChange, placeholder, compact }) {
  const ref = useRef(null)
  const modules = useMemo(() => ({
    toolbar: {
      container: compact
        ? [['bold', 'italic', 'underline'], [{ list: 'ordered' }, { list: 'bullet' }], ['link'], ['clean']]
        : [[{ header: [1, 2, 3, false] }], ['bold', 'italic', 'underline', 'strike'], [{ color: [] }, { background: [] }],
           [{ list: 'ordered' }, { list: 'bullet' }, { align: [] }], ['blockquote', 'code-block'], ['link', 'image', 'attach'], ['clean']],
      handlers: { image: () => pick('image/*', true), attach: () => pick('*/*', false) },
    },
    clipboard: { matchVisual: false },
  }), [compact]) // eslint-disable-line

  function pick(accept, isImage) {
    const input = document.createElement('input')
    input.type = 'file'; input.accept = accept
    input.onchange = async () => {
      const file = input.files?.[0]; if (!file) return
      const q = ref.current?.getEditor(); if (!q) return
      const range = q.getSelection(true) || { index: q.getLength() }
      q.insertText(range.index, '⏳', 'user')
      try {
        if (isImage) {
          const url = await imageToDataUrl(file, 1600, 0.8)
          q.deleteText(range.index, 2, 'user'); q.insertEmbed(range.index, 'image', url, 'user')
        } else {
          const path = await putBinary(file)
          q.deleteText(range.index, 2, 'user')
          q.insertText(range.index, `📎 ${file.name}`, { link: `${FILE_HOST}${path}?name=${encodeURIComponent(file.name)}` }, 'user')
        }
      } catch (e) { q.deleteText(range.index, 2, 'user'); alert('Не удалось загрузить файл: ' + e.message) }
    }
    input.click()
  }

  return (
    <div className={`editor ${compact ? 'compact rounded-[10px] bg-raised' : ''}`} style={compact ? { boxShadow: '0 0 0 0.5px var(--hair)' } : undefined}>
      <ReactQuill ref={ref} theme="snow" value={value || ''} onChange={(v, _d, src) => { if (src === 'user') onChange(v) }} modules={modules} placeholder={placeholder} />
    </div>
  )
}

const Quill = ReactQuill.Quill
if (Quill) {
  const icons = Quill.import('ui/icons')
  icons.attach = '<svg viewBox="0 0 18 18"><path class="ql-stroke" fill="none" d="M12.5 8.5l-4.6 4.6a2.6 2.6 0 01-3.7-3.7l5.3-5.3a1.8 1.8 0 012.5 2.5l-5.2 5.2a.9.9 0 01-1.3-1.3l4.6-4.6"/></svg>'
}

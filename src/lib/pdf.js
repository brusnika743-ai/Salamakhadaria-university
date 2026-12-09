export async function exportPdf(title, lectures) {
  const { default: html2pdf } = await import('html2pdf.js')
  const el = document.createElement('div')
  el.style.cssText = 'padding:4px;color:#1d1d1f;background:#fff;--ink:#1d1d1f;--sec:#6e6e73;--link:#3F4A60;--hair:rgba(0,0,0,.12);--tint:rgba(0,0,0,.04)'
  el.className = 'prose-note pdf-export'
  el.innerHTML = lectures.map((l, i) => `
    <section style="${i ? 'page-break-before:always;' : ''}">
      <div>${l.content || ''}</div>
    </section>`).join('')
  await html2pdf().set({
    margin: [14, 14, 16, 14], filename: `${(title || 'konspekt').replace(/[\\/:*?"<>|]+/g, ' ').trim()}.pdf`,
    image: { type: 'jpeg', quality: 0.95 }, html2canvas: { scale: 2, useCORS: true },
    jsPDF: { unit: 'mm', format: 'a4', orientation: 'portrait' }, pagebreak: { mode: ['css', 'legacy'] },
  }).from(el).save()
}

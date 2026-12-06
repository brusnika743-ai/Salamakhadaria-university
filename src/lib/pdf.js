function esc(s = '') { return s.replace(/[&<>]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;' }[c])) }

export async function exportPdf(title, lectures) {
  const { default: html2pdf } = await import('html2pdf.js')
  const el = document.createElement('div')
  el.style.cssText = 'padding:4px;color:#1d1d1f;background:#fff'
  el.className = 'prose-note'
  el.innerHTML = lectures.map((l, i) => `
    <section style="${i ? 'page-break-before:always;' : ''}">
      <h1 style="font-size:24pt;margin:0 0 6px">${esc(l.title || '')}</h1>
      ${(l.tags || []).length ? `<div style="color:#6e6e73;font-size:10pt;margin-bottom:14px;font-family:-apple-system,Inter,sans-serif">${l.tags.map((t) => '#' + esc(t)).join('  ')}</div>` : ''}
      <div>${l.content || ''}</div>
    </section>`).join('')
  await html2pdf().set({
    margin: [14, 14, 16, 14], filename: `${(title || 'konspekt').replace(/[\\/:*?"<>|]+/g, ' ').trim()}.pdf`,
    image: { type: 'jpeg', quality: 0.95 }, html2canvas: { scale: 2, useCORS: true },
    jsPDF: { unit: 'mm', format: 'a4', orientation: 'portrait' }, pagebreak: { mode: ['css', 'legacy'] },
  }).from(el).save()
}

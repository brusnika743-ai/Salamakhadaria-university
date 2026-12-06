// Палитра предметов — спокойные оттенки одной глубины (в духе MacBook Neo)
export const COLORS = {
  indigo: '#4B5A86', clay: '#B9786A', teal: '#5E8F96', gold: '#B39A4E', plum: '#8C6C8F', sage: '#6F9178', slate: '#5F6A80',
}
export const COLOR_NAMES = { indigo: 'Индиго', clay: 'Терракота', teal: 'Бирюза', gold: 'Золото', plum: 'Слива', sage: 'Шалфей', slate: 'Графит' }
// старые темы из Атриума → новые цвета
const LEGACY = { sea: 'teal', forest: 'sage', sand: 'gold', lavender: 'indigo', dusk: 'plum', mist: 'slate' }
export const colorKey = (theme) => (COLORS[theme] ? theme : LEGACY[theme] || 'indigo')
export const subjectColor = (s) => COLORS[colorKey(s?.theme)]

export const LEVELS = ['A1', 'A2', 'B1', 'B2', 'C1', 'C2']

export function greeting(d = new Date()) {
  const h = d.getHours()
  if (h < 5) return 'Доброй ночи'
  if (h < 12) return 'Доброе утро'
  if (h < 18) return 'Добрый день'
  return 'Добрый вечер'
}
export function todayLine(d = new Date()) {
  const s = d.toLocaleDateString('ru-RU', { weekday: 'long', day: 'numeric', month: 'long' })
  return s.charAt(0).toUpperCase() + s.slice(1)
}

export function stripHtml(html = '') {
  const div = document.createElement('div')
  div.innerHTML = String(html).replace(/<(\/p|\/h[1-6]|\/li|br\s*\/?|\/blockquote|\/div)>/gi, '$& ')
  return (div.textContent || '').replace(/ /g, ' ').replace(/\s+/g, ' ').trim()
}

export function fmtDate(iso) {
  if (!iso) return ''
  const d = new Date(`${String(iso).slice(0, 10)}T00:00:00`)
  return Number.isNaN(d.getTime()) ? iso : d.toLocaleDateString('ru-RU', { day: 'numeric', month: 'short' })
}
export function dayMonth(iso) {
  const d = new Date(`${String(iso).slice(0, 10)}T00:00:00`)
  if (Number.isNaN(d.getTime())) return ['', '']
  return [String(d.getDate()), d.toLocaleDateString('ru-RU', { month: 'short' }).replace('.', '')]
}
export function relDate(iso) {
  if (!iso) return ''
  const d = new Date(iso); const n = new Date()
  const days = Math.floor((new Date(n.toDateString()) - new Date(d.toDateString())) / 864e5)
  if (days === 0) return 'сегодня'
  if (days === 1) return 'вчера'
  return d.toLocaleDateString('ru-RU', { day: 'numeric', month: 'short' })
}
export const isSoon = (iso) => iso && (new Date(`${iso}T00:00:00`) - new Date()) / 864e5 < 3

export const ASSIGN_TYPES = { question: 'Вопрос', presentation: 'Презентация', essay: 'Эссе', thesis: 'Тезис', abstract: 'Реферат', review: 'Обзор', individual: 'Индивидуальное задание' }
export const PRIORITY = { 1: 'низкий', 2: 'средний', 3: 'высокий' }

export function sortAssignments(list) {
  return [...list].sort((a, b) => {
    if (!!a.completed !== !!b.completed) return a.completed ? 1 : -1
    if (a.due_date && b.due_date) { const c = a.due_date.localeCompare(b.due_date); if (c) return c }
    else if (a.due_date) return -1
    else if (b.due_date) return 1
    return (b.priority || 2) - (a.priority || 2)
  })
}

export const cn = (...a) => a.filter(Boolean).join(' ')
export function plural(n, one, few, many) {
  const m10 = n % 10, m100 = n % 100
  if (m10 === 1 && m100 !== 11) return one
  if (m10 >= 2 && m10 <= 4 && (m100 < 10 || m100 >= 20)) return few
  return many
}
export function downloadBlob(blob, name) {
  const url = URL.createObjectURL(blob); const a = document.createElement('a')
  a.href = url; a.download = name; a.click(); setTimeout(() => URL.revokeObjectURL(url), 1000)
}
export function speak(text) {
  try { const u = new SpeechSynthesisUtterance(text); u.lang = 'en-US'; u.rate = 0.9; speechSynthesis.cancel(); speechSynthesis.speak(u) } catch {}
}

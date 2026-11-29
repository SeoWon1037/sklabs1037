// 숫자 · 날짜 표시 (여러 화면이 같이 씀)
export const won = (v) => (v == null ? '-' : Math.round(Number(v)).toLocaleString('ko-KR'))
export const signedPct = (v) => (v == null ? '-' : `${Number(v) > 0 ? '+' : ''}${Number(v).toFixed(2)}%`)
export const signedWon = (v) => (v == null ? '-' : `${Number(v) > 0 ? '+' : ''}${won(v)}원`)
export const toneClass = (v) => (v == null || Number(v) === 0 ? '' : Number(v) > 0 ? 'ui-up' : 'ui-down')

const DAYS = ['일', '월', '화', '수', '목', '금', '토']
// "2026-11-30" → "11월 30일 (월)"
export const dayLabel = (text) => {
  if (!text) return ''
  const d = new Date(`${text}T00:00:00`)
  return `${d.getMonth() + 1}월 ${d.getDate()}일 (${DAYS[d.getDay()]})`
}

// 남은 시간 ms → "3시간 20분"
export const leftText = (ms) => {
  if (ms <= 0) return '마감'
  const m = Math.floor(ms / 60000)
  const h = Math.floor(m / 60)
  if (h >= 24) return `${Math.floor(h / 24)}일 ${h % 24}시간`
  return h > 0 ? `${h}시간 ${m % 60}분` : `${m}분`
}

// "2026-11-30" → 오늘 / 내일 / 월요일에  (예: "월요일에 오를까요?")
const DAY_FULL = ['일요일', '월요일', '화요일', '수요일', '목요일', '금요일', '토요일']
export const whenText = (text, nowMs) => {
  if (!text) return ''
  const day = new Date(`${text}T00:00:00`)
  const today = new Date(nowMs)
  today.setHours(0, 0, 0, 0)
  const diff = Math.round((day - today) / 86400000)
  if (diff === 0) return '오늘'
  if (diff === 1) return '내일'
  return `${DAY_FULL[day.getDay()]}에`
}

// 마감 시각(ms) → "월요일 09:00"
export const deadlineText = (ms) => {
  if (!ms) return ''
  const d = new Date(ms)
  return `${DAY_FULL[d.getDay()]} ${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`
}

// 날짜 글자 → "12분 전"
export const agoText = (dateText, nowMs) => {
  const minutes = Math.floor((nowMs - new Date(dateText).getTime()) / 60000)
  if (Number.isNaN(minutes)) return ''
  if (minutes < 1) return '방금'
  if (minutes < 60) return `${minutes}분 전`
  if (minutes < 60 * 24) return `${Math.floor(minutes / 60)}시간 전`
  return `${Math.floor(minutes / (60 * 24))}일 전`
}

// 이름 첫 글자 (동그라미 안에)
export const initialOf = (name) => (name || '?').trim().charAt(0).toUpperCase() || '?'

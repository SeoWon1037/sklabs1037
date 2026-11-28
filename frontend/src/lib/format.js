// 숫자 · 날짜 표시 (여러 화면이 같이 씀)
export const won = (v) => (v == null ? '-' : Math.round(Number(v)).toLocaleString('ko-KR'))
export const signedPct = (v) => (v == null ? '-' : `${Number(v) > 0 ? '+' : ''}${Number(v).toFixed(2)}%`)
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

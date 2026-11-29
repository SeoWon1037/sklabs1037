// ============================================
// 🌏 국내 · 미국 종목 표시 (121 미국 주식)
// - 미국(나스닥 · 뉴욕 · 아멕스 · 그 밖) 종목은 가격이 달러 → "$189.25"
// - 국내는 원 → "189,250" (단위는 화면마다 붙임)
// ============================================
export const US_MARKETS = ['NYSE', 'NASDAQ', 'AMEX', 'US_ETC']
export const isUs = (market) => US_MARKETS.includes(market)

const MARKET_NAMES = { KOSPI: '코스피', KOSDAQ: '코스닥', NASDAQ: '나스닥', NYSE: '뉴욕', AMEX: '아멕스', US_ETC: '미국' }
export const marketName = (market) => MARKET_NAMES[market] || market || ''

// 달러: 1 달러 미만이면 소수점 4자리까지
export const usd = (v) => {
  if (v == null || v === '') return '-'
  const n = Number(v)
  const digits = Math.abs(n) < 1 ? 4 : 2
  return `$${n.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: digits })}`
}

// 가격 (단위 없이: 국내 "189,250" / 미국 "$189.25")
export const priceText = (v, market) => {
  if (v == null || v === '') return '-'
  return isUs(market) ? usd(v) : Math.round(Number(v)).toLocaleString('ko-KR')
}

// 가격 + 단위 (국내 "189,250원" / 미국 "$189.25")
export const priceUnit = (v, market) => (isUs(market) || v == null ? priceText(v, market) : `${priceText(v, market)}원`)

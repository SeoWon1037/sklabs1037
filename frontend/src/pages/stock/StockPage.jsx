// ============================================
// 주식 종목 화면 (주소: /stock) — 토스증권 차트 화면 스타일, 넓은 화면
// - 왼쪽: 🔍 검색창 + 종목 목록 (기본: 시가총액 상위 30 + 주요 종목, 현재가·등락률·미니 차트)
//         검색하면 코스피·코스닥 전 종목(ETF 포함) + 🇺🇸 미국 종목(121) 중에서 찾기
// - 🇺🇸 미국 종목: 탭 미국 · 나스닥 · 뉴욕 · 미국 ETF, 가격은 달러($), 모의 매수 · 가격 알림은 아직 국내만
// - 오른쪽: 종목 헤더 + 탭 (차트·시세 / 종목정보 / 뉴스)
// - 주소로 바로 열기: /stock?symbol=005930&tab=news
// - 백엔드 API
//   GET /api/stock/list?market=ALL&sort=CAP&page=1  목록 탭 (전체·코스피·코스닥·ETF × 시총·상승·하락·거래대금, 50개씩 + 미니 차트)
//   목록 끝까지 내리면 다음 50개를 자동으로 (무한 스크롤)
//   GET /api/stock/search?q=카카오             종목 검색 (최대 20개)
//   GET /api/stock/detail?symbol=005930     종목 정보 + 일봉
//   GET /api/news?stockId=1&size=15         종목 뉴스
//   GET/POST/DELETE /api/watchlist          관심 종목 (☆ / ★)
// - "모의 매수" 버튼 → /mock?symbol=005930 (모의투자 화면에서 이 종목이 선택된 채로 열림)
// - "🔔 알림" 버튼 → 종목 헤더 아래에 목표가 알림 창 (PriceAlertPanel, /api/alerts)
// ============================================
import { useEffect, useMemo, useRef, useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import StockChart from '../../components/stock/StockChart'
import CandleChart from '../../components/stock/CandleChart'
import WatchStar from '../../components/stock/WatchStar'
import PriceAlertPanel from '../../components/alert/PriceAlertPanel'
import { isUs, marketName, priceText, priceUnit } from '../../lib/market'
import './StockPage.css'

// 목록 탭 (전체·코스피·코스닥은 주식만, ETF는 따로)
const MARKET_TABS = [
  { value: 'ALL', label: '국내' },
  { value: 'KOSPI', label: '코스피' },
  { value: 'KOSDAQ', label: '코스닥' },
  { value: 'ETF', label: 'ETF' },
  { value: 'US', label: '미국', us: true },
  { value: 'NASDAQ', label: '나스닥', us: true },
  { value: 'NYSE', label: '뉴욕', us: true },
  { value: 'US_ETF', label: '미국 ETF', us: true },
]

// 목록 정렬
const SORT_TABS = [
  { value: 'CAP', label: '시총', title: '시가총액 순' },
  { value: 'UP', label: '상승률', title: '상승률 순' },
  { value: 'DOWN', label: '하락률', title: '하락률 순' },
  { value: 'VALUE', label: '거래대금', title: '거래대금 순' },
]

// 한국 시간 기준 오늘 날짜 'YYYY-MM-DD'와 시:분 (장중 표시용)
const kstNow = () => {
  const parts = new Intl.DateTimeFormat('sv-SE', {
    timeZone: 'Asia/Seoul', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', hour12: false,
  }).format(new Date())
  return { date: parts.slice(0, 10), time: parts.slice(11, 16) }
}

const TABS = [
  { value: 'chart', label: '차트 · 시세' },
  { value: 'info', label: '종목정보' },
  { value: 'news', label: '뉴스' },
]

const PERIODS = [
  { value: 'D', label: '일' },
  { value: 'W', label: '주' },
  { value: 'M', label: '월' },
]

// 한국 주식 관례: 상승 빨강 / 하락 파랑
const UP_COLOR = '#f0364a'
const DOWN_COLOR = '#2563ff'

const formatPrice = (value) => (value == null ? '-' : Math.round(Number(value)).toLocaleString('ko-KR'))
// 🇺🇸 등락 금액: 미국은 소수점 2자리
const signedPrice = (value, market) => {
  const n = Number(value)
  const text = isUs(market) ? Math.abs(n).toFixed(2) : Math.round(Math.abs(n)).toLocaleString('ko-KR')
  return n > 0 ? `+${text}` : n < 0 ? `-${text}` : text
}
const changeClass = (value) => (Number(value) > 0 ? 'up' : Number(value) < 0 ? 'down' : '')
const signed = (value, digits = 0) => {
  const n = Number(value)
  const text = digits ? n.toFixed(digits) : Math.round(n).toLocaleString('ko-KR')
  return n > 0 ? `+${text}` : text
}
const arrow = (value) => (Number(value) > 0 ? '▲' : Number(value) < 0 ? '▼' : '')

// 날짜 → "2026-10-16" (한국 시간 기준)
const toYmd = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`

// 그 주의 월요일 (주봉 묶는 기준)
const weekKey = (date) => {
  const d = new Date(`${date}T00:00:00`)
  d.setDate(d.getDate() - ((d.getDay() + 6) % 7))
  return toYmd(d)
}

// 일봉 → 주봉 / 월봉 (시가=첫날 시가, 종가=마지막 날 종가, 고가·저가=기간 최고·최저, 거래량=합계)
const groupCandles = (candles, period) => {
  if (period === 'D') return candles

  const groups = []
  let current = null

  for (const c of candles) {
    const key = period === 'M' ? c.date.slice(0, 7) : weekKey(c.date)
    if (!current || current.key !== key) {
      current = { key, date: c.date, open: c.open, high: c.high, low: c.low, close: c.close, volume: c.volume }
      groups.push(current)
    } else {
      current.high = Math.max(current.high, c.high)
      current.low = Math.min(current.low, c.low)
      current.close = c.close
      current.volume += c.volume
    }
  }

  return groups
}

const timeAgo = (dateText) => {
  const minutes = Math.floor((Date.now() - new Date(dateText).getTime()) / 60000)
  if (minutes < 60) return `${Math.max(minutes, 1)}분 전`
  if (minutes < 60 * 24) return `${Math.floor(minutes / 60)}시간 전`
  return `${Math.floor(minutes / (60 * 24))}일 전`
}

// 1년 전 오늘 (YYYY-MM-DD)
const yearAgo = () => {
  const d = new Date()
  d.setFullYear(d.getFullYear() - 1)
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
}

function StockPage() {

  // 주소에 담겨 온 종목 / 탭 (없으면 첫 종목 / 차트)
  const [searchParams] = useSearchParams()
  const paramSymbol = searchParams.get('symbol')
  const paramTab = searchParams.get('tab')

  // ===== 종목 목록 =====
  const [stocks, setStocks] = useState([])
  const [listError, setListError] = useState('')
  const [market, setMarket] = useState('ALL')   // 목록 탭
  const [sort, setSort] = useState('CAP')       // 목록 정렬
  const listKey = `${market}:${sort}`
  const [listInfo, setListInfo] = useState({ key: '', page: 1, total: 0, hasMore: false })
  const [loadingMore, setLoadingMore] = useState(false)
  const shownParam = useRef(undefined)   // 마지막으로 반영한 주소 종목
  const [today] = useState(kstNow)        // 장중 표시 (페이지를 연 시각 기준)
  const [selectedSymbol, setSelectedSymbol] = useState(null)

  // ===== 검색 =====
  const [query, setQuery] = useState('')
  const [results, setResults] = useState({ key: '', items: [] })

  // ===== 선택한 종목 상세 =====
  const [detail, setDetail] = useState({ key: null, stock: null, candles: [], error: '' })
  const [tab, setTab] = useState(TABS.some((t) => t.value === paramTab) ? paramTab : 'chart')
  const [period, setPeriod] = useState('D')
  const [showMA, setShowMA] = useState(true)
  const [news, setNews] = useState({ key: null, items: [] })

  // ===== 관심 종목 =====
  const [watch, setWatch] = useState({ loggedIn: false, ids: [] })
  const [watchMsg, setWatchMsg] = useState('')
  const [alertOpen, setAlertOpen] = useState(false)   // 목표가 알림 창

  // 목록 탭·정렬이 바뀔 때마다: 1페이지 (50개)
  useEffect(() => {
    let ignore = false
    fetch(`/api/stock/list?market=${market}&sort=${sort}&page=1`)
      .then((res) => res.json())
      .then((data) => {
        if (ignore) return
        if (data.success) {
          setStocks(data.stocks)
          setListError('')
          setListInfo({ key: `${market}:${sort}`, page: 1, total: data.total, hasMore: data.hasMore })
          // 주소의 종목이 새로 바뀌었으면 그 종목 (목록에 없는 종목도 OK)
          // 탭만 바꾼 거면 보던 종목 그대로, 처음이면 첫 종목
          const paramChanged = shownParam.current !== paramSymbol
          shownParam.current = paramSymbol
          setSelectedSymbol((prev) => (paramChanged && paramSymbol) || prev || data.stocks[0]?.symbol || null)
        } else {
          setListError(data.message)
        }
      })
      .catch(() => { if (!ignore) setListError('서버에 연결할 수 없습니다.') })
    return () => { ignore = true }
  }, [market, sort, paramSymbol])

  // 목록 더보기 (50개씩)
  const loadMore = () => {
    if (loadingMore || !listInfo.hasMore) return
    const next = listInfo.page + 1
    setLoadingMore(true)
    fetch(`/api/stock/list?market=${market}&sort=${sort}&page=${next}`)
      .then((res) => res.json())
      .then((data) => {
        if (!data.success) return
        // 그사이 순위가 바뀌어 겹치는 종목은 빼고 이어 붙임
        setStocks((prev) => [...prev, ...data.stocks.filter((s) => !prev.some((p) => p.stockId === s.stockId))])
        setListInfo({ key: listKey, page: next, total: data.total, hasMore: data.hasMore })
      })
      .catch(() => {})
      .finally(() => setLoadingMore(false))
  }

  // 무한 스크롤: 목록 끝의 표시가 화면에 보이면 다음 50개
  // - 불러온 뒤에도 끝이 계속 보이면(목록이 짧으면) 한 번 더
  const sentinelRef = useRef(null)
  const loadMoreRef = useRef(loadMore)
  useEffect(() => { loadMoreRef.current = loadMore })
  useEffect(() => {
    const el = sentinelRef.current
    if (!el || !listInfo.hasMore || typeof IntersectionObserver === 'undefined') return
    const observer = new IntersectionObserver(
      (entries) => { if (entries[0].isIntersecting) loadMoreRef.current() },
      { rootMargin: '300px' },
    )
    observer.observe(el)
    return () => observer.disconnect()
  }, [listInfo.hasMore, listInfo.page, listInfo.key, query])

  const changeSort = (value) => {
    if (value === sort) return
    setSort(value)
    setStocks([])
    setListInfo({ key: '', page: 1, total: 0, hasMore: false })
  }

  const changeMarket = (value) => {
    if (value === market) return
    setMarket(value)
    setStocks([])
    setListInfo({ key: '', page: 1, total: 0, hasMore: false })
  }

  // 검색어가 바뀌면 0.25초 뒤에 검색 (글자 칠 때마다 요청하지 않게)
  const trimmed = query.trim()
  useEffect(() => {
    if (!trimmed) return
    let ignore = false
    const timer = setTimeout(() => {
      fetch(`/api/stock/search?q=${encodeURIComponent(trimmed)}`)
        .then((res) => res.json())
        .then((data) => { if (!ignore) setResults({ key: trimmed, items: data.success ? data.stocks : [] }) })
        .catch(() => { if (!ignore) setResults({ key: trimmed, items: [] }) })
    }, 250)
    return () => { ignore = true; clearTimeout(timer) }
  }, [trimmed])

  const searching = trimmed.length > 0
  const listItems = searching ? results.items : stocks

  // 처음 한 번: 내 관심 종목 (로그아웃 상태면 빈 목록)
  useEffect(() => {
    fetch('/api/watchlist')
      .then((res) => res.json())
      .then((data) => {
        if (data.success) setWatch({ loggedIn: data.loggedIn, ids: data.stocks.map((s) => s.stockId) })
      })
      .catch(() => {})
  }, [])

  // ☆ / ★ 누르기: 화면에 먼저 반영하고, 실패하면 되돌림
  const toggleWatch = async (id) => {

    if (!watch.loggedIn) {
      setWatchMsg('로그인하면 관심 종목을 저장할 수 있어요.')
      return
    }

    const on = watch.ids.includes(id)
    const before = watch.ids
    setWatch((prev) => ({ ...prev, ids: on ? prev.ids.filter((x) => x !== id) : [...prev.ids, id] }))
    setWatchMsg('')

    try {
      const res = on
        ? await fetch(`/api/watchlist?stockId=${id}`, { method: 'DELETE' })
        : await fetch('/api/watchlist', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ stockId: id }),
        })
      const data = await res.json()
      if (!data.success) {
        setWatch((prev) => ({ ...prev, ids: before }))
        setWatchMsg(data.message)
      }
    } catch {
      setWatch((prev) => ({ ...prev, ids: before }))
      setWatchMsg('서버에 연결할 수 없습니다.')
    }
  }

  // 종목이 바뀔 때마다: 상세 + 일봉
  useEffect(() => {

    if (!selectedSymbol) return
    let ignore = false

    fetch(`/api/stock/detail?symbol=${selectedSymbol}`)
      .then((res) => res.json())
      .then((data) => {
        if (ignore) return
        if (!data.success) {
          setDetail({ key: selectedSymbol, stock: null, candles: [], error: data.message })
          return
        }
        // 가격은 숫자로 바꿔두기 (계산·차트용)
        const candles = data.candles.map((c) => ({
          date: c.date,
          open: Number(c.open),
          high: Number(c.high),
          low: Number(c.low),
          close: Number(c.close),
          volume: Number(c.volume),
        }))
        setDetail({ key: selectedSymbol, stock: data.stock, candles, error: '' })
      })
      .catch(() => {
        if (!ignore) setDetail({ key: selectedSymbol, stock: null, candles: [], error: '서버에 연결할 수 없습니다.' })
      })

    return () => { ignore = true }

  }, [selectedSymbol])

  // 종목 번호: 상세에서 (목록에 없는 검색 종목도 있어서)
  const stockId = detail.key === selectedSymbol ? detail.stock?.stockId : undefined

  // 뉴스 탭을 열었을 때만: 종목 뉴스
  useEffect(() => {

    if (tab !== 'news' || !stockId) return
    let ignore = false

    fetch(`/api/news?stockId=${stockId}&size=15`)
      .then((res) => res.json())
      .then((data) => {
        if (!ignore) setNews({ key: stockId, items: data.success ? data.news : [] })
      })
      .catch(() => {
        if (!ignore) setNews({ key: stockId, items: [] })
      })

    return () => { ignore = true }

  }, [tab, stockId])

  // ===== 화면에서 쓸 계산 =====
  const ready = detail.key === selectedSymbol && detail.stock
  const daily = useMemo(() => (ready ? detail.candles : []), [ready, detail.candles])
  const chartCandles = useMemo(() => groupCandles(daily, period), [daily, period])

  const latest = daily[daily.length - 1]
  const prev = daily[daily.length - 2]
  const change = latest && prev ? latest.close - prev.close : null
  const changeRate = latest && prev ? (change / prev.close) * 100 : null
  const rangeHigh = daily.length ? Math.max(...daily.map((c) => c.high)) : null
  const rangeLow = daily.length ? Math.min(...daily.map((c) => c.low)) : null
  const avgVolume = daily.length ? daily.reduce((sum, c) => sum + c.volume, 0) / daily.length : null
  const periodReturn = daily.length > 1 ? ((latest.close - daily[0].close) / daily[0].close) * 100 : null
  const stockMarket = ready ? detail.stock.market : null
  const us = isUs(stockMarket)
  const px = (v) => priceText(v, stockMarket)

  // 일별 시세 (최근 20일, 최신부터)
  const dailyRows = daily.slice(-21).map((c, i, arr) => {
    const before = arr[i - 1]
    return { ...c, change: before ? c.close - before.close : null, rate: before ? ((c.close - before.close) / before.close) * 100 : null }
  }).slice(1).reverse()

  return (
    <main className="stock-page">
      <div className="stock-layout">

        {/* ===== 왼쪽: 종목 목록 ===== */}
        <aside className="stock-list">
          <div className="stock-search">
            <input
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="종목명 · 종목코드 검색"
              aria-label="종목 검색"
              maxLength={30}
            />
          </div>
          {!searching && (
            <div className="stock-market-tabs" role="tablist" aria-label="시장">
              {MARKET_TABS.map((m) => (
                <button
                  key={m.value}
                  type="button"
                  role="tab"
                  aria-selected={market === m.value}
                  className={`stock-market-tab ${market === m.value ? 'stock-market-tab-active' : ''} ${m.value === 'US' ? 'stock-market-tab-us' : ''}`}
                  onClick={() => changeMarket(m.value)}
                >
                  {m.label}
                </button>
              ))}
            </div>
          )}
          {!searching && (
            <div className="stock-sort" role="group" aria-label="정렬">
              {SORT_TABS.map((t) => (
                <button
                  key={t.value}
                  type="button"
                  aria-pressed={sort === t.value}
                  className={`stock-sort-btn ${sort === t.value ? 'stock-sort-btn-active' : ''}`}
                  onClick={() => changeSort(t.value)}
                >
                  {t.label}
                </button>
              ))}
            </div>
          )}
          <div className="stock-list-head">
            <span>{searching ? '검색 결과' : SORT_TABS.find((t) => t.value === sort)?.title}</span>
            <span className="stock-swipe-hint" aria-hidden="true">옆으로 넘겨 보기 →</span>
            <span className="stock-list-count">
              {searching
                ? (results.key === trimmed ? results.items.length : '…')
                : listInfo.key === listKey ? `${stocks.length.toLocaleString()} / ${listInfo.total.toLocaleString()}` : '…'}
            </span>
          </div>
          {/* 목록을 못 불러와도 검색창·상세는 그대로 쓸 수 있게 목록 칸 안에만 표시 */}
          {!searching && listError && <p className="stock-list-empty stock-error">{listError}</p>}
          {!searching && !listError && listInfo.key === listKey && stocks.length === 0 && (
            <p className="stock-list-empty">아직 시세를 받은 종목이 없어요.<br />서버가 처음 켜지면 몇 분 동안 차례로 채워져요.</p>
          )}
          {searching && results.key === trimmed && results.items.length === 0 && (
            <p className="stock-list-empty">"{trimmed}" 종목이 없어요.</p>
          )}
          <ul className="stock-list-items">
            {listItems.map((s) => (
              <li key={s.symbol}>
                <button
                  type="button"
                  className={`stock-item ${s.symbol === selectedSymbol ? 'stock-item-active' : ''}`}
                  onClick={() => setSelectedSymbol(s.symbol)}
                  title={s.securityType === 'ETF' ? 'ETF' : undefined}
                >
                  <span className="stock-item-name">
                    <span>{watch.ids.includes(s.stockId) && <span className="watch-mark">★</span>}{s.name}</span>
                    <small>{s.symbol}{isUs(s.market) && ` · ${marketName(s.market)}`}{(s.securityType === 'ETF' || s.securityType === 'FOREIGN_ETF') && ' · ETF'}</small>
                  </span>
                  <span className="stock-item-chart">
                    {s.prices && (
                      <StockChart points={s.prices} height={28} color={Number(s.changeAmount) >= 0 ? UP_COLOR : DOWN_COLOR} />
                    )}
                  </span>
                  <span className="stock-item-price">
                    {priceText(s.closePrice, s.market)}
                    <small className={changeClass(s.changeAmount)}>
                      {s.changeRate == null ? '-' : `${signed(s.changeRate, 2)}%`}
                    </small>
                  </span>
                </button>
              </li>
            ))}
            {!searching && listInfo.key === listKey && listInfo.hasMore && (
              <li className="stock-more-item" ref={sentinelRef}>
                <button type="button" className="stock-more" onClick={loadMore} disabled={loadingMore}>
                  {loadingMore ? '불러오는 중...' : '더 보기'}
                </button>
              </li>
            )}
          </ul>
        </aside>

        {/* ===== 오른쪽: 종목 상세 ===== */}
        <section className="stock-detail">

          {!ready && !detail.error && <p className="stock-status">시세를 불러오는 중...</p>}
          {detail.key === selectedSymbol && detail.error && <p className="stock-status stock-error">{detail.error}</p>}

          {ready && (
            <>
              {/* 종목 헤더 */}
              <div className="detail-head">
                <div>
                  <div className="detail-name">
                    {detail.stock.name}
                    <WatchStar active={watch.ids.includes(stockId)} onClick={() => toggleWatch(stockId)} />
                    <span className="detail-code">{detail.stock.symbol} · {marketName(detail.stock.market)}</span>
                  </div>
                  <div className="detail-price-row">
                    <span className="detail-price">{priceUnit(latest?.close, stockMarket)}</span>
                    {change !== null && (
                      <span className={`detail-change ${changeClass(change)}`}>
                        {arrow(change)} {signedPrice(change, stockMarket)} ({signed(changeRate, 2)}%)
                      </span>
                    )}
                    <span className="detail-date">
                      {us
                        ? `${latest?.date ?? ''} 미국 종가 기준 (뉴욕 날짜)`
                        : latest?.date === today.date && today.time < '15:30'
                          ? `${latest.date} 장중 기준 (저녁 8시 반에 종가로 바뀌어요)`
                          : `${latest?.date ?? ''} 종가 기준`}
                    </span>
                  </div>
                  {watchMsg && (
                    <p className="watch-msg">
                      {watchMsg}
                      {!watch.loggedIn && <Link to="/login">로그인</Link>}
                    </p>
                  )}
                </div>

                <div className="detail-side">
                  <dl className="detail-range">
                    <div><dt>{daily.length}일 최고</dt><dd className="up">{px(rangeHigh)}</dd></div>
                    <div><dt>{daily.length}일 최저</dt><dd className="down">{px(rangeLow)}</dd></div>
                  </dl>
                  {us ? (
                    <p className="detail-us-note">미국 주식 모의투자 · 가격 알림은 준비 중이에요</p>
                  ) : (
                  <div className="detail-actions">
                    <button
                      type="button"
                      className={`btn detail-alert-btn ${alertOpen ? 'detail-alert-on' : ''}`}
                      onClick={() => setAlertOpen((v) => !v)}
                    >
                      가격 알림
                    </button>
                    <Link to={`/mock?symbol=${detail.stock.symbol}`} className="btn btn-primary detail-mock-btn">
                      모의 매수
                    </Link>
                  </div>
                  )}
                </div>
              </div>

              {/* 목표가 알림 창 */}
              {alertOpen && latest && !us && (
                <PriceAlertPanel
                  key={stockId}
                  stockId={stockId}
                  stockName={detail.stock.name}
                  price={latest.close}
                  onClose={() => setAlertOpen(false)}
                />
              )}

              {/* 탭 */}
              <div className="detail-tabs">
                {TABS.map((t) => (
                  <button
                    key={t.value}
                    type="button"
                    className={`detail-tab ${tab === t.value ? 'detail-tab-active' : ''}`}
                    onClick={() => setTab(t.value)}
                  >
                    {t.label}
                  </button>
                ))}
              </div>

              {/* 탭: 차트 · 시세 */}
              {tab === 'chart' && (
                <>
                  <div className="chart-box">
                    <div className="chart-toolbar">
                      <div className="chart-periods">
                        {PERIODS.map((p) => (
                          <button
                            key={p.value}
                            type="button"
                            className={`chart-period ${period === p.value ? 'chart-period-active' : ''}`}
                            onClick={() => setPeriod(p.value)}
                          >
                            {p.label}
                          </button>
                        ))}
                      </div>
                      <button
                        type="button"
                        className={`chart-toggle ${showMA ? 'chart-toggle-on' : ''}`}
                        onClick={() => setShowMA(!showMA)}
                      >
                        이동평균선 5 · 20
                      </button>
                    </div>

                    <CandleChart candles={chartCandles} showMA={showMA} height={520} usd={us} />
                  </div>

                  <div className="daily-box">
                    <h2 className="daily-title">일별 시세</h2>
                    <table className="daily-table">
                      <thead>
                        <tr>
                          <th>날짜</th>
                          <th>종가</th>
                          <th>전일비</th>
                          <th>등락률</th>
                          <th>시가</th>
                          <th>고가</th>
                          <th>저가</th>
                          <th>거래량</th>
                        </tr>
                      </thead>
                      <tbody>
                        {dailyRows.map((r) => (
                          <tr key={r.date}>
                            <td>{r.date.slice(5).replace('-', '.')}</td>
                            <td className={changeClass(r.change)}>{px(r.close)}</td>
                            <td className={changeClass(r.change)}>{arrow(r.change)} {px(Math.abs(r.change))}</td>
                            <td className={changeClass(r.change)}>{signed(r.rate, 2)}%</td>
                            <td>{px(r.open)}</td>
                            <td>{px(r.high)}</td>
                            <td>{px(r.low)}</td>
                            <td>{formatPrice(r.volume)}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </>
              )}

              {/* 탭: 종목정보 */}
              {tab === 'info' && (
                <div className="info-box">
                  <div className="info-stats">
                    <div className="info-stat"><span>시장</span><strong>{marketName(detail.stock.market)}{us && ' · 달러'}</strong></div>
                    <div className="info-stat">
                      <span>{daily.length}거래일 수익률</span>
                      <strong className={changeClass(periodReturn)}>{periodReturn === null ? '-' : `${signed(periodReturn, 2)}%`}</strong>
                    </div>
                    <div className="info-stat"><span>평균 거래량</span><strong>{formatPrice(avgVolume)}</strong></div>
                    <div className="info-stat"><span>데이터 기간</span><strong>{daily[0]?.date} ~ {latest?.date}</strong></div>
                  </div>

                  <h2 className="info-title">{detail.stock.docTitle ?? '사업 개요'}</h2>
                  <p className="info-content">{detail.stock.docContent ?? '등록된 종목 설명이 없습니다.'}</p>

                  {/* ⏳ 1년 전 오늘 100만 원어치 샀다면? (그때 샀더라면 화면에서 바로 계산) */}
                  <Link to={`/whatif?s=${detail.stock.symbol}&d=${yearAgo()}&a=1000000`} className="btn btn-ghost info-ask">
                    1년 전에 100만 원어치 샀더라면?
                  </Link>
                </div>
              )}

              {/* 탭: 뉴스 */}
              {tab === 'news' && (
                <div className="news-box">
                  {news.key !== stockId && <p className="stock-status">뉴스를 불러오는 중...</p>}
                  {news.key === stockId && news.items.length === 0 && <p className="stock-status">수집된 뉴스가 없습니다.</p>}
                  <ul className="news-list">
                    {news.key === stockId && news.items.map((n) => (
                      <li key={n.newsId} className="news-item">
                        <a href={n.link} target="_blank" rel="noopener noreferrer" className="news-title">{n.title}</a>
                        <span className="news-meta">{n.press} · {timeAgo(n.pubDate)}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              )}

            </>
          )}
        </section>
      </div>
    </main>
  )
}

export default StockPage
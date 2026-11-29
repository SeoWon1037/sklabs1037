// ============================================
// 홈 (주소: /) — 주식 감 잡기
// 휴대폰(한 줄로):  홍보 띠 → 오늘의 시세 → 내 모의투자 → 뉴스 → 이번 주 순위 → 오늘의 예측 → 그때 샀더라면 → 앱으로 받기
// 넓은 화면(1024~): 넓은 왼쪽 + 오른쪽 340 칸, 같은 줄은 위아래가 맞게 (131 · 132에서 정리)
//    1줄  🎬 SKLabs 홍보 띠 (두 칸을 꽉 채움 — 나중에 가게 홍보 자리)
//    2줄  오늘의 시세 [한국 · 미국 · 환율] (두 칸을 꽉 채움, 4칸 × 2줄)
//    3줄  내 모의투자      | 내 정보 (로그인 전에는 로그인 안내)
//    4줄  뉴스             | 이번 주 순위
//    5줄  오늘의 예측      | 그때 샀더라면
//    6줄  앱으로 받기 (두 칸, QR — 이미 앱으로 열었으면 숨김)
// - API (따로따로 불러서 먼저 온 칸부터 보여 줌)
//    GET /api/predict · /api/mock/account · /api/mock/ranking?size=5&period=WEEK
//    GET /api/stock/dashboard?days=10&limit=30   한국 시세 + 작은 그래프 (예측 종목의 그래프도 여기서 찾음, 서버 60초 캐시)
//    GET /api/stock/top?market=US&limit=8        미국 탭을 처음 누를 때만 (서버 60초 캐시)
//    GET /api/stock/fx                           환율 탭을 처음 누를 때만 (서버 1시간 캐시)
//    GET /api/news?size=6[&category=MARKET|STOCK] 뉴스 (탭을 누를 때 그 탭 것만)
//    GET /api/mock/history                        내 자산 추이 (로그인하고 계좌가 있을 때만 — 로그인 전에는 부르지 않음)
//    POST /api/predict/vote { itemId, pick }      홈에서 바로 예측
// ============================================
import { useEffect, useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import Icon from '../../components/ui/Icon'
import Spark from '../../components/ui/Spark'
import HomeHero from './HomeHero'
import PromoBanner from './PromoBanner'
import { logout, useMe } from '../../lib/me'
import { agoText, initialOf, signedPct, signedWon, toneClass, won } from '../../lib/format'
import { isStandalone } from '../../pwa'
import { priceText } from '../../lib/market'
import { IS_TOSS } from '../../toss/env'
import './HomePage.css'

const getJson = (url) => fetch(url).then((r) => (r.ok ? r.json() : null)).catch(() => null)

const NEWS_TABS = [['ALL', '전체'], ['MARKET', '시장'], ['STOCK', '종목']]
const newsUrl = (tab) => `/api/news?size=6${tab === 'ALL' ? '' : `&category=${tab}`}`

// ===== 내 모의투자 =====
function AssetCard({ account, trend }) {

  const acc = account?.loggedIn ? account.account : null
  const holdings = [...(account?.holdings || [])].sort((a, b) => Number(b.value) - Number(a.value)).slice(0, 4)

  return (
    <section className={`ui-card hm-asset ${account !== undefined && !acc ? 'hm-asset-start' : ''}`}>
      <div className="ui-card-head">
        <h2 className="ui-card-title">내 모의투자</h2>
        {acc && <Link to="/mock" className="ui-btn ui-btn-sm hm-wide-only">주문하기</Link>}
        {acc && <Link to="/mock" className="ui-card-more hm-narrow-only">전체 보기</Link>}
      </div>

      {account === undefined && <div className="ui-skel hm-skel" />}

      {account !== undefined && !acc && (
        <div className="hm-start">
          <p className="hm-start-lead">가상의 3,000만 원으로 실제 시세에 맞춰 사고팔아 보세요.</p>
          <ul className="hm-start-facts">
            <li><b>실제 시세</b><span>진짜 주가로 사고팔기</span></li>
            <li><b>가상의 돈</b><span>잃어도 내 돈은 그대로</span></li>
            <li><b>매주 순위</b><span>수익률로 겨루기</span></li>
          </ul>
          <Link to={account?.loggedIn === false ? '/login' : '/mock'} className="ui-btn ui-btn-block hm-cta">
            {account?.loggedIn === false ? '로그인하고 시작하기' : '모의투자 시작하기'}
          </Link>
        </div>
      )}

      {acc && (
        <>
          <div className="hm-asset-main">
            <div className="hm-asset-nums">
              <p className="hm-total ui-num">{won(acc.totalAsset)}<small>원</small></p>
              <p className={`hm-diff ui-num ${toneClass(acc.profit)}`}>{signedWon(acc.profit)} <span>{signedPct(acc.returnRate)}</span></p>
              <dl className="hm-asset-sub">
                <div><dt>주문할 수 있는 돈</dt><dd className="ui-num">{won(acc.cash)}원</dd></div>
                <div><dt>주식 평가 금액</dt><dd className="ui-num">{won(acc.stockValue)}원</dd></div>
              </dl>
            </div>
            <Spark values={trend} width={400} height={120} area className="hm-trend" tone={Number(acc.profit) < 0 ? 'down' : 'up'} />
          </div>

          {holdings.length === 0 ? (
            <p className="ui-sub hm-empty">아직 가진 종목이 없어요. 첫 주문을 넣어 보세요.</p>
          ) : (
            <>
              <div className="hm-hold-head" aria-hidden="true">
                <span>종목</span><span>보유</span><span>지금 가격</span><span>평가 금액</span><span>수익률</span>
              </div>
              <ul className="hm-hold" aria-label="가진 종목">
                {holdings.map((h) => (
                  <li key={h.stockId}>
                    <Link to={`/stock?symbol=${h.symbol}`}>
                      <span className="hm-hold-stock">
                        <span className="ui-avatar ui-avatar-sm" aria-hidden="true">{initialOf(h.name)}</span>
                        <span className="hm-hold-name">{h.name}</span>
                      </span>
                      <span className="hm-hold-more ui-num">{won(h.quantity)}주</span>
                      <span className="hm-hold-more ui-num">{won(h.price)}원</span>
                      <span className="hm-hold-more ui-num">{won(h.value)}원</span>
                      <span className={`hm-hold-rate ui-num ${toneClass(h.returnRate)}`}>{signedPct(h.returnRate)}</span>
                    </Link>
                  </li>
                ))}
              </ul>
            </>
          )}

          <Link to="/mock" className="ui-btn ui-btn-block hm-narrow-only">주문하기</Link>
        </>
      )}
    </section>
  )
}

// ===== 이번 주 순위 =====
function RankCard({ ranking }) {

  const list = ranking?.ranking || []
  const mine = ranking?.me

  return (
    <section className="ui-card hm-rank">
      <div className="ui-card-head">
        <h2 className="ui-card-title">이번 주 순위</h2>
        {ranking && <span className="ui-muted">{ranking.participants}명 참가</span>}
      </div>

      {ranking === undefined && <div className="ui-skel hm-skel" />}
      {ranking === null && <p className="ui-sub">순위를 불러오지 못했어요.</p>}
      {ranking && list.length === 0 && <p className="ui-sub">이번 주 첫 거래를 하면 순위에 올라가요.</p>}

      {list.length > 0 && (
        <ol className="hm-rank-list">
          {list.map((r) => (
            <li key={`${r.rank}-${r.nickname}`} className={r.me ? 'hm-mine' : ''}>
              <b className="ui-num">{r.rank}</b>
              <span className={`ui-avatar ${r.me ? 'ui-avatar-me' : ''}`} aria-hidden="true">{initialOf(r.nickname)}</span>
              <span className="hm-rank-name">{r.nickname}{r.me && <i className="ui-tag">나</i>}</span>
              <span className={`hm-rank-rate ui-num ${toneClass(r.returnRate)}`}>{signedPct(r.returnRate)}</span>
            </li>
          ))}
        </ol>
      )}

      {/* 내 순위가 목록 밖일 때 (휴대폰은 3등까지, 넓은 화면은 5등까지 보여 줌) */}
      {mine && mine.rank > 3 && (
        <p className={`ui-muted hm-rank-me ${mine.rank <= list.length ? 'hm-narrow-only' : ''}`}>
          내 순위 {mine.rank}위 <span className={`ui-num ${toneClass(mine.returnRate)}`}>{signedPct(mine.returnRate)}</span>
        </p>
      )}

      {list.length > 0 && <Link to="/mock" className="hm-card-foot">모의투자에서 전체 순위 보기</Link>}
    </section>
  )
}

// ===== 뉴스 =====
function NewsCard({ tab, list, now, onTab }) {
  return (
    <section className="ui-card hm-news">
      <div className="ui-card-head">
        <h2 className="ui-card-title">뉴스</h2>
        <div className="ui-seg" role="tablist" aria-label="뉴스 종류">
          {NEWS_TABS.map(([value, label]) => (
            <button key={value} type="button" role="tab" aria-selected={tab === value} className={tab === value ? 'on' : ''} onClick={() => onTab(value)}>
              {label}
            </button>
          ))}
        </div>
      </div>

      {list === undefined && <div className="ui-skel hm-skel hm-skel-tall" />}
      {list === null && <p className="ui-sub">뉴스를 불러오지 못했어요.</p>}
      {list?.length === 0 && <p className="ui-sub">아직 들어온 뉴스가 없어요.</p>}

      {list?.length > 0 && (
        <ul className="hm-news-list">
          {list.map((n) => (
            <li key={n.newsId}>
              <a href={n.link} target="_blank" rel="noopener noreferrer">
                <span className="hm-news-title">{n.title}</span>
                <span className="hm-news-meta">
                  <i className="ui-tag" data-cat={n.stockName ? 'STOCK' : n.category}>{n.stockName || (n.category === 'MARKET' ? '시장' : '종목')}</i>
                  {n.press && <span>{n.press}</span>}
                  <span>{agoText(n.pubDate, now)}</span>
                </span>
              </a>
            </li>
          ))}
        </ul>
      )}
    </section>
  )
}

// ===== 오늘의 시세 (한국 · 미국 · 환율) =====
const MARKET_TABS = [['KR', '한국 주식'], ['US', '미국 주식'], ['FX', '환율']]
const FX_FLAG = { USD: '🇺🇸', JPY: '🇯🇵', EUR: '🇪🇺', CNY: '🇨🇳', GBP: '🇬🇧', HKD: '🇭🇰', AUD: '🇦🇺', CAD: '🇨🇦' }
const FX_UNIT = { USD: '달러', JPY: '엔', EUR: '유로', CNY: '위안', GBP: '파운드', HKD: '홍콩달러', AUD: '호주달러', CAD: '캐나다달러' }
const fxNum = (v) => (v == null ? '-' : Number(v).toLocaleString('ko-KR', { minimumFractionDigits: 2, maximumFractionDigits: 2 }))
const fxSigned = (v) => (v == null ? '' : `${Number(v) > 0 ? '▲' : Number(v) < 0 ? '▼' : ''}${fxNum(Math.abs(Number(v)))}`)

function MarketCard({ tab, onTab, kr, us, fx }) {

  const data = tab === 'KR' ? kr : tab === 'US' ? us : fx
  const rows = tab === 'FX'
    ? (fx || []).map((r) => ({
        key: r.code,
        name: `${FX_FLAG[r.code] || ''} ${r.name}`,
        sub: `${r.unit}${FX_UNIT[r.code] || ''} · ${r.code}/KRW`,
        price: `${fxNum(r.rate)}원`,
        rate: r.changeRate,
        extra: fxSigned(r.change),
        points: r.points,
      }))
    : (data || []).slice(0, 8).map((s) => ({
        key: s.symbol,
        to: `/stock?symbol=${s.symbol}`,
        name: s.name,
        sub: s.symbol,
        price: tab === 'US' ? priceText(s.closePrice, s.market) : `${won(s.closePrice)}원`,
        rate: s.changeRate,
        points: (s.prices || []).map((p) => p.close),
      }))

  return (
    <section className="ui-card hm-market">
      <div className="ui-card-head">
        <h2 className="ui-card-title">오늘의 시세</h2>
        <div className="ui-seg" role="tablist" aria-label="시세 종류">
          {MARKET_TABS.map(([value, label]) => (
            <button key={value} type="button" role="tab" aria-selected={tab === value} className={tab === value ? 'on' : ''} onClick={() => onTab(value)}>
              {label}
            </button>
          ))}
        </div>
      </div>

      {data === undefined && <div className="ui-skel hm-skel hm-skel-tall" />}
      {data !== undefined && rows.length === 0 && <p className="ui-sub">{tab === 'FX' ? '환율을' : '시세를'} 불러오지 못했어요.</p>}

      {rows.length > 0 && (
        <ul className="hm-mk-grid" role="tabpanel">
          {rows.map((r) => {
            const n = Number(r.rate)
            const tone = n > 0 ? 'up' : n < 0 ? 'down' : 'plain'
            const body = (
              <>
                <span className="hm-mk-top">
                  <span className="hm-mk-name">{r.name}<small>{r.sub}</small></span>
                  <em className={`ui-num hm-mk-rate ${toneClass(r.rate)}`} aria-label={`등락 ${signedPct(r.rate)}`}>{signedPct(r.rate)}</em>
                </span>
                <span className="hm-mk-mid">
                  <b className="ui-num">{r.price}</b>
                  {r.extra && <span className={`ui-num ${toneClass(r.rate)}`}>{r.extra}</span>}
                </span>
                <Spark values={r.points} width={200} height={40} area className="hm-mk-spark" tone={tone} />
              </>
            )
            return <li key={r.key}>{r.to ? <Link to={r.to}>{body}</Link> : <div>{body}</div>}</li>
          })}
        </ul>
      )}

      {data !== undefined && rows.length > 0 && (
        <p className="hm-mk-foot ui-muted">
          {tab === 'FX'
            ? <>유럽중앙은행 고시 기준 · {fx?.[0]?.date} · 하루 한 번 바뀌어요</>
            : <>최근 거래일 종가 기준 · 시가총액 상위 · <Link to="/stock">전체 종목 보기</Link></>}
        </p>
      )}
    </section>
  )
}

// ===== 내 정보 (넓은 화면 오른쪽 칸) =====
function ProfileCard({ me, predict, account, ranking }) {

  if (!me.ready) {
    return <aside className="ui-card hm-profile" aria-busy="true"><div className="ui-skel hm-skel hm-skel-fill" /></aside>
  }

  if (!me.user) {
    return (
      <aside className="ui-card hm-profile hm-guest">
        <h2 className="ui-card-title">로그인하고 기록을 남겨 보세요</h2>
        <p className="ui-sub">예측 적중률과 모의투자 순위가 내 이름으로 쌓여요.</p>
        <div className="hm-guest-btns">
          <Link to="/login" className="ui-btn ui-btn-block">로그인</Link>
          <Link to="/signup" className="ui-btn ui-btn-sub ui-btn-block">회원가입</Link>
        </div>
      </aside>
    )
  }

  const stat = predict?.me
  const items = predict?.items || []
  const leftCount = items.filter((i) => !i.myPick).length
  const acc = account?.loggedIn ? account.account : null
  const holdCount = account?.holdings?.length || 0
  const waiting = account?.pendingOrders?.length || 0
  const rank = ranking?.me?.rank

  return (
    <aside className="ui-card hm-profile" aria-label="내 정보">
      <div className="hm-me">
        <span className="ui-avatar ui-avatar-me ui-avatar-lg" aria-hidden="true">{initialOf(me.user.nickname)}</span>
        <div className="hm-me-who">
          <p className="hm-me-name">{me.user.nickname}{me.admin && <i className="ui-tag">관리자</i>}</p>
          {me.user.email && <p className="hm-me-mail">{me.user.email}</p>}
        </div>
      </div>

      <dl className="hm-stats">
        <div><dt>예측 적중</dt><dd className="ui-num">{stat?.accuracy != null ? <>{Math.round(stat.accuracy)}<small>%</small></> : '-'}</dd></div>
        <div><dt>연속 적중</dt><dd className="ui-num">{stat ? <>{stat.streak}<small>개</small></> : '-'}</dd></div>
        <div><dt>이번 주</dt><dd className="ui-num">{rank ? <>{rank}<small>위</small></> : '-'}</dd></div>
      </dl>

      <ul className="hm-todo" aria-label="오늘 할 일">
        {items.length > 0 && (
          <li className={leftCount === 0 ? 'done' : ''}>
            <Link to="/predict">
              <i aria-hidden="true">{leftCount === 0 && <Icon name="check" size={12} strokeWidth={3} />}</i>
              <span>{leftCount === 0 ? '오늘의 예측을 다 골랐어요' : `오늘의 예측이 ${leftCount}개 남았어요`}</span>
            </Link>
          </li>
        )}
        {account !== undefined && (
          <li className={acc && holdCount > 0 ? 'done' : ''}>
            <Link to="/mock">
              <i aria-hidden="true">{acc && holdCount > 0 && <Icon name="check" size={12} strokeWidth={3} />}</i>
              <span>
                {!acc ? '모의투자를 아직 시작하지 않았어요'
                  : waiting > 0 ? `체결을 기다리는 주문이 ${waiting}건 있어요`
                    : holdCount > 0 ? `${holdCount}종목을 가지고 있어요` : '아직 가진 종목이 없어요'}
              </span>
            </Link>
          </li>
        )}
      </ul>

      <nav className="hm-me-links" aria-label="내 메뉴">
        <Link to="/mypage">내 정보</Link>
        {me.admin ? <Link to="/admin">관리자</Link> : <Link to="/support?from=%2F">문의하기</Link>}
        <button type="button" onClick={logout}>로그아웃</button>
      </nav>
    </aside>
  )
}

// ===== 앱으로 받기 (맨 아래) =====
// - 넓은 화면: QR 코드를 바로 보여 줌 → 휴대폰 카메라로 찍으면 /app (설치 화면)이 열림
// - 휴대폰: 설치 화면으로 가는 한 줄
// - 이미 앱으로 열었으면(홈 화면 아이콘) 보이지 않음
function AppCard() {

  if (IS_TOSS || isStandalone()) return null   // 앱인토스 안에서는 "앱 설치"를 권하지 않음 (체크리스트)

  return (
    <Link to="/app" className="ui-card hm-app">
      <span className="hm-app-text">
        <b>휴대폰에 앱으로 받기</b>
        <span className="hm-app-wide">휴대폰 카메라로 QR 코드를 찍으면 설치 화면이 열려요. 스토어를 거치지 않고 홈 화면에 아이콘이 생겨요.</span>
        <span className="hm-app-narrow">스토어 없이 홈 화면에 아이콘을 만들고 알림도 받아요.</span>
      </span>
      <img className="hm-app-qr" src="/app-qr.svg" alt="앱 설치 화면으로 가는 QR 코드" width="96" height="96" loading="lazy" />
      <Icon name="chevron" size={22} className="hm-app-go" />
    </Link>
  )
}

function HomePage() {

  const me = useMe()
  const [predict, setPredict] = useState(undefined)   // undefined = 불러오는 중, null = 실패
  const [account, setAccount] = useState(undefined)
  const [ranking, setRanking] = useState(undefined)
  const [quotes, setQuotes] = useState(undefined)
  const [marketTab, setMarketTab] = useState('KR')
  const [usTop, setUsTop] = useState(undefined)      // 미국 탭: 처음 누를 때만 받음
  const [fxRates, setFxRates] = useState(undefined)  // 환율 탭: 처음 누를 때만 받음
  const [newsTab, setNewsTab] = useState('ALL')
  const [news, setNews] = useState({})                // 탭별로 받아 둔 뉴스 { ALL: [...], MARKET: [...] }
  const [trend, setTrend] = useState(null)            // 오늘의 시세: 미국 · 환율 탭은 처음 누를 때만 받음 (한국은 대시보드 것을 그대로)
  useEffect(() => {
    let ignore = false
    if (marketTab === 'US' && usTop === undefined) {
      getJson('/api/stock/top?market=US&limit=8&days=10').then((json) => { if (!ignore) setUsTop(json?.success ? json.stocks : null) })
    }
    if (marketTab === 'FX' && fxRates === undefined) {
      getJson('/api/stock/fx').then((json) => { if (!ignore) setFxRates(json?.success ? json.rates : null) })
    }
    return () => { ignore = true }
  }, [marketTab, usTop, fxRates])

  // 내 자산 추이 (값 배열)
  const [now, setNow] = useState(() => Date.now())

  // 칸마다 따로 불러서, 먼저 온 칸부터 보여 줌
  useEffect(() => {
    let ignore = false
    const load = (url, set) => getJson(url).then((json) => { if (!ignore) set(json?.success ? json : null) })
    load('/api/predict', setPredict)
    load('/api/mock/account', setAccount)
    load('/api/mock/ranking?size=5&period=WEEK', setRanking)
    load('/api/stock/dashboard?days=10&limit=30', setQuotes)
    return () => { ignore = true }
  }, [])

  // 뉴스: 고른 탭 것만, 한 번 받은 탭은 다시 받지 않음
  useEffect(() => {
    if (news[newsTab] !== undefined) return undefined
    let ignore = false
    getJson(newsUrl(newsTab)).then((json) => {
      if (!ignore) setNews((m) => ({ ...m, [newsTab]: json?.success ? json.news : null }))
    })
    return () => { ignore = true }
  }, [newsTab, news])

  // 오늘의 시세: 미국 · 환율 탭은 처음 누를 때만 받음 (한국은 대시보드 것을 그대로)
  useEffect(() => {
    let ignore = false
    if (marketTab === 'US' && usTop === undefined) {
      getJson('/api/stock/top?market=US&limit=8&days=10').then((json) => { if (!ignore) setUsTop(json?.success ? json.stocks : null) })
    }
    if (marketTab === 'FX' && fxRates === undefined) {
      getJson('/api/stock/fx').then((json) => { if (!ignore) setFxRates(json?.success ? json.rates : null) })
    }
    return () => { ignore = true }
  }, [marketTab, usTop, fxRates])

  // 내 자산 추이: 로그인하고 계좌가 있을 때만 (로그인 전에 부르면 401이 남음)
  const hasAccount = Boolean(account?.loggedIn && account.account)
  useEffect(() => {
    if (!hasAccount) return undefined
    let ignore = false
    getJson('/api/mock/history').then((json) => {
      if (!ignore && json?.success) setTrend((json.points || []).map((p) => p.totalAsset))
    })
    return () => { ignore = true }
  }, [hasAccount])

  // 남은 시간 · "몇 분 전" 표시를 1분마다 새로
  useEffect(() => {
    const t = setInterval(() => setNow(Date.now()), 60000)
    return () => clearInterval(t)
  }, [])

  // 종목 코드 → 최근 종가들 (예측 종목 옆 작은 그래프)
  const series = useMemo(
    () => Object.fromEntries((quotes?.stocks || []).map((s) => [s.symbol, (s.prices || []).map((p) => p.close)])),
    [quotes],
  )

  // 홈에서 바로 예측: 먼저 화면에 반영하고 저장, 실패하면 되돌리고 안내 문구를 돌려줌
  const vote = async (item, pick) => {
    const setPick = (value) => setPredict((d) => (d ? { ...d, items: d.items.map((i) => (i.itemId === item.itemId ? { ...i, myPick: value } : i)) } : d))
    setPick(pick)
    try {
      const res = await fetch('/api/predict/vote', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ itemId: item.itemId, pick }),
      })
      const json = await res.json()
      if (!json.success) throw new Error(json.message)
      return ''
    } catch (e) {
      setPick(item.myPick)
      return e.message || '저장하지 못했어요. 다시 눌러 주세요.'
    }
  }

  return (
    <main className="ui-page hm">
      <h1 className="hm-h1">SKLabs 주식 감 잡기</h1>

      {/* 🎬 홍보 띠: 웹은 맨 위 (두 칸 꽉), 토스 앱은 뉴스 아래 */}
      {!IS_TOSS && <PromoBanner className="hm-promo" />}

      {/* 오늘의 시세 (두 칸 꽉) */}
      <MarketCard tab={marketTab} onTab={setMarketTab} kr={quotes === undefined ? undefined : (quotes?.stocks || null)} us={usTop} fx={fxRates} />

      <AssetCard account={account} trend={trend} />
      <ProfileCard me={me} predict={predict} account={account} ranking={ranking} />

      <NewsCard tab={newsTab} list={news[newsTab]} now={now} onTab={setNewsTab} />
      <RankCard ranking={ranking} />

      {/* SKLabs 블로그 — 글이 있을 때만 보임 (나중에 /api/blog 연결 예정) */}
      {/* <BlogCard /> */}

      {IS_TOSS && <PromoBanner className="hm-promo-app" />}

      <HomeHero predict={predict} series={series} now={now} onVote={vote} />
      <div className="hm-side">
        <Link to="/whatif" className="ui-card hm-whatif">
          <span>
            <i className="hm-whatif-ico" aria-hidden="true">₩</i>
            <span className="hm-whatif-art" aria-hidden="true">
              <span><small>1년 전</small><b className="ui-num">100만 원</b></span>
              <svg viewBox="0 0 120 40" preserveAspectRatio="none"><path d="M2 34 C30 32 40 20 62 22 S96 8 118 4" /></svg>
              <span><small>지금</small><b className="ui-num">?</b></span>
            </span>
            <b>그때 샀더라면</b>
            <span>1년 전에 삼성전자를 100만 원어치 샀다면 지금 얼마일까요?</span>
          </span>
          <Icon name="chevron" size={22} />
        </Link>
      </div>

      <AppCard />

    </main>
  )
}

export default HomePage

// ============================================
// 홈 (주소: /) — 주식 감 잡기
// 휴대폰(한 줄로):  오늘의 예측 → 내 모의투자 → 이번 주 순위 → 뉴스 → 오늘의 시세 → 그때 샀더라면 → 앱으로 받기
// 넓은 화면(1024~): 네이버 메인처럼 넓은 왼쪽 + 오른쪽 칸, 같은 줄은 위아래가 맞게
//    1줄  오늘의 예측      | 내 정보 (로그인 전에는 로그인 안내)
//    2줄  내 모의투자      | 이번 주 순위
//    3줄  뉴스             | 오늘의 시세 + 그때 샀더라면
//    4줄  앱으로 받기 (QR 코드 — 이미 앱으로 열었으면 숨김)
// - API (따로따로 불러서 먼저 온 칸부터 보여 줌)
//    GET /api/predict · /api/mock/account · /api/mock/ranking?size=5&period=WEEK
//    GET /api/stock/dashboard?days=10&limit=30   시세 + 작은 그래프 (예측 종목의 그래프도 여기서 찾음)
//    GET /api/news?size=6[&category=MARKET|STOCK] 뉴스 (탭을 누를 때 그 탭 것만)
//    GET /api/mock/history                        내 자산 추이 (로그인하고 계좌가 있을 때만 — 로그인 전에는 부르지 않음)
//    POST /api/predict/vote { itemId, pick }      홈에서 바로 예측
// ============================================
import { useEffect, useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import Icon from '../../components/ui/Icon'
import Spark from '../../components/ui/Spark'
import HomeHero from './HomeHero'
import { logout, useMe } from '../../lib/me'
import { agoText, initialOf, signedPct, signedWon, toneClass, won } from '../../lib/format'
import { isStandalone } from '../../pwa'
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

// ===== 오늘의 시세 =====
function QuotesCard({ quotes }) {

  const top = (quotes?.stocks || []).slice(0, 4)

  return (
    <section className="ui-card hm-quotes">
      <div className="ui-card-head">
        <h2 className="ui-card-title">오늘의 시세</h2>
        <Link to="/stock" className="ui-card-more">전체 종목</Link>
      </div>

      {quotes === undefined && <div className="ui-skel hm-skel hm-skel-tall" />}
      {quotes !== undefined && top.length === 0 && <p className="ui-sub">시세를 불러오지 못했어요.</p>}

      {top.length > 0 && (
        <ul className="hm-quote-list">
          {top.map((s) => {
            const rate = Number(s.changeRate)
            return (
              <li key={s.symbol}>
                <Link to={`/stock?symbol=${s.symbol}`}>
                  <span className="hm-quote-name">{s.name}</span>
                  <Spark values={(s.prices || []).map((p) => p.close)} width={60} height={24} className="hm-quote-spark" tone={rate > 0 ? 'up' : rate < 0 ? 'down' : 'plain'} />
                  <span className="hm-quote-price">
                    <b className="ui-num">{won(s.closePrice)}</b>
                    <em className={`ui-num ${toneClass(s.changeRate)}`} aria-label={`등락 ${signedPct(s.changeRate)}`}>{signedPct(s.changeRate)}</em>
                  </span>
                </Link>
              </li>
            )
          })}
        </ul>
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
  const [newsTab, setNewsTab] = useState('ALL')
  const [news, setNews] = useState({})                // 탭별로 받아 둔 뉴스 { ALL: [...], MARKET: [...] }
  const [trend, setTrend] = useState(null)            // 내 자산 추이 (값 배열)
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

      <HomeHero predict={predict} series={series} now={now} onVote={vote} />

      {/* 배너: 웹 오른쪽 칸 맨 위 (1행) / 앱은 뉴스 아래에 별도 표시 */}
      {!IS_TOSS && (
        <Link to="/sponsors" className="hm-banner hm-banner-top" aria-label="SKLabs 소개 및 후원">
          <img src="/banner.svg" alt="SKLabs · 주식 감 잡기" width="340" height="180" loading="lazy" />
        </Link>
      )}

      <ProfileCard me={me} predict={predict} account={account} ranking={ranking} />

      <AssetCard account={account} trend={trend} />
      <RankCard ranking={ranking} />

      <NewsCard tab={newsTab} list={news[newsTab]} now={now} onTab={setNewsTab} />

      {/* SKLabs 블로그 — 글이 있을 때만 보임 (나중에 /api/blog 연결 예정) */}
      {/* <BlogCard /> */}

      {/* 배너: 앱(토스)에서는 뉴스 바로 아래 — 웹에서는 오른쪽 칸(hm-side 안)에 표시 */}
      {IS_TOSS && (
        <Link to="/sponsors" className="hm-banner hm-banner-app" aria-label="SKLabs 소개 및 후원">
          <img src="/banner.svg" alt="SKLabs · 주식 감 잡기" width="340" height="180" loading="lazy" />
        </Link>
      )}

      <div className="hm-side">
        <QuotesCard quotes={quotes} />
        <Link to="/whatif" className="ui-card hm-whatif">
          <span>
            <b>그때 샀더라면</b>
            <span>1년 전에 삼성전자를 100만 원어치 샀다면 지금 얼마일까요?</span>
          </span>
          <Icon name="chevron" size={22} />
        </Link>
        {/* 배너는 맨 위(hm-banner-top)로 이동 */}
      </div>

      <AppCard />

    </main>
  )
}

export default HomePage

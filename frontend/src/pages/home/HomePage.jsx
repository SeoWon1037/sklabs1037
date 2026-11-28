// ============================================
// 홈 (주소: /) — 주식 감 잡기
// 1. 오늘의 예측: 마감까지 남은 시간 · 내가 고른 수 → 예측하러 가기
// 2. 내 모의투자: 총자산 · 수익률 (로그인 안 했으면 시작 안내)
// 3. 이번 주 모의투자 순위 TOP 3
// 4. 그때 샀더라면: 바로 계산하러 가기
// - API: GET /api/predict · /api/mock/account · /api/mock/ranking?size=3&period=WEEK (세 개를 동시에)
// ============================================
import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import Icon from '../../components/ui/Icon'
import { dayLabel, leftText, signedPct, toneClass, won } from '../../lib/format'
import './HomePage.css'

const getJson = (url) => fetch(url).then((r) => (r.ok ? r.json() : null)).catch(() => null)

function HomePage() {

  const [predict, setPredict] = useState(undefined)   // undefined = 불러오는 중
  const [account, setAccount] = useState(undefined)
  const [ranking, setRanking] = useState(undefined)
  const [now, setNow] = useState(() => Date.now())

  useEffect(() => {
    let ignore = false
    Promise.all([getJson('/api/predict'), getJson('/api/mock/account'), getJson('/api/mock/ranking?size=3&period=WEEK')])
      .then(([p, a, r]) => {
        if (ignore) return
        setPredict(p?.success ? p : null)
        setAccount(a?.success ? a : null)
        setRanking(r?.success ? r : null)
      })
    return () => { ignore = true }
  }, [])

  useEffect(() => {
    const t = setInterval(() => setNow(Date.now()), 60000)
    return () => clearInterval(t)
  }, [])

  const items = predict?.items || []
  const picked = items.filter((i) => i.myPick).length
  const left = predict ? predict.round.deadline - now : 0
  const acc = account?.loggedIn ? account.account : null

  return (
    <main className="ui-page home">

      {/* ===== 오늘의 예측 ===== */}
      <section className="ui-card">
        <div className="ui-card-head">
          <h2 className="ui-card-title">오를까 내릴까</h2>
          {predict && <span className="ui-tag ui-tag-primary">{left > 0 ? `${leftText(left)} 남음` : '마감'}</span>}
        </div>
        {predict === undefined && <div className="home-skel" />}
        {predict === null && <p className="ui-sub">예측 문제를 불러오지 못했어요.</p>}
        {predict && (
          <>
            <p className="ui-sub">
              {dayLabel(predict.round.date)} 종가가 오를지 내릴지 {items.length}종목을 맞혀 보세요.
            </p>
            {items.length > 0 && (
              <ul className="home-chips" aria-label="이번 문제 종목">
                {items.map((i) => (
                  <li key={i.itemId} className={i.myPick ? 'home-chip-done' : ''}>
                    {i.name}
                    {i.myPick && <span className={i.myPick === 'UP' ? 'ui-up' : 'ui-down'}>{i.myPick === 'UP' ? ' 오름' : ' 내림'}</span>}
                  </li>
                ))}
              </ul>
            )}
            <Link to="/predict" className="ui-btn ui-btn-block home-cta">
              {!predict.loggedIn ? '예측하러 가기' : picked === items.length && items.length > 0 ? '내 예측 보기' : `예측하기 (${picked}/${items.length})`}
            </Link>
          </>
        )}
      </section>

      {/* ===== 내 모의투자 ===== */}
      <section className="ui-card">
        <div className="ui-card-head">
          <h2 className="ui-card-title">내 모의투자</h2>
          <Link to="/mock" className="ui-card-more">전체 <Icon name="chevron" size={16} /></Link>
        </div>
        {account === undefined && <div className="home-skel" />}
        {account !== undefined && !acc && (
          <>
            <p className="ui-sub">가상의 3,000만 원으로 실제 시세에 맞춰 사고팔아 보세요. 수익률로 매주 순위가 매겨져요.</p>
            <Link to={account?.loggedIn === false ? '/login' : '/mock'} className="ui-btn ui-btn-soft ui-btn-block home-cta">
              {account?.loggedIn === false ? '로그인하고 시작하기' : '모의투자 시작하기'}
            </Link>
          </>
        )}
        {acc && (
          <Link to="/mock" className="home-asset">
            <span className="ui-muted">총자산</span>
            <span className="ui-big">{won(acc.totalAsset)}원</span>
            <span className={`home-rate ${toneClass(acc.returnRate)}`}>
              {Number(acc.profit) > 0 ? '+' : ''}{won(acc.profit)}원 ({signedPct(acc.returnRate)})
            </span>
          </Link>
        )}
      </section>

      {/* ===== 이번 주 순위 ===== */}
      <section className="ui-card">
        <div className="ui-card-head">
          <h2 className="ui-card-title">이번 주 수익률 순위</h2>
          <Link to="/mock" className="ui-card-more">더 보기 <Icon name="chevron" size={16} /></Link>
        </div>
        {ranking === undefined && <div className="home-skel" />}
        {ranking && ranking.ranking.length === 0 && <p className="ui-sub">이번 주 첫 거래를 하면 순위에 올라가요.</p>}
        {ranking && ranking.ranking.length > 0 && (
          <ol className="ui-list">
            {ranking.ranking.map((r) => (
              <li key={`${r.rank}-${r.nickname}`} className="ui-row">
                <span className="home-rank">
                  <b>{r.rank}</b>
                  <span className="ui-row-title">{r.nickname}{r.me && <span className="ui-tag">나</span>}</span>
                </span>
                <span className={`ui-row-value ${toneClass(r.returnRate)}`}>{signedPct(r.returnRate)}</span>
              </li>
            ))}
          </ol>
        )}
        {ranking?.me && ranking.me.rank > 3 && (
          <p className="ui-muted home-me">내 순위 {ranking.me.rank}위 · {signedPct(ranking.me.returnRate)} (참가 {ranking.participants}명)</p>
        )}
      </section>

      {/* ===== 그때 샀더라면 ===== */}
      <Link to="/whatif" className="ui-card home-whatif">
        <span>
          <b>그때 샀더라면</b>
          <span className="ui-sub">1년 전에 삼성전자를 100만 원어치 샀다면 지금 얼마일까요?</span>
        </span>
        <Icon name="chevron" size={22} />
      </Link>

    </main>
  )
}

export default HomePage

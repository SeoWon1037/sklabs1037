// ============================================
// 오를까 내릴까 (주소: /predict) — 매일 예측 게임
// - 다음 거래일 종가가 전날보다 오를지 내릴지 5종목 맞히기 (마감: 그 거래일 09:00)
// - 고르고 나면 다른 사람들 선택 비율이 보임 (고르기 전에는 숨김 → 따라 찍기 방지)
// - 평일 21:10 자동 채점 → 지난 결과, 내 적중률 · 연속 적중, 주간 · 전체 순위
// - 비교 기준: 모멘텀 봇(최근 5일 올랐으면 오른다), 사람들 다수결
// - 백엔드: GET /api/predict, POST /api/predict/vote { itemId, pick }
// ============================================
import { useCallback, useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { dayLabel, deadlineText, leftText, signedPct, toneClass, whenText, won } from '../../lib/format'
import './PredictPage.css'

const RESULT = {
  UP: { text: '올랐어요', cls: 'ui-up' },
  DOWN: { text: '내렸어요', cls: 'ui-down' },
  FLAT: { text: '그대로 (점수 없음)', cls: '' },
  VOID: { text: '휴장 (무효)', cls: '' },
}
const PICK = { UP: '오른다', DOWN: '내린다' }

function PredictPage() {

  const [data, setData] = useState(null)
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')
  const [board, setBoard] = useState('week')
  const [now, setNow] = useState(() => Date.now())

  const load = useCallback(() =>
    fetch('/api/predict')
      .then((res) => res.json())
      .then((json) => {
        if (!json.success) throw new Error(json.message)
        setData(json)
      })
      .catch((e) => setError(e.message || '서버에 연결할 수 없어요.')), [])

  useEffect(() => {
    let ignore = false
    fetch('/api/predict')
      .then((res) => res.json())
      .then((json) => {
        if (ignore) return
        if (json.success) setData(json)
        else setError(json.message)
      })
      .catch(() => { if (!ignore) setError('서버에 연결할 수 없어요.') })
    return () => { ignore = true }
  }, [])

  // 마감까지 남은 시간 (1분마다)
  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), 60000)
    return () => clearInterval(timer)
  }, [])

  const vote = async (item, pick) => {
    if (!data.loggedIn) {
      setNotice('로그인하면 예측에 참여할 수 있어요.')
      return
    }
    // 먼저 화면에 반영
    setData((d) => ({ ...d, items: d.items.map((i) => (i.itemId === item.itemId ? { ...i, myPick: pick } : i)) }))
    try {
      const res = await fetch('/api/predict/vote', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ itemId: item.itemId, pick }),
      })
      const json = await res.json()
      if (!json.success) throw new Error(json.message)
      await load()   // 다른 사람들 비율 보이게
    } catch (e) {
      setNotice(e.message || '저장하지 못했어요.')
      await load()
    }
  }

  const left = data ? data.round.deadline - now : 0
  const done = data?.items.filter((i) => i.myPick).length || 0

  return (
    <main className="ui-page pd">
      {/* 검정 판: 무엇을 맞히는지 + 마감 */}
      <header className="pd-hero">
        <div className="pd-hero-top">
          <span>오를까 내릴까</span>
          {data && <span className="ui-num" aria-label={`${data.items.length}종목 중 ${done}종목 고름`}><b>{done}</b> / {data.items.length}</span>}
        </div>
        <h1 className="pd-hero-title">{data ? `${whenText(data.round.date, now)} 오를까요, 내릴까요?` : '오를까요, 내릴까요?'}</h1>
        {data && (
          <>
            <p className="pd-hero-desc">{dayLabel(data.round.date)} 종가가 전 거래일보다 오를지 내릴지 골라 보세요.</p>
            <p className="pd-hero-dead">
              {left > 0 ? <>{deadlineText(data.round.deadline)} 마감 <b>{leftText(left)} 남음</b></> : '마감됐어요'}
            </p>
          </>
        )}
      </header>

      {error && <p className="ui-page-desc">{error}</p>}
      {!data && !error && <p className="ui-page-desc">불러오는 중...</p>}
      {notice && (
        <p className="ui-notice pd-notice" role="status">
          {notice} {!data?.loggedIn && <Link to="/login" className="pd-login">로그인</Link>}
        </p>
      )}

      {data && (
        <>
          {/* ===== 이번 문제 ===== */}
          <section className="ui-card">
            <div className="ui-card-head">
              <h2 className="ui-card-title">이번 문제</h2>
              <span className="ui-muted">{data.loggedIn ? `${done} / ${data.items.length} 선택` : '로그인하면 참여할 수 있어요'}</span>
            </div>

            {data.items.length === 0 && <p className="ui-sub">문제를 준비하고 있어요. 시세가 쌓이면 열려요.</p>}

            <ul className="pd-items">
              {data.items.map((i) => {
                const total = (i.up || 0) + (i.down || 0)
                const upPct = total ? Math.round((i.up / total) * 100) : 0
                return (
                  <li key={i.itemId} className="pd-item">
                    <div className="pd-stock">
                      <Link to={`/stock?symbol=${i.symbol}`} className="pd-name">{i.name}</Link>
                      <span className="pd-quote ui-num">
                        {won(i.lastClose)}원 <span className={`pd-ret ${toneClass(i.ret5)}`}>5일 {signedPct(i.ret5)}</span>
                      </span>
                    </div>
                    <div className="pd-buttons">
                      <button type="button" className={`pd-btn pd-btn-up ${i.myPick === 'UP' ? 'pd-on' : ''}`} onClick={() => vote(i, 'UP')} aria-pressed={i.myPick === 'UP'}>
                        <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 5l8 12H4z" /></svg>오른다
                      </button>
                      <button type="button" className={`pd-btn pd-btn-down ${i.myPick === 'DOWN' ? 'pd-on' : ''}`} onClick={() => vote(i, 'DOWN')} aria-pressed={i.myPick === 'DOWN'}>
                        <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 19 4 7h16z" /></svg>내린다
                      </button>
                    </div>
                    {i.up != null && (
                      <div className="pd-crowd" aria-label={`오른다 ${upPct}%, 내린다 ${100 - upPct}%`}>
                        <div className="pd-crowd-bar">
                          <span className="pd-crowd-up" style={{ width: `${total ? upPct : 50}%` }} />
                          <span className="pd-crowd-down" style={{ width: `${total ? 100 - upPct : 50}%` }} />
                        </div>
                        <span className="pd-crowd-text ui-muted">
                          <span>오른다 <b className="ui-num">{upPct}%</b></span>
                          <span>{total}명 참여</span>
                          <span>내린다 <b className="ui-num">{total ? 100 - upPct : 0}%</b></span>
                        </span>
                      </div>
                    )}
                  </li>
                )
              })}
            </ul>
            <p className="ui-muted pd-rule">마감 전에는 몇 번이든 바꿀 수 있어요. 결과는 그날 저녁 9시쯤 채점돼요. 그대로이거나 휴장이면 점수가 없어요.</p>
          </section>

          {/* ===== 내 기록 ===== */}
          <section className="ui-card">
            <h2 className="ui-card-title pd-title">내 기록</h2>
            {!data.loggedIn && <p className="ui-sub"><Link to="/login" className="pd-login">로그인</Link>하면 적중률과 연속 적중이 기록돼요.</p>}
            {data.me && (
              <dl className="pd-stats">
                <div><dt>적중률</dt><dd>{data.me.accuracy != null ? `${data.me.accuracy}%` : '-'}</dd></div>
                <div><dt>맞힘</dt><dd>{data.me.hits} / {data.me.graded}</dd></div>
                <div><dt>연속 적중</dt><dd>{data.me.streak}</dd></div>
                <div><dt>최고 연속</dt><dd>{data.me.bestStreak}</dd></div>
              </dl>
            )}
          </section>

          {/* ===== 지난 결과 ===== */}
          {data.last && (
            <section className="ui-card">
              <h2 className="ui-card-title pd-title">지난 결과 · {dayLabel(data.last.date)}</h2>
              <ul className="ui-list">
                {data.last.items.map((i) => (
                  <li key={i.itemId} className="ui-row">
                    <span className="ui-row-main">
                      <span className="ui-row-title">{i.name}</span>
                      <span className="ui-muted">
                        {i.myPick ? `내 선택 ${PICK[i.myPick]}${i.correct === true ? ' · 맞힘' : i.correct === false ? ' · 틀림' : ''}` : '참여 안 함'}
                      </span>
                    </span>
                    <span className={`ui-row-value ${(RESULT[i.result] || {}).cls || ''}`}>
                      {(RESULT[i.result] || {}).text}
                      {i.changeRate != null && <small className="pd-change">{signedPct(i.changeRate)}</small>}
                    </span>
                  </li>
                ))}
              </ul>
            </section>
          )}

          {/* ===== 사람들 vs 봇 ===== */}
          <section className="ui-card">
            <h2 className="ui-card-title pd-title">사람들 vs 모멘텀 봇</h2>
            <dl className="pd-stats pd-stats-2">
              <div><dt>사람들 다수결</dt><dd>{data.crowd.accuracy != null ? `${data.crowd.accuracy}%` : '-'}</dd><small>{data.crowd.hits} / {data.crowd.graded}</small></div>
              <div><dt>모멘텀 봇</dt><dd>{data.bot.accuracy != null ? `${data.bot.accuracy}%` : '-'}</dd><small>{data.bot.hits} / {data.bot.graded}</small></div>
            </dl>
            <p className="ui-muted pd-rule">모멘텀 봇은 "최근 5일 올랐으면 오른다" 규칙 하나로만 골라요.</p>
          </section>

          {/* ===== 순위 ===== */}
          <section className="ui-card">
            <div className="ui-card-head">
              <h2 className="ui-card-title">순위</h2>
              <div className="pd-seg" role="tablist">
                {[['week', '이번 주'], ['all', '전체']].map(([v, label]) => (
                  <button key={v} type="button" role="tab" aria-selected={board === v} className={board === v ? 'on' : ''} onClick={() => setBoard(v)}>{label}</button>
                ))}
              </div>
            </div>
            {data.leaderboard[board].length === 0 ? (
              <p className="ui-sub">{board === 'week' ? '이번 주 3문제 이상 채점된 사람이 아직 없어요.' : `${data.minGradedAll}문제 이상 채점되면 올라가요.`}</p>
            ) : (
              <ol className="ui-list">
                {data.leaderboard[board].map((r) => (
                  <li key={`${board}-${r.rank}`} className="ui-row">
                    <span className="pd-rank"><b>{r.rank}</b><span className="ui-row-title">{r.nickname}</span></span>
                    <span className="ui-row-value">{r.hits}개 <small className="ui-muted">{r.accuracy}% · {r.graded}문제</small></span>
                  </li>
                ))}
              </ol>
            )}
          </section>
        </>
      )}
    </main>
  )
}

export default PredictPage

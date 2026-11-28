// ============================================
// 홈 맨 위 "오늘의 예측" (검정 판)
// - 아직 안 고른 종목을 하나씩 보여 주고, 그 자리에서 오른다/내린다를 고름 (저장은 HomePage의 onVote → POST /api/predict/vote)
// - 아래 봉 5개: 빨강 = 오른다, 파랑 = 내린다, 흰색 = 지금 보는 종목, 회색 = 아직. 누르면 그 종목으로 가서 바꿀 수 있음
// - 다 고르면 "다 골랐어요" + 내 예측 보기, 마감 뒤에는 고르기 버튼이 잠김
// - 로그인 전에 누르면 저장하지 않고 로그인 안내만 보여 줌
// ============================================
import { useEffect, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import Spark from '../../components/ui/Spark'
import { deadlineText, leftText, signedPct, whenText, won } from '../../lib/format'
import './HomeHero.css'

const PICK_TEXT = { UP: '오른다', DOWN: '내린다' }
const TRIANGLE = { UP: 'M12 5l8 12H4z', DOWN: 'M12 19 4 7h16z' }
const HOLD_MS = 650   // 고른 뒤 이만큼은 그 종목을 그대로 보여 줌 (무엇을 골랐는지 눈으로 확인)

function HomeHero({ predict, series, now, onVote }) {

  const [focusId, setFocusId] = useState(null)   // 봉을 눌러 다시 보는 종목
  const [holdId, setHoldId] = useState(null)     // 방금 고른 종목
  const [notice, setNotice] = useState('')       // 'login' 또는 오류 문구
  const timer = useRef(null)

  useEffect(() => () => clearTimeout(timer.current), [])

  if (predict === undefined) {
    return <section className="hh" aria-busy="true" aria-label="오늘의 예측"><div className="hh-skel" /></section>
  }

  const items = predict?.items || []

  if (items.length === 0) {
    return (
      <section className="hh" aria-label="오늘의 예측">
        <div className="hh-head"><span>오늘의 예측</span></div>
        <div className="hh-main">
          <h2 className="hh-title">{predict ? '문제를 준비하고 있어요' : '예측 문제를 불러오지 못했어요'}</h2>
          <p className="hh-desc">{predict ? '시세가 쌓이면 새 문제가 열려요.' : '잠시 뒤에 다시 열어 주세요.'}</p>
        </div>
        <Link to="/predict" className="hh-go">예측 화면으로 가기</Link>
      </section>
    )
  }

  const picked = items.filter((i) => i.myPick).length
  const left = predict.round.deadline - now
  const closed = left <= 0
  const byId = (id) => (id == null ? null : items.find((i) => i.itemId === id))
  // 지금 보여 줄 종목: 방금 고른 것 → 봉을 눌러 고른 것 → 아직 안 고른 첫 종목 (마감 뒤 · 다 골랐으면 없음)
  const current = byId(holdId) || byId(focusId) || (closed ? null : items.find((i) => !i.myPick)) || null

  const pick = async (item, value) => {
    if (closed) return
    if (!predict.loggedIn) {
      setNotice('login')
      return
    }
    setNotice('')
    setFocusId(null)
    setHoldId(item.itemId)
    clearTimeout(timer.current)
    timer.current = setTimeout(() => setHoldId(null), HOLD_MS)
    const error = await onVote(item, value)
    if (error) {
      clearTimeout(timer.current)
      setHoldId(null)
      setFocusId(item.itemId)
      setNotice(error)
    }
  }

  const show = (item) => {
    setNotice('')
    setFocusId(item.itemId)
  }

  const ret5 = current ? Number(current.ret5) : 0

  return (
    <section className="hh" aria-label="오늘의 예측">

      <div className="hh-head">
        <span>오늘의 예측</span>
        <span className="hh-count ui-num" aria-label={`${items.length}종목 중 ${picked}종목 고름`}><b>{picked}</b> / {items.length}</span>
      </div>

      <p className="hh-dead">
        {closed ? '마감됐어요' : <><span>{deadlineText(predict.round.deadline)} 마감</span><b>{leftText(left)} 남음</b></>}
      </p>

      {current ? (
        <>
          <div className="hh-main">
            <h2 className="hh-title">
              <span>{current.name}</span>
              <span>{whenText(predict.round.date, now)} 오를까요?</span>
            </h2>
            <div className="hh-quote">
              <span className="hh-price ui-num">{won(current.lastClose)}<small>원</small></span>
              {current.ret5 != null && (
                <span className={`hh-chip ui-num ${ret5 > 0 ? 'up' : ret5 < 0 ? 'down' : ''}`}>5일 {signedPct(current.ret5)}</span>
              )}
              <Spark values={series[current.symbol]} width={96} height={32} className="hh-spark" tone={ret5 < 0 ? 'down' : 'up'} />
            </div>
          </div>

          <div className="hh-pick" role="group" aria-label={`${current.name} 고르기`}>
            {['UP', 'DOWN'].map((v) => (
              <button
                key={v}
                type="button"
                className={`hh-btn hh-btn-${v.toLowerCase()} ${current.myPick === v ? 'on' : current.myPick ? 'off' : ''}`}
                onClick={() => pick(current, v)}
                disabled={closed}
                aria-pressed={current.myPick === v}
              >
                <svg viewBox="0 0 24 24" aria-hidden="true"><path d={TRIANGLE[v]} /></svg>
                <span>{PICK_TEXT[v]}</span>
                {current.myPick === v && <em>내 선택</em>}
              </button>
            ))}
          </div>
        </>
      ) : (
        <>
          <div className="hh-main">
            <h2 className="hh-title">{closed ? '오늘 예측은 마감됐어요' : `${items.length}종목 다 골랐어요`}</h2>
            <p className="hh-desc">
              {closed
                ? '결과는 저녁 9시쯤 채점돼요. 내가 고른 것은 아래 봉에서 볼 수 있어요.'
                : '결과는 그날 저녁 9시쯤 나와요. 아래 봉을 누르면 마감 전까지 바꿀 수 있어요.'}
            </p>
          </div>
          <Link to="/predict" className="hh-go">내 예측 보기</Link>
        </>
      )}

      {notice === 'login' && (
        <p className="hh-note" role="status">로그인하면 예측이 기록돼요.<Link to="/login">로그인</Link></p>
      )}
      {notice && notice !== 'login' && <p className="hh-note" role="alert">{notice}</p>}

      <ol className="hh-steps" aria-label="종목별 내 선택">
        {items.map((i) => {
          const isNow = current?.itemId === i.itemId
          const label = i.myPick ? PICK_TEXT[i.myPick] : isNow ? '고르는 중' : '남음'
          return (
            <li key={i.itemId}>
              <button
                type="button"
                className={`hh-step ${isNow ? 'hh-step-now' : ''} ${i.myPick ? `hh-picked-${i.myPick.toLowerCase()}` : ''}`}
                onClick={() => show(i)}
                aria-label={`${i.name} ${label}`}
                aria-current={isNow ? 'true' : undefined}
              >
                <i className="hh-pip" aria-hidden="true" />
                <span className="hh-step-text"><b>{i.name}</b><span>{label}</span></span>
              </button>
            </li>
          )
        })}
      </ol>

    </section>
  )
}

export default HomeHero

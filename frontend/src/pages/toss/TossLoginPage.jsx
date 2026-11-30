// ============================================
// 내 계정 (앱인토스 빌드에서 /login · /signup … 이 모두 여기로)
// - 앱인토스 체크리스트: 토스 로그인 외의 로그인 방식은 쓰지 않음
//   → 로그인 화면 없이 토스 사용자 식별키로 자동 연결 (toss/anon.js · 144)
// - 연결이 안 됐을 때(토스 앱이 예전 버전 등)만 다시 시도 버튼
// ============================================
import { useEffect, useState } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router-dom'
import { useMe } from '../../lib/me'

// 앱인토스 빌드에서만 불러옴 (사이트 빌드에는 토스 SDK가 들어가지 않게)
const connect = (retry) => (import.meta.env.VITE_TOSS === '1'
  ? import('../../toss/anon').then(({ connectTossUser }) => connectTossUser({ retry }))
  : Promise.resolve(false))

function TossLoginPage() {

  const navigate = useNavigate()
  const [searchParams] = useSearchParams()
  const { ready, user } = useMe()
  const [state, setState] = useState('wait')   // wait · fail

  // 연결되면 가려던 곳으로
  useEffect(() => {
    if (user) navigate(searchParams.get('next') || '/', { replace: true })
  }, [user, navigate, searchParams])

  useEffect(() => {
    if (!ready || user) return
    let alive = true
    connect(false).then((ok) => { if (alive && !ok) setState('fail') })
    return () => { alive = false }
  }, [ready, user])

  const retry = () => {
    setState('wait')
    connect(true).then((ok) => { if (!ok) setState('fail') })
  }

  return (
    <main className="ui-page">
      <h1 className="ui-page-title">내 계정</h1>
      <section className="ui-card">
        {state === 'wait' ? (
          <p className="ui-sub">토스 계정과 연결하는 중이에요…</p>
        ) : (
          <>
            <p className="ui-sub">토스 계정과 연결하지 못했어요.</p>
            <p className="ui-muted">토스 앱을 최신 버전으로 업데이트한 뒤 다시 시도해 주세요.</p>
            <button type="button" className="ui-btn ui-btn-block" onClick={retry} style={{ marginTop: 12 }}>다시 시도</button>
          </>
        )}
        <Link to="/" className="ui-btn ui-btn-sub ui-btn-block" style={{ marginTop: 8 }}>홈으로</Link>
      </section>
    </main>
  )
}

export default TossLoginPage

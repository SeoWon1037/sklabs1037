// ============================================
// ✅ 소셜 가입 약관 동의 (주소: /signup/consent)
// - 네이버 · 카카오로 처음 온 사람: 서버가 아직 가입시키지 않고 10분 동안 기다림
//   GET  /api/oauth/pending    { pending, provider, email(가림), nickname }
//   POST /api/oauth/complete   { agree } → 가입 + 로그인
// - 필수를 다 체크해야 [동의하고 시작하기]가 눌림 (서버도 다시 검사)
// ============================================
import { useEffect, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import ConsentChecklist from '../../components/user/ConsentChecklist'
import { allRequired, emptyConsent } from '../../lib/consent'

const PROVIDER = { NAVER: '네이버', KAKAO: '카카오' }

function OAuthConsentPage() {

  const navigate = useNavigate()
  const [info, setInfo] = useState(null)         // null = 불러오는 중
  const [agree, setAgree] = useState(emptyConsent)
  const [tried, setTried] = useState(false)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')

  useEffect(() => {
    let ignore = false
    fetch('/api/oauth/pending')
      .then((res) => res.json())
      .then((json) => { if (!ignore) setInfo(json) })
      .catch(() => { if (!ignore) setInfo({ pending: false }) })
    return () => { ignore = true }
  }, [])

  const submit = async () => {
    setTried(true)
    if (!allRequired(agree)) return
    setBusy(true)
    setError('')
    try {
      const json = await fetch('/api/oauth/complete', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ agree }),
      }).then((r) => r.json())
      if (!json.success) throw new Error(json.message)
      window.dispatchEvent(new Event('sklabs:user-updated'))
      navigate('/', { replace: true })
    } catch (e) {
      setError(e.message || '가입하지 못했어요. 잠시 후 다시 해 주세요.')
    } finally {
      setBusy(false)
    }
  }

  if (info === null) return <main className="ui-page"><p className="ui-page-desc">불러오는 중...</p></main>

  if (!info.pending) {
    return (
      <main className="ui-page">
        <section className="ui-card">
          <h1 className="ui-card-title">시간이 지났어요</h1>
          <p className="ui-sub">약관 동의는 로그인하고 10분 안에 해야 해요. 다시 로그인해 주세요.</p>
          <Link to="/login" className="ui-btn ui-btn-block" style={{ marginTop: 16 }}>로그인으로</Link>
        </section>
      </main>
    )
  }

  return (
    <main className="ui-page">
      <h1 className="ui-page-title">가입하려면 동의가 필요해요</h1>
      <p className="ui-page-desc">
        {PROVIDER[info.provider] || info.provider} 계정 {info.email}로 처음 오셨어요.
        아래 필수 항목에 동의하면 바로 시작할 수 있어요.
      </p>
      <section className="ui-card">
        <ConsentChecklist value={agree} onChange={setAgree} showError={tried} />
        {error && <p className="ui-error">{error}</p>}
      </section>
      <div className="ui-sticky-cta">
        <button type="button" className="ui-btn ui-btn-block" onClick={submit} disabled={busy || !allRequired(agree)}>
          {busy ? '가입하는 중...' : '동의하고 시작하기'}
        </button>
      </div>
    </main>
  )
}

export default OAuthConsentPage

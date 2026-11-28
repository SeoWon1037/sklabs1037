// ============================================
// ✅ 약관 다시 동의 (로그인한 회원 중 지금 판의 필수 동의 기록이 없는 사람)
// - 이 기능 전에 가입한 회원 · 약관이 바뀐 뒤 처음 들어온 회원
// - 로그인한 회원만, 회원마다 한 번만 확인 (GET /api/user/consent) — 로그인 전에는 요청을 보내지 않음
// - 필수를 다 체크해야 [동의하고 계속]이 눌림, 서버(POST /api/user/consent)도 다시 검사
// - 동의하지 않으려면 로그아웃 (탈퇴는 내 정보에서)
// ============================================
import { useEffect, useState } from 'react'
import { useLocation } from 'react-router-dom'
import { useMe } from '../../lib/me'
import ConsentChecklist from './ConsentChecklist'
import { allRequired, emptyConsent } from '../../lib/consent'
import './ConsentGate.css'

const SKIP = ['/terms', '/privacy', '/oauth/result', '/signup', '/login']

function ConsentGate() {

  const { pathname } = useLocation()
  const { user } = useMe()
  const userId = user?.id ?? null

  // 이 회원으로 확인한 결과 (회원이 바뀌면 다시 확인, 같은 회원이면 화면을 옮겨도 다시 묻지 않음)
  const [checked, setChecked] = useState({ id: null, need: false })
  const [agree, setAgree] = useState(emptyConsent)
  const [tried, setTried] = useState(false)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')

  // 로그인한 사람만 확인 (로그인 전에는 요청을 보내지 않음)
  useEffect(() => {
    if (userId == null) return undefined
    let ignore = false
    fetch('/api/user/consent')
      .then((res) => (res.ok ? res.json() : null))
      .then((json) => { if (!ignore && json?.success) setChecked({ id: userId, need: (json.needAgain || []).length > 0 }) })
      .catch(() => {})
    return () => { ignore = true }
  }, [userId])

  const need = userId != null && checked.id === userId && checked.need
  if (!need || SKIP.some((p) => pathname.startsWith(p))) return null

  const submit = async () => {
    setTried(true)
    if (!allRequired(agree)) return
    setBusy(true)
    setError('')
    try {
      const json = await fetch('/api/user/consent', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ agree }),
      }).then((r) => r.json())
      if (!json.success) throw new Error(json.message)
      setChecked({ id: userId, need: false })
    } catch (e) {
      setError(e.message || '저장하지 못했어요. 잠시 후 다시 해 주세요.')
    } finally {
      setBusy(false)
    }
  }

  const logout = async () => {
    try { await fetch('/api/user/logout', { method: 'POST' }) } finally { window.location.assign('/') }
  }

  return (
    <div className="cg-back">
      <div className="cg" role="dialog" aria-modal="true" aria-labelledby="cg-title">
        <h2 id="cg-title">약관 동의가 필요해요</h2>
        <p className="ui-sub">서비스 약관과 개인정보 처리 내용이 정리됐어요. 계속 쓰려면 아래 필수 항목에 동의해 주세요.</p>
        <ConsentChecklist value={agree} onChange={setAgree} showError={tried} />
        {error && <p className="ui-error">{error}</p>}
        <button type="button" className="ui-btn ui-btn-block" onClick={submit} disabled={busy || !allRequired(agree)}>
          {busy ? '저장하는 중...' : '동의하고 계속'}
        </button>
        <button type="button" className="cg-out" onClick={logout}>동의하지 않고 로그아웃</button>
      </div>
    </div>
  )
}

export default ConsentGate

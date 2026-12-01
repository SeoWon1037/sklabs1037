// ============================================
// 👋 비회원으로 시작하기 (142 · 143에서 이름과 안내문 정리)
// - POST /api/user/guest { nickname, agree } → 로그인 + 이 기기 열쇠(1년, 쓸 때마다 연장)
//   → 앱을 껐다 켜도 같은 손님으로 이어지고, 예측 · 모의투자 기록이 남음
// - 📲 토스 미니앱: 쿠키가 서버에 안 가서, 서버가 준 열쇠(key)를 기기에 저장 → toss/runtime.js 가 머리글로 보냄
// - 나중에 마이페이지 "기록 지키기"에서 카카오 · 네이버를 연결하면 다른 기기에서도 이어서 쓸 수 있음
// ============================================
import { useState } from 'react'
import { Link } from 'react-router-dom'
import { refreshMe } from '../../lib/me'
import { IS_TOSS } from '../../toss/env'
import './GuestStart.css'

export const GUEST_KEY_STORAGE = 'skl_key'

function GuestStart({ onDone, title = '비회원으로 시작하기' }) {

  const [nickname, setNickname] = useState('')
  const [agree, setAgree] = useState(false)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')

  const length = [...nickname.trim()].length
  const ready = length >= 2 && length <= 20 && agree && !busy

  const submit = async (e) => {
    e.preventDefault()
    if (!ready) return
    setBusy(true)
    setError('')
    try {
      const res = await fetch('/api/user/guest', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          nickname: nickname.trim(),
          agree: { AGE14: true, TERMS: true, PRIVACY: true, MARKETING: false },
        }),
      })
      if (res.status === 429) { setError('잠시 뒤에 다시 해 주세요.'); return }
      const data = await res.json()
      if (!data.success) { setError(data.message || '시작하지 못했어요.'); return }
      if (IS_TOSS && data.key) {
        try { localStorage.setItem(GUEST_KEY_STORAGE, data.key) } catch { /* 저장 못 하는 환경 */ }
      }
      await refreshMe()
      onDone?.(data.user)
    } catch {
      setError('서버에 연결할 수 없어요.')
    } finally {
      setBusy(false)
    }
  }

  return (
    <form className="guest-start" onSubmit={submit}>
      <div className="guest-start-head">
        <b className="guest-start-title">{title}</b>
        <p className="guest-start-sub">닉네임만 정하면 바로 시작해요. 이 기기에서는 앱을 껐다 켜도 기록이 그대로 남아요.</p>
        <p className="guest-start-note">단, 로그아웃하면 기록이 지워지고, 기기를 바꾸면 기록을 찾을 수 없어요. 90일 동안 들어오지 않아도 정리돼요.</p>
      </div>

      <div className="guest-start-row">
        <input
          className="guest-start-input"
          placeholder="닉네임 (2~20자)"
          maxLength={20}
          value={nickname}
          onChange={(e) => setNickname(e.target.value)}
          aria-label="닉네임"
        />
        <button type="submit" className="ui-btn guest-start-btn" disabled={!ready}>
          {busy ? '시작 중…' : '시작하기'}
        </button>
      </div>

      <label className="guest-start-agree">
        <input type="checkbox" checked={agree} onChange={(e) => setAgree(e.target.checked)} />
        <span>
          [필수] 만 14세 이상이며 <Link to="/terms" target={IS_TOSS ? undefined : '_blank'}>이용약관</Link> ·{' '}
          <Link to="/privacy" target={IS_TOSS ? undefined : '_blank'}>개인정보 처리방침</Link>에 동의해요
        </span>
      </label>

      {error && <p className="guest-start-error">{error}</p>}
    </form>
  )
}

export default GuestStart

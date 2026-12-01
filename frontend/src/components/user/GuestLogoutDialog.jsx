// ============================================
// 🚪 웹 비회원 로그아웃 확인 (145)
// - 비회원은 기기 열쇠로만 알아봐서, 로그아웃하면 다시 들어올 방법이 없음
//   → 서버가 계정을 바로 정리(닉네임도 풀림). 그 전에 꼭 확인 + "기록 지키기"(카카오 · 네이버) 길을 같이 보여 줌
// - lib/me.js logout() 이 'sklabs:guest-logout' 신호를 보내면 열림
// ============================================
import { useEffect, useState } from 'react'
import { logout } from '../../lib/me'
import './GuestLogoutDialog.css'

function GuestLogoutDialog() {

  const [open, setOpen] = useState(false)
  const [busy, setBusy] = useState(false)

  useEffect(() => {
    const show = () => setOpen(true)
    window.addEventListener('sklabs:guest-logout', show)
    return () => window.removeEventListener('sklabs:guest-logout', show)
  }, [])

  useEffect(() => {
    if (!open) return undefined
    const onKey = (e) => { if (e.key === 'Escape') setOpen(false) }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [open])

  if (!open) return null

  const keep = (provider) => { window.location.href = `/api/oauth/${provider}/login` }
  const out = () => { setBusy(true); logout({ confirmed: true }) }

  return (
    <div className="glo-back" onClick={() => setOpen(false)}>
      <div className="glo" role="dialog" aria-modal="true" aria-labelledby="glo-title" onClick={(e) => e.stopPropagation()}>
        <h2 id="glo-title">로그아웃하면 기록이 지워져요</h2>
        <p className="glo-text">
          비회원은 이 기기로만 알아봐서, 로그아웃하면 다시 들어올 방법이 없어요.
          그래서 로그아웃하면 예측 · 모의투자 기록과 닉네임이 바로 지워져요.
        </p>
        <p className="glo-text">기록을 남기려면 먼저 카카오나 네이버를 연결해 주세요. 기록은 그대로 이어져요.</p>

        <div className="glo-keep">
          <button type="button" className="login-social-btn login-kakao-btn" onClick={() => keep('kakao')} disabled={busy}>
            <svg className="login-kakao-logo" viewBox="0 0 24 24" aria-hidden="true">
              <path d="M12 3C6.48 3 2 6.48 2 10.8c0 2.78 1.86 5.22 4.66 6.6l-.95 3.48c-.08.3.26.54.52.37l4.15-2.74c.53.06 1.07.09 1.62.09 5.52 0 10-3.48 10-7.8S17.52 3 12 3z" />
            </svg>
            카카오로 기록 지키기
          </button>
          <button type="button" className="login-social-btn login-naver-btn" onClick={() => keep('naver')} disabled={busy}>
            <span className="login-naver-logo">N</span>
            네이버로 기록 지키기
          </button>
        </div>

        <button type="button" className="glo-out" onClick={out} disabled={busy}>
          {busy ? '정리하는 중…' : '기록 지우고 로그아웃'}
        </button>
        <button type="button" className="glo-cancel" onClick={() => setOpen(false)} disabled={busy}>취소</button>
      </div>
    </div>
  )
}

export default GuestLogoutDialog

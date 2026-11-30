// ============================================
// 내 메뉴 (상단바 오른쪽 내 이름 동그라미) — 어느 화면에서든 한 번에
// - 내 정보 · 관리자 페이지(관리자만) · 앱 설치 · 어두운 화면 · 로그아웃
// - 넓은 화면: 이름 아래로 펼쳐지는 작은 창 / 휴대폰: 아래에서 올라오는 창 (모양은 AccountMenu.css가 화면 폭으로 정함)
// - 닫기: 바깥 누르기 · Esc · 항목 누르기
// - 로그아웃: lib/me.js logout() (POST /api/user/logout → 홈으로)
// ============================================
import { useEffect, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import { useTheme } from '../../theme/useTheme'
import { logout } from '../../lib/me'
import { initialOf } from '../../lib/format'
import { isStandalone } from '../../pwa'
import Icon from '../ui/Icon'
import './AccountMenu.css'

function AccountMenu({ user, admin, couple }) {

  const [open, setOpen] = useState(false)
  const [busy, setBusy] = useState(false)
  const { theme, toggleTheme } = useTheme()
  const box = useRef(null)
  const button = useRef(null)

  const initial = initialOf(user.nickname)
  const close = () => setOpen(false)

  // 바깥을 누르거나 Esc를 누르면 닫기
  useEffect(() => {
    if (!open) return undefined
    const onDown = (e) => { if (box.current && !box.current.contains(e.target)) setOpen(false) }
    const onKey = (e) => {
      if (e.key !== 'Escape') return
      setOpen(false)
      button.current?.focus()
    }
    document.addEventListener('mousedown', onDown)
    document.addEventListener('keydown', onKey)
    return () => {
      document.removeEventListener('mousedown', onDown)
      document.removeEventListener('keydown', onKey)
    }
  }, [open])

  const onLogout = () => {
    setBusy(true)
    logout()
  }

  return (
    <div className="am" ref={box}>
      <button
        ref={button}
        type="button"
        className="am-btn"
        onClick={() => setOpen((v) => !v)}
        aria-haspopup="menu"
        aria-expanded={open}
        aria-label={`내 메뉴 열기 (${user.nickname})`}
      >
        <span className="ui-avatar ui-avatar-me" aria-hidden="true">{initial}</span>
        <span className="am-name">{user.nickname}</span>
        <Icon name="down" size={16} strokeWidth={2.2} className="am-caret" />
      </button>

      {open && (
        <>
          <div className="am-dim" onClick={close} aria-hidden="true" />
          <div className="am-panel" role="menu" aria-label="내 메뉴">
            <i className="am-grab" aria-hidden="true" />
            <div className="am-head">
              <span className="ui-avatar ui-avatar-me ui-avatar-lg" aria-hidden="true">{initial}</span>
              <div className="am-who">
                <b>{user.nickname}</b>
                {user.email && <span>{user.email}</span>}
              </div>
              {admin && <span className="ui-tag">관리자</span>}
            </div>

            <Link to="/mypage" role="menuitem" className="am-item" onClick={close}>
              <Icon name="user" size={22} />
              <span>내 정보</span>
              <Icon name="chevron" size={18} className="am-chev" />
            </Link>
            {couple && (
              <Link to="/couple" role="menuitem" className="am-item" onClick={close}>
                <Icon name="heart" size={22} />
                <span>커플</span>
                <Icon name="chevron" size={18} className="am-chev" />
              </Link>
            )}
            {admin && (
              <Link to="/brain" role="menuitem" className="am-item" onClick={close}>
                <Icon name="list" size={22} />
                <span>세컨드 브레인</span>
                <Icon name="chevron" size={18} className="am-chev" />
              </Link>
            )}
            {admin && (
              <Link to="/admin" role="menuitem" className="am-item" onClick={close}>
                <Icon name="shield" size={22} />
                <span>관리자 페이지</span>
                <Icon name="chevron" size={18} className="am-chev" />
              </Link>
            )}
            {/* 이미 앱으로 열었으면 숨김 */}
            {!isStandalone() && (
              <Link to="/app" role="menuitem" className="am-item" onClick={close}>
                <Icon name="download" size={22} />
                <span>앱 설치</span>
                <Icon name="chevron" size={18} className="am-chev" />
              </Link>
            )}
            <button type="button" role="menuitemcheckbox" aria-checked={theme === 'dark'} className="am-item" onClick={toggleTheme}>
              <Icon name="moon" size={22} />
              <span>어두운 화면</span>
              <i className={`am-switch ${theme === 'dark' ? 'on' : ''}`} aria-hidden="true" />
            </button>
            <button type="button" role="menuitem" className="am-item am-out" onClick={onLogout} disabled={busy}>
              <Icon name="logout" size={22} />
              <span>{busy ? '로그아웃하고 있어요' : '로그아웃'}</span>
            </button>
          </div>
        </>
      )}
    </div>
  )
}

export default AccountMenu

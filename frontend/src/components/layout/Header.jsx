// ============================================
// 상단바 (모든 화면 맨 위)
// - 휴대폰: 로고 + 알림 · 로그인 (메뉴는 하단 탭 BottomNav)
// - 넓은 화면: 로고 + 메뉴 + 테마 · 알림 · 로그인/내 정보
// - 관리자면 "관리자" 링크 추가
// - 마이페이지에서 닉네임을 바꾸거나 탈퇴하면 "sklabs:user-updated" 이벤트 → 로그인 정보를 다시 불러옴
// ============================================
import { useEffect, useState } from 'react'
import { Link, NavLink, useLocation } from 'react-router-dom'
import { useTheme } from '../../theme/useTheme'
import NotificationBell from './NotificationBell'
import Icon from '../ui/Icon'
import { TOP_MENU } from './nav'
import './Header.css'

function Header() {

  const { theme, toggleTheme } = useTheme()
  const location = useLocation()

  const [user, setUser] = useState(null)
  const [isAdmin, setIsAdmin] = useState(false)
  const [refreshKey, setRefreshKey] = useState(0)

  useEffect(() => {
    const onUserUpdated = () => setRefreshKey((k) => k + 1)
    window.addEventListener('sklabs:user-updated', onUserUpdated)
    return () => window.removeEventListener('sklabs:user-updated', onUserUpdated)
  }, [])

  // 로그인 상태 + 관리자 여부 (화면이 바뀔 때마다)
  useEffect(() => {
    let ignore = false
    fetch('/api/user/me')
      .then((res) => res.json())
      .then((data) => {
        if (ignore) return
        setUser(data.loggedIn ? data.user : null)
        if (!data.loggedIn) {
          setIsAdmin(false)
          return
        }
        return fetch('/api/admin/check')
          .then((res) => res.json())
          .then((check) => { if (!ignore) setIsAdmin(Boolean(check.admin)) })
      })
      .catch(() => {
        if (ignore) return
        setUser(null)
        setIsAdmin(false)
      })
    return () => { ignore = true }
  }, [location.pathname, refreshKey])

  const wide = location.pathname.startsWith('/stock') || location.pathname.startsWith('/admin')

  return (
    <header className="hd">
      <div className={`hd-inner ${wide ? 'hd-inner-wide' : ''}`}>

        <div className="hd-left">
          <Link to="/" className="hd-logo">SKLabs</Link>
          <nav className="hd-menu" aria-label="주요 메뉴">
            {TOP_MENU.map((m) => (
              <NavLink key={m.to} to={m.to} end={m.end} className={({ isActive }) => `hd-link ${isActive ? 'hd-link-on' : ''}`}>
                {m.label}
              </NavLink>
            ))}
            {isAdmin && (
              <NavLink to="/admin" className={({ isActive }) => `hd-link ${isActive ? 'hd-link-on' : ''}`}>관리자</NavLink>
            )}
          </nav>
        </div>

        <div className="hd-actions">
          <button
            type="button"
            className="hd-icon-btn"
            onClick={toggleTheme}
            aria-label={theme === 'dark' ? '라이트 모드로 전환' : '다크 모드로 전환'}
          >
            <Icon name={theme === 'dark' ? 'sun' : 'moon'} size={22} />
          </button>

          {user ? (
            <>
              <NotificationBell />
              <Link to="/mypage" className="hd-me">{user.nickname}</Link>
            </>
          ) : (
            <Link to="/login" className="hd-login">로그인</Link>
          )}
        </div>

      </div>
    </header>
  )
}

export default Header

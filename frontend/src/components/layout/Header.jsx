// ============================================
// 상단바 (모든 화면 맨 위)
// - 휴대폰: 로고 + 알림 · 로그인 (메뉴는 하단 탭 BottomNav)
// - 넓은 화면: 로고 + 메뉴 + 테마 · 알림 · 로그인/내 정보
// - 관리자면 "관리자" 링크 추가
// - 로그인 정보는 lib/me.js에서 (App이 화면이 바뀔 때 · "sklabs:user-updated" 이벤트 때 다시 확인)
// ============================================
import { Link, NavLink, useLocation } from 'react-router-dom'
import { useTheme } from '../../theme/useTheme'
import { useMe } from '../../lib/me'
import NotificationBell from './NotificationBell'
import Icon from '../ui/Icon'
import { TOP_MENU } from './nav'
import './Header.css'

function Header() {

  const { theme, toggleTheme } = useTheme()
  const location = useLocation()

  // 로그인 상태 · 관리자 여부 (App이 화면마다 한 번 확인해서 lib/me.js에 담아 둠)
  const { user, admin: isAdmin } = useMe()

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

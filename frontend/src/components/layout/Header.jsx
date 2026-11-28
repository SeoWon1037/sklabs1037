// ============================================
// 상단바 (모든 화면 맨 위)
// - 휴대폰: 로고 + 알림 · 내 메뉴 (화면 이동은 하단 탭 BottomNav)
// - 넓은 화면: 로고 + 메뉴 + 알림 · 내 메뉴
// - 로그인 전: 밝은/어두운 화면 버튼 + 로그인
// - 내 메뉴(AccountMenu): 내 정보 · 관리자 페이지 · 어두운 화면 · 로그아웃
// - 로그인 정보는 lib/me.js에서 (App이 화면이 바뀔 때 · "sklabs:user-updated" 이벤트 때 다시 확인)
// ============================================
import { Link, NavLink, useLocation } from 'react-router-dom'
import { useTheme } from '../../theme/useTheme'
import { useMe } from '../../lib/me'
import NotificationBell from './NotificationBell'
import AccountMenu from './AccountMenu'
import Logo from '../ui/Logo'
import Icon from '../ui/Icon'
import { TOP_MENU } from './nav'
import './Header.css'

function Header() {

  const { theme, toggleTheme } = useTheme()
  const location = useLocation()

  // 로그인 상태 · 관리자 여부 (App이 화면마다 한 번 확인해서 lib/me.js에 담아 둠)
  const { ready, user, admin, couple } = useMe()

  // 종목 화면은 넓게 쓰므로 상단바도 같은 폭으로
  const wide = location.pathname.startsWith('/stock')

  return (
    <header className="hd">
      <div className={`hd-inner ${wide ? 'hd-inner-stock' : ''}`}>

        <Link to="/" className="hd-logo" aria-label="SKLabs 홈">
          <Logo />
        </Link>

        <nav className="hd-menu" aria-label="주요 메뉴">
          {TOP_MENU.map((m) => (
            <NavLink key={m.to} to={m.to} end={m.end} className={({ isActive }) => `hd-link ${isActive ? 'hd-link-on' : ''}`}>
              {m.label}
            </NavLink>
          ))}
          {admin && (
            <NavLink to="/admin" className={({ isActive }) => `hd-link ${isActive ? 'hd-link-on' : ''}`}>관리자</NavLink>
          )}
        </nav>

        <div className="hd-actions">
          {/* 로그인 여부를 아직 모를 때는 비워 둠 (로그인 버튼이 잠깐 보였다 사라지지 않게) */}
          {ready && user && (
            <>
              <NotificationBell />
              <AccountMenu user={user} admin={admin} couple={couple} />
            </>
          )}
          {ready && !user && (
            <>
              <button
                type="button"
                className="hd-icon-btn"
                onClick={toggleTheme}
                aria-label={theme === 'dark' ? '밝은 화면으로 바꾸기' : '어두운 화면으로 바꾸기'}
              >
                <Icon name={theme === 'dark' ? 'sun' : 'moon'} size={22} />
              </button>
              <Link to="/login" className="hd-login">로그인</Link>
            </>
          )}
        </div>

      </div>
    </header>
  )
}

export default Header

// ============================================
// 하단 탭 (휴대폰 · 앱에서만 보임, 넓은 화면은 상단바 메뉴)
// - 홈 · 예측 · 모의투자 · 종목 · 내 정보
// - 아이폰 홈 막대 자리만큼 아래를 띄움 (safe-area)
// ============================================
import { Link, useLocation } from 'react-router-dom'
import { useEffect } from 'react'
import Icon from '../ui/Icon'
import { TABS, isBare } from './nav'
import './BottomNav.css'

function BottomNav() {

  const { pathname } = useLocation()
  const hidden = isBare(pathname) || pathname.startsWith('/admin')

  // 본문이 탭에 가리지 않게 body 아래 여백 (CSS: body.has-tabbar)
  useEffect(() => {
    document.body.classList.toggle('has-tabbar', !hidden)
    return () => document.body.classList.remove('has-tabbar')
  }, [hidden])

  if (hidden) return null

  return (
    <nav className="bn" aria-label="하단 메뉴">
      {TABS.map((t) => {
        const on = t.match(pathname)
        return (
          <Link key={t.to} to={t.to} className={`bn-tab ${on ? 'bn-on' : ''}`} aria-current={on ? 'page' : undefined}>
            <Icon name={t.icon} size={24} strokeWidth={on ? 2.2 : 1.8} />
            <span>{t.label}</span>
          </Link>
        )
      })}
    </nav>
  )
}

export default BottomNav

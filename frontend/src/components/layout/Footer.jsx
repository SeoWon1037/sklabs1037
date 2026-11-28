// ============================================
// 하단 정보 (푸터)
// - 이용약관 · 개인정보처리방침(굵게 — 법에서 눈에 띄게 하라고 정함) · 문의 · 서비스 상태 · 앱 설치 · 만든 사람
// - 시세 출처 + 투자 유의 문구
// - 소셜 로그인 팝업 · 약관 동의 화면에서는 숨김
// ============================================
import { IS_TOSS } from '../../toss/env'
import { Link, useLocation } from 'react-router-dom'
import { isBare } from './nav'
import { OPERATOR } from '../../site'
import './Footer.css'

function Footer() {

  const location = useLocation()
  if (isBare(location.pathname)) return null

  return (
    <footer className="ft">
      <div className="ft-inner">
        <nav className="ft-links" aria-label="약관 · 도움말">
          <Link to="/terms">이용약관</Link>
          <Link to="/privacy" className="ft-strong">개인정보처리방침</Link>
          <Link to={`/support?from=${encodeURIComponent(location.pathname)}`}>문의하기</Link>
          <Link to="/status">서비스 상태</Link>
          {!IS_TOSS && <Link to="/app">앱 설치</Link>}
          <Link to="/about">만든 사람</Link>
        </nav>
        <p className="ft-text">
          시세 정보: 토스증권 · 모의투자는 가상의 돈으로 하는 연습이며 실제 거래가 아니에요.
          화면의 정보는 참고용이고 투자 권유가 아니에요.
        </p>
        <p className="ft-text">© {new Date().getFullYear()} {OPERATOR.service} · 운영 {OPERATOR.name}</p>
      </div>
    </footer>
  )
}

export default Footer

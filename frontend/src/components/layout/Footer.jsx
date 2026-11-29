// ============================================
// 하단 정보 (푸터)
// - 컴퓨터: 문의 · 서비스 상태 · 후원 · 만든 사람 · 앱 설치 | 이용약관 · 개인정보처리방침 한 줄 (126)
// - 휴대폰 · 토스 앱: 도움말 한 줄 + 약관 한 줄 (개인정보처리방침은 굵게 — 법에서 눈에 띄게 하라고 정함)
// - 시세 출처 + 투자 유의 한 줄, 저작권 한 줄 (125: 휴대폰에서 줄이 들쭉날쭉하지 않게 정리)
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
        <div className="ft-row">
        <nav className="ft-links" aria-label="도움말">
          <Link to={`/support?from=${encodeURIComponent(location.pathname)}`}>문의하기</Link>
          <Link to="/status">서비스 상태</Link>
          <Link to="/sponsors">후원</Link>
          <Link to="/about">만든 사람</Link>
          {!IS_TOSS && <Link to="/app">앱 설치</Link>}
        </nav>
        <nav className="ft-legal" aria-label="약관">
          <Link to="/terms">이용약관</Link>
          <Link to="/privacy" className="ft-strong">개인정보처리방침</Link>
        </nav>
        </div>
        <p className="ft-text">시세 토스증권 · 가상의 돈으로 하는 연습이며 투자 권유가 아니에요.</p>
        <p className="ft-copy">© {new Date().getFullYear()} {OPERATOR.service} · 운영 {OPERATOR.name}</p>
      </div>
    </footer>
  )
}

export default Footer

// ============================================
// 로고 (봉 두 개 + SKLabs)
// - 빨간 봉(오름) · 파란 봉(내림): 이 서비스가 하는 일(오를까 내릴까)을 그대로 그린 표시
// - 글자는 숫자 글꼴(Archivo)을 조금 넓게
// ============================================
import './Logo.css'

function Logo({ size = 26 }) {
  return (
    <span className="logo">
      <svg className="logo-mark" width={size} height={size} viewBox="0 0 28 28" aria-hidden="true">
        <rect x="5" y="8" width="7" height="13" rx="2" fill="var(--up)" />
        <rect x="7.75" y="3" width="1.5" height="22" rx=".75" fill="var(--up)" />
        <rect x="16" y="6" width="7" height="11" rx="2" fill="var(--down)" />
        <rect x="18.75" y="2" width="1.5" height="20" rx=".75" fill="var(--down)" />
      </svg>
      <span className="logo-word">SKLabs</span>
    </span>
  )
}

export default Logo

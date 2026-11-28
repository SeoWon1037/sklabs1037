// ============================================
// 로고 (접힌 종이 + 오르는 선 + SKLabs)
// - 뉴스(종이)와 주식(선 그래프)을 합친 표시. 종이는 글자색을 따라가서 어두운 화면에서는 흰색
// - 글자는 숫자 글꼴(Archivo)을 조금 넓게
// ============================================
import './Logo.css'

function Logo({ size = 26 }) {
  return (
    <span className="logo">
      <svg className="logo-mark" width={size} height={size} viewBox="0 0 28 28" aria-hidden="true">
        <path d="M7.5 3.5h9l5 5V22a2.5 2.5 0 0 1-2.5 2.5H7.5A2.5 2.5 0 0 1 5 22V6a2.5 2.5 0 0 1 2.5-2.5z" fill="var(--text)" />
        <path d="M16.5 3.5v5h5z" fill="var(--text-muted)" />
        <polyline points="8.5,19 12,15.5 14.2,17.4 18.6,12.6" fill="none" stroke="var(--up)" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" />
      </svg>
      <span className="logo-word">SKLabs</span>
    </span>
  )
}

export default Logo

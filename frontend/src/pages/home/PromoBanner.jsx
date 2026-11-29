// ============================================
// 🎬 홈 맨 위 홍보 띠 (131)
// - 지금은 SKLabs 홍보: 문구 4개가 차례로 바뀌고, 오른쪽에서 주가 선이 그려지는 "움직이는 배너"
//   (동영상 파일 없이 CSS 애니메이션 — 가볍고 글자가 선명, 화면 폭에 맞게 늘어남)
// - 나중에 가게 홍보로 바꿀 때: PROMO.video 에 mp4 주소(예: '/promo/shop.mp4')를 넣으면 그 영상이 대신 나옴
//   PROMO.link 는 누르면 갈 곳 (가게 홈페이지면 https:// 로 시작하는 주소)
// - "움직임 줄이기"를 켠 사람에게는 첫 문구만 멈춰서 보여 줌
// ============================================
import { Link } from 'react-router-dom'
import './PromoBanner.css'

const PROMO = {
  link: '/sponsors',
  label: 'SKLabs 소개 보기',
  video: null,   // 예: '/promo/shop.mp4'
  lines: [
    ['오를까 내릴까', '매일 5종목, 하루 한 번 감 잡기'],
    ['가상의 3,000만 원', '실제 시세로 모의투자 · 매주 순위'],
    ['그때 샀더라면', '1년 전 그 주식, 지금은 얼마일까'],
    ['한국 · 미국 · 환율', '오늘의 시세를 한눈에'],
  ],
}

function Logo() {
  return (
    <svg className="pb-logo" viewBox="0 0 64 64" aria-hidden="true">
      <rect width="64" height="64" rx="14" fill="#fff" />
      <path d="M17.6 10.4h19.7l14 14v30.2a4 4 0 0 1-4 4H17.6a4 4 0 0 1-4-4V14.4a4 4 0 0 1 4-4z" fill="#16181c" />
      <path d="M37.3 10.4v14h14z" fill="#3b414b" />
      <polyline points="20,47 28,39 33,43 45,31" fill="none" stroke="#ff5567" strokeWidth="3.6" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  )
}

function Body() {
  const external = /^https?:\/\//.test(PROMO.link)

  const inner = (
    <>
      {PROMO.video ? (
        <video className="pb-video" src={PROMO.video} autoPlay muted loop playsInline preload="metadata" aria-hidden="true" />
      ) : (
        <>
          {/* 오른쪽 배경: 그려지는 주가 선 + 봉 */}
          <svg className="pb-chart" viewBox="0 0 600 140" preserveAspectRatio="none" aria-hidden="true">
            <defs>
              <linearGradient id="pbFill" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0" stopColor="#ff5567" stopOpacity="0.28" />
                <stop offset="1" stopColor="#ff5567" stopOpacity="0" />
              </linearGradient>
            </defs>
            <path className="pb-area" d="M0 118 L60 104 L110 112 L170 86 L220 94 L280 66 L330 78 L390 50 L440 58 L500 30 L550 38 L600 14 L600 140 L0 140 Z" fill="url(#pbFill)" />
            <path className="pb-line" pathLength="1" d="M0 118 L60 104 L110 112 L170 86 L220 94 L280 66 L330 78 L390 50 L440 58 L500 30 L550 38 L600 14" />
            <g className="pb-candles">
              <rect x="96" y="96" width="10" height="22" rx="2" />
              <rect x="206" y="78" width="10" height="26" rx="2" className="dn" />
              <rect x="318" y="62" width="10" height="24" rx="2" />
              <rect x="428" y="44" width="10" height="22" rx="2" className="dn" />
              <rect x="538" y="24" width="10" height="24" rx="2" />
            </g>
          </svg>
          <span className="pb-glow" aria-hidden="true" />
        </>
      )}

      <span className="pb-brand">
        <Logo />
        <span className="pb-name">SKLabs<small>주식 감 잡기</small></span>
      </span>

      {!PROMO.video && (
        <span className="pb-msgs" aria-hidden="true">
          <span className="pb-track">
            {[...PROMO.lines, PROMO.lines[0]].map(([title, sub], i) => (
              <span className="pb-msg" key={i}><b>{title}</b><span>{sub}</span></span>
            ))}
          </span>
        </span>
      )}

      <span className="pb-cta">{PROMO.label}<svg viewBox="0 0 24 24" aria-hidden="true"><path d="m9 6 6 6-6 6" /></svg></span>

      {!PROMO.video && (
        <span className="pb-dots" aria-hidden="true">{PROMO.lines.map((_, i) => <i key={i} style={{ '--i': i }} />)}</span>
      )}
    </>
  )

  const aria = `SKLabs 주식 감 잡기 — ${PROMO.lines.map((l) => l[0]).join(', ')}`

  return external
    ? <a href={PROMO.link} target="_blank" rel="noopener noreferrer" className="pb" aria-label={aria}>{inner}</a>
    : <Link to={PROMO.link} className="pb" aria-label={aria}>{inner}</Link>
}

function PromoBanner({ className = '' }) {
  return <div className={`pb-wrap ${className}`}><Body /></div>
}

export default PromoBanner

// ============================================
// 🎬 홈 맨 위 홍보 띠 (131 · 136)
// - 한 칸에서 여러 장이 7초마다 옆으로 밀려 넘어감 (아래 점으로 고르기, 휴대폰은 손가락으로 밀기, 마우스를 올리면 멈춤)
//   1) ✈️ 추천 블로그: 친구의 여행 후기 블로그 — 종이 탑승권 · 우표 느낌 (실명 · 얼굴 사진 없음)
//   2) SKLabs: 문구 4개가 바뀌고 주가 선이 그려지는 움직이는 배너
// - 새 홍보를 넣을 때: SLIDES 에 한 줄 추가 (link 가 https:// 로 시작하면 새 창으로 열림)
// - 여행 블로그에 사진을 넣고 싶으면 TRAVEL.photo 에 그림 주소 (얼굴이 나오지 않는 여행지 사진만)
// - "움직임 줄이기"를 켠 사람에게는 넘기지 않고 첫 장만 (점으로는 넘길 수 있음)
// ============================================
import { useEffect, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import './PromoBanner.css'

const TRAVEL = {
  // 모바일 블로그 · 글 목록 탭(tab=1). 스레드에서 복사한 주소의 fbclid · utm_* (클릭 한 번용 추적 값)는 뺌
  link: 'https://m.blog.naver.com/kanglim2?tab=1',
  photo: null,   // 예: '/promo/travel-1.jpg' (얼굴 없는 여행지 사진)
}

const SK_LINES = [
  ['오를까 내릴까', '매일 5종목, 하루 한 번 감 잡기'],
  ['가상의 3,000만 원', '실제 시세로 모의투자 · 매주 순위'],
  ['그때 샀더라면', '1년 전 그 주식, 지금은 얼마일까'],
  ['한국 · 미국 · 환율', '오늘의 시세를 한눈에'],
]

const reducedMotion = () => typeof window !== 'undefined' && window.matchMedia?.('(prefers-reduced-motion: reduce)').matches

// ===== ✈️ 여행 블로그 (종이 탑승권) =====
function TravelSlide() {
  return (
    <a href={TRAVEL.link} target="_blank" rel="noopener noreferrer" className="pb pb-travel" aria-label="추천 블로그: 직접 다녀온 여행 후기 블로그 (새 창)">
      {TRAVEL.photo && <span className="pt-photo" style={{ backgroundImage: `url(${TRAVEL.photo})` }} aria-hidden="true" />}

      {/* 왼쪽: 우표 */}
      <span className="pt-stamp" aria-hidden="true">
        <svg viewBox="0 0 64 64">
          <path d="M14 40c6-2 10-9 18-9s12 6 18 4" />
          <path d="M20 22l9 4 9-9 2 2-7 9 7 4-1 2-8-2-4 6-2-1 2-6-8-4z" className="pt-plane" />
        </svg>
        <small>AIR MAIL</small>
      </span>

      {/* 가운데: 문구 */}
      <span className="pt-copy">
        <small className="pt-tag">추천 블로그 · 여행 후기</small>
        <b>가 본 곳만 적는 여행 기록</b>
        <span>숙소 · 맛집 · 동선까지, 직접 다녀와서 솔직하게 남긴 후기</span>
      </span>

      {/* 오른쪽: 탑승권 꼬리표 */}
      <span className="pt-ticket" aria-hidden="true">
        <span className="pt-route">
          <span><small>FROM</small><b>HOME</b></span>
          <svg viewBox="0 0 40 12"><path d="M0 6h30" /><path d="M30 1l8 5-8 5" /></svg>
          <span><small>TO</small><b>ANYWHERE</b></span>
        </span>
        <span className="pt-meta"><span>GATE <b>BLOG</b></span><span>SEAT <b>여행</b></span><span>CLASS <b>후기</b></span></span>
        <i className="pt-barcode" />
      </span>

      <span className="pt-cta">블로그 구경하기<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M7 17 17 7M9 7h8v8" /></svg></span>

      {/* 소인 (우체국 도장 물결) */}
      <svg className="pt-postmark" viewBox="0 0 120 60" aria-hidden="true">
        <circle cx="30" cy="30" r="22" />
        <circle cx="30" cy="30" r="16" />
        <path d="M58 18q8-4 16 0t16 0t16 0M58 30q8-4 16 0t16 0t16 0M58 42q8-4 16 0t16 0t16 0" />
      </svg>
    </a>
  )
}

// ===== SKLabs (움직이는 배너) =====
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

function SklabsSlide() {
  return (
    <Link to="/sponsors" className="pb pb-sk" aria-label={`SKLabs 주식 감 잡기 — ${SK_LINES.map((l) => l[0]).join(', ')}`}>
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

      <span className="pb-brand">
        <Logo />
        <span className="pb-name">SKLabs<small>주식 감 잡기</small></span>
      </span>

      <span className="pb-msgs" aria-hidden="true">
        <span className="pb-track">
          {[...SK_LINES, SK_LINES[0]].map(([title, sub], i) => (
            <span className="pb-msg" key={i}><b>{title}</b><span>{sub}</span></span>
          ))}
        </span>
      </span>

      <span className="pb-cta">SKLabs 소개 보기<svg viewBox="0 0 24 24" aria-hidden="true"><path d="m9 6 6 6-6 6" /></svg></span>
    </Link>
  )
}

const SLIDES = [
  { key: 'travel', label: '추천 여행 블로그', Slide: TravelSlide },
  { key: 'sklabs', label: 'SKLabs 소개', Slide: SklabsSlide },
]
const INTERVAL_MS = 7000

function PromoBanner({ className = '' }) {

  const [index, setIndex] = useState(0)
  const [paused, setPaused] = useState(false)
  const touch = useRef(null)
  const count = SLIDES.length

  useEffect(() => {
    if (paused || count < 2 || reducedMotion()) return undefined
    const t = setTimeout(() => setIndex((i) => (i + 1) % count), INTERVAL_MS)
    return () => clearTimeout(t)
  }, [index, paused, count])

  // 휴대폰: 옆으로 40px 넘게 밀면 다음 / 이전 장
  const onTouchStart = (e) => { touch.current = e.touches[0].clientX; setPaused(true) }
  const onTouchEnd = (e) => {
    const dx = e.changedTouches[0].clientX - (touch.current ?? e.changedTouches[0].clientX)
    if (Math.abs(dx) > 40) setIndex((i) => (i + (dx < 0 ? 1 : -1) + count) % count)
    touch.current = null
    setPaused(false)
  }

  return (
    <div
      className={`pb-wrap ${className}`}
      role="region"
      aria-roledescription="배너"
      aria-label="홍보"
      onMouseEnter={() => setPaused(true)}
      onMouseLeave={() => setPaused(false)}
      onFocus={() => setPaused(true)}
      onBlur={() => setPaused(false)}
      onTouchStart={onTouchStart}
      onTouchEnd={onTouchEnd}
    >
      <div className="pb-viewport">
        <div className="pb-rail" style={{ transform: `translateX(-${index * 100}%)` }}>
          {SLIDES.map(({ key, Slide }, i) => (
            <div className="pb-slide" key={key} aria-hidden={i !== index} inert={i !== index}>
              <Slide />
            </div>
          ))}
        </div>
      </div>

      {count > 1 && (
        <div className="pb-pager">
          {SLIDES.map((s, i) => (
            <button key={s.key} type="button" className={i === index ? 'on' : ''} aria-label={`${i + 1}번째 배너: ${s.label}`} aria-current={i === index} onClick={() => setIndex(i)}>
              {i === index && !paused && <i key={index} style={{ animationDuration: `${INTERVAL_MS}ms` }} />}
            </button>
          ))}
        </div>
      )}
    </div>
  )
}

export default PromoBanner

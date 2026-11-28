// ============================================
// 앱 메뉴 (상단바 · 하단 탭이 같이 씀)
// - 주식 감 잡기: 홈 · 예측 · 모의투자 · 종목 · 내 정보
// - "그때 샀더라면"은 홈 카드 · 상단바(넓은 화면)에서
// ============================================
export const TABS = [
  { to: '/', label: '홈', icon: 'home', match: (p) => p === '/' },
  { to: '/predict', label: '예측', icon: 'target', match: (p) => p.startsWith('/predict') },
  { to: '/mock', label: '모의투자', icon: 'chart', match: (p) => p.startsWith('/mock') },
  { to: '/stock', label: '종목', icon: 'list', match: (p) => p.startsWith('/stock') },
  { to: '/mypage', label: '내 정보', icon: 'user', match: (p) => ['/mypage', '/login', '/signup', '/find'].some((x) => p.startsWith(x)) },
]

// 넓은 화면 상단바 메뉴 (하단 탭 + 그때 샀더라면)
export const TOP_MENU = [
  { to: '/', label: '홈', end: true },
  { to: '/predict', label: '오를까 내릴까' },
  { to: '/mock', label: '모의투자' },
  { to: '/whatif', label: '그때 샀더라면' },
  { to: '/stock', label: '종목' },
]

// 하단 탭 · 푸터를 숨길 주소 (소셜 로그인 팝업, 약관 동의처럼 한 가지 일만 하는 화면)
export const BARE_PATHS = ['/oauth/result', '/signup/consent']
export const isBare = (pathname) => BARE_PATHS.some((p) => pathname.startsWith(p))

// ============================================
// App.jsx — 앱의 뼈대 (주식 감 잡기, 2026-11-28 정리)
// - 상단바(Header) + 주소에 맞는 화면 + 하단 정보(Footer) + 휴대폰 하단 탭(BottomNav)
// - 남긴 화면: 홈 · 오를까 내릴까 · 모의투자 · 그때 샀더라면 · 종목 · 회원 · 약관 · 문의 · 상태 · 앱 설치 · 관리자
// - 닫은 기능의 예전 주소는 홈으로 보냄 (북마크 · 공유 링크가 깨진 화면을 보이지 않게)
// ============================================
import { Routes, Route, Navigate, useLocation } from 'react-router-dom'
import { IS_TOSS } from './toss/env'
import './App.css'
import Header from './components/layout/Header'
import Footer from './components/layout/Footer'
import BottomNav from './components/layout/BottomNav'
import ErrorBoundary from './components/layout/ErrorBoundary'
import ConsentGate from './components/user/ConsentGate'
import GuestLogoutDialog from './components/user/GuestLogoutDialog'
import HomePage from './pages/home/HomePage'
import { Suspense, useEffect } from 'react'
import { trackPage } from './track'
import { lazyPage, preloadWhenIdle } from './lazyPage'
import { refreshMe } from './lib/me'

// 첫 화면(HomePage)만 처음에 같이 받고, 나머지 화면은 들어갈 때 받아옴 (lazyPage.js)
const PredictPage = lazyPage(() => import('./pages/predict/PredictPage'))
const MockTradePage = lazyPage(() => import('./pages/mock/MockTradePage'))
const WhatIfPage = lazyPage(() => import('./pages/whatif/WhatIfPage'))
const CouplePage = lazyPage(() => import('./pages/couple/CouplePage'))
const LedgerPage = lazyPage(() => import('./pages/couple/LedgerPage'))
const BrainPage = lazyPage(() => import('./pages/brain/BrainPage'))
const StockPage = lazyPage(() => import('./pages/stock/StockPage'))
const SharePage = lazyPage(() => import('./pages/share/SharePage'))
const UserSignUpPage = lazyPage(() => import('./pages/user/UserSignUpPage'))
const OAuthConsentPage = lazyPage(() => import('./pages/user/OAuthConsentPage'))
const UserLoginPage = lazyPage(() => import('./pages/user/UserLoginPage'))
const UserOAuthResultPage = lazyPage(() => import('./pages/user/UserOAuthResultPage'))
const UserFindPage = lazyPage(() => import('./pages/user/UserFindPage'))
const UserMyPage = lazyPage(() => import('./pages/user/UserMyPage'))
const LegalPage = lazyPage(() => import('./pages/legal/LegalPage'))
const SupportPage = lazyPage(() => import('./pages/support/SupportPage'))
const StatusPage = lazyPage(() => import('./pages/status/StatusPage'))
const AboutPage = lazyPage(() => import('./pages/about/AboutPage'))
const AppInstallPage = lazyPage(() => import('./pages/app/AppInstallPage'))
const TossLoginPage = lazyPage(() => import('./pages/toss/TossLoginPage'))
const AdminOpsPage = lazyPage(() => import('./pages/admin/AdminOpsPage'))
const AdminStatsPage = lazyPage(() => import('./pages/admin/AdminStatsPage'))
const AdminMembersPage = lazyPage(() => import('./pages/admin/AdminMembersPage'))
const AdminSponsorsPage = lazyPage(() => import('./pages/admin/AdminSponsorsPage'))
const SponsorsPage = lazyPage(() => import('./pages/sponsors/SponsorsPage'))
const AdminServerPage = lazyPage(() => import('./pages/admin/AdminServerPage'))
const AdminApiPage = lazyPage(() => import('./pages/admin/AdminApiPage'))
const AdminAiCostPage = lazyPage(() => import('./pages/admin/AdminAiCostPage'))
const AdminInquiriesPage = lazyPage(() => import('./pages/admin/AdminInquiriesPage'))
const AdminAutofixPage = lazyPage(() => import('./pages/admin/AdminAutofixPage'))
const AdminErrorsPage = lazyPage(() => import('./pages/admin/AdminErrorsPage'))
const AdminSelfCheckPage = lazyPage(() => import('./pages/admin/AdminSelfCheckPage'))
const AdminResetsPage = lazyPage(() => import('./pages/admin/AdminResetsPage'))
const AdminQaPage = lazyPage(() => import('./pages/admin/AdminQaPage'))

// 닫은 기능의 예전 주소 → 홈
const RETIRED = ['/invest', '/market/*', '/messages', '/ai', '/beauty', '/plans', '/pc', '/ideas', '/persona', '/quiz', '/duel/*', '/league', '/calendar', '/activity', '/lotto', '/tree', '/translate']

// 앱인토스 빌드(IS_TOSS)에서만 다른 점
// - 우리 상단바는 숨김 (토스 상단바를 씀) · 자체 로그인 화면은 토스 로그인 한 화면으로 · 앱 설치 · 관리자 화면은 홈으로
const login = (page) => (IS_TOSS ? <TossLoginPage /> : page)
const webOnly = (page) => (IS_TOSS ? <Navigate to="/" replace /> : page)

// 주소 → 탭 제목
const TITLES = {
  '/': 'SKLabs · 주식 감 잡기', '/predict': '오를까 내릴까 · SKLabs', '/mock': '모의투자 · SKLabs', '/whatif': '그때 샀더라면 · SKLabs',
  '/stock': '종목 · SKLabs', '/mypage': '내 정보 · SKLabs', '/login': '로그인 · SKLabs', '/signup': '회원가입 · SKLabs',
  '/terms': '이용약관 · SKLabs', '/privacy': '개인정보처리방침 · SKLabs', '/support': '문의하기 · SKLabs', '/status': '서비스 상태 · SKLabs',
  '/about': '만든 사람 · SKLabs', '/sponsors': '후원해 주신 분들 · SKLabs', '/app': '앱 설치 · SKLabs', '/couple': '커플 · SKLabs', '/couple/ledger': '우리 가계부 · SKLabs', '/brain': '세컨드 브레인 · SKLabs', '/admin': '관리자 · SKLabs',
}
const titleOf = (pathname) => {
  if (TITLES[pathname]) return TITLES[pathname]
  const key = Object.keys(TITLES).filter((k) => k !== '/' && pathname.startsWith(`${k}/`)).sort((a, b) => b.length - a.length)[0]
  return key ? TITLES[key] : 'SKLabs'
}

function App() {

  const location = useLocation()
  useEffect(() => { trackPage(location.pathname) }, [location.pathname])
  useEffect(() => { document.title = titleOf(location.pathname) }, [location.pathname])

  // 로그인 상태: 화면이 바뀔 때 한 번 확인해서 상단바 · 하단 탭 · 약관 동의 창이 같이 씀 (lib/me.js)
  useEffect(() => { refreshMe() }, [location.pathname])
  useEffect(() => {
    const onUserUpdated = () => { refreshMe() }
    window.addEventListener('sklabs:user-updated', onUserUpdated)
    return () => window.removeEventListener('sklabs:user-updated', onUserUpdated)
  }, [])

  // 하단 탭 화면은 한가할 때 미리 받아둠 (탭을 누르면 바로 뜨게)
  useEffect(() => {
    preloadWhenIdle([() => import('./pages/predict/PredictPage'), () => import('./pages/mock/MockTradePage'), () => import('./pages/stock/StockPage'), () => import('./pages/user/UserMyPage')])
  }, [])

  return (
    <>
      {!IS_TOSS && <Header />}

      <ErrorBoundary resetKey={location.pathname}>
      <Suspense fallback={<main className="page-loading" aria-busy="true">불러오는 중...</main>}>
      <Routes>
        <Route path="/" element={<HomePage />} />
        <Route path="/predict" element={<PredictPage />} />
        <Route path="/mock" element={<MockTradePage />} />
        <Route path="/whatif" element={<WhatIfPage />} />
        <Route path="/stock" element={<StockPage />} />
        <Route path="/s/:code" element={<SharePage />} />

        <Route path="/login" element={login(<UserLoginPage />)} />
        <Route path="/signup" element={login(<UserSignUpPage />)} />
        <Route path="/signup/consent" element={login(<OAuthConsentPage />)} />
        <Route path="/find" element={login(<UserFindPage />)} />
        <Route path="/mypage" element={<UserMyPage />} />
        <Route path="/oauth/result" element={login(<UserOAuthResultPage />)} />

        <Route path="/terms" element={<LegalPage kind="terms" />} />
        <Route path="/privacy" element={<LegalPage kind="privacy" />} />
        <Route path="/support" element={<SupportPage />} />
        <Route path="/status" element={<StatusPage />} />
        <Route path="/about" element={<AboutPage />} />
        <Route path="/sponsors" element={<SponsorsPage />} />
        <Route path="/app" element={webOnly(<AppInstallPage />)} />
        <Route path="/couple" element={webOnly(<CouplePage />)} />   {/* 관리자 + 지정한 회원 둘만 (서버가 막음) */}
        <Route path="/couple/ledger" element={webOnly(<LedgerPage />)} />   {/* 📒 커플 가계부 (같은 둘만) */}
        <Route path="/brain" element={webOnly(<BrainPage />)} />   {/* 🧠 세컨드 브레인 (140, 관리자 혼자만 — 서버가 막음) */}

        <Route path="/admin" element={webOnly(<AdminMembersPage />)} />
        <Route path="/admin/ops" element={webOnly(<AdminOpsPage />)} />
        <Route path="/admin/stats" element={webOnly(<AdminStatsPage />)} />
        <Route path="/admin/members" element={webOnly(<AdminMembersPage />)} />
        <Route path="/admin/sponsors" element={webOnly(<AdminSponsorsPage />)} />
        <Route path="/admin/server" element={webOnly(<AdminServerPage />)} />
        <Route path="/admin/api" element={webOnly(<AdminApiPage />)} />
        <Route path="/admin/ai-cost" element={webOnly(<AdminAiCostPage />)} />
        <Route path="/admin/inquiries" element={webOnly(<AdminInquiriesPage />)} />
        <Route path="/admin/autofix" element={webOnly(<AdminAutofixPage />)} />
        <Route path="/admin/errors" element={webOnly(<AdminErrorsPage />)} />
        <Route path="/admin/selfcheck" element={webOnly(<AdminSelfCheckPage />)} />
        <Route path="/admin/resets" element={webOnly(<AdminResetsPage />)} />
        <Route path="/admin/qa" element={webOnly(<AdminQaPage />)} />

        {RETIRED.map((p) => <Route key={p} path={p} element={<Navigate to="/" replace />} />)}
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
      </Suspense>
      </ErrorBoundary>

      <Footer />
      <BottomNav />
      {/* 📲 토스: 토스 식별키로 자동 연결 · 개인정보를 받지 않아 약관 다시 동의 창을 띄우지 않음 (체크리스트: 진입 직후 자동 바텀시트 금지) */}
      {!IS_TOSS && <ConsentGate />}
      {!IS_TOSS && <GuestLogoutDialog />}
    </>
  )
}

export default App

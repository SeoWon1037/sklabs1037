// ============================================
// 토스 로그인 (앱인토스 빌드에서 /login · /signup … 이 모두 여기로)
// - 앱인토스는 토스 로그인만 허용(자체 로그인 금지)이라 이메일 · 소셜 로그인 화면을 쓰지 않음
// - 지금(번들 119)은 자리만: 토스 로그인 연결은 다음 번들에서 (서버 쪽 mTLS 연결 필요)
// ============================================
import { Link } from 'react-router-dom'

function TossLoginPage() {

  return (
    <main className="ui-page">
      <h1 className="ui-page-title">로그인</h1>
      <section className="ui-card">
        <p className="ui-sub">토스 로그인으로 예측 기록과 모의투자를 저장할 수 있게 준비하고 있어요.</p>
        <p className="ui-muted">지금은 로그인 없이 시세 · 뉴스 · 그때 샀더라면을 볼 수 있어요.</p>
        <Link to="/" className="ui-btn ui-btn-block">홈으로</Link>
      </section>
    </main>
  )
}

export default TossLoginPage

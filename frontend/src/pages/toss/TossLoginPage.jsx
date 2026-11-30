// ============================================
// 로그인 (앱인토스 빌드에서 /login · /signup … 이 모두 여기로)
// - 앱인토스는 자체 회원가입 · 이메일 로그인을 쓰지 않음
// - 👋 142: 닉네임만 정하고 바로 시작 (비회원 · 이 기기 열쇠를 머리글로 보냄)
// - 토스 로그인은 사업자 등록이 있어야 쓸 수 있어 넣지 않음 (비회원으로만)
// ============================================
import { Link, useNavigate, useSearchParams } from 'react-router-dom'
import GuestStart from '../../components/user/GuestStart'
import { useMe } from '../../lib/me'

function TossLoginPage() {

  const navigate = useNavigate()
  const [searchParams] = useSearchParams()
  const { user } = useMe()

  return (
    <main className="ui-page">
      <h1 className="ui-page-title">시작하기</h1>
      <section className="ui-card">
        {user ? (
          <>
            <p className="ui-sub">{user.nickname}님으로 이용 중이에요.</p>
            <Link to="/" className="ui-btn ui-btn-block">홈으로</Link>
          </>
        ) : (
          <>
            <GuestStart onDone={() => navigate(searchParams.get('next') || '/', { replace: true })} />
            <p className="ui-muted" style={{ marginTop: 12 }}>시세 · 뉴스 · 그때 샀더라면은 시작하지 않아도 볼 수 있어요.</p>
          </>
        )}
      </section>
    </main>
  )
}

export default TossLoginPage

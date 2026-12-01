// ============================================
// 마이페이지 (주소: /mypage)
// - 내 정보 / 가격 알림 / 혜택 알림 수신(✅ 동의 철회) / 약관 / 닉네임 변경 / 비밀번호 변경(이메일 가입 회원만) / 로그아웃 / 회원 탈퇴
// - 백엔드 API
//   GET  /api/user/mypage            내 정보
//   POST /api/user/mypage/nickname   { nickname }
//   POST /api/user/mypage/password   { currentPassword, newPassword }
//   POST /api/user/mypage/withdraw   { currentPassword, confirmText }
//   /api/alerts/**                    내 가격 알림 (MyAlertsBox)
//   /api/user/consent                 혜택 알림 수신 동의 상태 · 켜기/끄기
// - 닉네임 변경/탈퇴 후 "sklabs:user-updated" 이벤트 → 상단바가 로그인 정보를 다시 불러옴
// ============================================
import { useEffect, useState } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router-dom'
import MyAlertsBox from '../../components/alert/MyAlertsBox'
import { logout, useMe } from '../../lib/me'
import { initialOf } from '../../lib/format'
import { IS_TOSS } from '../../toss/env'
import './UserLoginPage.css'   // 기록 지키기 버튼(카카오 · 네이버 모양)
import './UserMyPage.css'

const WITHDRAW_TEXT = '탈퇴합니다'

const PROVIDER_LABEL = { LOCAL: '이메일', KAKAO: '카카오', NAVER: '네이버', GUEST: IS_TOSS ? '토스 자동 연결' : '비회원 (닉네임만)' }

// 🛟 기록 지키기 결과 (/mypage?kept=…) — 소셜 연결 후 돌아왔을 때
const KEPT_MESSAGES = {
  linked: { ok: true, text: '기록을 지켰어요. 이제 다른 기기에서도 같은 계정으로 로그인하면 이어서 쓸 수 있어요.' },
  exists: { ok: false, text: '그 소셜 계정은 이미 가입돼 있어요. 다른 소셜 계정으로 연결해 주세요.' },
}

// "2026-10-17T21:48:00" → "2026.10.17"
const formatDate = (text) => (text ? text.slice(0, 10).replaceAll('-', '.') : '-')

// 상단바에 "로그인 정보가 바뀌었다"고 알리기
const notifyUserUpdated = () => window.dispatchEvent(new Event('sklabs:user-updated'))

// POST 요청 공통 (JSON 보내고 JSON 받기)
const postJson = async (url, body) => {
  const res = await fetch(url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  })
  return res.json()
}

function UserMyPage() {

  // 로그인 여부 · 관리자 여부 (lib/me.js) — 관리자면 맨 위에 "관리자 페이지" 버튼
  const { ready, user: me, admin } = useMe()
  const loggedIn = Boolean(me)

  const navigate = useNavigate()
  const [searchParams] = useSearchParams()
  const kept = KEPT_MESSAGES[searchParams.get('kept')]

  // null = 불러오는 중, false = 로그인 안 됨
  const [user, setUser] = useState(null)
  const [loadError, setLoadError] = useState('')

  // 닉네임
  const [nickname, setNickname] = useState('')
  const [nicknameMsg, setNicknameMsg] = useState({ ok: false, text: '' })

  // 비밀번호
  const [pw, setPw] = useState({ current: '', next: '', confirm: '' })
  const [pwMsg, setPwMsg] = useState({ ok: false, text: '' })

  // 탈퇴
  const [withdrawOpen, setWithdrawOpen] = useState(false)
  const [withdrawPw, setWithdrawPw] = useState('')
  const [withdrawText, setWithdrawText] = useState('')
  const [withdrawMsg, setWithdrawMsg] = useState('')

  const [saving, setSaving] = useState(false)

  // ✅ 혜택 알림 수신 동의 (null = 불러오는 중)
  const [marketing, setMarketing] = useState(null)

  // 혜택 알림 수신 상태
  const loadMarketing = () => {
    fetch('/api/user/consent')
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => { if (data?.success) setMarketing(Boolean(data.marketing)) })
      .catch(() => {})
  }

  // 내 정보: 로그인한 게 확인된 뒤에만 (로그인 전에는 요청을 보내지 않음 → 401이 남지 않게)
  useEffect(() => {
    if (!ready || !loggedIn) return
    fetch('/api/user/mypage')
      .then((res) => {
        if (res.status === 401) return { unauthorized: true }
        return res.json()
      })
      .then((data) => {
        if (data.unauthorized) { setUser(false); return }
        if (data.success) {
          setUser(data.user)
          setNickname(data.user.nickname ?? '')
          loadMarketing()   // 로그인한 게 확인된 뒤에만 (로그인 전에는 요청을 보내지 않음)
        } else {
          setLoadError(data.message)
        }
      })
      .catch(() => setLoadError('서버에 연결할 수 없습니다.'))
  }, [ready, loggedIn])


  const toggleMarketing = async () => {
    const next = !marketing
    setMarketing(next)
    try {
      const data = await postJson('/api/user/consent/marketing', { agreed: next })
      if (!data.success) setMarketing(!next)
    } catch {
      setMarketing(!next)
    }
  }

  // ===== 닉네임 변경 =====
  const saveNickname = async (e) => {
    e.preventDefault()
    if (saving) return
    setSaving(true)
    try {
      const data = await postJson('/api/user/mypage/nickname', { nickname })
      if (data.success) {
        setUser((prev) => ({ ...prev, nickname: data.nickname }))
        setNickname(data.nickname)
        setNicknameMsg({ ok: true, text: '닉네임을 바꿨어요.' })
        notifyUserUpdated()
      } else {
        setNicknameMsg({ ok: false, text: data.message })
      }
    } catch {
      setNicknameMsg({ ok: false, text: '서버에 연결할 수 없습니다.' })
    } finally {
      setSaving(false)
    }
  }

  // ===== 비밀번호 변경 =====
  const savePassword = async (e) => {
    e.preventDefault()
    if (saving) return

    if (pw.next !== pw.confirm) {
      setPwMsg({ ok: false, text: '새 비밀번호가 서로 다릅니다.' })
      return
    }

    setSaving(true)
    try {
      const data = await postJson('/api/user/mypage/password', { currentPassword: pw.current, newPassword: pw.next })
      if (data.success) {
        setPw({ current: '', next: '', confirm: '' })
        setPwMsg({ ok: true, text: '비밀번호를 바꿨어요.' })
      } else {
        setPwMsg({ ok: false, text: data.message })
      }
    } catch {
      setPwMsg({ ok: false, text: '서버에 연결할 수 없습니다.' })
    } finally {
      setSaving(false)
    }
  }

  // ===== 회원 탈퇴 =====
  const withdraw = async (e) => {
    e.preventDefault()
    if (saving) return
    setSaving(true)
    try {
      const data = await postJson('/api/user/mypage/withdraw', { currentPassword: withdrawPw, confirmText: withdrawText })
      if (data.success) {
        if (IS_TOSS) {   // 📲 토스: 열쇠를 지우고 처음부터 → 앱이 새 계정으로 다시 연결 (144)
          try { localStorage.removeItem('skl_key') } catch { /* 저장소 없음 */ }
          window.location.assign('/')
          return
        }
        notifyUserUpdated()
        navigate('/', { replace: true })
      } else {
        setWithdrawMsg(data.message)
      }
    } catch {
      setWithdrawMsg('서버에 연결할 수 없습니다.')
    } finally {
      setSaving(false)
    }
  }

  // ===== 화면 =====
  if (loadError) {
    return <main className="mypage"><p className="mypage-status mypage-error">{loadError}</p></main>
  }

  if (user === null && !(ready && !loggedIn)) {
    return <main className="mypage"><p className="mypage-status">불러오는 중...</p></main>
  }

  if (!user) {
    return (
      <main className="mypage">
        <p className="mypage-status">로그인 후 이용할 수 있어요.</p>
        <div className="mypage-center">
          <Link to="/login" className="btn btn-primary">로그인</Link>
        </div>
      </main>
    )
  }

  const isLocal = user.provider === 'LOCAL'
  const isGuest = user.provider === 'GUEST'
  const shownEmail = isGuest ? (IS_TOSS ? '없음' : '없음 (닉네임만으로 시작)') : user.email

  return (
    <main className="mypage">

      {/* 맨 위: 이름 + 관리자 페이지(관리자만) · 로그아웃 */}
      <section className="mypage-box mypage-profile">
        <div className="mypage-me">
          <span className="ui-avatar ui-avatar-me ui-avatar-lg" aria-hidden="true">{initialOf(user.nickname)}</span>
          <div className="mypage-who">
            <h1 className="mypage-title">{user.nickname}{admin && <i className="ui-tag">관리자</i>}{isGuest && !IS_TOSS && <i className="ui-tag">비회원</i>}</h1>
            <p className="mypage-mail">{isGuest ? (IS_TOSS ? '토스 계정으로 연결됨' : '비회원 · 이 기기에서 쓰는 중') : user.email}</p>
          </div>
        </div>
        {/* 📲 토스: 토스 계정으로 자동 연결이라 로그아웃이 없음 (눌러도 바로 다시 연결됨) → 버튼이 하나도 없으면 줄째 숨김 */}
        {(admin || !IS_TOSS) && (
          <div className="mypage-me-actions">
            {admin && <Link to="/admin" className="btn btn-primary">관리자 페이지</Link>}
            {!IS_TOSS && <button type="button" className="btn btn-ghost" onClick={logout}>로그아웃</button>}
          </div>
        )}
      </section>

      {kept && <p className={`mypage-msg mypage-kept ${kept.ok ? 'ok' : 'error'}`}>{kept.text}</p>}

      {/* 🛟 기록 지키기 (비회원만) — 카카오 · 네이버를 연결하면 기록을 그대로 둔 채 정식 계정이 됨 */}
      {isGuest && (
        <section className="mypage-box mypage-keep">
          <h2 className="mypage-box-title">{IS_TOSS ? '내 기록' : '기록 지키기'}</h2>
          {IS_TOSS ? (
            <p className="mypage-desc">
              토스 계정으로 자동 연결돼요. 앱을 지우거나 휴대폰을 바꿔도 토스에서 다시 열면 기록이 그대로 이어져요. 90일 동안 들어오지 않으면 기록이 정리돼요.
            </p>
          ) : (
            <p className="mypage-desc">
              비회원 기록은 이 기기에서만 이어져요. 로그아웃하면 기록이 지워지고, 기기를 바꾸면 기록을 찾을 수 없어요. 90일 동안 들어오지 않아도 정리돼요.
              카카오 · 네이버를 연결하면 예측 · 모의투자 기록을 그대로 두고 어디서든 이어서 쓸 수 있어요.
            </p>
          )}
          {!IS_TOSS && (
            <div className="mypage-keep-btns">
              <button type="button" className="login-social-btn login-kakao-btn" onClick={() => { window.location.href = '/api/oauth/kakao/login' }}>
                <svg className="login-kakao-logo" viewBox="0 0 24 24" aria-hidden="true">
                  <path d="M12 3C6.48 3 2 6.48 2 10.8c0 2.78 1.86 5.22 4.66 6.6l-.95 3.48c-.08.3.26.54.52.37l4.15-2.74c.53.06 1.07.09 1.62.09 5.52 0 10-3.48 10-7.8S17.52 3 12 3z" />
                </svg>
                카카오로 기록 지키기
              </button>
              <button type="button" className="login-social-btn login-naver-btn" onClick={() => { window.location.href = '/api/oauth/naver/login' }}>
                <span className="login-naver-logo">N</span>
                네이버로 기록 지키기
              </button>
            </div>
          )}
        </section>
      )}

      {/* 내 정보 */}
      <section className="mypage-box">
        <h2 className="mypage-box-title">내 정보</h2>
        <dl className="mypage-info">
          <div><dt>이메일</dt><dd>{shownEmail}</dd></div>
          <div><dt>닉네임</dt><dd>{user.nickname}</dd></div>
          <div><dt>가입 방식</dt><dd>{PROVIDER_LABEL[user.provider] ?? user.provider}</dd></div>
          <div><dt>가입일</dt><dd>{formatDate(user.insDay)}</dd></div>
        </dl>
      </section>

      {/* 내 가격 알림 */}
      <MyAlertsBox hasEmail={Boolean(user.email && user.email.includes('@'))} />

      {/* ✅ 혜택 알림 · 약관 */}
      <section className="mypage-box">
        <h2 className="mypage-box-title">알림 · 약관</h2>
        <div className="mypage-switch-row">
          <div>
            <b>이벤트 · 혜택 알림 받기</b>
            <p className="mypage-desc">선택 항목이에요. 꺼도 모든 기능을 쓸 수 있어요.</p>
          </div>
          <button
            type="button"
            role="switch"
            aria-checked={Boolean(marketing)}
            className={`mypage-switch ${marketing ? 'on' : ''}`}
            onClick={toggleMarketing}
            disabled={marketing === null}
            aria-label="이벤트 · 혜택 알림 받기"
          >
            <span />
          </button>
        </div>
        <div className="mypage-links">
          <Link to="/terms">이용약관</Link>
          <Link to="/privacy"><b>개인정보처리방침</b></Link>
          <Link to="/support">문의하기</Link>
        </div>
      </section>

      {/* 닉네임 변경 */}
      <section className="mypage-box">
        <h2 className="mypage-box-title">닉네임 변경</h2>
        <form className="mypage-form" onSubmit={saveNickname}>
          <input
            className="mypage-input"
            value={nickname}
            onChange={(e) => { setNickname(e.target.value); setNicknameMsg({ ok: false, text: '' }) }}
            maxLength={20}
            placeholder="2~20자"
          />
          <button
            type="submit"
            className="btn btn-primary"
            disabled={saving || nickname.trim() === '' || nickname.trim() === user.nickname}
          >
            저장
          </button>
        </form>
        {nicknameMsg.text && <p className={`mypage-msg ${nicknameMsg.ok ? 'ok' : 'error'}`}>{nicknameMsg.text}</p>}
      </section>

      {/* 비밀번호 변경 (이메일 가입 회원만 · 비회원은 아예 숨김) */}
      {!isGuest && <section className="mypage-box">
        <h2 className="mypage-box-title">비밀번호 변경</h2>
        {isLocal ? (
          <form className="mypage-form mypage-form-col" onSubmit={savePassword}>
            <input
              type="password"
              className="mypage-input"
              placeholder="현재 비밀번호"
              value={pw.current}
              onChange={(e) => setPw({ ...pw, current: e.target.value })}
              autoComplete="current-password"
            />
            <input
              type="password"
              className="mypage-input"
              placeholder="새 비밀번호 (영문 + 숫자 8~20자)"
              value={pw.next}
              onChange={(e) => setPw({ ...pw, next: e.target.value })}
              maxLength={20}
              autoComplete="new-password"
            />
            <input
              type="password"
              className="mypage-input"
              placeholder="새 비밀번호 확인"
              value={pw.confirm}
              onChange={(e) => setPw({ ...pw, confirm: e.target.value })}
              maxLength={20}
              autoComplete="new-password"
            />
            <button
              type="submit"
              className="btn btn-primary"
              disabled={saving || !pw.current || !pw.next || !pw.confirm}
            >
              비밀번호 변경
            </button>
          </form>
        ) : (
          <p className="mypage-desc">
            {PROVIDER_LABEL[user.provider]} 로그인으로 가입한 계정은 비밀번호가 없어요.
          </p>
        )}
        {pwMsg.text && <p className={`mypage-msg ${pwMsg.ok ? 'ok' : 'error'}`}>{pwMsg.text}</p>}
      </section>}

      {/* 회원 탈퇴 */}
      <section className="mypage-box mypage-danger">
        <h2 className="mypage-box-title">회원 탈퇴</h2>
        <p className="mypage-desc">
          {isGuest
            ? (IS_TOSS ? '탈퇴하면 기록이 모두 지워지고 되돌릴 수 없어요. 다음에 열면 새 계정으로 시작해요.' : '탈퇴하면 비회원 계정과 기록이 모두 지워지고 되돌릴 수 없어요.')
            : '탈퇴하면 이메일, 닉네임 같은 회원 정보와 관심 종목이 삭제되고 되돌릴 수 없어요.'}
        </p>

        {!withdrawOpen ? (
          <button type="button" className="btn mypage-danger-btn" onClick={() => setWithdrawOpen(true)}>
            탈퇴하기
          </button>
        ) : (
          <form className="mypage-form mypage-form-col" onSubmit={withdraw}>
            {isLocal && (
              <input
                type="password"
                className="mypage-input"
                placeholder="비밀번호"
                value={withdrawPw}
                onChange={(e) => setWithdrawPw(e.target.value)}
                autoComplete="current-password"
              />
            )}
            <input
              className="mypage-input"
              placeholder={`"${WITHDRAW_TEXT}"를 입력해주세요`}
              value={withdrawText}
              onChange={(e) => setWithdrawText(e.target.value)}
            />
            <div className="mypage-row">
              <button type="button" className="btn" onClick={() => { setWithdrawOpen(false); setWithdrawMsg('') }}>
                취소
              </button>
              <button
                type="submit"
                className="btn mypage-danger-btn"
                disabled={saving || withdrawText.trim() !== WITHDRAW_TEXT || (isLocal && !withdrawPw)}
              >
                탈퇴
              </button>
            </div>
          </form>
        )}
        {withdrawMsg && <p className="mypage-msg error">{withdrawMsg}</p>}
      </section>

    </main>
  )
}

export default UserMyPage
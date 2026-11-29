// ============================================
// 관리자: 👥 회원 현황 (주소: /admin/members)
// - 전체 회원 · 오늘/7일 가입 · 🟢 지금 접속 중(최근 5분 안에 화면을 연 회원 · 손님)
// - 최근 30일 가입 막대, 가입 경로, 회원 목록 (가입 순번 · 오늘 가입 · 마지막 접속)
// - 가입 순번 = 지금 남아 있는 회원을 가입한 순서대로 1, 2, 3 … (회원 번호 ID는 그대로 둠)
// - 20초마다 새로 불러옴 (화면이 보일 때만)
// - 백엔드 API (관리자만): GET /api/admin/members
// ============================================
import { useEffect, useMemo, useState } from 'react'
import AdminTabs from '../../components/admin/AdminTabs'
import './AdminFeedbackPage.css'
import './AdminApiPage.css'
import './AdminStatsPage.css'
import './AdminMembersPage.css'

const num = (n) => Number(n ?? 0).toLocaleString('ko-KR')
const PROVIDERS = { EMAIL: '이메일', NAVER: '네이버', KAKAO: '카카오', TOSS: '토스', GOOGLE: '구글' }
const PAGE_NAMES = {
  '/': '홈', '/predict': '오를까 내릴까', '/mock': '모의투자', '/whatif': '그때 샀더라면', '/stock': '종목', '/mypage': '내 정보',
  '/login': '로그인', '/signup': '회원가입', '/support': '문의', '/status': '상태', '/about': '만든 사람', '/app': '앱 설치', '/couple': '커플',
}
const pageName = (p) => (p ? PAGE_NAMES[p] ?? (p.startsWith('/admin') ? '관리자' : p) : '-')

// 몇 분 전 (now 기준)
const ago = (iso, nowMs) => {
  if (!iso) return '-'
  const s = Math.max(0, Math.round((nowMs - new Date(iso).getTime()) / 1000))
  if (s < 60) return '방금'
  if (s < 3600) return `${Math.floor(s / 60)}분 전`
  if (s < 86400) return `${Math.floor(s / 3600)}시간 전`
  return `${Math.floor(s / 86400)}일 전`
}

function SignupBars({ days }) {

  const max = Math.max(1, ...days.map((d) => d.count))
  const W = 480
  const H = 100
  const bw = W / days.length

  return (
    <figure className="ap-chart">
      <div className="ap-plot">
        <span className="ap-max">{num(max)}명</span>
        <svg viewBox={`0 0 ${W} ${H}`} preserveAspectRatio="none" role="img" aria-label="최근 30일 하루 가입 수">
          {days.map((d, i) => {
            const h = d.count > 0 ? Math.max((d.count / max) * H, 3) : 0
            return (
              <g key={d.day}>
                <title>{`${d.day.slice(5).replace('-', '/')} · 가입 ${num(d.count)}명`}</title>
                <rect x={i * bw + 1.5} y={H - h} width={bw - 3} height={h} className={i === days.length - 1 ? 'stt-bar-today' : 'ap-bar'} />
              </g>
            )
          })}
        </svg>
      </div>
      <div className="ap-axis">
        <span>{days[0]?.day.slice(5).replace('-', '/')}</span>
        <span>{days[15]?.day.slice(5).replace('-', '/')}</span>
        <span>오늘</span>
      </div>
    </figure>
  )
}

function AdminMembersPage() {

  const [data, setData] = useState(null)
  const [error, setError] = useState('')
  const [filter, setFilter] = useState('ALL')   // ALL / TODAY / ONLINE
  const [query, setQuery] = useState('')

  useEffect(() => {
    let ignore = false
    const load = () => {
      if (document.hidden) return
      fetch('/api/admin/members')
        .then((r) => r.json())
        .then((j) => {
          if (ignore) return
          if (!j.success) throw new Error(j.message)
          setData(j)
          setError('')
        })
        .catch((e) => { if (!ignore) setError(e.message || '불러오지 못했어요.') })
    }
    load()
    const timer = setInterval(load, 20000)
    return () => { ignore = true; clearInterval(timer) }
  }, [])

  const nowMs = data ? new Date(data.now).getTime() : 0
  const onlineIds = useMemo(() => new Set((data?.online ?? []).map((o) => o.id)), [data])

  const members = useMemo(() => {
    const q = query.trim().toLowerCase()
    return (data?.members ?? []).filter((m) => {
      if (filter === 'TODAY' && !m.joinedToday) return false
      if (filter === 'ONLINE' && !onlineIds.has(m.id)) return false
      return !q || `${m.nickname} ${m.email}`.toLowerCase().includes(q)
    })
  }, [data, filter, query, onlineIds])

  const s = data?.summary ?? {}
  const providerTotal = Math.max(1, ...(data?.providers ?? []).map((p) => p.count))

  return (
    <main className="admin-page">
      <AdminTabs />
      <div className="admin-head">
        <h1 className="admin-title">회원 현황</h1>
        <p className="admin-desc">
          AI 투자자 · 체험 계정은 빼고 세요. 접속 중 = 최근 {data?.onlineWindowMinutes ?? 5}분 안에 화면을 연 사람 (서버 메모리 기록이라 배포하면 다시 쌓여요). 20초마다 새로 고쳐요.
        </p>
      </div>

      {error && <p className="admin-empty admin-error">{error}</p>}
      {!error && !data && <p className="admin-empty">불러오는 중...</p>}

      {data && (
        <>
          <div className="ap-summary">
            <div><span>전체 회원</span><b>{num(s.total)}</b></div>
            <div><span>오늘 가입</span><b className={s.today > 0 ? 'mb-new' : ''}>{num(s.today)}</b></div>
            <div><span>7일 · 30일 가입</span><b>{num(s.week)} · {num(s.month)}</b></div>
            <div>
              <span>지금 접속 중</span>
              <b><i className="mb-dot" aria-hidden="true" />{num(data.online.length)}<small> 회원</small> {num(data.onlineGuests)}<small> 손님</small></b>
            </div>
          </div>

          <div className="stt-grid">
            <section>
              <h2 className="ap-h2">최근 30일 가입 <small>탈퇴 {num(s.withdrawn)}명</small></h2>
              <SignupBars days={data.daily} />
            </section>
            <section>
              <h2 className="ap-h2">가입 경로</h2>
              <ul className="stt-pages">
                {data.providers.map((p) => (
                  <li key={p.provider}>
                    <span className="stt-name">{PROVIDERS[p.provider] ?? p.provider}</span>
                    <span className="stt-track"><i style={{ width: `${(p.count / providerTotal) * 100}%` }} /></span>
                    <b>{num(p.count)}</b>
                  </li>
                ))}
              </ul>
            </section>
          </div>

          <h2 className="ap-h2">지금 접속 중인 회원</h2>
          {data.online.length === 0
            ? <p className="admin-empty">지금 접속 중인 회원이 없어요.</p>
            : (
              <ul className="mb-online">
                {data.online.map((o) => (
                  <li key={o.id}>
                    <i className="mb-dot" aria-hidden="true" />
                    <b>{o.nickname}</b>
                    <span>{pageName(o.path)}</span>
                    <small>{ago(o.at, nowMs)}</small>
                  </li>
                ))}
              </ul>
            )}

          <h2 className="ap-h2">회원 목록 <small>{num(members.length)}명</small></h2>
          <div className="mb-tools">
            <div className="ui-seg" role="group" aria-label="보기">
              {[['ALL', '전체'], ['TODAY', `오늘 가입 ${num(s.today)}`], ['ONLINE', `접속 중 ${num(data.online.length)}`]].map(([v, label]) => (
                <button key={v} type="button" aria-pressed={filter === v} className={filter === v ? 'on' : ''} onClick={() => setFilter(v)}>{label}</button>
              ))}
            </div>
            <input className="mb-search" type="search" value={query} onChange={(e) => setQuery(e.target.value)} placeholder="닉네임 · 이메일" aria-label="회원 검색" />
          </div>
          <section className="ap-table">
            <div className="ap-scroll">
              <table>
                <thead>
                  <tr><th className="ap-n">순번</th><th>닉네임</th><th>이메일</th><th>가입 경로</th><th>가입</th><th>마지막 접속</th></tr>
                </thead>
                <tbody>
                  {members.map((m) => (
                    <tr key={m.id}>
                      <td className="ap-n" title={`회원 번호 ${m.id}`}>{m.seq}</td>
                      <td>
                        {onlineIds.has(m.id) && <i className="mb-dot" aria-label="접속 중" />}
                        {m.nickname}
                        {m.role === 'ADMIN' && <span className="mb-tag">관리자</span>}
                        {m.joinedToday && <span className="mb-tag mb-tag-new">오늘</span>}
                      </td>
                      <td>{m.email}</td>
                      <td>{PROVIDERS[m.provider] ?? m.provider}</td>
                      <td>{m.joinedAt}</td>
                      <td>{ago(m.lastSeen, nowMs)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            {members.length === 0 && <p className="admin-empty">해당하는 회원이 없어요.</p>}
          </section>
        </>
      )}
    </main>
  )
}

export default AdminMembersPage

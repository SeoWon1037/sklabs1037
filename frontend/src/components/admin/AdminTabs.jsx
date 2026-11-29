// ============================================
// 관리자 화면 위 탭 (회원 / 운영 상태 / 사용 통계 / 서버 상태 / 외부 연동 / AI 비용 / 문의함 / AI 수정 / 화면 오류 / 자가 점검 / 초기화 신청 / QA 봇)
// - 문의함 탭에는 답변 기다리는 문의 수 (GET /api/admin/inquiries/count), AI 수정 탭에는 승인 기다리는 수
// - 초기화 신청 탭에는 기다리는 신청 수 (GET /api/admin/resets/count)
// ============================================
import { useEffect, useState } from 'react'
import { NavLink } from 'react-router-dom'
import './AdminTabs.css'

const TABS = [
  { to: '/admin', label: '회원', end: true },   // /admin 첫 화면 = 회원 현황 (122)
  { to: '/admin/sponsors', label: '후원자' },
  { to: '/admin/ops', label: '운영 상태' },
  { to: '/admin/stats', label: '사용 통계' },
  { to: '/admin/server', label: '서버 상태' },
  { to: '/admin/api', label: '외부 연동' },
  { to: '/admin/ai-cost', label: 'AI 비용' },
  { to: '/admin/inquiries', label: '문의함', badge: 'inquiries' },
  { to: '/admin/autofix', label: 'AI 수정', badge: 'autofix' },
  { to: '/admin/errors', label: '화면 오류' },
  { to: '/admin/selfcheck', label: '자가 점검' },
  { to: '/admin/resets', label: '초기화 신청', badge: 'resets' },
  { to: '/admin/qa', label: 'QA 봇' },
]

function AdminTabs() {

  const [resets, setResets] = useState(0)   // 기다리는 계좌 초기화 신청 수
  const [inquiries, setInquiries] = useState(0)   // 답변 기다리는 문의 수
  const [autofix, setAutofix] = useState(0)       // 승인 기다리는 AI 수정 수

  useEffect(() => {
    let ignore = false
    fetch('/api/admin/resets/count')
      .then((res) => res.json())
      .then((data) => { if (!ignore && data.success) setResets(data.count) })
      .catch(() => {})
    fetch('/api/admin/inquiries/count')
      .then((res) => res.json())
      .then((data) => { if (!ignore && data.success) setInquiries(data.count) })
      .catch(() => {})
    fetch('/api/admin/autofix/count')
      .then((res) => res.json())
      .then((data) => { if (!ignore && data.success) setAutofix(data.count) })
      .catch(() => {})
    return () => { ignore = true }
  }, [])


  return (
    <nav className="admin-tabs" aria-label="관리자 메뉴">
      {TABS.map((t) => (
        <NavLink key={t.to} to={t.to} end={t.end} className={({ isActive }) => `admin-tab ${isActive ? 'admin-tab-active' : ''}`}>
          {t.label}
          {t.badge === 'resets' && resets > 0 && <span className="admin-tab-badge">{resets}</span>}
          {t.badge === 'inquiries' && inquiries > 0 && <span className="admin-tab-badge">{inquiries}</span>}
          {t.badge === 'autofix' && autofix > 0 && <span className="admin-tab-badge">{autofix}</span>}
        </NavLink>
      ))}
    </nav>
  )
}

export default AdminTabs

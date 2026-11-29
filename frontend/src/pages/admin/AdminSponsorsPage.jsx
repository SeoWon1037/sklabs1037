// ============================================
// 관리자: 💛 후원자 관리 (주소: /admin/sponsors)
// - 추가(이름 · 한마디 · 링크 · 날짜) · 보이기/숨기기 (지우지 않음)
// - 공개 화면: /sponsors
// - 백엔드 API (관리자만): GET/POST /api/admin/sponsors, POST /api/admin/sponsors/{id}/show
// ============================================
import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import AdminTabs from '../../components/admin/AdminTabs'
import './AdminFeedbackPage.css'
import './AdminApiPage.css'
import './AdminMembersPage.css'

const post = (url, body) => fetch(url, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) })
  .then((r) => r.json()).catch(() => ({ success: false, message: '서버에 연결하지 못했어요.' }))

function AdminSponsorsPage() {

  const [list, setList] = useState(null)
  const [form, setForm] = useState({ name: '', message: '', link: '', date: '' })
  const [msg, setMsg] = useState('')
  const [busy, setBusy] = useState(false)

  useEffect(() => {
    fetch('/api/admin/sponsors').then((r) => r.json())
      .then((j) => { if (j.success) setList(j.sponsors); else setMsg(j.message) })
      .catch(() => setMsg('불러오지 못했어요.'))
  }, [])

  const set = (k) => (e) => setForm((f) => ({ ...f, [k]: e.target.value }))

  const add = async (e) => {
    e.preventDefault()
    setBusy(true)
    const j = await post('/api/admin/sponsors', form)
    setBusy(false)
    if (!j.success) return setMsg(j.message)
    setList(j.sponsors)
    setForm({ name: '', message: '', link: '', date: '' })
    setMsg('추가했어요.')
  }

  const toggle = async (s) => {
    const j = await post(`/api/admin/sponsors/${s.id}/show`, { show: !s.show })
    if (j.success) setList(j.sponsors)
    else setMsg(j.message)
  }

  return (
    <main className="admin-page">
      <AdminTabs />
      <div className="admin-head">
        <h1 className="admin-title">후원자</h1>
        <p className="admin-desc">여기서 넣은 분들이 <Link to="/sponsors">/sponsors</Link> 화면에 보여요. 금액은 저장하지 않고, 지우는 대신 숨겨요.</p>
      </div>

      <form className="spa-form" onSubmit={add}>
        <input value={form.name} onChange={set('name')} maxLength={40} placeholder="이름 · 닉네임 (필수)" aria-label="이름" required />
        <input value={form.message} onChange={set('message')} maxLength={120} placeholder="한마디 (선택)" aria-label="한마디" />
        <input value={form.link} onChange={set('link')} maxLength={200} placeholder="https:// 링크 (선택)" aria-label="링크" />
        <input type="date" value={form.date} onChange={set('date')} aria-label="후원 날짜 (비우면 오늘)" />
        <button type="submit" className="ui-btn" disabled={busy}>추가</button>
      </form>
      {msg && <p className="admin-empty">{msg}</p>}

      <section className="ap-table">
        <div className="ap-scroll">
          <table>
            <thead><tr><th>날짜</th><th>이름</th><th>한마디</th><th>링크</th><th>공개</th></tr></thead>
            <tbody>
              {(list ?? []).map((s) => (
                <tr key={s.id} className={s.show ? '' : 'spa-hidden'}>
                  <td>{s.sponsoredOn}</td>
                  <td>{s.name}</td>
                  <td>{s.message}</td>
                  <td>{s.link && <a href={s.link} target="_blank" rel="noopener noreferrer">열기</a>}</td>
                  <td><button type="button" className="mb-tag" onClick={() => toggle(s)}>{s.show ? '보이는 중 · 숨기기' : '숨김 · 보이기'}</button></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        {list?.length === 0 && <p className="admin-empty">아직 후원자가 없어요.</p>}
      </section>
    </main>
  )
}

export default AdminSponsorsPage

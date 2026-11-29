// ============================================
// 💛 후원해 주신 분들 (주소: /sponsors)
// - 관리자가 넣은 후원자 목록 (이름 · 한마디 · 날짜 · 링크), 아직 없으면 첫 후원자 안내
// - 후원은 결제 기능 없이 문의로 연락받음 → [후원 문의하기] = /support?topic=sponsor (토스 미니앱에서는 숨김)
// - 백엔드: GET /api/sponsors
// ============================================
import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { IS_TOSS } from '../../toss/env'
import Icon from '../../components/ui/Icon'
import './SponsorsPage.css'

const day = (s) => (s ? s.replaceAll('-', '.') : '')

function SponsorsPage() {

  const [list, setList] = useState(null)
  const [error, setError] = useState('')

  useEffect(() => {
    let ignore = false
    fetch('/api/sponsors')
      .then((r) => r.json())
      .then((j) => {
        if (ignore) return
        if (!j.success) throw new Error(j.message)
        setList(j.sponsors)
      })
      .catch((e) => { if (!ignore) setError(e.message || '불러오지 못했어요.') })
    return () => { ignore = true }
  }, [])

  return (
    <main className="ui-page sps-page">
      <section className="sps-hero">
        <h1>후원해 주신 분들</h1>
        <p>SKLabs는 혼자 만들고 운영하는 서비스예요. 서버 · 데이터 비용을 함께 나눠 주신 분들을 여기에 기록해요.</p>
      </section>

      <section className="ui-card sps-card">
        {error && <p className="sps-empty">{error}</p>}
        {!error && list === null && <p className="sps-empty">불러오는 중...</p>}
        {list?.length === 0 && (
          <div className="sps-empty">
            <Icon name="heart" size={28} />
            <b>아직 후원해 주신 분이 없어요</b>
            <span>첫 번째 이름이 여기에 올라가요.</span>
          </div>
        )}
        {list?.length > 0 && (
          <ul className="sps-list">
            {list.map((s) => (
              <li key={s.id}>
                <div className="sps-row">
                  <b>{s.link ? <a href={s.link} target="_blank" rel="noopener noreferrer nofollow">{s.name}</a> : s.name}</b>
                  <small>{day(s.sponsoredOn)}</small>
                </div>
                {s.message && <p>{s.message}</p>}
              </li>
            ))}
          </ul>
        )}
      </section>

      {!IS_TOSS && (
        <section className="ui-card sps-card sps-how">
          <h2>후원하고 싶으신가요?</h2>
          <p>문의로 남겨 주시면 방법을 안내해 드릴게요. 원하시면 이름 대신 닉네임이나 익명으로 올려 드려요.</p>
          <Link to="/support?topic=sponsor" className="ui-btn">후원 문의하기</Link>
        </section>
      )}
    </main>
  )
}

export default SponsorsPage

// ============================================
// 이용약관(/terms) · 개인정보처리방침(/privacy) — 로그인 없이 누구나
// ============================================
import { useEffect } from 'react'
import { PRIVACY, TERMS, EFFECTIVE_DATE } from './legalText'
import './LegalPage.css'

function LegalPage({ kind }) {

  const doc = kind === 'privacy' ? PRIVACY : TERMS

  useEffect(() => { window.scrollTo(0, 0) }, [kind])

  return (
    <main className="ui-page lg">
      <h1 className="ui-page-title">{doc.title}</h1>
      <p className="ui-page-desc">시행일 {EFFECTIVE_DATE}</p>
      <article className="ui-card lg-body">
        {doc.intro && <p className="lg-intro">{doc.intro}</p>}
        {doc.sections.map(([head, lines]) => (
          <section key={head} className="lg-section">
            <h2>{head}</h2>
            {lines.length === 1 ? <p>{lines[0]}</p> : (
              <ul>{lines.map((l) => <li key={l}>{l}</li>)}</ul>
            )}
          </section>
        ))}
      </article>
    </main>
  )
}

export default LegalPage

// ============================================
// ✅ 가입 동의 체크 목록 (이메일 가입 · 소셜 가입 · 약관 다시 동의가 같이 씀)
// - 전체 동의 + 항목별 체크 + [보기]
//   · 이용약관: 전문을 아래에서 올라오는 창으로
//   · 개인정보 수집 · 이용 / 혜택 알림: 목적 · 항목 · 보유 기간 · 거부할 권리를 그 자리에서 펼침
// - 값: { AGE14: bool, TERMS: bool, PRIVACY: bool, MARKETING: bool }
// - 필수가 다 체크됐는지는 allRequired(value)로 (서버도 다시 검사)
// ============================================
import { useState } from 'react'
import { CONSENT_DETAIL, CONSENT_ITEMS, TERMS } from '../../pages/legal/legalText'
import Icon from '../ui/Icon'
import { allRequired } from '../../lib/consent'
import './ConsentChecklist.css'


function Check({ checked }) {
  return (
    <span className={`cc-box ${checked ? 'cc-box-on' : ''}`} aria-hidden="true">
      <Icon name="check" size={16} strokeWidth={2.6} />
    </span>
  )
}

function ConsentChecklist({ value, onChange, showError = false }) {

  const [open, setOpen] = useState(null)        // 펼친 요약 (privacy · marketing)
  const [termsOpen, setTermsOpen] = useState(false)

  const all = CONSENT_ITEMS.every((i) => value[i.code])
  const setAll = () => onChange(Object.fromEntries(CONSENT_ITEMS.map((i) => [i.code, !all])))
  const toggle = (code) => onChange({ ...value, [code]: !value[code] })
  const missing = showError && !allRequired(value)

  return (
    <div className="cc">
      <label className="cc-all">
        <input type="checkbox" className="cc-input" checked={all} onChange={setAll} />
        <Check checked={all} />
        <span>
          <b>전체 동의</b>
          <small>선택 항목(혜택 알림)도 함께 동의해요</small>
        </span>
      </label>

      <ul className="cc-list">
        {CONSENT_ITEMS.map((item) => (
          <li key={item.code}>
            <div className="cc-row">
              <label className="cc-item">
                <input type="checkbox" className="cc-input" checked={value[item.code]} onChange={() => toggle(item.code)} />
                <Check checked={value[item.code]} />
                <span>
                  <em className={item.required ? 'cc-req' : 'cc-opt'}>{item.required ? '[필수]' : '[선택]'}</em> {item.label}
                </span>
              </label>
              {item.doc && (
                <button type="button" className="cc-view" onClick={() => setTermsOpen(true)}>보기</button>
              )}
              {item.detail && (
                <button type="button" className="cc-view" aria-expanded={open === item.detail} onClick={() => setOpen(open === item.detail ? null : item.detail)}>
                  {open === item.detail ? '접기' : '보기'}
                </button>
              )}
            </div>
            {item.detail && open === item.detail && (
              <div className="cc-detail">
                <table>
                  <tbody>
                    {CONSENT_DETAIL[item.detail].rows.map(([k, v]) => (
                      <tr key={k}><th scope="row">{k}</th><td>{v}</td></tr>
                    ))}
                  </tbody>
                </table>
                <p>{CONSENT_DETAIL[item.detail].note}</p>
              </div>
            )}
          </li>
        ))}
      </ul>

      {missing && <p className="ui-error" role="alert">필수 항목에 모두 동의해야 가입할 수 있어요.</p>}

      {termsOpen && (
        <div className="cc-sheet-back" role="presentation" onClick={() => setTermsOpen(false)}>
          <div className="cc-sheet" role="dialog" aria-modal="true" aria-label={TERMS.title} onClick={(e) => e.stopPropagation()}>
            <div className="cc-sheet-head">
              <strong>{TERMS.title}</strong>
              <button type="button" className="cc-sheet-close" onClick={() => setTermsOpen(false)} aria-label="닫기">
                <Icon name="close" size={22} />
              </button>
            </div>
            <div className="cc-sheet-body">
              {TERMS.sections.map(([head, lines]) => (
                <section key={head}>
                  <h3>{head}</h3>
                  {lines.map((l) => <p key={l}>{l}</p>)}
                </section>
              ))}
            </div>
            <button
              type="button"
              className="ui-btn ui-btn-block"
              onClick={() => { onChange({ ...value, TERMS: true }); setTermsOpen(false) }}
            >
              동의하고 닫기
            </button>
          </div>
        </div>
      )}
    </div>
  )
}

export default ConsentChecklist

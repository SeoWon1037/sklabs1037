// ============================================
// 📒 커플 가계부 (주소: /couple/ledger) — 관리자 + 지정 회원 둘만 (서버가 막음)
// - 원래 엑셀 시트 "나의 가계부"의 네 장을 그대로: 거래내역 · 월별요약 · 자산 · 설정
// - 넓은 화면(900~): 시트처럼 표 + 오른쪽 "기록하기" 칸 (줄을 누르면 그 기록을 고침)
// - 휴대폰 · 앱:     날짜별 카드 + 오른쪽 아래 [+] → 아래에서 올라오는 입력 창
// - 백엔드: GET /api/couple/ledger?month=YYYY-MM
//           POST /api/couple/ledger/tx · /tx/{id}/delete · /category · /category/{id}/delete · /asset · /asset/{id}/delete (?month=)
//           고친 뒤에도 같은 모양을 돌려줘서 화면을 바로 다시 그림
// ============================================
import { useEffect, useMemo, useRef, useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import Icon from '../../components/ui/Icon'
import Spark from '../../components/ui/Spark'
import { won } from '../../lib/format'
import './LedgerPage.css'

const TABS = [['tx', '거래내역'], ['month', '월별요약'], ['asset', '자산'], ['setting', '설정']]
const KIND_CLASS = { 수입: 'in', 지출: 'out', 저축: 'save' }
const WEEK = ['일', '월', '화', '수', '목', '금', '토']

const post = (url, body) =>
  fetch(url, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body || {}) })
    .then((r) => r.json().catch(() => ({ success: false, message: '서버 응답을 읽지 못했어요.' })))

const shiftMonth = (ym, n) => {
  const [y, m] = ym.split('-').map(Number)
  const d = new Date(y, m - 1 + n, 1)
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`
}
const monthLabel = (ym) => { const [y, m] = ym.split('-'); return `${y}년 ${Number(m)}월` }
const dayLabel = (d) => { const t = new Date(`${d}T00:00:00`); return `${t.getMonth() + 1}월 ${t.getDate()}일 (${WEEK[t.getDay()]})` }
const signed = (kind, v) => `${kind === '수입' ? '+' : kind === '지출' ? '-' : ''}${won(v)}`
const digits = (s) => String(s ?? '').replace(/[^0-9]/g, '')
const commas = (s) => { const d = digits(s); return d ? Number(d).toLocaleString('ko-KR') : '' }
const initial = (name) => (name || '시').trim().charAt(0)

const isWide = () => typeof window !== 'undefined' && window.matchMedia('(min-width: 900px)').matches

// ===== 기록하기 (넓은 화면: 오른쪽 칸 / 휴대폰: 아래 창) =====
function TxForm({ data, editing, onSaved, onCancel, onDelete, busy, setBusy, sheet }) {

  const blank = () => ({ id: null, date: data.month === data.today.slice(0, 7) ? data.today : `${data.month}-01`, kind: '지출', category: '', content: '', amount: '', method: '체크카드', memo: '', assetId: '' })
  // 고칠 기록을 고르면 그 내용으로, 아니면 빈 칸 (고르는 기록 · 달이 바뀌면 key로 새로 만듦)
  const [f, setF] = useState(() => (editing
    ? { ...editing, amount: commas(editing.amount), assetId: editing.assetId ?? '', content: editing.content ?? '', memo: editing.memo ?? '', method: editing.method ?? '' }
    : blank()))
  const [err, setErr] = useState('')
  const amountRef = useRef(null)

  useEffect(() => { if (sheet) setTimeout(() => amountRef.current?.focus(), 250) }, [sheet])

  const set = (k, v) => setF((x) => ({ ...x, [k]: v }))
  const cats = f.kind === '수입' ? data.categories.income : data.categories.expense
  const assets = data.worth.assets

  const pickKind = (kind) => setF((x) => ({
    ...x, kind,
    category: kind === '저축' ? '저축/투자' : (kind === '수입' ? (x.kind === '수입' ? x.category : '') : (x.kind === '지출' ? x.category : '')),
    assetId: kind === '저축' ? x.assetId : '',
    method: kind === '수입' ? '계좌이체' : x.method || '체크카드',
  }))

  const submit = async (e) => {
    e.preventDefault()
    if (!digits(f.amount)) { setErr('금액을 적어 주세요.'); amountRef.current?.focus(); return }
    if (!f.category) { setErr('카테고리를 골라 주세요.'); return }
    setBusy(true)
    setErr('')
    const res = await post(`/api/couple/ledger/tx?month=${data.month}`, { ...f, amount: digits(f.amount), assetId: f.assetId || null })
    setBusy(false)
    if (!res.success) { setErr(res.message || '저장하지 못했어요.'); return }
    onSaved(res, f.id ? '고쳤어요' : '적었어요')
    if (!f.id) setF((x) => ({ ...blank(), date: x.date, kind: x.kind, method: x.method }))   // 이어서 적기 편하게 날짜 · 구분은 그대로
  }

  return (
    <form className={`lg-form lg-form-${KIND_CLASS[f.kind]}`} onSubmit={submit}>
      <div className="lg-form-head">
        <h2>{f.id ? '기록 고치기' : '기록하기'}</h2>
        {(f.id || sheet) && <button type="button" className="lg-x" onClick={onCancel} aria-label="닫기"><Icon name="close" size={20} /></button>}
      </div>

      <div className="lg-kinds" role="radiogroup" aria-label="구분">
        {data.kinds.map((k) => (
          <button key={k} type="button" role="radio" aria-checked={f.kind === k} className={`lg-kind lg-kind-${KIND_CLASS[k]} ${f.kind === k ? 'on' : ''}`} onClick={() => pickKind(k)}>{k}</button>
        ))}
      </div>

      <label className="lg-amount">
        <span className="lg-sr">금액</span>
        <input ref={amountRef} inputMode="numeric" placeholder="0" value={f.amount} onChange={(e) => set('amount', commas(e.target.value))} aria-label="금액" />
        <b>원</b>
      </label>

      <div className="lg-field">
        <span>카테고리</span>
        <div className="lg-chips">
          {cats.map((c) => (
            <button key={c.id} type="button" className={f.category === c.name ? 'on' : ''} onClick={() => set('category', c.name)}>{c.name}</button>
          ))}
        </div>
      </div>

      {f.kind === '저축' && (
        <label className="lg-field">
          <span>넣은 자산 <small>현재 금액에 자동으로 더해져요</small></span>
          <select value={f.assetId} onChange={(e) => set('assetId', e.target.value)}>
            <option value="">고르지 않음</option>
            {assets.map((a) => <option key={a.id} value={a.id}>{a.name} · {a.type}</option>)}
          </select>
        </label>
      )}

      <div className="lg-row2">
        <label className="lg-field">
          <span>날짜</span>
          <input type="date" value={f.date} onChange={(e) => set('date', e.target.value)} required />
        </label>
        <label className="lg-field">
          <span>결제수단</span>
          <select value={f.method} onChange={(e) => set('method', e.target.value)}>
            <option value="">-</option>
            {data.methods.map((m) => <option key={m} value={m}>{m}</option>)}
          </select>
        </label>
      </div>

      <label className="lg-field">
        <span>내용</span>
        <input value={f.content} maxLength={100} onChange={(e) => set('content', e.target.value)} placeholder={f.kind === '저축' ? '비우면 자산 이름' : '어디서 · 무엇을'} />
      </label>

      <label className="lg-field">
        <span>메모</span>
        <input value={f.memo} maxLength={200} onChange={(e) => set('memo', e.target.value)} placeholder="선택" />
      </label>

      {err && <p className="lg-err" role="alert">{err}</p>}

      <div className="lg-form-btns">
        {f.id && <button type="button" className="ui-btn ui-btn-sub lg-del" disabled={busy} onClick={() => onDelete(f)}>지우기</button>}
        <button type="submit" className="ui-btn lg-save" disabled={busy}>{busy ? '저장 중…' : f.id ? '고치기' : '저장'}</button>
      </div>
    </form>
  )
}

// ===== 거래내역 =====
function TxTab({ data, onPick, pickedId }) {

  const days = useMemo(() => {
    const m = new Map()
    for (const t of data.txs) {
      if (!m.has(t.date)) m.set(t.date, { date: t.date, items: [], in: 0, out: 0, save: 0 })
      const d = m.get(t.date)
      d.items.push(t)
      d[KIND_CLASS[t.kind]] += Number(t.amount)
    }
    return [...m.values()]
  }, [data.txs])

  if (data.txs.length === 0) {
    return (
      <div className="lg-empty">
        <p><b>{monthLabel(data.month)}</b>에는 아직 기록이 없어요.</p>
        <p>{isWide() ? '오른쪽 칸에서 첫 기록을 적어 보세요.' : '오른쪽 아래 + 를 눌러 첫 기록을 적어 보세요.'}</p>
      </div>
    )
  }

  return (
    <>
      {/* 넓은 화면: 시트 같은 표 */}
      <div className="lg-sheet lg-wide" role="region" aria-label="거래내역 표">
        <table>
          <thead>
            <tr><th>날짜</th><th>구분</th><th>카테고리</th><th>내용</th><th className="r">금액</th><th>결제수단</th><th>메모</th><th>적은 사람</th></tr>
          </thead>
          {days.map((d) => (
            <tbody key={d.date}>
              <tr className="lg-day">
                <td colSpan={4}>{dayLabel(d.date)}</td>
                <td colSpan={4} className="r">
                  {d.in > 0 && <span className="lg-c-in">+{won(d.in)}</span>}
                  {d.out > 0 && <span className="lg-c-out">-{won(d.out)}</span>}
                  {d.save > 0 && <span className="lg-c-save">저축 {won(d.save)}</span>}
                </td>
              </tr>
              {d.items.map((t) => (
                <tr key={t.id} className={`lg-tx ${pickedId === t.id ? 'on' : ''}`} onClick={() => onPick(t)} tabIndex={0} onKeyDown={(e) => { if (e.key === 'Enter') onPick(t) }}>
                  <td className="lg-muted">{Number(t.date.slice(8))}일</td>
                  <td><i className={`lg-pill lg-pill-${KIND_CLASS[t.kind]}`}>{t.kind}</i></td>
                  <td>{t.category}</td>
                  <td className="lg-content">{t.content || '-'}</td>
                  <td className={`r ui-num lg-amt lg-c-${KIND_CLASS[t.kind]}`}>{signed(t.kind, t.amount)}</td>
                  <td className="lg-muted">{t.method || '-'}</td>
                  <td className="lg-muted lg-memo">{t.memo || ''}</td>
                  <td><span className={`lg-who ${t.mine ? 'me' : ''}`} title={t.writerName || '시트에서 옮김'}>{initial(t.writerName)}</span></td>
                </tr>
              ))}
            </tbody>
          ))}
        </table>
      </div>

      {/* 휴대폰: 날짜별 카드 */}
      <div className="lg-days lg-narrow">
        {days.map((d) => (
          <section key={d.date} className="lg-daycard">
            <header>
              <b>{dayLabel(d.date)}</b>
              <span>
                {d.in > 0 && <em className="lg-c-in">+{won(d.in)}</em>}
                {d.out > 0 && <em className="lg-c-out">-{won(d.out)}</em>}
              </span>
            </header>
            <ul>
              {d.items.map((t) => (
                <li key={t.id}>
                  <button type="button" onClick={() => onPick(t)}>
                    <i className={`lg-dot lg-dot-${KIND_CLASS[t.kind]}`} aria-hidden="true">{t.category.slice(0, 1)}</i>
                    <span className="lg-li-main">
                      <b>{t.content || t.category}</b>
                      <small>{t.category}{t.method ? ` · ${t.method}` : ''}{t.memo ? ` · ${t.memo}` : ''}</small>
                    </span>
                    <span className="lg-li-side">
                      <b className={`ui-num lg-c-${KIND_CLASS[t.kind]}`}>{signed(t.kind, t.amount)}</b>
                      <small>{t.writerName || '시트'}</small>
                    </span>
                  </button>
                </li>
              ))}
            </ul>
          </section>
        ))}
      </div>
    </>
  )
}

// ===== 월별요약 =====
function MonthTab({ data }) {

  const { budget, year } = data
  const max = Math.max(1, ...year.months.map((m) => Math.max(m.income, m.expense + m.saving)))
  const thisMonth = Number(data.month.slice(5))
  const rateClass = (r) => (r == null ? '' : r > 100 ? 'over' : r >= 80 ? 'warn' : '')

  return (
    <div className="lg-month">
      <section className="lg-card">
        <div className="lg-card-head"><h2>예산 대비 지출</h2><span className="lg-muted">{monthLabel(data.month)}</span></div>
        <ul className="lg-budget">
          {budget.rows.map((r) => (
            <li key={r.category} className={rateClass(r.rate)}>
              <div className="lg-b-top">
                <b>{r.category}</b>
                <span className="ui-num">{won(r.used)}<small> / {r.budget == null ? '예산 없음' : `${won(r.budget)}원`}</small></span>
              </div>
              <div className="lg-bar" aria-hidden="true"><i style={{ width: `${Math.min(100, r.rate ?? (r.used > 0 ? 100 : 0))}%` }} /></div>
              <div className="lg-b-bot">
                <span>{r.rate == null ? '' : `${r.rate}% 사용`}</span>
                <span className="ui-num">{r.left == null ? '' : r.left >= 0 ? `${won(r.left)}원 남음` : `${won(-r.left)}원 초과`}</span>
              </div>
            </li>
          ))}
        </ul>
        <div className={`lg-b-total ${rateClass(budget.total.rate)}`}>
          <b>합계</b>
          <span className="ui-num">{won(budget.total.used)} / {won(budget.total.budget)}원 {budget.total.rate != null && <em>{budget.total.rate}%</em>}</span>
        </div>
        <p className="lg-note">사용률 80% 이상은 노란색, 100% 넘으면 빨간색이에요. 저축/투자는 저축 기록도 같이 세요.</p>
      </section>

      <section className="lg-card">
        <div className="lg-card-head"><h2>{year.year}년 월별 현황</h2><span className="lg-legend"><i className="in" />수입 <i className="out" />지출 <i className="save" />저축</span></div>
        <div className="lg-chart" role="img" aria-label={`${year.year}년 달별 수입 · 지출 · 저축 막대그래프`}>
          {year.months.map((m) => (
            <div key={m.month} className={`lg-col ${m.month === thisMonth ? 'on' : ''}`}>
              <div className="lg-bars">
                <i className="in" style={{ height: `${(m.income / max) * 100}%` }} />
                <span className="lg-stack">
                  <i className="save" style={{ height: `${(m.saving / max) * 100}%` }} />
                  <i className="out" style={{ height: `${(m.expense / max) * 100}%` }} />
                </span>
              </div>
              <small>{m.month}월</small>
            </div>
          ))}
        </div>
        <div className="lg-sheet lg-scroll">
          <table className="lg-mini">
            <thead><tr><th>월</th><th className="r">수입</th><th className="r">지출</th><th className="r">저축</th><th className="r">잔액</th></tr></thead>
            <tbody>
              {year.months.map((m) => (
                <tr key={m.month} className={m.month === thisMonth ? 'on' : ''}>
                  <td>{m.month}월</td>
                  <td className="r ui-num lg-c-in">{m.income ? won(m.income) : '-'}</td>
                  <td className="r ui-num lg-c-out">{m.expense ? won(m.expense) : '-'}</td>
                  <td className="r ui-num lg-c-save">{m.saving ? won(m.saving) : '-'}</td>
                  <td className={`r ui-num ${m.left < 0 ? 'lg-neg' : ''}`}>{m.income || m.expense || m.saving ? won(m.left) : '-'}</td>
                </tr>
              ))}
            </tbody>
            <tfoot><tr><td>합계</td><td className="r ui-num">{won(year.total.income)}</td><td className="r ui-num">{won(year.total.expense)}</td><td className="r ui-num">{won(year.total.saving)}</td><td className={`r ui-num ${year.total.left < 0 ? 'lg-neg' : ''}`}>{won(year.total.left)}</td></tr></tfoot>
          </table>
        </div>
      </section>

      <section className="lg-card lg-span">
        <div className="lg-card-head"><h2>카테고리별 월 사용액</h2><span className="lg-muted">저축 포함 · {year.year}년</span></div>
        <div className="lg-sheet lg-scroll">
          <table className="lg-mini lg-cat">
            <thead><tr><th>카테고리</th>{Array.from({ length: 12 }, (_, i) => <th key={i} className={`r ${i + 1 === thisMonth ? 'on' : ''}`}>{i + 1}월</th>)}<th className="r">합계</th></tr></thead>
            <tbody>
              {year.categories.map((c) => (
                <tr key={c.category}>
                  <td>{c.category}</td>
                  {c.months.map((v, i) => <td key={i} className={`r ui-num ${i + 1 === thisMonth ? 'on' : ''} ${v ? '' : 'lg-zero'}`}>{v ? won(v) : '-'}</td>)}
                  <td className="r ui-num"><b>{c.total ? won(c.total) : '-'}</b></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  )
}

// ===== 자산 =====
function AssetForm({ data, asset, onDone, onCancel }) {

  const [f, setF] = useState(() => ({ id: asset?.id ?? null, type: asset?.type || '예금/적금', name: asset?.name || '', institution: asset?.institution || '', startAmount: commas(asset?.startAmount ?? ''), memo: asset?.memo || '' }))
  const [err, setErr] = useState('')
  const [busy, setBusy] = useState(false)
  const set = (k, v) => setF((x) => ({ ...x, [k]: v }))

  const save = async (e) => {
    e.preventDefault()
    setBusy(true)
    const res = await post(`/api/couple/ledger/asset?month=${data.month}`, { ...f, startAmount: digits(f.startAmount) || 0 })
    setBusy(false)
    if (!res.success) { setErr(res.message || '저장하지 못했어요.'); return }
    onDone(res, f.id ? '자산을 고쳤어요' : '자산을 넣었어요')
  }

  const remove = async () => {
    if (!window.confirm(`'${f.name}' 자산을 지울까요? 이 자산에 넣은 저축 기록은 그대로 남아요.`)) return
    setBusy(true)
    const res = await post(`/api/couple/ledger/asset/${f.id}/delete?month=${data.month}`)
    setBusy(false)
    if (!res.success) { setErr(res.message || '지우지 못했어요.'); return }
    onDone(res, '자산을 지웠어요')
  }

  return (
    <form className="lg-asset-form" onSubmit={save}>
      <label className="lg-field"><span>유형</span>
        <select value={f.type} onChange={(e) => set('type', e.target.value)}>{data.assetTypes.map((t) => <option key={t}>{t}</option>)}</select>
      </label>
      <label className="lg-field"><span>자산명</span><input value={f.name} maxLength={40} onChange={(e) => set('name', e.target.value)} placeholder="예: 청년미래적금" required /></label>
      <label className="lg-field"><span>기관</span><input value={f.institution} maxLength={40} onChange={(e) => set('institution', e.target.value)} placeholder="선택" /></label>
      <label className="lg-field"><span>{f.type === '대출/부채' ? '남은 대출' : '시작 금액'}</span><input inputMode="numeric" value={f.startAmount} onChange={(e) => set('startAmount', commas(e.target.value))} placeholder="0" /></label>
      <label className="lg-field lg-wide-2"><span>메모</span><input value={f.memo} maxLength={200} onChange={(e) => set('memo', e.target.value)} placeholder="선택" /></label>
      {err && <p className="lg-err">{err}</p>}
      <div className="lg-form-btns">
        {f.id && <button type="button" className="ui-btn ui-btn-sub lg-del" disabled={busy} onClick={remove}>지우기</button>}
        <button type="button" className="ui-btn ui-btn-sub" onClick={onCancel}>취소</button>
        <button type="submit" className="ui-btn lg-save" disabled={busy}>{f.id ? '고치기' : '넣기'}</button>
      </div>
    </form>
  )
}

function AssetTab({ data, onChanged }) {

  const w = data.worth
  const [edit, setEdit] = useState(null)   // null · 'new' · asset
  const maxType = Math.max(1, ...w.byType.map((t) => t.amount))

  return (
    <div className="lg-asset">
      <div className="lg-kpis lg-kpis-3">
        <div><span>총자산</span><b className="ui-num">{won(w.totalAsset)}<small>원</small></b></div>
        <div><span>총부채</span><b className="ui-num lg-c-out">{won(w.totalDebt)}<small>원</small></b></div>
        <div className="lg-kpi-main"><span>순자산</span><b className="ui-num">{won(w.net)}<small>원</small></b></div>
      </div>

      <section className="lg-card lg-span">
        <div className="lg-card-head">
          <h2>자산 목록</h2>
          {edit === null && <button type="button" className="ui-btn ui-btn-sub lg-sm" onClick={() => setEdit('new')}>+ 자산 넣기</button>}
        </div>
        {edit === 'new' && <AssetForm data={data} onCancel={() => setEdit(null)} onDone={(res, msg) => { setEdit(null); onChanged(res, msg) }} />}
        {w.assets.length === 0 && edit === null && <p className="lg-muted">아직 넣은 자산이 없어요.</p>}
        <ul className="lg-assets">
          {w.assets.map((a) => (
            edit && edit !== 'new' && edit.id === a.id
              ? <li key={a.id} className="lg-asset-editing"><AssetForm data={data} asset={a} onCancel={() => setEdit(null)} onDone={(res, msg) => { setEdit(null); onChanged(res, msg) }} /></li>
              : (
                <li key={a.id}>
                  <button type="button" onClick={() => setEdit(a)}>
                    <i className={`lg-type ${a.debt ? 'debt' : ''}`}>{a.type}</i>
                    <span className="lg-a-main"><b>{a.name}</b><small>{[a.institution, a.memo].filter(Boolean).join(' · ') || '눌러서 고치기'}</small></span>
                    <span className="lg-a-nums">
                      <b className={`ui-num ${a.debt ? 'lg-c-out' : ''}`}>{won(a.current)}원</b>
                      <small className="ui-num">시작 {won(a.startAmount)} {a.debt ? '- 상환' : '+ 저축'} {won(a.saved)}</small>
                    </span>
                  </button>
                </li>
              )
          ))}
        </ul>
        <p className="lg-note">저축을 기록할 때 "넣은 자산"을 고르면 현재 금액에 자동으로 더해져요. 대출은 남은 금액을 적고, 상환을 저축으로 기록하면 빠져요.</p>
      </section>

      <section className="lg-card">
        <div className="lg-card-head"><h2>유형별 자산</h2></div>
        <ul className="lg-types">
          {w.byType.map((t) => (
            <li key={t.type} className={t.amount ? '' : 'zero'}>
              <span>{t.type}</span>
              <div className="lg-bar" aria-hidden="true"><i style={{ width: `${(t.amount / maxType) * 100}%` }} /></div>
              <b className="ui-num">{won(t.amount)}</b>
            </li>
          ))}
        </ul>
      </section>

      <section className="lg-card">
        <div className="lg-card-head"><h2>월말 순자산</h2><span className="lg-muted">저축 기록으로 자동 계산</span></div>
        {w.trend.length === 0 ? <p className="lg-muted">아직 계산할 기록이 없어요.</p> : (
          <>
            {w.trend.length > 1 && <Spark values={w.trend.map((t) => t.net)} width={300} height={70} area className="lg-trend" tone="up" />}
            <ul className="lg-trend-list">
              {[...w.trend].reverse().map((t) => (
                <li key={t.month}><span>{monthLabel(t.month)}</span><b className="ui-num">{won(t.net)}원</b></li>
              ))}
            </ul>
          </>
        )}
      </section>
    </div>
  )
}

// ===== 설정 (카테고리 · 예산) =====
function CatRow({ data, cat, kind, onChanged }) {

  const [name, setName] = useState(cat?.name || '')
  const [budget, setBudget] = useState(commas(cat?.budget ?? ''))
  const [busy, setBusy] = useState(false)
  const [err, setErr] = useState('')
  const dirty = !cat || name !== cat.name || digits(budget) !== digits(cat.budget ?? '')

  const save = async (e) => {
    e?.preventDefault()
    if (!name.trim() || !dirty) return
    setBusy(true)
    const res = await post(`/api/couple/ledger/category?month=${data.month}`, { id: cat?.id ?? null, kind, name, budget: digits(budget) })
    setBusy(false)
    if (!res.success) { setErr(res.message || '저장하지 못했어요.'); return }
    setErr('')
    if (!cat) { setName(''); setBudget('') }
    onChanged(res, cat ? '저장했어요' : '카테고리를 넣었어요')
  }

  const remove = async () => {
    if (!window.confirm(`'${cat.name}' 카테고리를 지울까요? 지난 기록의 카테고리 글자는 그대로 남아요.`)) return
    setBusy(true)
    const res = await post(`/api/couple/ledger/category/${cat.id}/delete?month=${data.month}`)
    setBusy(false)
    if (res.success) onChanged(res, '카테고리를 지웠어요')
    else setErr(res.message || '지우지 못했어요.')
  }

  return (
    <li className={cat ? '' : 'lg-cat-new'}>
      <form onSubmit={save}>
        <input value={name} maxLength={30} onChange={(e) => setName(e.target.value)} placeholder="새 카테고리" aria-label="카테고리 이름" />
        {kind === '지출' && <input className="lg-budget-in ui-num" inputMode="numeric" value={budget} onChange={(e) => setBudget(commas(e.target.value))} placeholder="예산 없음" aria-label={`${name} 월 예산`} />}
        <span className="lg-cat-btns">
          {(dirty && name.trim()) ? <button type="submit" className="ui-btn lg-sm" disabled={busy}>{cat ? '저장' : '넣기'}</button>
            : cat ? <button type="button" className="lg-icon-btn" onClick={remove} disabled={busy} aria-label={`${cat.name} 지우기`}><Icon name="close" size={16} /></button> : null}
        </span>
      </form>
      {err && <p className="lg-err">{err}</p>}
    </li>
  )
}

function SettingTab({ data, onChanged }) {
  const total = data.categories.expense.reduce((s, c) => s + Number(c.budget || 0), 0)
  return (
    <div className="lg-setting">
      <section className="lg-card">
        <div className="lg-card-head"><h2>지출 카테고리 · 월 예산</h2><span className="lg-muted ui-num">합계 {won(total)}원</span></div>
        <div className="lg-cat-head"><span>카테고리</span><span>월 예산</span><span /></div>
        <ul className="lg-cats">
          {data.categories.expense.map((c) => <CatRow key={`${c.id}-${c.name}-${c.budget}`} data={data} cat={c} kind="지출" onChanged={onChanged} />)}
          <CatRow data={data} kind="지출" onChanged={onChanged} />
        </ul>
        <p className="lg-note">이름을 바꾸면 지난 기록의 카테고리도 같이 바뀌어요. 예산을 비우면 "예산 없음"이에요.</p>
      </section>
      <section className="lg-card">
        <div className="lg-card-head"><h2>수입 카테고리</h2></div>
        <ul className="lg-cats lg-cats-in">
          {data.categories.income.map((c) => <CatRow key={`${c.id}-${c.name}`} data={data} cat={c} kind="수입" onChanged={onChanged} />)}
          <CatRow data={data} kind="수입" onChanged={onChanged} />
        </ul>
      </section>
    </div>
  )
}

// ===== 페이지 =====
function LedgerPage() {

  const [params, setParams] = useSearchParams()
  const [data, setData] = useState(null)
  const [error, setError] = useState('')
  const [tab, setTab] = useState(() => (TABS.some(([v]) => v === params.get('tab')) ? params.get('tab') : 'tx'))
  const [editing, setEditing] = useState(null)
  const [sheetOpen, setSheetOpen] = useState(false)
  const [busy, setBusy] = useState(false)
  const [toast, setToast] = useState('')
  const month = params.get('month') || ''

  useEffect(() => {
    let ignore = false
    fetch(`/api/couple/ledger${month ? `?month=${month}` : ''}`)
      .then((r) => r.json())
      .then((json) => {
        if (ignore) return
        if (json.success) { setData(json); setError('') } else setError(json.message || '가계부를 열지 못했어요.')
      })
      .catch(() => { if (!ignore) setError('가계부를 열지 못했어요.') })
    return () => { ignore = true }
  }, [month])

  useEffect(() => { if (!toast) return undefined; const t = setTimeout(() => setToast(''), 2200); return () => clearTimeout(t) }, [toast])

  // 아래 창이 열려 있으면 뒤 화면이 같이 움직이지 않게
  useEffect(() => {
    if (!sheetOpen) return undefined
    const prev = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    const onKey = (e) => { if (e.key === 'Escape') { setSheetOpen(false); setEditing(null) } }
    window.addEventListener('keydown', onKey)
    return () => { document.body.style.overflow = prev; window.removeEventListener('keydown', onKey) }
  }, [sheetOpen])

  const go = (m) => { setEditing(null); setParams((p) => { const n = new URLSearchParams(p); n.set('month', m); return n }, { replace: true }) }
  const pickTab = (v) => { setTab(v); setParams((p) => { const n = new URLSearchParams(p); n.set('tab', v); return n }, { replace: true }) }
  const applied = (res, msg) => { setData(res); setToast(msg) }

  const pick = (t) => { setEditing(t); if (!isWide()) setSheetOpen(true) }
  const closeSheet = () => { setSheetOpen(false); setEditing(null) }

  const removeTx = async (t) => {
    if (!window.confirm(`${t.date} ${t.content || t.category} ${won(t.amount)}원 기록을 지울까요?`)) return
    setBusy(true)
    const res = await post(`/api/couple/ledger/tx/${t.id}/delete?month=${data.month}`)
    setBusy(false)
    if (!res.success) { setToast(res.message || '지우지 못했어요.'); return }
    setEditing(null)
    setSheetOpen(false)
    applied(res, '지웠어요')
  }

  if (error) {
    return (
      <div className="ui-page lg-page">
        <Link to="/couple" className="lg-back"><Icon name="back" size={18} />커플</Link>
        <div className="lg-card lg-empty"><p>{error}</p></div>
      </div>
    )
  }

  if (!data) return <div className="ui-page lg-page"><div className="lg-skel" aria-busy="true" /></div>

  const s = data.summary
  const form = (
    <TxForm
      key={`${editing?.id ?? 'new'}-${data.month}`}
      data={data} editing={editing} busy={busy} setBusy={setBusy} sheet={sheetOpen}
      onSaved={(res, msg) => { applied(res, msg); if (editing) setEditing(null); if (sheetOpen) setSheetOpen(false) }}
      onCancel={closeSheet} onDelete={removeTx}
    />
  )

  return (
    <div className="ui-page lg-page">
      <header className="lg-top">
        <Link to="/couple" className="lg-back"><Icon name="back" size={18} /><span>커플</span></Link>
        <h1>📒 우리 가계부</h1>
        <div className="lg-monthnav">
          <button type="button" onClick={() => go(shiftMonth(data.month, -1))} aria-label="이전 달"><Icon name="back" size={18} /></button>
          <b>{monthLabel(data.month)}</b>
          <button type="button" onClick={() => go(shiftMonth(data.month, 1))} aria-label="다음 달"><Icon name="chevron" size={18} /></button>
          {data.month !== data.today.slice(0, 7) && <button type="button" className="lg-today" onClick={() => go(data.today.slice(0, 7))}>이번 달</button>}
        </div>
      </header>

      <div className="lg-kpis">
        <div><span>수입</span><b className="ui-num lg-c-in">{won(s.income)}</b></div>
        <div><span>지출</span><b className="ui-num lg-c-out">{won(s.expense)}</b></div>
        <div><span>저축</span><b className="ui-num lg-c-save">{won(s.saving)}</b></div>
        <div className="lg-kpi-main"><span>남은 돈</span><b className={`ui-num ${s.left < 0 ? 'lg-neg' : ''}`}>{won(s.left)}</b></div>
        <div><span>저축률</span><b className="ui-num">{s.savingRate == null ? '-' : `${s.savingRate}%`}</b></div>
      </div>

      <nav className="lg-tabs" role="tablist" aria-label="가계부 시트">
        {TABS.map(([v, label]) => (
          <button key={v} type="button" role="tab" aria-selected={tab === v} className={tab === v ? 'on' : ''} onClick={() => pickTab(v)}>
            {label}{v === 'tx' && <small>{s.count}</small>}
          </button>
        ))}
      </nav>

      {tab === 'tx' ? (
        <div className="lg-tx-layout">
          <div className="lg-tx-main lg-card"><TxTab data={data} onPick={pick} pickedId={editing?.id} /></div>
          <aside className="lg-tx-side lg-wide">{form}</aside>
        </div>
      ) : tab === 'month' ? <MonthTab data={data} />
        : tab === 'asset' ? <AssetTab data={data} onChanged={applied} />
          : <SettingTab data={data} onChanged={applied} />}

      {/* 휴대폰 · 앱: 오른쪽 아래 + → 아래에서 올라오는 입력 창 */}
      {tab === 'tx' && !sheetOpen && (
        <button type="button" className="lg-fab lg-narrow" onClick={() => { setEditing(null); setSheetOpen(true) }} aria-label="기록하기"><span aria-hidden="true">+</span></button>
      )}
      {sheetOpen && (
        <div className="lg-sheet-wrap lg-narrow" role="dialog" aria-modal="true" aria-label={editing ? '기록 고치기' : '기록하기'}>
          <button type="button" className="lg-dim" onClick={closeSheet} aria-label="닫기" />
          <div className="lg-bottom">{form}</div>
        </div>
      )}

      {toast && <p className="lg-toast" role="status">{toast}</p>}
    </div>
  )
}

export default LedgerPage

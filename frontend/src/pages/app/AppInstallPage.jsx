// ============================================
// 앱 설치 (주소: /app, 로그인 없이 누구나) — 스토어 없이 홈 화면에 앱으로 설치(PWA)
// - PC: 검정 판에 QR 코드(public/app-qr.svg = https://sklabs1037.com/app)
//       → 휴대폰 카메라로 찍으면 이 화면이 휴대폰에서 열림
// - 휴대폰: 기기에 맞는 방법이 바로 나옴 (pwa.js installMode)
//    · 안드로이드 크롬 등 → [설치하기] 버튼 한 번
//    · 아이폰 → 공유 → 홈 화면에 추가 3단계 (애플이 버튼 설치를 막아 둠)
//    · 카카오톡 · 인스타 등 앱 안 브라우저 → 바깥 브라우저로 열기 (여기서는 설치가 안 됨)
//    · 이미 앱으로 열었으면 → 알림 켜기 안내
// - 들어오는 길: 내 메뉴 "앱 설치" · 홈 맨 아래 칸 · 하단 정보의 "앱 설치"
// ============================================
import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import Icon from '../../components/ui/Icon'
import { useMe } from '../../lib/me'
import { inAppBrowser, installMode, isIos, isMobile, onPwaChange, openOutsideUrl, promptInstall } from '../../pwa'
import './AppInstallPage.css'

const APP_URL = 'https://sklabs1037.com/app'

const PERKS = [
  ['아이콘 한 번에', '홈 화면에서 바로 열려요'],
  ['앱을 닫아도 알림', '예측 결과 · 가격 알림이 와요'],
  ['설치 파일 없음', '용량이 거의 들지 않고 늘 최신이에요'],
]

// 순서대로 따라 하는 단계 (번호가 뜻이 있는 목록)
function Steps({ items }) {
  return (
    <ol className="ins-steps">
      {items.map((item, i) => (
        <li key={i}><b className="ui-num" aria-hidden="true">{i + 1}</b><span>{item}</span></li>
      ))}
    </ol>
  )
}

// 아이폰 Safari는 iOS 26부터 공유 버튼이 주소창 옆 ··· 안으로 들어갔음 (예전 iOS는 아래쪽에 바로 보임) → 둘 다 안내
const IOS_STEPS = [
  <>Safari에서 이 화면을 열고 <b>공유</b> <Icon name="share" size={17} title="공유 버튼" />를 눌러요. 안 보이면 주소창 옆 <b>···</b>를 먼저 눌러요.</>,
  <>목록을 아래로 내려 <b>홈 화면에 추가</b>를 골라요.</>,
  <>오른쪽 위 <b>추가</b>를 누르면 홈 화면에 SKLabs 아이콘이 생겨요.</>,
]

const ANDROID_STEPS = [
  <>크롬에서 이 화면을 열어요. QR 코드를 찍으면 바로 열려요.</>,
  <><b>SKLabs 설치하기</b>를 누르고, 뜨는 창에서 <b>설치</b>를 눌러요.</>,
]

function AppInstallPage() {

  const { user } = useMe()
  const [mode, setMode] = useState(installMode)   // 'installed' | 'prompt' | 'ios' | null
  const [copied, setCopied] = useState(false)
  const [done, setDone] = useState(false)

  // 브라우저가 "설치할 수 있어요" 신호를 늦게 줄 수 있어서, 바뀌면 다시 확인
  useEffect(() => onPwaChange(() => setMode(installMode())), [])

  const mobile = isMobile()
  const inApp = inAppBrowser()                       // 카카오톡 · 인스타 등 (없으면 null)
  const outside = inApp ? openOutsideUrl(APP_URL) : null
  const installed = mode === 'installed' || done
  const browser = isIos() ? 'Safari' : '크롬'

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(APP_URL)
      setCopied(true)
      setTimeout(() => setCopied(false), 2000)
    } catch {
      setCopied(false)
    }
  }

  const install = async () => {
    if (await promptInstall()) setDone(true)
  }

  const copyButton = (
    <button type="button" className="ins-btn ins-btn-sub" onClick={copy}>{copied ? '복사했어요' : '링크 복사'}</button>
  )

  // 검정 판에 들어갈 제목 · 설명 · 버튼 (상태마다 다름)
  let title = 'SKLabs 앱으로 받기'
  let desc
  let actions = null

  if (installed) {
    // 알림 종은 로그인한 사람에게만 보이므로 안내도 다르게
    const bell = user
      ? '위쪽 종 모양을 눌러 알림을 켜면 앱을 닫아도 예측 결과와 가격 알림이 와요.'
      : '로그인한 뒤 위쪽 종 모양을 눌러 알림을 켜면 앱을 닫아도 예측 결과와 가격 알림이 와요.'
    if (mode === 'installed') {
      title = '앱으로 쓰고 있어요'
      desc = `지금처럼 SKLabs 아이콘으로 열면 돼요. ${bell}`
    } else {
      // 방금 이 브라우저에서 설치함 (아직 브라우저 화면)
      title = '설치했어요'
      desc = mobile
        ? `홈 화면이나 앱 목록에 SKLabs 아이콘이 생겨요. 이제 그 아이콘으로 열면 돼요. ${bell}`
        : `이 컴퓨터에 SKLabs 앱이 생겼어요. 시작 메뉴나 바탕 화면의 아이콘으로 열면 돼요. ${bell}`
    }
    actions = <Link to="/" className="ins-btn">홈으로</Link>
  } else if (!mobile) {
    desc = '휴대폰 카메라로 QR 코드를 찍으면 이 화면이 휴대폰에서 열려요. 스토어를 거치지 않고 바로 설치돼요.'
    actions = (
      <>
        {mode === 'prompt' && <button type="button" className="ins-btn" onClick={install}>이 컴퓨터에 설치하기</button>}
        {copyButton}
      </>
    )
  } else if (inApp) {
    title = `${inApp} 안에서는 설치가 안 돼요`
    desc = outside
      ? `${browser}로 열어서 설치해 주세요.`
      : `오른쪽 위 메뉴에서 "${browser}로 열기"를 누르거나, 링크를 복사해 ${browser} 주소창에 붙여 넣어 주세요.`
    actions = (
      <>
        {outside && <a href={outside} className="ins-btn">{browser}로 열기</a>}
        {copyButton}
      </>
    )
  } else if (mode === 'prompt') {
    desc = '버튼 한 번이면 홈 화면에 아이콘이 생겨요. 스토어를 거치지 않아요.'
    actions = <button type="button" className="ins-btn" onClick={install}>SKLabs 설치하기</button>
  } else if (mode === 'ios') {
    desc = '아이폰은 아래 3단계로 홈 화면에 추가해요. 스토어를 거치지 않아요.'
  } else {
    desc = '브라우저 메뉴에서 설치해요. 스토어를 거치지 않아요.'
  }

  return (
    <main className="ui-page ins">

      {/* 검정 판: 제목 + 지금 할 일 (PC는 오른쪽에 QR 코드) */}
      <header className={`ins-hero ${mobile ? '' : 'ins-hero-qr'}`}>
        <div className="ins-hero-main">
          <img src="/icon-192.png" alt="" className="ins-icon" width="56" height="56" />
          <h1>{title}</h1>
          <p>{desc}</p>
          {actions && <div className="ins-actions">{actions}</div>}
        </div>
        {!mobile && (
          <div className="ins-qr">
            <img src="/app-qr.svg" alt="sklabs1037.com/app 으로 가는 QR 코드" width="176" height="176" />
            <span>휴대폰 카메라로 찍기</span>
          </div>
        )}
      </header>

      {/* PC: 휴대폰 종류별 방법을 나란히 */}
      {!mobile && !installed && (
        <div className="ins-cards">
          <section className="ui-card">
            <h2 className="ui-card-title ins-card-title">안드로이드</h2>
            <Steps items={ANDROID_STEPS} />
          </section>
          <section className="ui-card">
            <h2 className="ui-card-title ins-card-title">아이폰</h2>
            <Steps items={IOS_STEPS} />
          </section>
        </div>
      )}
      {!mobile && !installed && mode !== 'prompt' && (
        <p className="ui-muted ins-note">이 컴퓨터에 설치하려면 크롬 · 엣지 주소창 오른쪽의 설치 아이콘을 누르세요.</p>
      )}

      {/* 휴대폰: 내 기기에 맞는 방법만 */}
      {mobile && !installed && !inApp && mode === 'ios' && (
        <section className="ui-card">
          <h2 className="ui-card-title ins-card-title">아이폰에 추가하는 방법</h2>
          <Steps items={IOS_STEPS} />
        </section>
      )}
      {mobile && !installed && !inApp && mode === null && (
        <section className="ui-card">
          <h2 className="ui-card-title ins-card-title">브라우저 메뉴에서 설치하는 방법</h2>
          <Steps
            items={[
              <>화면 오른쪽 위(또는 아래)의 <b>메뉴</b>를 열어요.</>,
              <><b>앱 설치</b> 또는 <b>홈 화면에 추가</b>를 눌러요.</>,
            ]}
          />
          <p className="ui-muted ins-note">메뉴에 안 보이면 이미 설치했거나, 이 브라우저가 설치를 지원하지 않는 경우예요. 크롬에서 열어 보세요.</p>
        </section>
      )}

      <ul className="ins-perks" aria-label="앱으로 쓰면 좋은 점">
        {PERKS.map(([name, text]) => (
          <li key={name}><b>{name}</b><span>{text}</span></li>
        ))}
      </ul>

    </main>
  )
}

export default AppInstallPage

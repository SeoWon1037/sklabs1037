// ============================================
// 앱인토스 안에서만 쓰는 준비 (main.jsx가 화면을 그리기 전에 한 번)
// 1) /api 요청 → https://sklabs1037.com/api (fetch · sendBeacon 모두)
// 2) 핀치 줌(손가락으로 확대 · 축소) 막기 — 체크리스트 "지도 등을 빼고 비활성화"
// 3) 바깥 사이트 링크(언론사 기사 등)는 화면 안에서 열지 않고 SDK의 openURL로 — 체크리스트 "토스 도메인 밖 콘텐츠를 렌더링하지 않아요"
// ※ 이 파일은 IS_TOSS일 때만 불러옴 (main.jsx의 동적 import) → 지금 사이트 빌드에는 들어가지 않음
// ============================================
import { Device } from '@apps-in-toss/web-framework'
import { API_ORIGIN } from './env'

const toServer = (url) => (typeof url === 'string' && url.startsWith('/api') ? API_ORIGIN + url : url)

export function installTossRuntime() {

  // 1) 우리 서버 주소 붙이기
  //    + 👋 손님 열쇠(142): 쿠키가 서버에 안 가서 머리글로 "누구인지" 알려줌 (X-SKL-Key · 기기에 저장된 값)
  const rawFetch = window.fetch.bind(window)
  window.fetch = (input, init) => {
    if (typeof input !== 'string' || !input.startsWith('/api')) return rawFetch(input, init)
    const headers = new Headers(init?.headers || {})
    headers.set('X-SKL-Client', 'toss')
    let key = null
    try { key = localStorage.getItem('skl_key') } catch { /* 저장소 없음 */ }
    if (key) headers.set('X-SKL-Key', key)
    return rawFetch(toServer(input), { ...init, headers })
  }

  // sendBeacon은 다른 주소로 보낼 때 쿠키를 꼭 같이 보내려 해서 서버 허용(CORS)에 걸림 → 같은 일을 하는 fetch(keepalive)로 대신
  if (navigator.sendBeacon) {
    navigator.sendBeacon = (url, data) => {
      window.fetch(url, { method: 'POST', body: data, keepalive: true }).catch(() => {})
      return true
    }
  }

  // 2) 확대 막기 (viewport 태그로만 제어됨)
  const viewport = document.querySelector('meta[name="viewport"]')
  if (viewport) viewport.setAttribute('content', 'width=device-width, initial-scale=1, maximum-scale=1, user-scalable=no')

  // 3) 바깥 링크는 기기의 브라우저로
  document.addEventListener('click', (e) => {
    const a = e.target instanceof Element ? e.target.closest('a[href]') : null
    if (!a) return
    let url
    try { url = new URL(a.href, window.location.href) } catch { return }
    if (!/^https?:$/.test(url.protocol) || url.origin === window.location.origin) return
    e.preventDefault()
    // 토스 앱 밖(내 컴퓨터 시험)에서는 SDK가 바로 오류를 던짐 → 아무 일도 안 하고 넘어감
    try { Promise.resolve(Device.openURL(url.href)).catch(() => {}) } catch { /* 토스 앱 안이 아님 */ }
  }, true)

}

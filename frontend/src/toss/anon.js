// ============================================
// 📲 토스 사용자 식별키(anonKey)로 자동 연결 (144)
// - 앱인토스 체크리스트: 토스 로그인 외의 로그인 방식은 쓰지 않음 · 사용자 식별키로 기록 유지
// - 그래서 로그인 화면 없이, 앱을 열면 이 기기의 토스 사용자 → 우리 비회원 계정으로 바로 연결
//   1) 저장된 열쇠(skl_key)가 살아 있으면 끝
//   2) 없거나 만료면 User.getAnonymousKey() → POST /api/user/guest/toss { hash } → 열쇠 저장
// - 같은 토스 사용자는 앱을 지우거나 기기를 바꿔도 같은 식별키 → 같은 계정 · 기록
// ※ 이 파일은 앱인토스 빌드에서만 불러옴 (main.jsx · TossLoginPage 의 동적 import)
// ============================================
import { User } from '@apps-in-toss/web-framework'

const KEY = 'skl_key'
let running = null

const readKey = () => { try { return localStorage.getItem(KEY) } catch { return null } }
const saveKey = (v) => { try { v ? localStorage.setItem(KEY, v) : localStorage.removeItem(KEY) } catch { /* 저장소 없음 */ } }

async function loggedIn() {
  try {
    const res = await fetch('/api/user/me')
    const data = await res.json()
    return Boolean(data.loggedIn)
  } catch {
    return null   // 서버가 안 받음 → 모름
  }
}

async function connect() {

  if (readKey()) {
    const ok = await loggedIn()
    if (ok !== false) return ok === true   // 살아 있음(또는 서버가 잠깐 안 됨 → 열쇠는 그대로 둠)
    saveKey(null)                          // 만료 · 정리된 계정
  }

  let hash
  try {
    const result = await User.getAnonymousKey()
    hash = result?.hash
  } catch {
    return false   // 토스 앱 밖 · 너무 예전 토스 앱
  }
  if (!hash) return false

  try {
    const res = await fetch('/api/user/guest/toss', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ hash }),
    })
    const data = await res.json()
    if (!data.success || !data.key) return false
    saveKey(data.key)
    window.dispatchEvent(new Event('sklabs:user-updated'))   // 상단바 · 화면이 로그인 정보를 다시 불러옴
    return true
  } catch {
    return false
  }
}

/** 연결됐으면 true. 여러 곳에서 불러도 한 번만 돎 */
export function connectTossUser({ retry = false } = {}) {
  if (!running || retry) running = connect().finally(() => { if (retry) running = null })
  return running
}

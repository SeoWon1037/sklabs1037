// ============================================
// 로그인 상태 한 곳에서 (상단바 · 하단 탭 · 약관 동의 창이 같이 씀)
// - App이 화면(주소)이 바뀔 때마다 refreshMe()를 한 번 부름 → GET /api/user/me 결과를 여기에 담아 두고 나눠 씀
// - 관리자 여부(GET /api/admin/check)는 회원이 바뀔 때만 한 번 (예전에는 화면을 옮길 때마다 다시 물어봄)
// - 로그인 안 한 사람에게는 로그인이 필요한 요청을 아예 보내지 않게, 부품들은 여기의 user를 보고 정함
// - 쓰는 법: const { ready, user, admin } = useMe()   (ready = 한 번이라도 확인했는지)
// ============================================
import { useSyncExternalStore } from 'react'

import { IS_TOSS } from '../toss/env'

let state = { ready: false, user: null, admin: false, couple: false }
let adminFor = null   // 관리자 여부를 확인해 둔 회원 번호
let coupleFor = null  // 커플 기능 사용 여부를 확인해 둔 회원 번호
let seq = 0           // 늦게 도착한 예전 응답이 새 응답을 덮어쓰지 않게
const listeners = new Set()

// 바뀐 게 있을 때만 알림 (화면을 옮길 때마다 쓸데없이 다시 그리지 않게)
function apply(user, admin, couple = state.couple) {
  const same = state.ready && state.admin === admin && state.couple === couple && JSON.stringify(state.user) === JSON.stringify(user)
  if (same) return
  state = { ready: true, user, admin, couple }
  listeners.forEach((l) => l())
}

function checkAdmin(id) {
  fetch('/api/admin/check')
    .then((res) => res.json())
    .then((check) => {
      if (state.user?.id !== id) return
      adminFor = id
      apply(state.user, Boolean(check.admin))
    })
    .catch(() => {})
}

// 커플 기능을 쓸 수 있는 회원인지 (둘만 — 서버가 정함). 회원이 바뀔 때만 한 번 · 토스 미니앱에서는 안 씀
function checkCouple(id) {
  if (IS_TOSS) return
  fetch('/api/couple/access')
    .then((res) => res.json())
    .then((r) => {
      if (state.user?.id !== id) return
      coupleFor = id
      apply(state.user, state.admin, Boolean(r.allowed))
    })
    .catch(() => {})
}

export function refreshMe() {
  const mine = ++seq
  return fetch('/api/user/me')
    .then((res) => res.json())
    .then((data) => {
      if (mine !== seq) return
      const user = data.loggedIn ? data.user : null
      apply(user, Boolean(user) && adminFor === user.id && state.admin, Boolean(user) && coupleFor === user.id && state.couple)
      if (user && adminFor !== user.id) checkAdmin(user.id)
      if (user && coupleFor !== user.id) checkCouple(user.id)
    })
    .catch(() => { if (mine === seq) apply(null, false, false) })   // 서버가 꺼져 있으면 로그아웃 상태로
}

const subscribe = (l) => { listeners.add(l); return () => listeners.delete(l) }
const snapshot = () => state

export function useMe() {
  return useSyncExternalStore(subscribe, snapshot)
}

// 로그아웃 → 홈으로 (화면을 새로 받아서 로그인 정보가 남지 않게)
// 🚪 웹 비회원은 로그아웃하면 계정이 지워져서(145) 먼저 확인 창 (GuestLogoutDialog 가 받아서 보여 줌)
export async function logout({ confirmed = false } = {}) {
  if (!confirmed && !IS_TOSS && state.user?.guest) {
    window.dispatchEvent(new Event('sklabs:guest-logout'))
    return
  }
  try { await fetch('/api/user/logout', { method: 'POST' }) } finally {
    if (IS_TOSS) { try { localStorage.removeItem('skl_key') } catch { /* 저장소 없음 */ } }   // 👋 비회원 열쇠도 지움
    window.location.assign('/')
  }
}

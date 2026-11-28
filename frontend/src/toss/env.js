// ============================================
// 앱인토스(토스 미니앱)용 빌드인지 구분
// - `npm run build:toss` 로 만들 때만 켜짐 (vite.config.js가 '1'로 채움) — 지금 사이트(sklabs1037.com) 빌드에서는 항상 꺼짐
// - 켜졌을 때 달라지는 것: 밝은 화면 고정 · 상단바 · 앱 설치 길 · 자체 로그인 · 관리자 화면 숨김, /api 는 우리 서버 전체 주소로
// ============================================
export const IS_TOSS = import.meta.env.VITE_TOSS === '1'

// 미니앱 화면은 토스 도메인(…tossmini.com)에서 열려서, 우리 서버는 전체 주소로 불러야 함
export const API_ORIGIN = 'https://sklabs1037.com'

// ============================================
// 앱인토스(토스 미니앱) 설정 — `npm run build:toss` 가 읽어서 .ait 파일을 만듦
// - appName: 앱인토스 콘솔에 등록한 이름과 똑같아야 업로드됨 (등록 후 바꿀 수 없음)
// - webBundleDir: vite가 앱인토스용으로 만든 화면 폴더 (vite.config.js의 --mode toss → dist-toss)
// - 상단바는 토스 것을 씀: 뒤로가기만 켜고 우리 로고 · 홈 버튼은 쓰지 않음 (체크리스트: 파트너 자체 로고 금지)
// - permissions: 쓰는 기기 권한 (지금은 없음 — 위치 · 카메라 · 알림 등을 쓰지 않음)
// ============================================
import { defineConfig } from '@apps-in-toss/web-framework/config'

export default defineConfig({
  appName: 'sklabs1037',
  permissions: [],
  navigationBar: {
    withBackButton: true,
    withHomeButton: false,
  },
  webBundleDir: 'dist-toss',
})

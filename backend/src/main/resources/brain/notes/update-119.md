key: update-119
title: 업데이트 119 · 앱인토스(토스 미니앱)용 빌드 (.ait) + 서버 CORS 허용
topics: spring, 앱인토스, 업데이트
links: update-118
---
## 요약
토스 앱 안에서 도는 미니앱(앱인토스)으로 올리기 위한 첫 단계. 지금 사이트(sklabs1037.com)는 그대로 두고, `npm run build:toss`로 앱인토스용 화면 묶음(.ait)을 따로 만들 수 있게 함. 2026-11-28.
- 앱인토스는 "우리 사이트 주소를 그대로 띄우기"가 안 되고(콘텐츠는 토스 도메인 안에서 렌더링), 화면을 빌드해서 올려야 함. 서버(API)는 지금 것을 그대로 씀
- 콘솔에 앱 등록(appName = sklabs1037, 비게임, 사용 연령 만 19세 이상 고정). 이 번들은 토스 앱 테스트용 (검토 요청 전 최소 1번 테스트 필요)

## 서버 (스프링)
- toss/config/TossCorsConfig: /api/** 를 미니앱 주소에서 부를 수 있게 허용(CORS)
  · 허용 주소(공식 문서, SDK 3.1 이상): https://sklabs1037.apps.tossmini.com (실제 서비스) · https://sklabs1037.private-apps.tossmini.com (콘솔 QR 테스트)
  · 쿠키는 허용 안 함(allowCredentials false) → 미니앱 로그인은 토큰으로 할 예정(다음 번들, 토스 로그인)
  · 지금 사이트(같은 주소)는 CORS와 무관. 이전에는 CORS 설정이 서버에 전혀 없었음
- TossCorsConfigTest: 허용 주소 목록이 문서 형태 그대로인지(별표 · http 없음)

## 화면 (frontend)
- src/toss/env.js: IS_TOSS (vite --mode toss 일 때만 '1', vite.config.js의 define으로 채움) + API_ORIGIN
- src/toss/runtime.js (미니앱에서만, main.jsx가 동적 import → 일반 빌드에는 안 들어감, 확인함)
  · /api → https://sklabs1037.com/api (fetch · sendBeacon). sendBeacon은 다른 주소로 보낼 때 쿠키를 꼭 같이 보내려 해서 CORS에 걸림 → fetch(keepalive)로 대신
  · 핀치 줌 막기(viewport 태그만으로 제어됨, 체크리스트)
  · 바깥 사이트 링크(언론사 기사 등)는 SDK Device.openURL로 (토스 도메인 밖 콘텐츠를 화면에 렌더링 금지). 토스 앱 밖에서는 SDK가 바로 오류를 던져서 try/catch
- 미니앱에서 달라지는 것: 밝은 화면 고정(ThemeProvider) · 우리 상단바 숨김(토스 상단바 사용) · 앱 설치 길 3곳 숨김, /app은 홈으로 · 관리자 화면은 홈으로 · /login /signup /find 등은 TossLoginPage 한 화면(지금은 자리만, 토스 로그인은 다음 번들)
- vite.config.js: `--mode toss` 일 때 결과 폴더 dist-toss. package.json `build:toss` = vite build --mode toss && ait build → frontend/sklabs1037.ait
- frontend/apps-in-toss.config.ts: appName · 뒤로가기만 켠 토스 상단바 · permissions 없음 · webBundleDir dist-toss
- devDependency @apps-in-toss/web-framework ^3.11.0 (package-lock: npm이 지우는 libc 표시를 옛 lock에서 되살림 + 새 항목 102개, 기존 항목은 @babel 패치 버전만 올라감)
- eslint가 dist-toss를 보지 않게, .gitignore에 dist-toss · *.ait

## 배운 점 · 설계
- 다른 주소(CORS)에서 오는 sendBeacon은 항상 "쿠키 포함" 모드라서, 서버가 쿠키를 허용하지 않으면 막힘 → 미니앱에서는 fetch(keepalive)로
- 꺼진 빌드에서 코드를 빼려면 `if (IS_TOSS)`처럼 다른 파일의 상수를 거치지 말고 `import.meta.env.VITE_TOSS === '1'`을 그 자리에서 비교해야 동적 import가 통째로 빠짐 (처음에는 runtime 조각이 일반 빌드에 남았음)
- 앱인토스 문서에는 서버 CORS 주소 · 쿠키 사용 여부 · 권장 인증 방식이 없어서(주소만 있음), 쿠키 없는 토큰 방식으로 가는 쪽을 택함
- 순서: 서버(CORS)를 먼저 배포한 뒤에 토스 앱에서 번들을 시험해야 함 (아니면 데이터가 안 불러와짐)
- 금융 · 투자 서비스 제한(증권 상품 · 종목 추천 금지)이 검토에서 걸릴 수 있음. 모의투자는 문서에 따로 없음 → 설명에 "가상의 돈 · 추천 아님"을 적음

```js
// 미니앱 빌드에서만: 서버 주소 붙이기 (/api 로 시작하는 요청만)
const toServer = (url) => (typeof url === 'string' && url.startsWith('/api') ? API_ORIGIN + url : url)
window.fetch = (input, init) => rawFetch(toServer(input), init)
```

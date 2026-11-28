key: code-toss
title: Spring 코드 · toss 패키지
topics: spring, toss
---
## 요약
📲 앱인토스(토스 미니앱) 화면이 우리 서버(/api)를 부를 수 있게 허용 (CORS)

클래스 1개 · 위치 `backend/src/main/java/com/sklabs1037/sklabs1037/toss`

## 클래스

### TossCorsConfig · Config
- 파일: backend/src/main/java/com/sklabs1037/sklabs1037/toss/config/TossCorsConfig.java
- 📲 앱인토스(토스 미니앱) 화면이 우리 서버(/api)를 부를 수 있게 허용 (CORS)
- 미니앱 화면은 토스 도메인(…tossmini.com)에서 열려서, 우리 서버(sklabs1037.com) 입장에서는 "다른 주소"에서 온 요청
- 허용 주소(공식 문서, SDK 3.1 이상): 실제 서비스 https://{appName}.apps.tossmini.com · 콘솔 QR 테스트 https://{appName}.private-apps.tossmini.com
- 그 밖의 주소는 막힘 (지금 사이트 sklabs1037.com 은 같은 주소라 CORS와 무관)
- 쿠키는 허용하지 않음 (allowCredentials false) — 미니앱의 로그인은 쿠키가 아니라 토큰으로 할 예정 (토스 로그인 번들)

key: code-toss
title: Spring 코드 · toss 패키지
topics: spring, toss
---
## 요약
📲 /api 를 부를 수 있는 화면 주소 (CORS)

클래스 1개 · 위치 `backend/src/main/java/com/sklabs1037/sklabs1037/toss`

## 클래스

### TossCorsConfig · Config
- 파일: backend/src/main/java/com/sklabs1037/sklabs1037/toss/config/TossCorsConfig.java
- 📲 /api 를 부를 수 있는 화면 주소 (CORS)
- 앱인토스(토스 미니앱): 화면이 토스 도메인(…tossmini.com)에서 열려서 "다른 주소"에서 온 요청
- 실제 서비스 https://{appName}.apps.tossmini.com · 콘솔 QR 테스트 https://{appName}.private-apps.tossmini.com
- ★ 우리 사이트 자기 주소도 꼭 넣어야 함 (124 장애 수정)
- 브라우저는 같은 사이트의 POST에도 Origin: https://sklabs1037.com 을 붙이는데, 서버는 nginx 뒤(http · 내부 주소)라

key: update-124
title: 업데이트 124 · 🚑 사이트 POST 403(CORS) 장애 수정 · 미국 종목 상세 열기
topics: spring, 업데이트, 장애
links: update-123, code-toss, code-stock
---
## 요약
119(토스 미니앱 CORS)부터 사이트에서 보내는 모든 POST(로그인 · 예측 투표 · 알림 읽음 · 방문 기록 …)가 403 "Invalid CORS request"였음. 11-29 15:5x 서원이 "모두 읽음이 안 된다"고 해서 발견. 함께 121의 미국 종목 상세가 "종목코드를 확인해주세요"로 막히던 것도 고침.

## 원인
- 브라우저는 같은 사이트의 POST에도 Origin: https://sklabs1037.com 을 붙임 (GET은 안 붙임 → GET은 멀쩡해서 늦게 발견)
- 서버는 nginx 뒤(http · 내부 주소)라 Spring이 Origin과 자기 주소가 다르다고 보고 CORS 검사 → 허용 목록에 토스 주소 2개만 있어서 403
- 미국 종목 상세: StockMainController.detail이 6자리 종목코드만 받았음 (121에서 그때 샀더라면만 티커를 받게 고침)

## 고친 것
- TossCorsConfig.allowed(frontendUrl): 토스 2개 + https://sklabs1037.com · https://www.sklabs1037.com + app.frontend-url(끝 / 제거, 별표 제외)
- StockMarkets.validSymbol: 국내 6자리 또는 미국 티커(AAPL · BRK.B · BF-B) — StockMainController.detail · WhatIfService.symbol이 같이 씀
- 테스트: TossCorsConfigTest(사이트 주소가 꼭 들어 있는지), StockMarketsTest 종목코드 모양

## 배운 점
- CORS를 처음 켤 때는 "다른 주소"만이 아니라 우리 사이트 자기 주소도 목록에 넣어야 함 (프록시 뒤 서버는 같은 주소를 모름)
- QA 봇이 화면만 보고 POST는 안 눌러서 놓침 → 배포 뒤 점검에 POST 한 번(예: /api/track)을 넣을 것

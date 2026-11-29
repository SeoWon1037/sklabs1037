key: code-calendar
title: Spring 코드 · calendar 패키지
topics: spring, calendar
---
## 요약
📅 증시 일정 (DB 없이 코드 안의 표 + 규칙, 순수 계산이라 테스트 가능)

클래스 1개 · 위치 `backend/src/main/java/com/sklabs1037/sklabs1037/calendar`

## 클래스

### MarketCalendar · class
- 파일: backend/src/main/java/com/sklabs1037/sklabs1037/calendar/service/MarketCalendar.java
- 📅 증시 일정 (DB 없이 코드 안의 표 + 규칙, 순수 계산이라 테스트 가능)
- 1. 정해진 날 (아래 표, 발표되면 여기에 추가)
- 한국거래소 휴장일 · 첫 거래일 늦은 개장
- 🇺🇸 FOMC 금리 결정: 미국 동부 오후 2시 발표 → 한국 시간으로 바꿔서 (다음 날 새벽 3시 또는 4시)
- 🇰🇷 한국은행 금융통화위원회 기준금리 결정 (오전 9시대 발표)

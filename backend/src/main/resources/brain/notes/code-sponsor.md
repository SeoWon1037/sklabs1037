key: code-sponsor
title: Spring 코드 · sponsor 패키지
topics: spring, sponsor
---
## 요약
💛 후원자

클래스 4개 · API 4개 · DB 표 1개 · 위치 `backend/src/main/java/com/sklabs1037/sklabs1037/sponsor`

## API
- GET /api/sponsors → list()
- GET /api/admin/sponsors → adminList()
- POST /api/admin/sponsors → add()
- POST /api/admin/sponsors/{id}/show → show()

## DB 표
- T_SPONSOR

## 클래스

### SponsorController · Controller
- 파일: backend/src/main/java/com/sklabs1037/sklabs1037/sponsor/controller/SponsorController.java
- 💛 후원자

### SponsorDao · DAO (MyBatis)
- 파일: backend/src/main/java/com/sklabs1037/sklabs1037/sponsor/dao/SponsorDao.java
- 💛 후원자 (SQL: resources/mapper/SponsorMapper.xml, 표: db/auto/2026-11-29-01-sponsor.sql)
- 메서드: selectSponsors · insertSponsor · updateShow

### SponsorRules · Rules (순수 계산)
- 파일: backend/src/main/java/com/sklabs1037/sklabs1037/sponsor/service/SponsorRules.java
- 💛 후원자 입력 검사 (순수 → SponsorRulesTest)
- 이름 1~40자 (필수), 한마디 120자까지, 링크는 https:// 로 시작하는 주소만 (200자), 날짜는 오늘 이전
- 앞뒤 공백 · 줄바꿈 정리, 빈 값은 null
- 메서드: clean(name, message, link, date, today)

### SponsorService · Service
- 파일: backend/src/main/java/com/sklabs1037/sklabs1037/sponsor/service/SponsorService.java
- 💛 후원자 목록 (공개) · 관리자 추가 / 숨기기
- 공개 목록은 1분 캐시 (누구나 보는 화면)
- 메서드: publicList() · adminList() · add(name, message, link, date) · show(id, show)

key: update-122
title: 업데이트 122 · 👥 관리자 회원 현황 (가입 · 오늘 가입 · 지금 접속 중)
topics: spring, 업데이트, 관리자
links: update-121, code-admin, code-ops
---
## 요약
관리자 첫 화면(/admin)을 회원 현황으로: 전체 회원 · 오늘/7일/30일 가입 · 탈퇴 · 가입 경로 · 30일 가입 막대 · 🟢 지금 접속 중(회원 · 손님) · 회원 목록(가입 순번 · 오늘 가입 · 마지막 접속). 2026-11-29.

## 서버 (스프링)
- admin/service/Presence (순수, 메모리): 회원 번호 → {닉네임, 화면, 시각} / 손님 해시 → 시각, 최근 5분 = 접속 중, 30분 지난 기록은 10분마다 지움, 손님 최대 20,000
- admin/service/AdminMembersService: seen(userId, nickname, path, visitorId) · dashboard() · fillDays(가입 없는 날 0)
  · 날짜 경계는 한국 시간으로 만들어 넘김 (T_USER.INS_DAY는 JDBC 세션이 한국 시간이라 한국 시간 그대로)
- admin/dao/AdminMembersDao + AdminMembersMapper.xml (읽기만): AI 투자자 · 체험 계정 제외, 가입 순번 = ROW_NUMBER() OVER (ORDER BY INS_DAY, ID)
- admin/controller/AdminMembersController: GET /api/admin/members (관리자만)
- UsageStatController.track: 화면 열 때마다 seen (봇 제외, UsageStatService.isBot 공개로)
- 회원 번호(ID)를 1부터로 바꾸지 않은 이유: 다른 표 40여 개(USER_ID · SELLER_ID · PARTNER_ID · INVITER_ID …)와 ProductScope.PRIVATE_USER_IDS(7)가 이 번호를 가리킴 → 화면에 "가입 순번"만 따로
- 테스트: PresenceTest 3개

## 화면
- pages/admin/AdminMembersPage(.jsx · .css, mb-): 숫자 카드 4개, 30일 가입 막대, 가입 경로 막대, 접속 중 회원(보고 있는 화면 · 몇 분 전), 회원 목록(전체 / 오늘 가입 / 접속 중 + 검색), 20초마다 새로 (탭이 가려지면 쉼)
- /admin = 회원 현황, AdminTabs 맨 앞 "회원"(end)

## 배운 점
- "지금 접속 중"은 정확한 연결 수가 아니라 "최근 N분 안에 활동한 사람"으로 정의해야 단순하고 흔들리지 않음
- 숫자 ID를 보기 좋게 다시 매기는 대신 화면에서 순번을 계산 (데이터는 건드리지 않음)

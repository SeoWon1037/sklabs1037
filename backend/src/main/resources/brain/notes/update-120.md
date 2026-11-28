key: update-120
title: 업데이트 120 · 커플 기능 다시 열기 (관리자 + 지정한 회원 둘만) · 새 로고
topics: spring, 업데이트, 커플
links: update-119, code-couple, code-ops
---
## 요약
115에서 닫았던 커플 기능(커플 화면 · 기념일 앨범 · 함께하는 약속 · 한마디 · 생일 알림)을 다시 열되, 관리자와 지정한 회원 1명(삐뽀삐, 회원 번호 7)만 쓰게 함. 로고도 "접힌 종이 + 오르는 선"으로 교체. 2026-11-29.

## 서버 (스프링)
- ops/config/ProductScope: RETIRED_API에서 /api/couple · /api/plans 제거, RETIRED_JOBS에서 COUPLE_BIRTHDAY · PLAN_REMIND 제거
  · PRIVATE_API(/api/couple, /api/plans) + PRIVATE_USER_IDS(7) + canUsePrivate(userId, role): ADMIN이거나 지정한 번호면 true
- ops/config/RetiredGuard: PRIVATE_API 주소는 로그인한 관리자 · 지정 회원만 통과, 그 밖에는 403 JSON (인터셉터 맨 앞이라 컨트롤러에 닿기 전에 막힘). /api/couple/access 는 누구에게나 열어 둠
- couple/controller/CoupleController: GET /api/couple/access → { allowed } (로그인 전에도 200, 메뉴 표시용)
- 테스트: ProductScopeTest에 private 주소 · 권한 · 되살린 작업 확인 추가
- 바꾸는 법: 사용 회원을 늘리려면 PRIVATE_USER_IDS에 번호 추가

## 화면
- pages/couple/*(CouplePage · CoupleAlbum · CouplePlans · Countdown · shrinkPhoto) 예전 파일을 되살려 새 디자인(빨강파랑)으로: 검정 판(두 사람 · 함께한 날 · 다음 기념일 · 하트) + 흰 카드(한마디 · 생일 · 약속 · 앨범), 이모지 제거(Icon heart 추가), 챗봇 · 음성 문구 삭제
- lib/me.js: 로그인 뒤 /api/couple/access 를 한 번 물어 couple 값 저장 → AccountMenu에 "커플" 항목(해당 회원만). 토스 미니앱에서는 묻지 않음
- 토스 빌드(IS_TOSS)에서는 /couple 이 홈으로 (webOnly)
- 로고: Logo.jsx · favicon.svg · icon-192/512 · apple-touch-icon · og-image 를 새 로고로

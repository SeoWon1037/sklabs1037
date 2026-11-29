key: update-125
title: 업데이트 125 · 💛 후원해 주신 분들 · 📱 휴대폰 화면 다듬기 · QA 봇 POST 점검
topics: spring, 업데이트, 화면
links: update-124, code-sponsor, code-ops
---
## 요약
후원자 화면(/sponsors)과 관리자 후원자 관리, 휴대폰 화면 정리(푸터 · 줄바꿈 · 홈 소개 칸), QA 봇에 POST 점검. 124(CORS 장애 수정)와 함께 배포. 2026-11-29.

## 서버 (스프링)
- sponsor 패키지: SponsorRules(순수: 이름 40자 필수 · 한마디 120자 · https 링크만 · 오늘 이전 날짜) · SponsorService(공개 목록 1분 캐시) · SponsorDao/SponsorMapper.xml · SponsorController
  · GET /api/sponsors (누구나), GET/POST /api/admin/sponsors, POST /api/admin/sponsors/{id}/show (관리자)
  · 표 T_SPONSOR (자동 SQL 2026-11-29-01-sponsor.sql, 금액 없음, 지우지 않고 SHOW_YN으로 숨김) — SchemaExpect에 추가
  · 결제 · 송금 기능은 없음: 후원은 문의(/support?topic=sponsor → 종류 기타 + 제목 "후원 문의")로 연락받음 (T_INQUIRY CATEGORY에 CHECK가 있어서 새 종류를 만들지 않음)
- 테스트: SponsorRulesTest

## 화면
- pages/sponsors/SponsorsPage(sps-): 목록(이름 · 한마디 · 날짜 · 링크) / 비어 있으면 "첫 번째 이름이 여기에", [후원 문의하기]는 토스 미니앱에서 숨김
- pages/admin/AdminSponsorsPage(spa-): 추가 · 보이기/숨기기, AdminTabs "후원자"
- 📱 index.css 줄바꿈 기본: body keep-all + overflow-wrap anywhere, 문단 text-wrap pretty, 제목 balance, 버튼 · 탭 · 내비 링크 nowrap
- 푸터: 도움말 한 줄(문의 · 서비스 상태 · 후원 · 만든 사람 · 앱 설치, 휴대폰에서는 한 줄에 고르게) · 약관 한 줄 · 안내 한 줄로 줄임 · 저작권
- 홈 "내 모의투자" 소개 세 칸: 400px 이하에서 한 줄씩(제목 · 설명 나란히), 문구 짧게
- sitemap.xml에 /sponsors

## QA 봇
- 홈 흐름 "서버로 보내기(POST)": 화면 안에서 POST /api/track → 403이면 실패 (124 같은 CORS 장애를 배포 직후에 잡음)
- 점검 화면에 /sponsors 추가

## 배운 점
- 화면을 "보기만" 하는 점검은 쓰기(POST) 장애를 못 잡음 → 사용자와 같은 조건(브라우저 안에서 Origin 포함)으로 한 번은 보내 볼 것

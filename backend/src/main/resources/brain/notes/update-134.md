key: update-134
title: 업데이트 134 · 📒 커플 가계부 (관리자 + 삐뽀삐 전용)
topics: spring, 업데이트, 커플, 가계부
links: update-131, code-couple
---
## 무엇
- 여자친구가 만든 엑셀 시트 "나의 가계부"를 SKLabs 안으로: 거래내역 · 월별요약 · 자산 · 설정 네 장
- 커플 페이지(/couple)에 "📒 가계부 바로가기" → /couple/ledger
- 둘이 같이 쓰고, 누가 적었는지 남음. 처음 열 때 시트 내용(카테고리 20개 · 예산 · 자산 2개 · 12/1 저축 2건)을 한 번만 옮겨 둠

## 접근
- /api/couple/** 는 ProductScope.PRIVATE_API → 관리자 + PRIVATE_USER_IDS(7, 삐뽀삐)만, 그 밖은 403
- 화면 /couple/ledger 는 webOnly (토스 미니앱에서는 홈으로)
- 모든 SQL에 COUPLE_ID 조건

## DB (db/auto/2026-11-29-02-couple-ledger.sql, 서버가 켜질 때 자동 실행)
- T_LEDGER_BOOK (커플당 하나 · 시트 옮긴 때) / T_LEDGER_TX / T_LEDGER_CATEGORY / T_LEDGER_ASSET
- 인덱스: (COUPLE_ID, TX_DATE) WHERE DEL_DAY IS NULL, (ASSET_ID) 저축 누적용

## API (/api/couple/ledger)
- GET ?month=YYYY-MM → 그 달 화면 전부 (거래 · 요약 · 예산 · 연간 · 카테고리별 · 자산 · 월말 순자산)
- POST tx · tx/{id}/delete · category · category/{id}/delete · asset · asset/{id}/delete (?month=) → 같은 모양을 돌려줌

## 시트에서 고친 점
- 저축 ↔ 자산 연결: "내용에 자산명을 똑같이" → 자산을 골라서 (ASSET_ID)
- 월말 순자산: 손으로 적던 것 → 저축 기록으로 자동 계산
- 카테고리 이름 바꾸면 지난 거래도 같이 바뀜

## 화면
- 웹(900~): 시트처럼 표(날짜별 묶음 · 구분 색 · 적은 사람) + 오른쪽 기록 칸, 줄을 누르면 고치기. 표 · 기록 칸 바닥 선 맞춤
- 휴대폰 · 앱: 날짜별 카드 + 오른쪽 아래 [+] → 아래에서 올라오는 입력 창 (하단 탭 위)
- 색: 수입 파랑 · 지출 빨강 · 저축 초록 (시트 드롭다운 색과 같음), 예산 80% 노랑 · 100% 초과 빨강

## 테스트
- CoupleLedgerRulesTest: 금액 읽기 · 요약 · 예산표 숫자가 시트와 같은지 (3,486,560 / 720,000 / 20.7%)

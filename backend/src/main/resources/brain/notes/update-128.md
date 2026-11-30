key: update-128
title: 업데이트 128 · 🎨 홈 UI 개선 · 코드 정리
topics: spring, 업데이트, 화면
links: update-127
---
## UI 개선
- **뉴스 카드**: 항목 왼쪽에 색상 바(hover 시 primary 색), 카테고리 뱃지 색상 (시장=파랑, 종목=초록)
- **순위 카드**: 1·2·3위 메달 색상 (금·은·동), 내 항목 배경 하이라이트
- **시세 카드**: 스파크라인 64×28로 더 선명하게, 등락 뱃지 배경 색조 추가, hover 시 종목명 밑줄
- **모의투자 카드**: 보유 종목 카드 hover 테두리 효과
- **그때 샀더라면**: 테두리 추가 + hover 시 primary 테두리·글로우, 화살표 primary 색

## 코드 정리
- `lib/format.js`에 `signedWon` 추가 (기존 HomePage/MockTradePage에 각자 정의돼 있던 것 공통화)
- `HomePage.jsx`에서 `signedWon` 로컬 정의 제거 → format.js import로 교체
- 뉴스 뱃지에 `data-cat` 속성 추가 (CSS 선택자로 색상 제어)
- 시세 `em` 태그에 `aria-label` 추가 (접근성)

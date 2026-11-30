key: update-129
title: 업데이트 129 · 🖼️ 배너 자리 · 블로그 섹션 자리 추가
topics: spring, 업데이트, 화면
links: update-128
---
## 배너
- `public/banner.svg` 신규: 파비콘 디자인(접힌 종이+오르는 선) 그대로, 가로형 340×180
  · 하단 "1인 개발 · 무료 서비스 / sklabs1037.com" 태그라인
  · 클릭 시 /sponsors 연결
- 웹: 오른쪽 칸 맨 아래 (그때 샀더라면 아래)
- 앱(토스): 뉴스 카드 바로 아래 (IS_TOSS 조건)
- 나중에 가게 홍보 이미지로 src만 교체하면 됨

## 블로그 섹션 자리
- HomePage.jsx에 주석으로 `<BlogCard />` 자리 확보 (뉴스 아래)
- 나중에 /api/blog 연결 시 주석 해제

## CSS
- `.hm-banner`: 배너 공통 스타일 (border-radius, hover opacity)
- `.hm-banner-app`: 앱용 배너

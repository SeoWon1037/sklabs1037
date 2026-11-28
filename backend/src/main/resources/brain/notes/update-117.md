key: update-117
title: 업데이트 117 · 새 화면 "빨강파랑" (홈 · 내 메뉴 · 뉴스) + 뉴스 쿼리 최적화
topics: spring, 업데이트, news, 화면
links: code-news
---
## 요약
"UI가 촌스럽다 · 로그아웃이 불편하다 · 관리자 페이지가 없다 · 뉴스는 보여도 되지 않나"를 한 번에 고침. 시안 3가지(빨강파랑 · 감 · 전광판) 중 1번 빨강파랑으로 정함. 2026-11-28.
- 화면: 회색 바탕 + 흰 카드, 색은 먹색과 오름 빨강 · 내림 파랑만. 화면마다 "검정 판" 하나만 강하게 (홈 = 오늘의 예측, 모의투자 = 총자산, 예측 = 문제 안내, 그때 샀더라면 = 결과)
- 홈에서 바로 오른다/내린다를 고름. PC는 네이버 메인처럼 넓은 왼쪽 + 오른쪽 내 정보 칸, 같은 줄은 위아래가 맞음
- 어느 화면에서든 오른쪽 위 내 이름 → 내 정보 · 관리자 페이지 · 어두운 화면 · 로그아웃 (PC는 펼침 창, 휴대폰은 아래에서 올라오는 창)
- 홈에 뉴스(전체 · 시장 · 종목)와 오늘의 시세가 다시 보임

## 바뀐 스프링 코드
- NewsListMapper.selectNewsList: 예전에는 T_NEWS 전체를 제목순으로 정렬해 중복을 거른 뒤 최신 N건을 골랐음(기사가 쌓일수록 느려짐). 지금은 가장 최근에 들어온 기사(ID 큰 순 = 기본키 인덱스) "개수 × 20 + 100"건만 꺼내 그 안에서 중복을 거르고, 종목 이름(T_STOCK)은 남은 N건에만 붙임. 종목 하나의 뉴스(stockId)는 예전 방식 그대로
- NewsListServiceImpl: 같은 목록(분류 + 개수)은 60초 동안 다시 조회하지 않음. 종목 하나의 뉴스는 담아 두지 않음
- 테스트: NewsListServiceImplTest (같은 목록은 한 번만 조회 · 분류나 개수가 다르면 따로 · 종목 뉴스는 담지 않음)
- 새 표 · 새 SQL 파일 없음 (인덱스도 추가하지 않음: T_NEWS는 CI의 빈 DB에 없는 표라 db/auto에 넣으면 CI에서 실패함 → 이미 있는 기본키 인덱스를 쓰는 쪽으로 쿼리를 바꿈)

## 바뀐 화면 코드
- theme.css · index.css: 색 · 글꼴 · 둥글기 이름을 새 기준으로. 글은 Wanted Sans, 숫자는 Archivo (npm으로 넣어 우리 서버에서 내려줌 — 외부 글꼴 주소 제거)
- Header · AccountMenu(새로) · Logo(새로) · BottomNav: 상단바 · 내 메뉴 · 로고(빨간 봉 + 파란 봉)
- HomePage · HomeHero(새로) · Spark(새로): 홈 전체 다시. 칸마다 따로 불러서 먼저 온 칸부터 보여 줌
- PredictPage · MockTradePage.css · StockPage.css · WhatIfPage.css · UserMyPage: 새 모양에 맞춤. 내 정보 맨 위에 관리자 페이지 · 로그아웃 버튼
- CandleChart · ReturnChart: 빨강 · 파랑을 새 값으로, 이동평균선은 먹색 · 회색
- favicon · 앱 아이콘 · og-image: 새 로고로

## 배운 점 · 설계
- "최신 N건"을 고르는데 표 전체를 정렬하고 있으면, 먼저 인덱스로 최근 것만 조금 꺼낸 뒤 그 안에서 처리하게 바꾼다 (결과가 같은지는 예전 쿼리와 나란히 돌려 확인)
- 모든 방문자가 부르는 공개 목록은 짧게(60초) 담아 두면 방문자가 몰려도 DB에는 1분에 한 번만 간다. 담아 두는 경우의 수가 정해져 있으면(분류 4 × 개수 50) 비우는 장치 없이도 안전
- 색 이름(--primary 등)을 그대로 두고 값만 바꾸면 예전 화면들도 같이 새 색을 입는다. 다만 "버튼 위 흰 글자"를 #fff로 박아 둔 곳은 어두운 화면에서 흰 버튼 위 흰 글자가 되므로 --primary-text로 바꿔야 함
- 빨강 · 파랑을 "오름/내림"에만 쓰면, 그 두 색이 곧 이 서비스의 얼굴이 된다 (로고 · 버튼 · 그래프가 같은 말을 함)
- package-lock.json은 다른 버전의 npm으로 다시 만들면 운영체제별 부품 표시(libc)가 지워질 수 있음 → 새 꾸러미 두 개만 손으로 추가하고 `npm ci`로 확인

```java
// 같은 목록(분류 + 개수)은 60초 동안 다시 조회하지 않음
Cached hit = cache.get(key);
if (hit != null && now - hit.at() < CACHE_MS) return hit.list();

List<NewsListVO> fresh = List.copyOf(newsListDao.selectNewsList(vo));
cache.put(key, new Cached(now, fresh));
```

```sql
-- 최근에 들어온 기사만 꺼낸 뒤(기본키 인덱스) 그 안에서 같은 제목을 거름
FROM (
    SELECT N.ID AS NEWS_ID, N.CATEGORY, N.STOCK_ID, N.TITLE, N.LINK, N.PRESS, N.PUB_DATE
    FROM T_NEWS N
    WHERE N.CATEGORY <> 'SPORTS'
    ORDER BY N.ID DESC
    LIMIT #{size} * 20 + 100
) R
```

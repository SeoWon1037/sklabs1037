key: code-news
title: Spring 코드 · news 패키지
topics: spring, news
---
## 요약
메인 화면(뉴스 목록) Controller

클래스 10개 · API 1개 · DB 표 2개 · 위치 `backend/src/main/java/com/sklabs1037/sklabs1037/news`

## API
- GET /api/news → list()

## DB 표
- T_NEWS, T_STOCK

## 클래스

### NewsCollectScheduler · Component
- 파일: backend/src/main/java/com/sklabs1037/sklabs1037/news/controller/NewsCollectScheduler.java
- 뉴스 수집 스케줄러
- 앱이 켜지면 1번 바로 수집 (중복 기사는 DB가 걸러줌)
- 이후 30분마다 수집

### NewsListController · Controller
- 파일: backend/src/main/java/com/sklabs1037/sklabs1037/news/controller/NewsListController.java
- 메인 화면(뉴스 목록) Controller
- category, stockId 는 선택 (없으면 전체)
- stockId 가 없으면 시장 요약
- 로그인 없이 볼 수 있는 공개 API

### NewsCollectDao · DAO (MyBatis)
- 파일: backend/src/main/java/com/sklabs1037/sklabs1037/news/dao/NewsCollectDao.java
- 뉴스 수집 Dao
- 메서드 이름 = NewsCollectMapper.xml의 id
- 메서드: selectTargetStocks · insertNews

### NewsListDao · DAO (MyBatis)
- 파일: backend/src/main/java/com/sklabs1037/sklabs1037/news/dao/NewsListDao.java
- 메인 화면(뉴스 목록) Dao
- 메서드 이름 = NewsListMapper.xml의 id
- 메서드: selectNewsList

### INewsCollectService · interface
- 파일: backend/src/main/java/com/sklabs1037/sklabs1037/news/service/INewsCollectService.java
- 뉴스 수집 Service

### INewsListService · interface
- 파일: backend/src/main/java/com/sklabs1037/sklabs1037/news/service/INewsListService.java
- 메인 화면(뉴스 목록) Service

### NewsCollectServiceImpl · Service
- 파일: backend/src/main/java/com/sklabs1037/sklabs1037/news/service/NewsCollectServiceImpl.java
- 뉴스 수집 Service 구현 (데이터 파이프라인)
- Extract   : Google News RSS 검색
- Transform : 제목 정리, 발행 시각 → 한국 시간 (NewsRssClient)
- Load      : T_NEWS 저장 (기사 주소 기준 중복 제외)
- 검색어 하나가 실패해도 나머지는 계속 수집 (검색어별 try/catch)
- 메서드: collectAll()

### NewsListServiceImpl · Service
- 파일: backend/src/main/java/com/sklabs1037/sklabs1037/news/service/NewsListServiceImpl.java
- 메인 화면(뉴스 목록) Service 구현
- ⚡ 같은 목록(분류 + 개수)은 60초 동안 다시 조회하지 않음
- 홈에 뉴스가 다시 올라가서 모든 방문자가 부르는 API가 됨 → 방문자가 몰려도 DB에는 1분에 한 번만
- 뉴스 수집은 몇 분에 한 번이라 60초 늦게 보여도 차이가 없음
- 종목 하나의 뉴스(stockId)는 종목 수만큼 경우가 많아서 담아 두지 않고 그때그때 조회
- 메서드: getNewsList(vo)

### NewsCollectVO · class
- 파일: backend/src/main/java/com/sklabs1037/sklabs1037/news/vo/NewsCollectVO.java
- 뉴스 수집 VO
- 사용 테이블: T_NEWS, T_STOCK

### NewsListVO · class
- 파일: backend/src/main/java/com/sklabs1037/sklabs1037/news/vo/NewsListVO.java
- 메인 화면(뉴스 목록) VO
- 사용 테이블: T_NEWS, T_STOCK

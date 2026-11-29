key: code-stock
title: Spring 코드 · stock 패키지
topics: spring, stock
---
## 요약
주식 종목 화면 Controller

클래스 18개 · API 9개 · DB 표 4개 · 위치 `backend/src/main/java/com/sklabs1037/sklabs1037/stock`

## API
- GET /api/stock/dashboard → dashboard()
- GET /api/stock/top → top()
- GET /api/stock/fx → fx()
- GET /api/stock/list → list()
- GET /api/stock/search → search()
- GET /api/stock/detail → detail()
- GET /api/watchlist → list()
- POST /api/watchlist → add()
- DELETE /api/watchlist → remove()

## DB 표
- T_STOCK, T_STOCK_DOC, T_STOCK_PRICE, T_WATCHLIST

## 클래스

### StockMainController · Controller
- 파일: backend/src/main/java/com/sklabs1037/sklabs1037/stock/controller/StockMainController.java
- 주식 종목 화면 Controller

### WatchlistController · Controller
- 파일: backend/src/main/java/com/sklabs1037/sklabs1037/stock/controller/WatchlistController.java
- 관심 종목 Controller
- 추가/삭제는 로그인한 사람만, 본인 목록만

### StockCollectDao · DAO (MyBatis)
- 파일: backend/src/main/java/com/sklabs1037/sklabs1037/stock/dao/StockCollectDao.java
- 시세 수집 Dao
- 메서드 이름 = StockCollectMapper.xml의 id
- 메서드: selectTargetStocks · selectStocksWithoutPrice · selectStaleStocks · countPrices · selectStocksNeedingHistory · upsertStockPrice · updateSharesOutstanding · upsertStockMaster · upsertStockPriceBatch · upsertStockMasterBatch · updateSharesBatch · fillMissingLastPrice · markHistoryDone · deactivateStock · deactivateMissing · selectPriceColumnType · updateLatestPrice

### StockMainDao · DAO (MyBatis)
- 파일: backend/src/main/java/com/sklabs1037/sklabs1037/stock/dao/StockMainDao.java
- 주식 종목 화면 Dao
- 메서드 이름 = StockMainMapper.xml의 id
- 메서드: selectStockSummary · selectStockPage · countStockPage · selectStockSearch · selectRecentPrices · selectStockDetail · selectCandles

### WatchlistDao · DAO (MyBatis)
- 파일: backend/src/main/java/com/sklabs1037/sklabs1037/stock/dao/WatchlistDao.java
- 관심 종목 Dao
- 메서드 이름 = WatchlistMapper.xml의 id
- 메서드: selectWatchlist · insertWatchlist · deleteWatchlist

### StockCollectScheduler · Component
- 파일: backend/src/main/java/com/sklabs1037/sklabs1037/stock/scheduler/StockCollectScheduler.java
- 시세 수집 스케줄러 (작업 내용은 OpsJobs, 실행 기록·실패 메일은 JobRunService)
- 앱 시작 시 (별도 스레드) STOCK_STARTUP: 종목 목록 동기화 → 상장 주식 수 → 시세 없는 종목은 현재가 임시로
- → 최근 거래일 시세가 빠진 종목(20:30 수집을 놓친 날) daily-count일치 → 시세 이력이 부족한 종목만 initial-count일치 → 상장 주식 수
- (이력은 주요 종목 → 코스피 → 큰 종목 순이라 목록이 위에서부터 차례로 채워짐)
- 평일 20:30 STOCK_DAILY: 종목 목록 동기화 → 전 종목(약 3,900개) 최근 daily-count일 수집 (겹치는 날짜는 UPSERT) → 상장 주식 수

### FxService · Service
- 파일: backend/src/main/java/com/sklabs1037/sklabs1037/stock/service/FxService.java
- 💱 홈 "오늘의 시세 · 환율" 탭 (131)
- 달러 · 엔(100엔) · 유로 · 위안 · 파운드 · 홍콩달러 · 호주달러 · 캐나다달러를 원화로 + 최근 한 달 추이(작은 그래프)
- (홈 시세 칸이 4칸 × 2줄이라 8개 — 한국 · 미국 탭과 높이가 같음)
- 외부 호출은 1번: base=USD 로 KRW와 각 통화를 받아서 원화 환율을 계산
- (예: 100엔 = USD/KRW ÷ USD/JPY × 100) — KRW 기준으로 받아 뒤집으면 자릿수가 모자라 부정확
- 메서드: rates()

### IStockCollectService · interface
- 파일: backend/src/main/java/com/sklabs1037/sklabs1037/stock/service/IStockCollectService.java
- 시세 수집 Service

### IStockMainService · interface
- 파일: backend/src/main/java/com/sklabs1037/sklabs1037/stock/service/IStockMainService.java
- 주식 종목 화면 Service

### IWatchlistService · interface
- 파일: backend/src/main/java/com/sklabs1037/sklabs1037/stock/service/IWatchlistService.java
- 관심 종목 Service

### StockCollectServiceImpl · Service
- 파일: backend/src/main/java/com/sklabs1037/sklabs1037/stock/service/StockCollectServiceImpl.java
- 시세 수집 Service 구현 (데이터 파이프라인)
- 0. 종목 목록 : 토스 /api/v1/stocks/all → 코스피·코스닥 주식(보통주·우선주) + ETF 약 3,900개
- + 🇺🇸 나스닥·뉴욕·아멕스 주식 · ETF · ADR (121) 을 T_STOCK에 UPSERT
- 시장 하나가 실패해도 나머지는 저장, "목록에서 빠진 종목 빼기"는 국내 · 미국을 따로 (한쪽 실패로 다른 쪽이 빠지지 않게)
- Extract   : 토스증권 API 일봉 조회 (한 번에 한 종목)
- 메서드: syncStockMaster() · collectAll(count) · collectAllUs(count) · isEmpty() · collectMissingHistory(minRows, count) · collectHistoryNow(stockId, symbol, market) · updateSharesOutstanding() · collectStale(count) · refreshIfStale(stockId, symbol, market, lastDate) · fillMissingPrices()

### StockMainServiceImpl · Service
- 파일: backend/src/main/java/com/sklabs1037/sklabs1037/stock/service/StockMainServiceImpl.java
- 주식 종목 화면 Service 구현
- 목록: SQL 2번으로 끝냄 (① 시가총액 상위 + 주요 종목의 최신 시세 ② 그 종목들의 미니 차트 데이터)
- → 전 종목(약 3,000개)이 등록돼 있어도 화면에는 일부만, 나머지는 검색으로
- 검색: 이름 일부 / 종목코드 앞자리 (미니 차트 없이)
- 상세: 종목 정보 + 일봉 (주봉/월봉은 화면에서 일봉을 묶어서 계산)
- 메서드: getDashboard(days, limit) · getTop(market, limit, days) · getPage(market, sort, offset, limit, days) · search(query, limit) · getDetail(symbol)

### StockMarkets · class
- 파일: backend/src/main/java/com/sklabs1037/sklabs1037/stock/service/StockMarkets.java
- 🌏 국내 · 미국 시장 구분 (순수 계산 → StockMarketsTest)
- 토스 /api/v1/stocks/all 의 market: KOSPI · KOSDAQ · KR_ETC (국내) / NYSE · NASDAQ · AMEX · US_ETC (미국)
- 미국 종목은 가격이 달러(USD), 국내는 원(KRW) → 시가총액 순위 · 예측 · 모의투자는 국내만 (원·달러가 섞이면 순서가 틀어짐)
- 거래일
- 국내: 15:40(한국 시간) 전이면 어제까지가 끝난 거래일

### WatchlistServiceImpl · Service
- 파일: backend/src/main/java/com/sklabs1037/sklabs1037/stock/service/WatchlistServiceImpl.java
- 관심 종목 Service 구현
- 메서드: getWatchlist(userId) · add(userId, stockId) · remove(userId, stockId)

### CollectResult · record
- 파일: backend/src/main/java/com/sklabs1037/sklabs1037/stock/vo/CollectResult.java
- 여러 종목 시세 수집 결과
- stocks: 대상 종목 수 / saved: 저장한 일봉 건수 / failed: 실패한 종목 수 / firstError: 첫 실패 이유 (운영 화면·메일용)
- skipped: 토스에 더 이상 없는 종목 (상장폐지·코드 변경 → "stock-not-found") → 실패로 안 치고 수집 대상에서 뺌

### StockCollectVO · class
- 파일: backend/src/main/java/com/sklabs1037/sklabs1037/stock/vo/StockCollectVO.java
- 시세 수집(데이터 파이프라인)에서 쓰는 값을 담는 VO
- 사용 테이블: T_STOCK, T_STOCK_PRICE

### StockMainVO · class
- 파일: backend/src/main/java/com/sklabs1037/sklabs1037/stock/vo/StockMainVO.java
- 주식 종목 화면 VO
- 사용 테이블: T_STOCK, T_STOCK_PRICE, T_STOCK_DOC

### WatchlistVO · class
- 파일: backend/src/main/java/com/sklabs1037/sklabs1037/stock/vo/WatchlistVO.java
- 관심 종목 VO

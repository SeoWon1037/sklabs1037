key: update-121
title: 업데이트 121 · 🇺🇸 미국 주식 (종목 화면 · 그때 샀더라면, 환율 반영)
topics: spring, 업데이트, 주식, 그때샀더라면
links: update-120, code-stock, code-whatif, code-ops
---
## 요약
토스증권 Open API로 나스닥 · 뉴욕 · 아멕스 종목(주식 · ETF · ADR)을 가져와 종목 화면에서 보고, "그때 샀더라면"에서 원화로(산 날 환율 → 지금 환율) 계산. 모의투자 · 오를까 내릴까 · 홈 시세는 국내만 그대로. 2026-11-29.

## 서버 (스프링)
- stock/service/StockMarkets (순수): 국내 · 미국 구분(MARKET 값), 통화, 받을 종목 종류(US_ETC는 ETF만), 마감된 거래일(국내 15:40 한국 시간 / 미국 16:30 뉴욕 시간), 일봉 timestamp → 거래일(미국은 뉴욕 날짜)
  · 미국 봉 시각 표기를 문서로 확인하지 못해서 tradeDates에 안전장치: 뉴욕 날짜로 바꿨더니 토 · 일이 나오면 받은 그대로의 날짜
- StockCollectServiceImpl
  · syncStockMaster: 국내(KOSPI · KOSDAQ) → 미국(NASDAQ · NYSE · AMEX · US_ETC) 지역별로, 시장 하나 실패해도 나머지 저장, "목록에서 빠진 종목 빼기"는 같은 지역 안에서만(한쪽 실패로 다른 쪽이 빠지지 않게), 묶음 저장이 실패하면 하나씩 다시
  · collectAll = 국내만, collectAllUs = 미국만 (새 작업 STOCK_DAILY_US, 화~토 07:30 한국 시간 = 뉴욕 장 마감 뒤)
  · collectStale: 국내 · 미국 기준일을 따로, refreshIfStale · collectHistoryNow에 market 인자
  · usPricesOk: T_STOCK_PRICE 가격 칸이 정수면 미국 시세를 받지 않음 (운영 DB는 numeric(15,2)라 통과 — 11-29 확인)
- 국내 전용으로 막은 곳 (원 · 달러 시가총액이 섞이지 않게): PredictMapper.selectCandidates, AiLeagueMapper.selectUniverse, StockMainMapper.selectStockSummary(홈 시세 · 기본 목록), MockTradeMapper.selectStockIdBySymbol, MockTradeServiceImpl.order(isUsStock이면 "미국 주식 모의투자는 준비 중")
- StockMainMapper: 목록 탭 US · NASDAQ · NYSE · US_ETF 추가, 검색에서 티커를 대문자로 비교하고 티커가 똑같으면 맨 위
- whatif: WhatIfService.symbol이 미국 티커(AAPL, BRK.B, BF-B) 허용, calcUs = 달러 시세로 검사(하루 3배 · 1/3, WhatIfCalc.US_MAX_UP/DOWN) → WhatIfCalc.toKrw(그날 환율, 없으면 앞의 가장 가까운 날) → 같은 계산. 결과에 currency · rateUsd · buyFx · nowFx · fxRate, 가격(buyPrice · nowPrice · peak/trough.price)은 달러. 비교는 SPY(없으면 VOO · IVV)
  · 환율: FrankfurterClient(유럽중앙은행 고시) USD→KRW 일별, 메모리 6시간. 못 받으면 "환율 정보를 불러오지 못해서…" 400
- 테스트: StockMarketsTest(6), WhatIfCalcTest에 미국 3개 + 티커 입력 검사

## 화면
- lib/market.js: isUs · marketName · usd · priceText · priceUnit
- 종목 화면: 탭 2줄(국내 · 코스피 · 코스닥 · ETF / 미국 · 나스닥 · 뉴욕 · 미국 ETF), 미국은 $ 가격 · 소수점 등락, "미국 종가 기준 (뉴욕 날짜)", 모의 매수 · 가격 알림 대신 "준비 중" 한 줄, CandleChart usd(전체 포매터를 쓰지 않아 거래량 칸은 그대로)
- 그때 샀더라면: 미국 종목 줄(엔비디아 · 애플 · 테슬라 · 마이크로소프트 · 알파벳 · S&P 500 ETF), 달러 가격, "달러 기준 수익률 · 환율 변화" 칸, 공유 이미지에 환율 변화
- 모의투자 검색: 미국 종목은 결과에서 뺌

## 배운 점
- 같은 표에 통화가 다른 값이 섞이면 "시가총액 순"처럼 값끼리 비교하는 쿼리가 조용히 틀어짐 → 비교하는 쿼리마다 지역 조건
- 외부 목록으로 "없어진 것 지우기"는 받은 범위 안에서만 해야 함 (부분 실패가 전체 삭제가 되지 않게)

## 짧은 코드
```java
// 미국: 달러 시세 검사 → 그날 환율로 원화 시세 → 같은 계산
Map<String, Object> inUsd = WhatIfCalc.calc(usd, from, amount, WhatIfCalc.US_MAX_UP, WhatIfCalc.US_MAX_DOWN);
TreeMap<LocalDate, BigDecimal> fx = fxSeries(buyDate.minusDays(10));
Map<String, Object> out = WhatIfCalc.calc(WhatIfCalc.toKrw(usd, fx), from, amount, null, null);
```

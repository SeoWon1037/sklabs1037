key: src-stock-stockcollectserviceimpl-2
title: StockCollectServiceImpl.java (2/2)
topics: spring, stock
links: code-stock
---
파일: backend/src/main/java/com/sklabs1037/sklabs1037/stock/service/StockCollectServiceImpl.java · 2/2

```java
    // ============================================

    // 여러 종목 수집 (종목 사이에 쉬면서)
    private CollectResult collectStocks(List<StockCollectVO> stocks, int count) {

        return collectStocks(stocks, count, false);

    }

    // markHistory: 과거 시세 보충이면 받은 종목에 "받은 날" 표시 (최근 상장 종목을 매번 다시 받지 않게)
    private CollectResult collectStocks(List<StockCollectVO> stocks, int count, boolean markHistory) {

        int saved = 0;
        int failed = 0;
        int skipped = 0;
        String firstError = null;

        for (int i = 0; i < stocks.size(); i++) {

            StockCollectVO stock = stocks.get(i);

            try {

                saved += collectOne(stock, count);
                stockCollectDao.updateLatestPrice(stock.getStockId());
                if (markHistory) stockCollectDao.markHistoryDone(stock.getStockId());

            } catch (Exception e) {

                // 토스에 없는 종목 (상장폐지·코드 변경): 다시 받아도 계속 404 → 수집 대상에서 빼고 실패로 안 침
                // (2026-11-02 장애 메일 "시세 시작 점검 일부 실패 4/14": 280320 등 404 stock-not-found)
                if (isStockGone(e)) {
                    skipped++;
                    stockCollectDao.deactivateStock(stock.getStockId());
                    log.info("토스에 없는 종목이라 수집 대상에서 뺌: {} {}", stock.getSymbol(), stock.getName());
                    pause();
                    continue;
                }

                failed++;
                if (firstError == null) firstError = stock.getSymbol() + " " + e.getMessage();

                // 실패가 많으면 로그가 넘치니 처음 몇 개만 자세히
                if (failed <= 5) log.error("시세 수집 실패: {} {}", stock.getSymbol(), stock.getName(), e);
                else log.warn("시세 수집 실패: {} {} ({})", stock.getSymbol(), stock.getName(), e.getMessage());

            }

            if ((i + 1) % PROGRESS_EVERY == 0) {
                log.info("시세 수집 진행: {}/{}종목", i + 1, stocks.size());
            }

            pause();

        }

        log.info("시세 수집 완료: 종목 {}개, 저장 {}건, 실패 {}종목, 토스에 없는 종목 {}개 제외", stocks.size(), saved, failed, skipped);

        return new CollectResult(stocks.size(), saved, failed, firstError, skipped);

    }

    // 토스 응답이 "종목을 찾을 수 없습니다"(404 stock-not-found)인지
    static boolean isStockGone(Throwable e) {

        for (Throwable t = e; t != null; t = t.getCause()) {
            String m = t.getMessage();
            if (m != null && m.toLowerCase().contains("stock-not-found")) return true;
        }
        return false;

    }

    // 종목 하나 수집
    private int collectOne(StockCollectVO stock, int count) {

        List<Map<String, Object>> candles = tossApiClient.getDailyCandles(stock.getSymbol(), count);
        if (candles == null) return 0;

        // 날짜별로 모아서 SQL 1번에 저장 (미국은 뉴욕 날짜)
        Map<LocalDate, StockCollectVO> byDate = new LinkedHashMap<>();
        List<LocalDate> dates = StockMarkets.tradeDates(candles.stream().map(c -> String.valueOf(c.get("timestamp"))).toList(), stock.getMarket());

        for (int i = 0; i < candles.size(); i++) {

            Map<String, Object> c = candles.get(i);
            if (dates.get(i) == null) continue;

            StockCollectVO vo = new StockCollectVO();
            vo.setStockId(stock.getStockId());
            vo.setTradeDate(dates.get(i));
            vo.setOpenPrice(toDecimal(c.get("openPrice")));
            vo.setHighPrice(toDecimal(c.get("highPrice")));
            vo.setLowPrice(toDecimal(c.get("lowPrice")));
            vo.setClosePrice(toDecimal(c.get("closePrice")));
            vo.setVolume(c.get("volume") == null ? 0L : toDecimal(c.get("volume")).longValue());

            byDate.put(vo.getTradeDate(), vo);

        }

        if (byDate.isEmpty()) return 0;

        stockCollectDao.upsertStockPriceBatch(new ArrayList<>(byDate.values()));

        return byDate.size();

    }

    // 토스 호출 사이 쉬기
    private void pause() {

        if (delayMs <= 0) return;

        try {
            Thread.sleep(delayMs);
        } catch (InterruptedException e) {
            Thread.currentThread().interrupt();
        }

    }

    // 토스 시각 → 그 시장의 날짜 (없거나 이상하면 오늘)
    private LocalDate toDate(Object timestamp, String market) {

        try {
            return StockMarkets.tradeDate(String.valueOf(timestamp), market);
        } catch (Exception e) {
            return LocalDate.now(StockMarkets.isUs(market) ? StockMarkets.NEW_YORK : ZoneId.of("Asia/Seoul"));
        }

    }

    // "217000" → 217000 (토스 API는 가격을 문자열로 줌)
    private BigDecimal toDecimal(Object value) {

        return new BigDecimal(String.valueOf(value));

    }
}
```

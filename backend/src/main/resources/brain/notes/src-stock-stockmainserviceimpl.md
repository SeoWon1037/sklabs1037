key: src-stock-stockmainserviceimpl
title: StockMainServiceImpl.java
topics: spring, stock
links: code-stock
---
파일: backend/src/main/java/com/sklabs1037/sklabs1037/stock/service/StockMainServiceImpl.java

```java
package com.sklabs1037.sklabs1037.stock.service;

import com.sklabs1037.sklabs1037.stock.dao.StockMainDao;
import com.sklabs1037.sklabs1037.stock.vo.StockMainVO;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.stereotype.Service;

import java.util.*;

/**
 * 주식 종목 화면 Service 구현
 * - 목록: SQL 2번으로 끝냄 (① 시가총액 상위 + 주요 종목의 최신 시세 ② 그 종목들의 미니 차트 데이터)
 *   → 전 종목(약 3,000개)이 등록돼 있어도 화면에는 일부만, 나머지는 검색으로
 * - 검색: 이름 일부 / 종목코드 앞자리 (미니 차트 없이)
 * - 상세: 종목 정보 + 일봉 (주봉/월봉은 화면에서 일봉을 묶어서 계산)
 *   시세가 아직 없는 종목(새로 등록된 종목)은 열 때 바로 토스에서 받아옴
 * - ⚡ 홈(131): 모든 방문자가 부르는 대시보드 · 상위 종목은 60초 동안 담아 둠
 *   (시세는 정기 수집 때만 바뀜 → 방문자가 몰려도 DB 조회는 1분에 1번)
 */
@Service
public class StockMainServiceImpl implements IStockMainService {

    @Autowired
    private StockMainDao stockMainDao;

    @Autowired
    private IStockCollectService stockCollectService;

    // ⚡ 홈 공용 캐시 (꺼내 쓰는 쪽은 읽기만)
    private static final long CACHE_MS = 60_000L;
    private record Cached(long at, List<StockMainVO> list) { }
    private final Map<String, Cached> cache = new java.util.concurrent.ConcurrentHashMap<>();

    private List<StockMainVO> cached(String key, java.util.function.Supplier<List<StockMainVO>> load) {

        long now = System.currentTimeMillis();
        Cached hit = cache.get(key);
        if (hit != null && now - hit.at() < CACHE_MS) return hit.list();

        List<StockMainVO> fresh = load.get();
        cache.put(key, new Cached(now, fresh));
        return fresh;

    }

    @Override
    public List<StockMainVO> getDashboard(int days, int limit) {

        return cached("dash:" + days + ":" + limit, () -> loadDashboard(days, limit));

    }

    // 홈 "오늘의 시세" 탭: 국내(KR) · 미국(US) 시가총액 상위 limit개 + 미니 차트 (전체 건수는 세지 않음)
    @Override
    public List<StockMainVO> getTop(String market, int limit, int days) {

        return cached("top:" + market + ":" + limit + ":" + days, () -> {

            StockMainVO param = new StockMainVO();
            param.setMarketFilter("US".equals(market) ? "US" : "ALL");
            param.setSortKey("CAP");
            param.setOffset(0);
            param.setLimit(limit);

            List<StockMainVO> stocks = stockMainDao.selectStockPage(param);
            attachPrices(stocks, days);
            return stocks;

        });

    }

    private List<StockMainVO> loadDashboard(int days, int limit) {

        // 1. 시가총액 상위 + 주요 종목의 최신 시세
        StockMainVO listParam = new StockMainVO();
        listParam.setLimit(limit);

        List<StockMainVO> stocks = stockMainDao.selectStockSummary(listParam);

        // 2. 미니 차트
        attachPrices(stocks, days);

        return stocks;

    }

    @Override
    public Map<String, Object> getPage(String market, String sort, int offset, int limit, int days) {

        StockMainVO param = new StockMainVO();
        param.setMarketFilter(market);
        param.setSortKey(sort);
        param.setOffset(offset);
        param.setLimit(limit);

        List<StockMainVO> stocks = stockMainDao.selectStockPage(param);
        attachPrices(stocks, days);

        Map<String, Object> result = new HashMap<>();
        result.put("stocks", stocks);
        result.put("total", stockMainDao.countStockPage(param));

        return result;

    }

    // 종목들의 최근 N거래일 종가를 한 번에 조회해서 붙이기 (미니 차트)
    private void attachPrices(List<StockMainVO> stocks, int days) {

        if (stocks.isEmpty()) return;

        // 한 번에 조회 → 종목 ID별로 묶기
        StockMainVO param = new StockMainVO();
        param.setDays(days);
        param.setStockIds(stocks.stream().map(StockMainVO::getStockId).toList());

        Map<Long, List<Map<String, Object>>> pricesByStock = new HashMap<>();

        for (StockMainVO p : stockMainDao.selectRecentPrices(param)) {

            Map<String, Object> point = new LinkedHashMap<>();
            point.put("date", p.getTradeDate().toString());
            point.put("close", p.getClosePrice());
            point.put("volume", p.getVolume());

            pricesByStock.computeIfAbsent(p.getStockId(), k -> new ArrayList<>()).add(point);

        }

        // 종목에 미니 차트 데이터 붙이기
        for (StockMainVO s : stocks) {
            s.setPrices(pricesByStock.getOrDefault(s.getStockId(), List.of()));
        }

    }

    @Override
    public List<StockMainVO> search(String query, int limit) {

        StockMainVO param = new StockMainVO();
        param.setQuery(query);
        param.setLimit(limit);

        return stockMainDao.selectStockSearch(param);

    }

    @Override
    public Map<String, Object> getDetail(String symbol) {

        StockMainVO param = new StockMainVO();
        param.setSymbol(symbol);

        StockMainVO stock = stockMainDao.selectStockDetail(param);
        if (stock == null) return null;

        List<StockMainVO> existing = stockMainDao.selectCandles(param);
        boolean changed = false;   // ⚡ 131: 새로 받은 게 있을 때만 일봉을 다시 조회 (예전엔 매번 2번 조회)

        try {

            if (existing.isEmpty()) {

                // 시세가 아직 없는 종목 → 지금 토스에서 받기
                changed = stockCollectService.collectHistoryNow(stock.getStockId(), stock.getSymbol(), stock.getMarket()) > 0;

            } else {

                // 마지막 시세가 최근 거래일보다 오래됐으면 (정기 수집을 놓친 날) 최근 며칠치를 바로 받기
                changed = stockCollectService.refreshIfStale(stock.getStockId(), stock.getSymbol(), stock.getMarket(), existing.get(existing.size() - 1).getTradeDate());

            }

        } catch (Exception e) {
            // 토스 오류여도 종목 정보는 갖고 있는 시세로 보여줌
        }

        // 화면에서 쓰기 편한 짧은 이름으로
        List<Map<String, Object>> candles = new ArrayList<>();

        for (StockMainVO c : changed ? stockMainDao.selectCandles(param) : existing) {

            Map<String, Object> row = new LinkedHashMap<>();
            row.put("date", c.getTradeDate().toString());
            row.put("open", c.getOpenPrice());
            row.put("high", c.getHighPrice());
            row.put("low", c.getLowPrice());
            row.put("close", c.getClosePrice());
            row.put("volume", c.getVolume());
            candles.add(row);

        }

        Map<String, Object> info = new LinkedHashMap<>();
        info.put("stockId", stock.getStockId());
        info.put("symbol", stock.getSymbol());
        info.put("name", stock.getName());
        info.put("market", stock.getMarket());
        info.put("docTitle", stock.getDocTitle());
        info.put("docContent", stock.getDocContent());

        Map<String, Object> result = new HashMap<>();
        result.put("stock", info);
        result.put("candles", candles);

        return result;

    }
}
```

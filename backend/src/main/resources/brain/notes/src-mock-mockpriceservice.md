key: src-mock-mockpriceservice
title: MockPriceService.java
topics: spring, mock
links: code-mock
---
파일: backend/src/main/java/com/sklabs1037/sklabs1037/mock/service/MockPriceService.java

```java
package com.sklabs1037.sklabs1037.mock.service;

import com.sklabs1037.sklabs1037.client.FrankfurterClient;
import com.sklabs1037.sklabs1037.client.TossApiClient;
import com.sklabs1037.sklabs1037.mock.dao.MockTradeDao;
import com.sklabs1037.sklabs1037.mock.vo.MockTradeVO;
import lombok.extern.slf4j.Slf4j;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.stereotype.Service;

import java.math.BigDecimal;
import java.math.RoundingMode;
import java.time.Instant;
import java.time.LocalDate;
import java.util.*;
import java.util.concurrent.ConcurrentHashMap;

/**
 * 현재가 Service (모의투자 · 가격 알림 공통)
 * - 전 종목(약 3,000개)을 매번 조회하지 않고, 지금 필요한 종목만 조회
 *   (보유 종목, 미체결 주문, 알림, 주문 칸에서 고른 종목, 주요 종목)
 * - 토스 현재가는 한 번에 최대 200종목 → 200개씩 묶어서 호출
 * - 종목마다 10초 동안은 같은 가격을 재사용 → 화면 새로고침, 랭킹 조회가 많아도 토스 호출은 10초에 1번
 * - 토스 호출이 실패하면(키 없음, 허용 IP 문제 등) T_STOCK에 복사해 둔 최근 종가로 대신 → 화면에 "종가 기준" 표시
 * - 🇺🇸 미국 종목(127): 계좌가 원화라 달러 가격 × 환율(원/달러)을 원 단위로 반올림한 값을 price로 씀
 *   (usdPrice · fxRate에 원래 달러 가격과 쓴 환율을 같이 담음). 환율은 Frankfurter(유럽중앙은행 고시) 1시간 재사용,
 *   못 받으면 마지막으로 받은 환율, 한 번도 못 받았으면 미국 종목은 가격 없음(주문 불가)
 *
 * ※ 돌려주는 객체는 여러 요청이 같이 쓰는 캐시라서 꺼내 쓰는 쪽에서 값을 바꾸면 안 됨 (읽기만)
 */
@Slf4j
@Service
public class MockPriceService {

    // 현재가 재사용 시간 (초)
    private static final long CACHE_SECONDS = 10;

    @Autowired
    private TossApiClient tossApiClient;

    @Autowired
    private MockTradeDao mockTradeDao;

    @Autowired
    private FrankfurterClient frankfurterClient;

    // 환율 재사용 시간 (초) — 유럽중앙은행 고시라 하루 한 번 바뀜
    private static final long FX_CACHE_SECONDS = 3600;

    private volatile BigDecimal usdKrw;          // 마지막으로 받은 원/달러 환율
    private volatile Instant usdKrwAt = Instant.EPOCH;

    // 종목 ID → (종목 + 현재가, 받은 시각)
    private final Map<Long, Cached> cache = new ConcurrentHashMap<>();

    private record Cached(MockTradeVO stock, Instant at) {
        boolean fresh() {
            return Instant.now().isBefore(at.plusSeconds(CACHE_SECONDS));
        }
    }

    // 종목 하나 (가격이 없으면 null = 주문 불가)
    public MockTradeVO getPrice(Long stockId) {

        if (stockId == null) return null;

        return getPrices(List.of(stockId)).get(stockId);

    }

    // 여러 종목 (가격이 하나도 없는 종목은 빠짐)
    public synchronized Map<Long, MockTradeVO> getPrices(Collection<Long> stockIds) {

        Map<Long, MockTradeVO> result = new LinkedHashMap<>();
        List<Long> stale = new ArrayList<>();

        for (Long id : new LinkedHashSet<>(stockIds)) {

            if (id == null) continue;

            Cached c = cache.get(id);

            if (c != null && c.fresh()) result.put(id, c.stock());
            else stale.add(id);

        }

        if (stale.isEmpty()) return result;

        // 오래됐거나 처음 보는 종목만 새로
        List<MockTradeVO> stocks = mockTradeDao.selectStocksByIds(stale);
        Map<String, Map<String, Object>> live = fetchLivePrices(stocks);
        Instant now = Instant.now();
        BigDecimal fx = stocks.stream().anyMatch(s -> isUs(s.getMarket())) ? usdKrw() : null;

        for (MockTradeVO s : stocks) {

            Map<String, Object> row = live.get(s.getSymbol());
            BigDecimal lastPrice = (row == null) ? null : toDecimal(row.get("lastPrice"));
            BigDecimal raw;

            if (lastPrice != null && lastPrice.signum() > 0) {

                // 1순위: 토스 현재가
                raw = lastPrice;
                s.setPriceSource("LIVE");
                s.setPriceTime(row.get("timestamp") == null ? null : String.valueOf(row.get("timestamp")));

            } else if (s.getClosePrice() != null && s.getClosePrice().signum() > 0) {

                // 2순위: 최근 종가
                raw = s.getClosePrice();
                s.setPriceSource("CLOSE");
                s.setPriceTime(s.getTradeDate() == null ? null : s.getTradeDate().toString());

            } else {

                continue;   // 가격이 없으면 주문 불가

            }

            if (isUs(s.getMarket())) {

                if (fx == null) continue;   // 환율을 모르면 원화 가격을 낼 수 없음 → 주문 불가
                BigDecimal usd = raw.setScale(2, RoundingMode.HALF_UP);   // 화면의 "$가격 × 환율"과 금액이 딱 맞게 반올림한 달러로 계산
                s.setUsdPrice(usd);
                s.setFxRate(fx);
                s.setPrice(toKrw(usd, fx));

            } else {

                s.setPrice(raw.setScale(0, RoundingMode.HALF_UP));

            }

            cache.put(s.getStockId(), new Cached(s, now));
            result.put(s.getStockId(), s);

        }

        return result;

    }

    // 🇺🇸 미국 시장인지
    static boolean isUs(String market) {

        return market != null && switch (market) {
            case "NYSE", "NASDAQ", "AMEX", "US_ETC" -> true;
            default -> false;
        };

    }

    // 달러 → 원 (원 단위 반올림)
    static BigDecimal toKrw(BigDecimal usd, BigDecimal rate) {

        return usd.multiply(rate).setScale(0, RoundingMode.HALF_UP);

    }

    // 원/달러 환율 (1시간 재사용, 실패하면 마지막 값, 처음부터 못 받으면 null)
    BigDecimal usdKrw() {

        if (usdKrw != null && Instant.now().isBefore(usdKrwAt.plusSeconds(FX_CACHE_SECONDS))) return usdKrw;

        try {

            BigDecimal latest = null;
            String latestDate = "";

            // 주말 · 휴일에는 고시가 없어서 열흘 치를 받아 가장 최근 값
            for (Map<String, Object> row : frankfurterClient.series("USD", List.of("KRW"), LocalDate.now(MockMarketHours.KST).minusDays(10))) {
                BigDecimal r = toDecimal(row.get("rate"));
                String d = String.valueOf(row.get("date"));
                if (r != null && r.signum() > 0 && d.compareTo(latestDate) >= 0) {   // 순서와 상관없이 가장 최근 날짜
                    latest = r;
                    latestDate = d;
                }
            }

            if (latest != null) usdKrw = latest.setScale(2, RoundingMode.HALF_UP);

        } catch (Exception e) {

            log.warn("환율(USD→KRW) 받기 실패 → 마지막 환율 사용: {}", e.getMessage());

        }

        usdKrwAt = Instant.now();   // 실패해도 1시간은 다시 부르지 않음 (외부 API 보호)
        return usdKrw;

    }

    // 토스 현재가 200종목씩 조회 → 종목코드별로 (실패하면 빈 Map → 종가 사용)
    private Map<String, Map<String, Object>> fetchLivePrices(List<MockTradeVO> stocks) {

        if (stocks.isEmpty() || !tossApiClient.isConfigured()) return Map.of();

        Map<String, Map<String, Object>> bySymbol = new HashMap<>();

        for (int from = 0; from < stocks.size(); from += TossApiClient.MAX_SYMBOLS) {

            List<MockTradeVO> chunk = stocks.subList(from, Math.min(from + TossApiClient.MAX_SYMBOLS, stocks.size()));

            try {

                String symbols = String.join(",", chunk.stream().map(MockTradeVO::getSymbol).toList());

                for (Map<String, Object> row : tossApiClient.getPrices(symbols)) {
                    bySymbol.put(String.valueOf(row.get("symbol")), row);
                }

            } catch (Exception e) {

                log.warn("현재가 조회 실패 → 최근 종가로 대신합니다: {}", e.getMessage());

            }

        }

        return bySymbol;

    }

    // 문자/숫자 어떤 형태로 와도 BigDecimal로 (토스는 문자로 줌)
    private BigDecimal toDecimal(Object value) {

        try {

            return (value == null) ? null : new BigDecimal(String.valueOf(value));

        } catch (NumberFormatException e) {

            return null;

        }

    }
}
```

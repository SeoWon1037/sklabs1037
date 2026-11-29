key: src-stock-fxservice
title: FxService.java
topics: spring, stock
links: code-stock
---
파일: backend/src/main/java/com/sklabs1037/sklabs1037/stock/service/FxService.java

```java
package com.sklabs1037.sklabs1037.stock.service;

import com.sklabs1037.sklabs1037.client.FrankfurterClient;
import lombok.extern.slf4j.Slf4j;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.stereotype.Service;

import java.math.BigDecimal;
import java.math.RoundingMode;
import java.time.LocalDate;
import java.time.ZoneId;
import java.util.*;

/**
 * 💱 홈 "오늘의 시세 · 환율" 탭 (131)
 * - 달러 · 엔(100엔) · 유로 · 위안 · 파운드 · 홍콩달러 · 호주달러 · 캐나다달러를 원화로 + 최근 한 달 추이(작은 그래프)
 *   (홈 시세 칸이 4칸 × 2줄이라 8개 — 한국 · 미국 탭과 높이가 같음)
 * - 외부 호출은 1번: base=USD 로 KRW와 각 통화를 받아서 원화 환율을 계산
 *   (예: 100엔 = USD/KRW ÷ USD/JPY × 100) — KRW 기준으로 받아 뒤집으면 자릿수가 모자라 부정확
 * - 유럽중앙은행 고시라 하루 한 번 바뀜 → 1시간 동안 담아 둠, 실패하면 마지막 결과 그대로
 */
@Slf4j
@Service
public class FxService {

    private static final long CACHE_MS = 3_600_000L;
    private static final int POINTS = 22;   // 작은 그래프에 쓰는 최근 고시 수 (약 한 달)

    // 코드, 이름, 단위
    private static final List<Object[]> PAIRS = List.of(
            new Object[]{"USD", "미국 달러", 1},
            new Object[]{"JPY", "일본 엔", 100},
            new Object[]{"EUR", "유럽 유로", 1},
            new Object[]{"CNY", "중국 위안", 1},
            new Object[]{"GBP", "영국 파운드", 1},
            new Object[]{"HKD", "홍콩 달러", 1},
            new Object[]{"AUD", "호주 달러", 1},
            new Object[]{"CAD", "캐나다 달러", 1});

    @Autowired
    private FrankfurterClient frankfurterClient;

    private volatile List<Map<String, Object>> cached;
    private volatile long cachedAt;

    public synchronized List<Map<String, Object>> rates() {

        long now = System.currentTimeMillis();
        if (cached != null && now - cachedAt < CACHE_MS) return cached;

        try {

            List<Map<String, Object>> fresh = load();
            if (!fresh.isEmpty()) cached = fresh;

        } catch (Exception e) {

            log.warn("환율(홈) 받기 실패 → 마지막 결과 사용: {}", e.getMessage());

        }

        cachedAt = now;   // 실패해도 1시간은 다시 부르지 않음 (외부 API 보호)
        return cached == null ? List.of() : cached;

    }

    private List<Map<String, Object>> load() throws Exception {

        LocalDate from = LocalDate.now(ZoneId.of("Asia/Seoul")).minusDays(45);

        // 날짜 → (통화 → USD 1달러당 값)
        TreeMap<String, Map<String, BigDecimal>> byDate = new TreeMap<>();

        for (Map<String, Object> row : frankfurterClient.series("USD", List.of("KRW", "JPY", "EUR", "CNY", "GBP", "HKD", "AUD", "CAD"), from)) {

            BigDecimal r = toDecimal(row.get("rate"));
            Object d = row.get("date");
            Object q = row.get("quote");
            if (r == null || r.signum() <= 0 || d == null || q == null) continue;

            byDate.computeIfAbsent(String.valueOf(d), k -> new HashMap<>()).put(String.valueOf(q), r);

        }

        List<Map<String, Object>> items = new ArrayList<>();

        for (Object[] pair : PAIRS) {

            String code = (String) pair[0];
            int unit = (int) pair[2];
            List<BigDecimal> series = new ArrayList<>();

            for (Map<String, BigDecimal> day : byDate.values()) {

                BigDecimal krw = day.get("KRW");
                BigDecimal per = "USD".equals(code) ? BigDecimal.ONE : day.get(code);
                if (krw == null || per == null) continue;

                // 원/해당통화 = (원/달러) ÷ (해당통화/달러) × 단위
                series.add(krw.multiply(BigDecimal.valueOf(unit)).divide(per, 2, RoundingMode.HALF_UP));

            }

            if (series.isEmpty()) continue;
            if (series.size() > POINTS) series = series.subList(series.size() - POINTS, series.size());

            BigDecimal last = series.get(series.size() - 1);
            BigDecimal prev = series.size() > 1 ? series.get(series.size() - 2) : null;

            Map<String, Object> item = new LinkedHashMap<>();
            item.put("code", code);
            item.put("name", (String) pair[1]);
            item.put("unit", unit);
            item.put("rate", last);
            item.put("change", prev == null ? null : last.subtract(prev));
            item.put("changeRate", prev == null ? null
                    : last.subtract(prev).multiply(BigDecimal.valueOf(100)).divide(prev, 2, RoundingMode.HALF_UP));
            item.put("date", byDate.lastKey());
            item.put("points", new ArrayList<>(series));
            items.add(item);

        }

        return Collections.unmodifiableList(items);

    }

    private static BigDecimal toDecimal(Object v) {

        if (v == null) return null;

        try {
            return new BigDecimal(String.valueOf(v));
        } catch (NumberFormatException e) {
            return null;
        }

    }
}
```

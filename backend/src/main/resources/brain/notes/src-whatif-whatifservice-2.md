key: src-whatif-whatifservice-2
title: WhatIfService.java (2/2)
topics: spring, whatif
links: code-whatif
---
파일: backend/src/main/java/com/sklabs1037/sklabs1037/whatif/service/WhatIfService.java · 2/2

```java
        List<LocalDate> dates = StockMarkets.tradeDates(candles.stream().map(c -> String.valueOf(c.get("timestamp"))).toList(), market);
        for (int i = 0; i < candles.size(); i++) {
            try {
                if (dates.get(i) == null) continue;
                out.add(new Point(dates.get(i), new BigDecimal(String.valueOf(candles.get(i).get("closePrice")))));
            } catch (RuntimeException e) {
                // 날짜나 가격이 이상한 줄
            }
        }
        return WhatIfCalc.clean(out);

    }

    /**
     * 긴 시세(토스) + DB 시세 합치기
     * - 긴 시세의 마지막 날보다 앞선 날짜: 긴 시세 값 (한 번에 받은 값이라 가격 기준이 서로 같음)
     * - 긴 시세의 마지막 날과 그 뒤: DB 값 (받던 순간이 장중이면 마지막 봉은 종가가 아니라서)
     */
    static List<Point> merge(List<Point> api, List<Point> db) {

        if (api == null || api.isEmpty()) return WhatIfCalc.clean(db);
        LocalDate apiLast = api.get(api.size() - 1).date();

        List<Point> all = new ArrayList<>();
        for (Point p : db) if (p.date().isBefore(apiLast)) all.add(p);
        for (Point p : api) all.add(p);                                    // 같은 날짜면 뒤에 넣은 긴 시세가 이김
        for (Point p : db) if (!p.date().isBefore(apiLast)) all.add(p);    // 마지막 날부터는 DB가 이김
        return WhatIfCalc.clean(all);

    }

    private boolean takeFetch() {

        LocalDate today = LocalDate.now(KST);
        if (!today.equals(fetchDay)) {
            fetchDay = today;
            fetchedToday.set(0);
        }
        return fetchedToday.incrementAndGet() <= DAILY_FETCH_LIMIT;

    }

    // ============================================
    // 입력 검사
    // ============================================
    static String symbol(String raw) {

        String s = raw == null ? "" : raw.strip().toUpperCase();
        // 국내 6자리 종목코드 또는 🇺🇸 미국 티커 (AAPL, BRK.B, BF-B)
        if (!s.matches("[0-9A-Z]{6}") && !s.matches("[A-Z][A-Z0-9]{0,5}([.\\-][A-Z0-9]{1,3})?")) throw new IllegalArgumentException("종목을 골라주세요.");
        return s;

    }

    static LocalDate date(String raw, LocalDate today) {

        LocalDate d;
        try {
            d = LocalDate.parse(raw == null ? "" : raw.strip());
        } catch (RuntimeException e) {
            throw new IllegalArgumentException("날짜를 골라주세요.");
        }
        if (!d.isBefore(today)) throw new IllegalArgumentException("오늘보다 이전 날짜를 골라주세요.");
        if (d.isBefore(today.minusYears(MAX_YEARS))) throw new IllegalArgumentException("최근 " + MAX_YEARS + "년 안의 날짜를 골라주세요.");
        return d;

    }

    private static Long num(Object o) {

        return o instanceof Number n ? n.longValue() : null;

    }
}
```

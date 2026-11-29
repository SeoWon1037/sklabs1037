package com.sklabs1037.sklabs1037.whatif.service;

import com.sklabs1037.sklabs1037.whatif.service.WhatIfCalc.Point;
import org.junit.jupiter.api.Test;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.util.ArrayList;
import java.util.HashMap;
import java.util.List;
import java.util.Map;

import static org.junit.jupiter.api.Assertions.*;

// ⏳ "그때 샀더라면" 계산 검증 (DB · 외부 호출 없이)
class WhatIfCalcTest {

    private static Point p(String day, long close) {
        return new Point(LocalDate.parse(day), BigDecimal.valueOf(close));
    }

    // 2026-01-05(월)부터 평일마다 한 칸씩
    private static List<Point> weekdays(long... closes) {
        List<Point> out = new ArrayList<>();
        LocalDate d = LocalDate.parse("2026-01-05");
        for (long c : closes) {
            out.add(new Point(d, BigDecimal.valueOf(c)));
            d = d.plusDays(d.getDayOfWeek().getValue() == 5 ? 3 : 1);
        }
        return out;
    }

    @Test
    void 두_배가_되면_수익률_100퍼센트() {

        Map<String, Object> r = WhatIfCalc.calc(weekdays(50_000, 60_000, 75_000, 90_000, 100_000), LocalDate.parse("2026-01-05"), 1_000_000);
        assertEquals(2_000_000L, r.get("value"));
        assertEquals(1_000_000L, r.get("profit"));
        assertEquals("100.00", String.valueOf(r.get("rate")));
        assertEquals("2026-01-05", r.get("buyDate"));
        assertEquals("2026-01-09", r.get("nowDate"));
        assertEquals(4L, r.get("days"));
        assertEquals(false, r.get("clamped"));

    }

    @Test
    void 떨어졌으면_손실로_나온다() {

        Map<String, Object> r = WhatIfCalc.calc(weekdays(80_000, 70_000, 60_000), LocalDate.parse("2026-01-05"), 1_000_000);
        assertEquals(750_000L, r.get("value"));
        assertEquals(-250_000L, r.get("profit"));
        assertEquals("-25.00", String.valueOf(r.get("rate")));

    }

    @Test
    void 원_단위와_소수_둘째_자리에서_반올림한다() {

        // 1,000,000 × 71,000 ÷ 69,000 = 1,028,985.507… / 수익률 2.8985…%
        Map<String, Object> r = WhatIfCalc.calc(weekdays(69_000, 71_000), LocalDate.parse("2026-01-05"), 1_000_000);
        assertEquals(1_028_986L, r.get("value"));
        assertEquals("2.90", String.valueOf(r.get("rate")));

    }

    @Test
    void 쉬는_날을_고르면_그_뒤_첫_거래일에_산다() {

        // 1/10(토)을 고름 → 1/12(월) 종가
        Map<String, Object> r = WhatIfCalc.calc(weekdays(100, 100, 100, 100, 100, 120, 150), LocalDate.parse("2026-01-10"), 100_000);
        assertEquals("2026-01-12", r.get("buyDate"));
        assertEquals("2026-01-10", r.get("askedDate"));
        assertEquals(125_000L, r.get("value"));
        assertEquals(false, r.get("clamped"));

    }

    @Test
    void 기록보다_이른_날을_고르면_가장_이른_날로_당기고_알려준다() {

        Map<String, Object> r = WhatIfCalc.calc(weekdays(100, 110), LocalDate.parse("2020-01-01"), 100_000);
        assertEquals("2026-01-05", r.get("buyDate"));
        assertEquals("2026-01-05", r.get("firstDate"));
        assertEquals(true, r.get("clamped"));
        assertEquals(110_000L, r.get("value"));

    }

    @Test
    void 가장_높았던_날과_낮았던_날() {

        Map<String, Object> r = WhatIfCalc.calc(weekdays(100, 125, 95, 110), LocalDate.parse("2026-01-05"), 100_000);
        Map<?, ?> peak = (Map<?, ?>) r.get("peak");
        Map<?, ?> trough = (Map<?, ?>) r.get("trough");
        assertEquals("2026-01-06", peak.get("date"));
        assertEquals(125_000L, peak.get("value"));
        assertEquals("2026-01-07", trough.get("date"));
        assertEquals(95_000L, trough.get("value"));

    }

    @Test
    void 하루_30퍼센트_움직임은_정상으로_본다() {

        Map<String, Object> up = WhatIfCalc.calc(weekdays(10_000, 13_000), LocalDate.parse("2026-01-05"), 100_000);
        assertEquals(130_000L, up.get("value"));
        Map<String, Object> down = WhatIfCalc.calc(weekdays(10_000, 7_000), LocalDate.parse("2026-01-05"), 100_000);
        assertEquals(70_000L, down.get("value"));

    }

    @Test
    void 액면분할처럼_가격_기준이_바뀐_날이_끼면_답을_내지_않는다() {

        // 50:1 분할 (2,500,000 → 50,000)
        List<Point> split = weekdays(2_400_000, 2_500_000, 50_000, 51_000);
        WhatIfCalc.Broken e = assertThrows(WhatIfCalc.Broken.class, () -> WhatIfCalc.calc(split, LocalDate.parse("2026-01-05"), 1_000_000));
        assertEquals("2026-01-07", e.getBreakDate().toString());
        assertEquals("2026-01-07", e.getRetryFrom().toString());

        // 알려준 날부터는 계산됨
        Map<String, Object> r = WhatIfCalc.calc(split, e.getRetryFrom(), 1_000_000);
        assertEquals(1_020_000L, r.get("value"));

    }

    @Test
    void 병합처럼_크게_뛴_날도_답을_내지_않는다() {

        assertThrows(WhatIfCalc.Broken.class, () -> WhatIfCalc.calc(weekdays(1_000, 1_000, 10_000, 10_100), LocalDate.parse("2026-01-05"), 1_000_000));

    }

    @Test
    void 기준이_여러_번_바뀌면_가장_최근_것을_알려준다() {

        WhatIfCalc.Broken e = assertThrows(WhatIfCalc.Broken.class,
                () -> WhatIfCalc.calc(weekdays(1_000, 100, 100, 1_000, 1_010), LocalDate.parse("2026-01-05"), 1_000_000));
        assertEquals("2026-01-08", e.getBreakDate().toString());

    }

    @Test
    void 산_날_앞에서_기준이_바뀐_것은_상관없다() {

        Map<String, Object> r = WhatIfCalc.calc(weekdays(2_500_000, 50_000, 55_000), LocalDate.parse("2026-01-06"), 1_000_000);
        assertEquals(1_100_000L, r.get("value"));

    }

    @Test
    void 금액_범위() {

        List<Point> pts = weekdays(100, 110);
        LocalDate d = LocalDate.parse("2026-01-05");
        assertThrows(IllegalArgumentException.class, () -> WhatIfCalc.calc(pts, d, 9_999));
        assertThrows(IllegalArgumentException.class, () -> WhatIfCalc.calc(pts, d, 10_000_000_001L));
        assertEquals(11_000L, WhatIfCalc.calc(pts, d, 10_000).get("value"));
        assertEquals(11_000_000_000L, WhatIfCalc.calc(pts, d, 10_000_000_000L).get("value"));

    }

    @Test
    void 거래일이_지나지_않았거나_기록이_없으면_안내() {

        List<Point> pts = weekdays(100, 110, 120);
        assertThrows(IllegalArgumentException.class, () -> WhatIfCalc.calc(pts, LocalDate.parse("2026-01-07"), 100_000));   // 마지막 날
        assertThrows(IllegalArgumentException.class, () -> WhatIfCalc.calc(pts, LocalDate.parse("2026-02-01"), 100_000));   // 그 뒤
        assertThrows(IllegalArgumentException.class, () -> WhatIfCalc.calc(weekdays(100), LocalDate.parse("2026-01-05"), 100_000));
        assertThrows(IllegalArgumentException.class, () -> WhatIfCalc.calc(null, LocalDate.parse("2026-01-05"), 100_000));

    }

    @Test
    void 시세_정리는_날짜순_같은_날은_뒤의_값_0원은_버림() {

        List<Point> cleaned = WhatIfCalc.clean(List.of(p("2026-01-07", 300), p("2026-01-05", 100), p("2026-01-06", 0), p("2026-01-05", 150)));
        assertEquals(2, cleaned.size());
        assertEquals("2026-01-05", cleaned.get(0).date().toString());
        assertEquals("150", cleaned.get(0).close().toPlainString());
        assertEquals("2026-01-07", cleaned.get(1).date().toString());

    }

    @Test
    void 차트는_120개_안쪽이고_처음과_끝이_들어간다() {

        long[] closes = new long[1000];
        for (int i = 0; i < closes.length; i++) closes[i] = 10_000 + i;
        Map<String, Object> r = WhatIfCalc.calc(weekdays(closes), LocalDate.parse("2026-01-05"), 1_000_000);
        List<?> series = (List<?>) r.get("series");
        assertTrue(series.size() <= WhatIfCalc.CHART_POINTS + 1);
        assertEquals("2026-01-05", ((Map<?, ?>) series.get(0)).get("d"));
        assertEquals(1_000_000L, ((Map<?, ?>) series.get(0)).get("v"));
        assertEquals(r.get("nowDate"), ((Map<?, ?>) series.get(series.size() - 1)).get("d"));
        assertEquals(r.get("value"), ((Map<?, ?>) series.get(series.size() - 1)).get("v"));

    }

    @Test
    void 긴_시세와_DB_시세_합치기() {

        // 긴 시세: 1/5~1/7 (1/7은 받던 순간의 장중 값 999), DB: 1/6~1/8
        List<Point> api = List.of(p("2026-01-05", 100), p("2026-01-06", 110), p("2026-01-07", 999));
        List<Point> db = List.of(p("2026-01-06", 111), p("2026-01-07", 120), p("2026-01-08", 130));
        List<Point> m = WhatIfService.merge(api, db);
        assertEquals(4, m.size());
        assertEquals("110", m.get(1).close().toPlainString());   // 마지막 날보다 앞: 긴 시세
        assertEquals("120", m.get(2).close().toPlainString());   // 긴 시세의 마지막 날: DB
        assertEquals("130", m.get(3).close().toPlainString());   // 그 뒤: DB

        assertEquals(3, WhatIfService.merge(List.of(), db).size());
        assertEquals(3, WhatIfService.merge(api, List.of()).size());

    }

    @Test
    void 토스_일봉_읽기() {

        Map<String, Object> ok = new HashMap<>(Map.of("timestamp", "2026-01-05T00:00:00+09:00", "closePrice", "71000"));
        Map<String, Object> bad = new HashMap<>(Map.of("timestamp", "어제", "closePrice", "1"));
        Map<String, Object> noPrice = new HashMap<>(Map.of("timestamp", "2026-01-06T00:00:00+09:00"));
        List<Point> pts = WhatIfService.toPoints(List.of(ok, bad, noPrice));
        assertEquals(1, pts.size());
        assertEquals("2026-01-05", pts.get(0).date().toString());
        assertTrue(WhatIfService.toPoints(null).isEmpty());

    }

    @Test
    void 입력_검사() {

        LocalDate today = LocalDate.parse("2026-11-10");
        assertEquals("005930", WhatIfService.symbol(" 005930 "));
        assertEquals("0001A0", WhatIfService.symbol("0001a0"));
        assertThrows(IllegalArgumentException.class, () -> WhatIfService.symbol("삼성전자"));
        assertEquals("AAPL", WhatIfService.symbol(" aapl "));      // 🇺🇸 미국 티커
        assertEquals("BRK.B", WhatIfService.symbol("brk.b"));
        assertEquals("BF-B", WhatIfService.symbol("BF-B"));
        assertThrows(IllegalArgumentException.class, () -> WhatIfService.symbol("AAPL;DROP"));
        assertThrows(IllegalArgumentException.class, () -> WhatIfService.symbol(""));
        assertThrows(IllegalArgumentException.class, () -> WhatIfService.symbol(null));
        assertEquals("2021-11-10", WhatIfService.date("2021-11-10", today).toString());
        assertThrows(IllegalArgumentException.class, () -> WhatIfService.date("2026-11-10", today));   // 오늘
        assertThrows(IllegalArgumentException.class, () -> WhatIfService.date("2016-11-09", today));   // 10년보다 전
        assertThrows(IllegalArgumentException.class, () -> WhatIfService.date("작년", today));
        assertThrows(IllegalArgumentException.class, () -> WhatIfService.date(null, today));

    }

    // ===== 긴 시세 이어 받기 (가짜 토스) =====
    // 2026-11-06부터 거꾸로 하루에 한 봉씩 total개가 있는 가짜 서버: before(포함) 이하에서 최신 200개를 줌
    private static WhatIfService.PageFetcher fakeToss(int total, boolean giveNext, int[] calls) {
        LocalDate lastDay = LocalDate.parse("2026-11-06");
        return (before) -> {
            calls[0]++;
            int start = before == null ? 0 : (int) java.time.temporal.ChronoUnit.DAYS.between(java.time.OffsetDateTime.parse(before).toLocalDate(), lastDay);
            List<Map<String, Object>> candles = new ArrayList<>();
            for (int i = start; i < Math.min(total, start + WhatIfService.PAGE_SIZE); i++) {
                candles.add(new HashMap<>(Map.of("timestamp", lastDay.minusDays(i) + "T00:00:00+09:00", "closePrice", String.valueOf(10_000 + i))));
            }
            int nextIndex = start + WhatIfService.PAGE_SIZE;
            String next = giveNext && nextIndex < total ? lastDay.minusDays(nextIndex) + "T00:00:00+09:00" : null;
            return new WhatIfService.Page(candles, next);
        };
    }

    @Test
    void 필요한_날짜가_들어올_때까지만_이어_받는다() {

        int[] calls = {0};
        // 300일 전이 필요 → 2쪽이면 됨 (1,000개가 있어도)
        WhatIfService.Collected got = WhatIfService.collect(fakeToss(1000, true, calls), LocalDate.parse("2026-11-06").minusDays(300), null, 8);
        assertEquals(2, calls[0]);
        assertEquals(2, got.pages());
        assertEquals(400, got.points().size());
        assertEquals("2025-10-03", got.points().get(0).date().toString());
        assertNotNull(got.next());

    }

    @Test
    void 더_없으면_멈춘다() {

        int[] calls = {0};
        WhatIfService.Collected got = WhatIfService.collect(fakeToss(350, true, calls), LocalDate.parse("2015-01-01"), null, 8);
        assertEquals(2, calls[0]);
        assertEquals(350, got.points().size());
        assertNull(got.next());

    }

    @Test
    void 쪽_수_한도에서_멈춘다() {

        int[] calls = {0};
        WhatIfService.Collected got = WhatIfService.collect(fakeToss(5000, true, calls), LocalDate.parse("2010-01-01"), null, 8);
        assertEquals(8, calls[0]);
        assertEquals(1600, got.points().size());
        assertNotNull(got.next());

    }

    @Test
    void nextBefore가_없어도_가장_이른_봉으로_이어_받는다() {

        int[] calls = {0};
        // 한 봉씩 겹치며 받음: 200 + 199 + 199 = 598 → 450개를 다 받으려면 3쪽
        WhatIfService.Collected got = WhatIfService.collect(fakeToss(450, false, calls), LocalDate.parse("2015-01-01"), null, 8);
        assertEquals(450, got.points().size());
        assertEquals(3, calls[0]);
        assertNull(got.next());

    }

    @Test
    void 받던_곳부터_이어서_받는다() {

        int[] calls = {0};
        String resume = LocalDate.parse("2026-11-06").minusDays(400) + "T00:00:00+09:00";
        WhatIfService.Collected got = WhatIfService.collect(fakeToss(1000, true, calls), LocalDate.parse("2026-11-06").minusDays(450), resume, 6);
        assertEquals(1, calls[0]);
        assertEquals(200, got.points().size());
        assertEquals(LocalDate.parse("2026-11-06").minusDays(599).toString(), got.points().get(0).date().toString());

    }

    @Test
    void 중간에_실패하면_거기까지만_쓴다() {

        int[] calls = {0};
        WhatIfService.PageFetcher ok = fakeToss(1000, true, calls);
        WhatIfService.PageFetcher flaky = (before) -> {
            if (calls[0] >= 1) throw new IllegalStateException("토스 응답 없음");
            return ok.fetch(before);
        };
        WhatIfService.Collected got = WhatIfService.collect(flaky, LocalDate.parse("2015-01-01"), null, 8);
        assertEquals(200, got.points().size());
        assertEquals(1, got.pages());
        assertNotNull(got.next());   // 다음에 이어서 받을 수 있게

        // 한도 초과(null)여도 마찬가지로 멈춤
        WhatIfService.Collected none = WhatIfService.collect((before) -> null, LocalDate.parse("2015-01-01"), null, 8);
        assertTrue(none.points().isEmpty());
        assertEquals(0, none.pages());

    }

    @Test
    void 같은_쪽만_계속_오면_멈춘다() {

        int[] calls = {0};
        WhatIfService.PageFetcher stuck = (before) -> {
            calls[0]++;
            List<Map<String, Object>> candles = new ArrayList<>();
            for (int i = 0; i < 200; i++) candles.add(new HashMap<>(Map.of("timestamp", LocalDate.parse("2026-11-06").minusDays(i) + "T00:00:00+09:00", "closePrice", "100")));
            return new WhatIfService.Page(candles, "2026-01-01T00:00:00+09:00");
        };
        WhatIfService.Collected got = WhatIfService.collect(stuck, LocalDate.parse("2015-01-01"), null, 8);
        assertEquals(2, calls[0]);
        assertEquals(200, got.points().size());

    }

    // ===== 🇺🇸 미국 (121) =====
    private static Point pd(String day, String close) {
        return new Point(LocalDate.parse(day), new BigDecimal(close));
    }

    @Test
    void 미국_달러_시세를_그날_환율로_원화() {

        java.util.TreeMap<LocalDate, BigDecimal> fx = new java.util.TreeMap<>();
        fx.put(LocalDate.parse("2026-01-02"), new BigDecimal("1300"));
        fx.put(LocalDate.parse("2026-01-09"), new BigDecimal("1400"));   // 그 사이 날은 앞의 가장 가까운 날

        List<Point> usd = List.of(pd("2026-01-05", "100"), pd("2026-01-08", "110"), pd("2026-01-12", "120"));
        List<Point> krw = WhatIfCalc.toKrw(usd, fx);
        assertEquals(0, new BigDecimal("130000").compareTo(krw.get(0).close()));
        assertEquals(0, new BigDecimal("143000").compareTo(krw.get(1).close()));
        assertEquals(0, new BigDecimal("168000").compareTo(krw.get(2).close()));

        // 환율보다 이른 날은 가장 이른 환율
        assertEquals(0, new BigDecimal("1300").compareTo(WhatIfCalc.fxOn(fx, LocalDate.parse("2025-12-01"))));

        // 130만 원 → 100달러에 10주 어치(=1,000달러) → 120달러 × 1,400원 = 168만 원 (주가 +20%, 환율 +7.7%)
        Map<String, Object> r = WhatIfCalc.calc(krw, LocalDate.parse("2026-01-05"), 1_300_000, null, null);
        assertEquals(1_680_000L, r.get("value"));
        assertEquals(new BigDecimal("29.23"), r.get("rate"));

    }

    @Test
    void 미국은_하루_30퍼센트가_넘어도_계산() {

        // 국내 기준(±30%)이면 막히지만 미국 기준(3배 · 1/3)에서는 계산
        List<Point> pts = weekdays(100, 150, 160);
        assertThrows(WhatIfCalc.Broken.class, () -> WhatIfCalc.calc(pts, LocalDate.parse("2026-01-05"), 1_000_000));
        Map<String, Object> r = WhatIfCalc.calc(pts, LocalDate.parse("2026-01-05"), 1_000_000, WhatIfCalc.US_MAX_UP, WhatIfCalc.US_MAX_DOWN);
        assertEquals(1_600_000L, r.get("value"));

        // 하루에 4배 → 미국 기준으로도 막힘 (분할 반영이 안 된 이상한 값)
        List<Point> odd = weekdays(100, 400, 410);
        assertThrows(WhatIfCalc.Broken.class, () -> WhatIfCalc.calc(odd, LocalDate.parse("2026-01-05"), 1_000_000, WhatIfCalc.US_MAX_UP, WhatIfCalc.US_MAX_DOWN));

    }

    @Test
    void 미국_일봉은_뉴욕_날짜로() {

        List<Map<String, Object>> candles = List.of(
                new HashMap<>(Map.of("timestamp", "2026-11-25T23:30:00+09:00", "closePrice", "189.25")),
                new HashMap<>(Map.of("timestamp", "2026-11-24T23:30:00+09:00", "closePrice", "187.5")));
        List<Point> pts = WhatIfService.toPoints(candles, "NASDAQ");
        assertEquals("2026-11-24", pts.get(0).date().toString());
        assertEquals(0, new BigDecimal("189.25").compareTo(pts.get(1).close()));

    }
}

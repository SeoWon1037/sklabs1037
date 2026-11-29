package com.sklabs1037.sklabs1037.stock.service;

import org.junit.jupiter.api.Test;

import java.time.LocalDate;
import java.time.ZonedDateTime;
import java.util.List;

import static org.junit.jupiter.api.Assertions.*;

// 🌏 국내 · 미국 시장 구분 (121 미국 주식)
class StockMarketsTest {

    private static ZonedDateTime kst(String t) {
        return ZonedDateTime.parse(t + "+09:00[Asia/Seoul]");
    }

    @Test
    void 시장_구분과_통화() {

        assertTrue(StockMarkets.isUs("NASDAQ"));
        assertTrue(StockMarkets.isUs("NYSE"));
        assertTrue(StockMarkets.isUs("AMEX"));
        assertTrue(StockMarkets.isUs("US_ETC"));
        assertFalse(StockMarkets.isUs("KOSPI"));
        assertFalse(StockMarkets.isUs(null));
        assertEquals("USD", StockMarkets.currency("NASDAQ"));
        assertEquals("KRW", StockMarkets.currency("KOSDAQ"));

    }

    @Test
    void 받을_종목_종류() {

        assertTrue(StockMarkets.accepts("KOSPI", "STOCK"));
        assertTrue(StockMarkets.accepts("KOSPI", "ETF"));
        assertFalse(StockMarkets.accepts("KOSPI", "DEPOSITARY_RECEIPT"));
        assertFalse(StockMarkets.accepts("KOSPI", "ETN"));
        assertTrue(StockMarkets.accepts("NYSE", "DEPOSITARY_RECEIPT"));   // TSM 같은 ADR
        assertTrue(StockMarkets.accepts("NASDAQ", "STOCK"));
        assertFalse(StockMarkets.accepts("NASDAQ", "STOCK_WARRANTS"));
        assertTrue(StockMarkets.accepts("US_ETC", "ETF"));                 // SPY 같은 ETF
        assertFalse(StockMarkets.accepts("US_ETC", "STOCK"));              // 장외 주식은 받지 않음

    }

    @Test
    void 국내_마감된_거래일() {

        assertEquals(LocalDate.parse("2026-11-27"), StockMarkets.lastClosedKrDay(kst("2026-11-27T15:40")));   // 금 장 마감 뒤
        assertEquals(LocalDate.parse("2026-11-26"), StockMarkets.lastClosedKrDay(kst("2026-11-27T15:00")));   // 금 장중 → 목
        assertEquals(LocalDate.parse("2026-11-27"), StockMarkets.lastClosedKrDay(kst("2026-11-29T10:00")));   // 일 → 금
        assertEquals(LocalDate.parse("2026-11-27"), StockMarkets.lastClosedKrDay(kst("2026-11-30T09:00")));   // 월 아침 → 금

    }

    @Test
    void 미국_마감된_거래일() {

        // 한국 시간 토 07:30 = 뉴욕 금 17:30 → 금요일 장이 끝남
        assertEquals(LocalDate.parse("2026-11-27"), StockMarkets.lastClosedUsDay(kst("2026-11-28T07:30")));
        // 한국 시간 금 20:30 = 뉴욕 금 06:30 → 아직 목요일까지
        assertEquals(LocalDate.parse("2026-11-26"), StockMarkets.lastClosedUsDay(kst("2026-11-27T20:30")));
        // 한국 시간 화 07:30 = 뉴욕 월 17:30 → 월요일
        assertEquals(LocalDate.parse("2026-11-30"), StockMarkets.lastClosedUsDay(kst("2026-12-01T07:30")));
        // 한국 시간 월 09:00 = 뉴욕 일 19:00 → 금요일
        assertEquals(LocalDate.parse("2026-11-27"), StockMarkets.lastClosedUsDay(kst("2026-11-30T09:00")));
        // 여름(서머타임)도: 한국 시간 2026-07-08(수) 06:00 = 뉴욕 7/7(화) 17:00 → 화요일
        assertEquals(LocalDate.parse("2026-07-07"), StockMarkets.lastClosedUsDay(kst("2026-07-08T06:00")));

    }

    @Test
    void 일봉_날짜() {

        // 국내: 받은 그대로
        assertEquals(LocalDate.parse("2026-03-25"), StockMarkets.tradeDate("2026-03-25T09:00:00+09:00", "KOSPI"));
        // 미국: 뉴욕 날짜 (한국 시간 22:30 = 뉴욕 09:30 같은 날)
        assertEquals(LocalDate.parse("2026-03-25"), StockMarkets.tradeDate("2026-03-25T22:30:00+09:00", "NASDAQ"));
        assertEquals(LocalDate.parse("2026-03-25"), StockMarkets.tradeDate("2026-03-25T09:30:00-04:00", "NASDAQ"));
        // 한국 시간 다음 날 새벽(05:00) = 뉴욕 전날 16:00
        assertEquals(LocalDate.parse("2026-03-25"), StockMarkets.tradeDate("2026-03-26T05:00:00+09:00", "NYSE"));

    }

    @Test
    void 미국_봉이_날짜만_적은_표기면_그대로() {

        // 월~금 장을 "그날 00:00 한국 시간"으로 적었다면 뉴욕으로는 전날(월요일 장 → 일요일) → 그대로 씀
        List<String> ts = List.of("2026-11-23T00:00:00+09:00", "2026-11-24T00:00:00+09:00", "2026-11-27T00:00:00+09:00");
        List<LocalDate> d = StockMarkets.tradeDates(ts, "NASDAQ");
        assertEquals(List.of(LocalDate.parse("2026-11-23"), LocalDate.parse("2026-11-24"), LocalDate.parse("2026-11-27")), d);

        // 장 시작 시각(한국 시간 23:30)으로 적었으면 뉴욕 날짜 = 같은 날
        List<String> open = List.of("2026-11-23T23:30:00+09:00", "2026-11-27T23:30:00+09:00");
        assertEquals(List.of(LocalDate.parse("2026-11-23"), LocalDate.parse("2026-11-27")), StockMarkets.tradeDates(open, "NASDAQ"));

        // 국내는 언제나 그대로, 이상한 줄은 null
        List<LocalDate> kr = StockMarkets.tradeDates(java.util.Arrays.asList("2026-11-23T09:00:00+09:00", "이상함"), "KOSPI");
        assertEquals(LocalDate.parse("2026-11-23"), kr.get(0));
        assertNull(kr.get(1));

    }

    @Test
    void 종목코드_모양() {

        assertTrue(StockMarkets.validSymbol("005930"));
        assertTrue(StockMarkets.validSymbol("0088M0"));
        assertTrue(StockMarkets.validSymbol("AAPL"));
        assertTrue(StockMarkets.validSymbol("NVDA"));
        assertTrue(StockMarkets.validSymbol("BRK.B"));
        assertTrue(StockMarkets.validSymbol("BF-B"));
        assertTrue(StockMarkets.validSymbol("F"));
        assertFalse(StockMarkets.validSymbol(null));
        assertFalse(StockMarkets.validSymbol(""));
        assertFalse(StockMarkets.validSymbol("aapl"));            // 컨트롤러는 받은 그대로 (화면은 대문자로 보냄)
        assertFalse(StockMarkets.validSymbol("AAPL;DROP"));
        assertFalse(StockMarkets.validSymbol("삼성전자"));

    }
}

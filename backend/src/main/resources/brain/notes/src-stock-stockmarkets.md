key: src-stock-stockmarkets
title: StockMarkets.java
topics: spring, stock
links: code-stock
---
파일: backend/src/main/java/com/sklabs1037/sklabs1037/stock/service/StockMarkets.java

```java
package com.sklabs1037.sklabs1037.stock.service;

import java.time.DayOfWeek;
import java.time.LocalDate;
import java.time.LocalTime;
import java.time.OffsetDateTime;
import java.time.ZoneId;
import java.time.ZonedDateTime;
import java.util.List;
import java.util.Set;

/**
 * 🌏 국내 · 미국 시장 구분 (순수 계산 → StockMarketsTest)
 *
 * - 토스 /api/v1/stocks/all 의 market: KOSPI · KOSDAQ · KR_ETC (국내) / NYSE · NASDAQ · AMEX · US_ETC (미국)
 * - 미국 종목은 가격이 달러(USD), 국내는 원(KRW) → 시가총액 순위 · 예측 · 모의투자는 국내만 (원·달러가 섞이면 순서가 틀어짐)
 * - 거래일
 *   국내: 15:40(한국 시간) 전이면 어제까지가 끝난 거래일
 *   미국: 16:30(뉴욕 시간) 전이면 어제까지가 끝난 거래일 (뉴욕 장 마감 16:00 + 여유) — 한국 시간으로는 새벽 6~7시
 *   주말은 건너뜀, 휴장일은 모름 → 휴장일엔 받아도 새 데이터가 없을 뿐
 * - 일봉의 날짜: 토스 timestamp(시각 + 시간대)를 그 시장의 시간대 날짜로
 *   미국 봉의 시각이 한국 시간으로 와도(예: 22:30+09:00) 뉴욕 날짜로 바꾸면 그 거래일이 됨
 */
public final class StockMarkets {

    public static final ZoneId KST = ZoneId.of("Asia/Seoul");
    public static final ZoneId NEW_YORK = ZoneId.of("America/New_York");

    // 종목 목록을 받을 시장 (국내 먼저)
    public static final List<String> KR_MARKETS = List.of("KOSPI", "KOSDAQ");
    // US_ETC: 나스닥 · 뉴욕 · 아멕스 밖(NYSE Arca 등)에 상장된 종목 — SPY 같은 큰 ETF가 여기 있을 수 있어서 ETF만 받음
    public static final List<String> US_MARKETS = List.of("NASDAQ", "NYSE", "AMEX", "US_ETC");

    // 미국으로 치는 시장 값 (DB의 T_STOCK.MARKET)
    public static final Set<String> US_MARKET_VALUES = Set.of("NYSE", "NASDAQ", "AMEX", "US_ETC");

    // 받을 종목 종류 (토스 securityType) — 리츠 · ETN · 워런트 등은 제외
    static final Set<String> KR_TYPES = Set.of("STOCK", "ETF");
    static final Set<String> US_TYPES = Set.of("STOCK", "ETF", "DEPOSITARY_RECEIPT", "FOREIGN_STOCK", "FOREIGN_ETF");
    static final Set<String> ETF_TYPES = Set.of("ETF", "FOREIGN_ETF");

    // 목록이 이만큼보다 짧게 오면(비정상 응답) 빠진 종목을 수집 대상에서 빼지 않음
    static final int MIN_LIST_KR = 1000;
    static final int MIN_LIST_US = 1000;

    private StockMarkets() {
    }

    /**
     * 종목코드 모양 검사 (124)
     * - 국내: 6자리 (새 종목코드는 영문이 섞임 예: 0088M0)
     * - 🇺🇸 미국 티커: AAPL, BRK.B, BF-B (영문 대문자로 시작, 6자 이내 + 점/하이픈 뒤 3자 이내)
     */
    public static boolean validSymbol(String symbol) {

        return symbol != null && (symbol.matches("[0-9A-Z]{6}") || symbol.matches("[A-Z][A-Z0-9]{0,5}([.\\-][A-Z0-9]{1,3})?"));

    }

    public static boolean isUs(String market) {

        return market != null && US_MARKET_VALUES.contains(market);

    }

    public static String currency(String market) {

        return isUs(market) ? "USD" : "KRW";

    }

    // 이 시장에서 받을 종목 종류인지
    public static boolean accepts(String market, String securityType) {

        if ("US_ETC".equals(market)) return ETF_TYPES.contains(securityType);
        return (isUs(market) ? US_TYPES : KR_TYPES).contains(securityType);

    }

    public static int minListSize(boolean us) {

        return us ? MIN_LIST_US : MIN_LIST_KR;

    }

    // 국내: 장 마감(15:30) 기준 가장 최근 거래일
    public static LocalDate lastClosedKrDay(ZonedDateTime now) {

        ZonedDateTime t = now.withZoneSameInstant(KST);
        LocalDate day = t.toLocalDate();
        if (t.toLocalTime().isBefore(LocalTime.of(15, 40))) day = day.minusDays(1);
        return skipWeekend(day);

    }

    // 미국: 뉴욕 장 마감(16:00) 기준 가장 최근 거래일
    public static LocalDate lastClosedUsDay(ZonedDateTime now) {

        ZonedDateTime t = now.withZoneSameInstant(NEW_YORK);
        LocalDate day = t.toLocalDate();
        if (t.toLocalTime().isBefore(LocalTime.of(16, 30))) day = day.minusDays(1);
        return skipWeekend(day);

    }

    public static LocalDate lastClosedDay(String market, ZonedDateTime now) {

        return isUs(market) ? lastClosedUsDay(now) : lastClosedKrDay(now);

    }

    private static LocalDate skipWeekend(LocalDate day) {

        while (day.getDayOfWeek() == DayOfWeek.SATURDAY || day.getDayOfWeek() == DayOfWeek.SUNDAY) day = day.minusDays(1);
        return day;

    }

    /**
     * 토스 일봉 timestamp → 거래일
     * - 국내: 받은 그대로의 날짜 (토스 예시 "2026-03-25T09:00:00+09:00")
     * - 미국: 뉴욕 시간으로 바꾼 날짜
     */
    public static LocalDate tradeDate(String timestamp, String market) {

        OffsetDateTime at = OffsetDateTime.parse(timestamp);
        return isUs(market) ? at.atZoneSameInstant(NEW_YORK).toLocalDate() : at.toLocalDate();

    }

    /**
     * 한 번에 받은 일봉 여러 개의 거래일 (timestamps와 같은 순서, 읽을 수 없는 줄은 null)
     * - ★ 미국 봉의 시각 표기를 문서로 확인하지 못해서 안전장치를 둠:
     *   뉴욕 시간으로 바꿨더니 토 · 일요일이 나오면 그 표기는 "날짜만 적은 것"으로 보고 받은 그대로의 날짜를 씀
     *   (예: 월요일 장을 "월요일 00:00+09:00"으로 적었다면 뉴욕으로는 일요일 → 그대로 월요일)
     */
    public static java.util.List<LocalDate> tradeDates(java.util.List<String> timestamps, String market) {

        java.util.List<LocalDate> asGiven = new java.util.ArrayList<>();
        java.util.List<LocalDate> converted = new java.util.ArrayList<>();
        boolean weekend = false;

        for (String ts : timestamps) {
            try {
                OffsetDateTime at = OffsetDateTime.parse(ts);
                LocalDate ny = at.atZoneSameInstant(NEW_YORK).toLocalDate();
                asGiven.add(at.toLocalDate());
                converted.add(ny);
                if (ny.getDayOfWeek() == DayOfWeek.SATURDAY || ny.getDayOfWeek() == DayOfWeek.SUNDAY) weekend = true;
            } catch (RuntimeException e) {
                asGiven.add(null);
                converted.add(null);
            }
        }

        return isUs(market) && !weekend ? converted : asGiven;

    }
}
```

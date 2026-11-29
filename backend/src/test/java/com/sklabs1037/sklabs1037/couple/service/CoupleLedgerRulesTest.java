package com.sklabs1037.sklabs1037.couple.service;

import org.junit.jupiter.api.Test;

import java.time.YearMonth;
import java.util.HashMap;
import java.util.List;
import java.util.Map;

import static org.junit.jupiter.api.Assertions.*;

/**
 * 📒 커플 가계부: 금액 읽기 · 이 달 요약 · 예산 대비 지출 (시트 "나의 가계부"와 같은 숫자인지)
 */
class CoupleLedgerRulesTest {

    private static Map<String, Object> tx(String kind, String category, long amount) {
        return Map.of("kind", kind, "category", category, "amount", amount);
    }

    private static Map<String, Object> cat(String name, Long budget) {
        Map<String, Object> m = new HashMap<>();
        m.put("name", name);
        m.put("budget", budget);
        return m;
    }

    @Test
    void 금액은_쉼표_원_붙여도_읽음() {

        assertEquals(12_500L, CoupleLedgerService.amount("12,500원"));
        assertEquals(700_000L, CoupleLedgerService.amount(700_000));
        assertEquals(0L, CoupleLedgerService.amount(""));
        assertEquals(CoupleLedgerService.MAX_AMOUNT, CoupleLedgerService.amount(Long.MAX_VALUE));

    }

    @Test
    void 이달_요약_남은돈_저축률() {

        Map<String, Object> s = CoupleLedgerService.summary(List.of(
                tx("수입", "월급", 3_000_000), tx("지출", "식비", 250_000), tx("저축", "저축/투자", 700_000)));

        assertEquals(3_000_000L, s.get("income"));
        assertEquals(2_050_000L, s.get("left"));
        assertEquals(23.3, s.get("savingRate"));
        assertNull(CoupleLedgerService.summary(List.of(tx("저축", "저축/투자", 1))).get("savingRate"));   // 수입이 없으면 저축률 없음

    }

    @Test
    void 예산표는_시트와_같은_숫자() {

        // 시트(2026-12): 예산 합계 3,486,560 · 저축 720,000 → 사용률 21% (20.7)
        List<Map<String, Object>> cats = List.of(cat("식비", 250_000L), cat("카페/간식", 50_000L), cat("주거/관리비", 0L),
                cat("통신비", 46_560L), cat("교통", 140_000L), cat("생활용품", null), cat("저축/투자", 3_000_000L));
        Map<String, Object> b = CoupleLedgerService.budget(cats, List.of(
                tx("저축", "저축/투자", 700_000), tx("저축", "저축/투자", 20_000), tx("수입", "월급", 9_999_999)));

        @SuppressWarnings("unchecked")
        Map<String, Object> total = (Map<String, Object>) b.get("total");
        assertEquals(3_486_560L, total.get("budget"));
        assertEquals(720_000L, total.get("used"));
        assertEquals(20.7, total.get("rate"));

        @SuppressWarnings("unchecked")
        Map<String, Object> saving = ((List<Map<String, Object>>) b.get("rows")).get(6);
        assertEquals(24.0, saving.get("rate"));
        assertEquals(2_280_000L, saving.get("left"));

    }

    @Test
    void 달_글자가_이상하면_이번_달() {

        YearMonth now = YearMonth.of(2026, 11);
        assertEquals(YearMonth.of(2026, 12), CoupleLedgerService.parseMonth("2026-12", now));
        assertEquals(now, CoupleLedgerService.parseMonth("12월", now));
        assertEquals(now, CoupleLedgerService.parseMonth("1999-01", now));

    }
}

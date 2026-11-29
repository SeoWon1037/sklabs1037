package com.sklabs1037.sklabs1037.sponsor.service;

import org.junit.jupiter.api.Test;

import java.time.LocalDate;
import java.util.Map;

import static org.junit.jupiter.api.Assertions.*;

// 💛 후원자 입력 검사 (125)
class SponsorRulesTest {

    private static final LocalDate TODAY = LocalDate.parse("2026-11-29");

    @Test
    void 정리해서_저장할_값() {

        Map<String, Object> r = SponsorRules.clean("  김 후원  ", " 응원해요!\n화이팅 ", "https://github.com/someone", "2026-11-20", TODAY);
        assertEquals("김 후원", r.get("name"));
        assertEquals("응원해요! 화이팅", r.get("message"));
        assertEquals("https://github.com/someone", r.get("link"));
        assertEquals(LocalDate.parse("2026-11-20"), r.get("sponsoredOn"));

        Map<String, Object> b = SponsorRules.clean("익명", "", " ", null, TODAY);
        assertNull(b.get("message"));
        assertNull(b.get("link"));
        assertEquals(TODAY, b.get("sponsoredOn"));            // 날짜를 안 적으면 오늘

    }

    @Test
    void 막는_값() {

        assertThrows(IllegalArgumentException.class, () -> SponsorRules.clean(" ", null, null, null, TODAY));
        assertThrows(IllegalArgumentException.class, () -> SponsorRules.clean("가".repeat(41), null, null, null, TODAY));
        assertThrows(IllegalArgumentException.class, () -> SponsorRules.clean("a", "가".repeat(121), null, null, TODAY));
        assertThrows(IllegalArgumentException.class, () -> SponsorRules.clean("a", null, "http://plain.com", null, TODAY));      // https만
        assertThrows(IllegalArgumentException.class, () -> SponsorRules.clean("a", null, "javascript:alert(1)", null, TODAY));
        assertThrows(IllegalArgumentException.class, () -> SponsorRules.clean("a", null, "https://x.com/\"><script>", null, TODAY));
        assertThrows(IllegalArgumentException.class, () -> SponsorRules.clean("a", null, null, "2026-12-01", TODAY));          // 미래
        assertThrows(IllegalArgumentException.class, () -> SponsorRules.clean("a", null, null, "어제", TODAY));

    }
}

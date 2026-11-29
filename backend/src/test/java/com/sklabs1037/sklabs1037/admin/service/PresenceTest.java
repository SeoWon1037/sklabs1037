package com.sklabs1037.sklabs1037.admin.service;

import org.junit.jupiter.api.Test;

import java.time.Instant;
import java.time.LocalDate;
import java.util.List;
import java.util.Map;

import static org.junit.jupiter.api.Assertions.*;

// 🟢 지금 접속 중 · 👥 30일 가입 채우기 (122)
class PresenceTest {

    private static final Instant T = Instant.parse("2026-11-29T03:00:00Z");

    @Test
    void 최근_5분_안에_본_회원만_접속_중() {

        Presence p = new Presence();
        p.member(5L, "관리자", "/stock", T.minusSeconds(60));
        p.member(7L, "삐뽀삐", "/couple", T.minusSeconds(299));
        p.member(9L, "강냉이", "/mock", T.minusSeconds(301));     // 5분 넘음
        p.member(5L, "관리자", "/admin", T.minusSeconds(10));     // 같은 회원은 마지막 것만

        List<Presence.Seen> on = p.onlineMembers(T);
        assertEquals(2, on.size());
        assertEquals(5L, on.get(0).userId());                      // 최근에 본 순
        assertEquals("/admin", on.get(0).path());
        assertEquals(T.minusSeconds(301), p.lastSeen(9L));
        assertNull(p.lastSeen(100L));

    }

    @Test
    void 손님_수와_정리() {

        Presence p = new Presence();
        p.guest("a", T.minusSeconds(30));
        p.guest("b", T.minusSeconds(400));
        p.guest("a", T.minusSeconds(5));
        p.guest(null, T);
        assertEquals(1, p.onlineGuests(T));

        p.member(1L, "x", "/", T.minusSeconds(31 * 60));
        p.clean(T);                                                 // 30분 지난 기록은 지움
        assertNull(p.lastSeen(1L));
        assertEquals(1, p.onlineGuests(T));

    }

    @Test
    void 가입_없는_날도_0으로_채움() {

        List<Map<String, Object>> rows = List.of(Map.of("day", "2026-11-28", "count", 2), Map.of("day", "2026-11-29", "count", 1));
        List<Map<String, Object>> days = AdminMembersService.fillDays(rows, LocalDate.parse("2026-11-29"), 30);
        assertEquals(30, days.size());
        assertEquals("2026-10-31", days.get(0).get("day"));
        assertEquals(0, days.get(0).get("count"));
        assertEquals(2, days.get(28).get("count"));
        assertEquals(1, days.get(29).get("count"));

    }
}

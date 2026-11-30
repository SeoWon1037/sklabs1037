package com.sklabs1037.sklabs1037.user.guest;

import com.sklabs1037.sklabs1037.user.keep.KeepLoginRules;
import org.junit.jupiter.api.Test;

import static org.junit.jupiter.api.Assertions.*;

/**
 * 👋 손님 계정 (142): 닉네임 규칙 · 손님 열쇠 기한 · 토스 머리글 표
 */
class GuestRulesTest {

    @Test
    void 닉네임은_다듬어서_받는다() {

        assertEquals("삐 뽀 삐", GuestRules.nickname("  삐   뽀 삐  "));
        assertEquals("주식왕_1037", GuestRules.nickname("주식왕_1037"));

    }

    @Test
    void 너무_짧거나_길거나_이상한_글자는_막는다() {

        assertThrows(IllegalArgumentException.class, () -> GuestRules.nickname("a"));
        assertThrows(IllegalArgumentException.class, () -> GuestRules.nickname("가".repeat(21)));
        assertThrows(IllegalArgumentException.class, () -> GuestRules.nickname("hi<script>"));
        assertThrows(IllegalArgumentException.class, () -> GuestRules.nickname(null));

    }

    @Test
    void 운영자처럼_보이는_이름은_막는다() {

        assertThrows(IllegalArgumentException.class, () -> GuestRules.nickname("관 리 자"));
        assertThrows(IllegalArgumentException.class, () -> GuestRules.nickname("SKLabs팬"));
        assertThrows(IllegalArgumentException.class, () -> GuestRules.nickname("Admin_01"));

    }

    @Test
    void 같은_닉네임_비교는_대소문자_띄어쓰기를_무시() {

        assertEquals(GuestRules.key("Stock King"), GuestRules.key("stockking"));

    }

    @Test
    void 손님_열쇠는_1년_나머지는_30일() {

        assertEquals(365, KeepLoginRules.daysFor("GUEST"));
        assertEquals(30, KeepLoginRules.daysFor("KAKAO"));
        assertEquals(30, KeepLoginRules.daysFor(null));

    }

    @Test
    void 토스_머리글_표는_모양이_맞을_때만() {

        String t = KeepLoginRules.newToken();
        assertEquals(t, KeepLoginRules.tokenFromHeader(" " + t + " "));
        assertNull(KeepLoginRules.tokenFromHeader("short"));
        assertNull(KeepLoginRules.tokenFromHeader(null));

    }
}

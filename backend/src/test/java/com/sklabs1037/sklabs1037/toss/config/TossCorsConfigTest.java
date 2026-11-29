package com.sklabs1037.sklabs1037.toss.config;

import org.junit.jupiter.api.Test;

import java.util.List;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertTrue;

// 📲 /api 를 부를 수 있는 화면 주소 목록
class TossCorsConfigTest {

    @Test
    void 토스_미니앱은_실제서비스와_콘솔테스트_주소() {

        List<String> origins = TossCorsConfig.origins();

        assertEquals(2, origins.size());
        assertTrue(origins.contains("https://sklabs1037.apps.tossmini.com"));
        assertTrue(origins.contains("https://sklabs1037.private-apps.tossmini.com"));

    }

    @Test
    void 우리_사이트_주소도_꼭_들어있다() {

        // 124: 사이트 자기 주소가 빠져서 같은 사이트 POST가 403(Invalid CORS request)이던 장애
        List<String> all = TossCorsConfig.allowed("https://sklabs1037.com/");
        assertTrue(all.contains("https://sklabs1037.com"));
        assertTrue(all.contains("https://www.sklabs1037.com"));
        assertEquals(4, all.size());                                   // 끝의 / 를 떼서 중복 없음

        assertTrue(TossCorsConfig.allowed("http://localhost:5173").contains("http://localhost:5173"));
        assertEquals(4, TossCorsConfig.allowed(null).size());
        assertEquals(4, TossCorsConfig.allowed("*").size());           // 별표는 넣지 않음

    }

    @Test
    void 모든주소를_여는_별표는_없다() {

        for (String origin : TossCorsConfig.allowed("http://localhost:5173")) {
            assertFalse(origin.contains("*"), origin);
        }

    }
}

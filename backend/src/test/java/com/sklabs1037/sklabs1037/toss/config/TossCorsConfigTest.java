package com.sklabs1037.sklabs1037.toss.config;

import org.junit.jupiter.api.Test;

import java.util.List;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertTrue;

// 📲 앱인토스 화면이 우리 서버를 부를 수 있는 주소 목록 (문서에 나온 형태 그대로인지)
class TossCorsConfigTest {

    @Test
    void 실제서비스와_콘솔테스트_주소만_허용한다() {

        List<String> origins = TossCorsConfig.origins();

        assertEquals(2, origins.size());
        assertTrue(origins.contains("https://sklabs1037.apps.tossmini.com"));
        assertTrue(origins.contains("https://sklabs1037.private-apps.tossmini.com"));

    }

    @Test
    void 모든주소를_여는_별표나_암호화없는_주소는_없다() {

        for (String origin : TossCorsConfig.origins()) {
            assertFalse(origin.contains("*"), origin);
            assertTrue(origin.startsWith("https://"), origin);
        }

    }
}

package com.sklabs1037.sklabs1037.user.consent;

import org.junit.jupiter.api.Test;

import java.util.List;
import java.util.Map;

import static org.junit.jupiter.api.Assertions.*;

// ✅ 가입 동의 규칙 (필수 3개가 빠지면 가입 불가, 판이 바뀌면 다시 동의)
class ConsentRulesTest {

    @Test
    void 필수_셋을_다_체크해야_통과() {

        Map<String, Boolean> ok = ConsentRules.requireAll(Map.of("AGE14", true, "TERMS", true, "PRIVACY", true));
        assertFalse(ok.get("MARKETING"));   // 선택은 안 해도 됨

        assertThrows(IllegalArgumentException.class, () -> ConsentRules.requireAll(Map.of("AGE14", true, "TERMS", true)));
        assertThrows(IllegalArgumentException.class, () -> ConsentRules.requireAll(null));
        assertThrows(IllegalArgumentException.class, () -> ConsentRules.requireAll("전부 동의"));

    }

    @Test
    void 이상한_값과_모르는_키는_동의로_치지_않는다() {

        Map<String, Boolean> a = ConsentRules.normalize(Map.of("age14", "true", "TERMS", 1, "PRIVACY", "yes", "HACK", true));
        assertTrue(a.get("AGE14"));      // 소문자 키 · "true" 글자는 인정
        assertFalse(a.get("TERMS"));     // 숫자 1은 동의 아님
        assertFalse(a.get("PRIVACY"));
        assertFalse(a.containsKey("HACK"));
        assertEquals(List.of("TERMS", "PRIVACY"), ConsentRules.missing(a));

    }

    @Test
    void 판이_바뀌면_필수를_다시_받는다() {

        List<Map<String, Object>> now = List.of(
                Map.of("item", "AGE14", "version", ConsentRules.VERSION, "agreed", true),
                Map.of("item", "TERMS", "version", ConsentRules.VERSION, "agreed", true),
                Map.of("item", "PRIVACY", "version", "2020-01-01", "agreed", true),
                Map.of("item", "MARKETING", "version", ConsentRules.VERSION, "agreed", false));

        assertEquals(List.of("PRIVACY"), ConsentRules.needAgain(now));
        assertEquals(ConsentRules.REQUIRED, ConsentRules.needAgain(List.of()));   // 기록 없는 예전 회원
        assertFalse(ConsentRules.marketing(now));

    }
}

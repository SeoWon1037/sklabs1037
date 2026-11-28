key: src-user-consentrules
title: ConsentRules.java
topics: spring, user
links: code-user
---
파일: backend/src/main/java/com/sklabs1037/sklabs1037/user/consent/ConsentRules.java

```java
package com.sklabs1037.sklabs1037.user.consent;

import java.util.*;

/**
 * ✅ 가입 동의 규칙 (순수 계산 — DB · 스프링 없음, ConsentRulesTest)
 *
 * 항목
 *   AGE14     [필수] 만 14세 이상    — 만 14세 미만은 법정대리인 동의가 따로 필요해서 받지 않음 (개인정보 보호법 제22조의2)
 *   TERMS     [필수] 서비스 이용약관
 *   PRIVACY   [필수] 개인정보 수집 · 이용 (항목 · 목적 · 보유 기간을 화면에 따로 보여 주고 받음, 제15조 · 제22조)
 *   MARKETING [선택] 이벤트 · 혜택 알림 수신 (동의 안 해도 가입 가능, 마이페이지에서 언제든 끄기)
 *
 * - 약관 내용을 바꾸면 VERSION을 올림 → 기존 회원은 다음 접속 때 다시 동의 화면이 뜸 (ConsentGate)
 * - 화면의 체크만 믿지 않고 서버가 다시 검사 (API를 직접 불러도 필수 동의 없이는 가입이 안 됨)
 */
public final class ConsentRules {

    private ConsentRules() {
    }

    // 약관 · 처리방침 판 (내용을 바꾸면 날짜를 올림)
    public static final String VERSION = "2026-11-28";

    public record Item(String code, String label, boolean required) {
    }

    public static final List<Item> ITEMS = List.of(
            new Item("AGE14", "만 14세 이상입니다", true),
            new Item("TERMS", "서비스 이용약관 동의", true),
            new Item("PRIVACY", "개인정보 수집 · 이용 동의", true),
            new Item("MARKETING", "이벤트 · 혜택 알림 수신 동의", false));

    public static final Set<String> CODES = Set.of("AGE14", "TERMS", "PRIVACY", "MARKETING");

    public static final List<String> REQUIRED = ITEMS.stream().filter(Item::required).map(Item::code).toList();

    public static final String REQUIRED_MESSAGE = "필수 항목에 모두 동의해야 가입할 수 있어요.";

    /** 요청의 { AGE14: true, ... } → 아는 항목만, true/false로 (모르는 키 · 이상한 값은 버림/false) */
    public static Map<String, Boolean> normalize(Object raw) {

        Map<String, Boolean> out = new LinkedHashMap<>();
        for (Item i : ITEMS) out.put(i.code(), false);
        if (raw instanceof Map<?, ?> m) {
            for (Map.Entry<?, ?> e : m.entrySet()) {
                String key = String.valueOf(e.getKey()).toUpperCase(Locale.ROOT);
                if (CODES.contains(key)) out.put(key, Boolean.TRUE.equals(e.getValue()) || "true".equals(String.valueOf(e.getValue())));
            }
        }
        return out;

    }

    /** 필수 중 동의 안 한 것 (비었으면 통과) */
    public static List<String> missing(Map<String, Boolean> agree) {

        List<String> out = new ArrayList<>();
        for (String code : REQUIRED) if (agree == null || !Boolean.TRUE.equals(agree.get(code))) out.add(code);
        return out;

    }

    /** 필수를 다 동의했는지 → 아니면 IllegalArgumentException (컨트롤러가 400으로) */
    public static Map<String, Boolean> requireAll(Object raw) {

        Map<String, Boolean> agree = normalize(raw);
        if (!missing(agree).isEmpty()) throw new IllegalArgumentException(REQUIRED_MESSAGE);
        return agree;

    }

    /**
     * 저장된 기록(항목마다 가장 최근 줄) → 지금 판 기준으로 다시 동의가 필요한 필수 항목
     * rows: { item, version, agreed }
     */
    public static List<String> needAgain(List<Map<String, Object>> latestRows) {

        Set<String> ok = new HashSet<>();
        if (latestRows != null) {
            for (Map<String, Object> r : latestRows) {
                if (VERSION.equals(String.valueOf(r.get("version"))) && Boolean.TRUE.equals(r.get("agreed"))) ok.add(String.valueOf(r.get("item")));
            }
        }
        List<String> out = new ArrayList<>();
        for (String code : REQUIRED) if (!ok.contains(code)) out.add(code);
        return out;

    }

    /** 마케팅 수신 동의 상태 (가장 최근 줄, 판과 상관없이) */
    public static boolean marketing(List<Map<String, Object>> latestRows) {

        if (latestRows == null) return false;
        for (Map<String, Object> r : latestRows) {
            if ("MARKETING".equals(String.valueOf(r.get("item")))) return Boolean.TRUE.equals(r.get("agreed"));
        }
        return false;

    }
}
```

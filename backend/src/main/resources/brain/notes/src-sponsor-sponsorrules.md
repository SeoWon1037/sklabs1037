key: src-sponsor-sponsorrules
title: SponsorRules.java
topics: spring, sponsor
links: code-sponsor
---
파일: backend/src/main/java/com/sklabs1037/sklabs1037/sponsor/service/SponsorRules.java

```java
package com.sklabs1037.sklabs1037.sponsor.service;

import java.time.LocalDate;
import java.util.LinkedHashMap;
import java.util.Map;

/**
 * 💛 후원자 입력 검사 (순수 → SponsorRulesTest)
 * - 이름 1~40자 (필수), 한마디 120자까지, 링크는 https:// 로 시작하는 주소만 (200자), 날짜는 오늘 이전
 * - 앞뒤 공백 · 줄바꿈 정리, 빈 값은 null
 */
public final class SponsorRules {

    static final int NAME_MAX = 40;
    static final int MESSAGE_MAX = 120;
    static final int LINK_MAX = 200;

    private SponsorRules() {
    }

    public static Map<String, Object> clean(String name, String message, String link, String date, LocalDate today) {

        String n = text(name);
        if (n == null) throw new IllegalArgumentException("이름을 적어주세요.");
        if (n.length() > NAME_MAX) throw new IllegalArgumentException("이름은 " + NAME_MAX + "자까지 적을 수 있어요.");

        String m = text(message);
        if (m != null && m.length() > MESSAGE_MAX) throw new IllegalArgumentException("한마디는 " + MESSAGE_MAX + "자까지 적을 수 있어요.");

        String l = text(link);
        if (l != null) {
            if (l.length() > LINK_MAX || !l.matches("https://[^\\s\"'<>]+")) throw new IllegalArgumentException("링크는 https:// 로 시작하는 주소만 넣을 수 있어요.");
        }

        LocalDate d;
        try {
            d = date == null || date.isBlank() ? today : LocalDate.parse(date.strip());
        } catch (RuntimeException e) {
            throw new IllegalArgumentException("날짜를 확인해주세요.");
        }
        if (d.isAfter(today)) throw new IllegalArgumentException("후원 날짜는 오늘까지예요.");

        Map<String, Object> row = new LinkedHashMap<>();
        row.put("name", n);
        row.put("message", m);
        row.put("link", l);
        row.put("sponsoredOn", d);
        return row;

    }

    private static String text(String s) {

        if (s == null) return null;
        String t = s.replaceAll("\\s+", " ").strip();
        return t.isEmpty() ? null : t;

    }
}
```

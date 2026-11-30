key: src-user-guestrules
title: GuestRules.java
topics: spring, user
links: code-user
---
파일: backend/src/main/java/com/sklabs1037/sklabs1037/user/guest/GuestRules.java

```java
package com.sklabs1037.sklabs1037.user.guest;

import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.security.NoSuchAlgorithmException;
import java.text.Normalizer;
import java.util.HexFormat;
import java.util.List;
import java.util.Locale;

/**
 * 👋 손님 계정 규칙 (순수 계산 → 테스트 가능)
 * - 닉네임: 앞뒤 공백 · 보이지 않는 글자 제거, 2~20자, 운영자로 오해할 만한 이름 금지
 * - 손님은 90일 동안 안 들어오면 정리
 */
public final class GuestRules {

    private GuestRules() {
    }

    public static final String PROVIDER = "GUEST";
    public static final int NICK_MIN = 2;
    public static final int NICK_MAX = 20;
    public static final int IDLE_DAYS = 90;

    // 운영자 · 공식 계정처럼 보이는 이름 (소문자 · 공백 없이 비교)
    private static final List<String> RESERVED = List.of("관리자", "운영자", "운영진", "admin", "administrator", "sklabs", "에스케이랩스", "공식", "official", "탈퇴회원", "손님", "비회원");

    /** 닉네임 다듬기 → 문제가 있으면 IllegalArgumentException (화면에 그대로 보여 줄 문장) */
    public static String nickname(String raw) {

        String v = raw == null ? "" : Normalizer.normalize(raw, Normalizer.Form.NFC);
        v = v.replaceAll("[\\p{Cc}\\p{Cf}]", "").replaceAll("\\s+", " ").strip();   // 제어 · 보이지 않는 글자 빼고, 띄어쓰기는 하나로

        int len = v.codePointCount(0, v.length());
        if (len < NICK_MIN || len > NICK_MAX) throw new IllegalArgumentException("닉네임은 " + NICK_MIN + "~" + NICK_MAX + "자로 정해 주세요.");
        if (!v.matches("[\\p{L}\\p{N} _.\\-]+")) throw new IllegalArgumentException("닉네임에는 글자 · 숫자 · 띄어쓰기 · _ . - 만 쓸 수 있어요.");

        String flat = v.toLowerCase(Locale.ROOT).replaceAll("[ _.\\-]", "");
        for (String r : RESERVED) {
            if (flat.contains(r)) throw new IllegalArgumentException("'" + v + "'은(는) 쓸 수 없는 닉네임이에요. 다른 이름으로 정해 주세요.");
        }
        return v;

    }

    /** 같은 닉네임인지 비교할 때 쓰는 모양 (대소문자 · 띄어쓰기 무시) */
    public static String key(String nickname) {

        return nickname == null ? "" : nickname.toLowerCase(Locale.ROOT).replaceAll("\\s+", "");

    }

    // ============================================
    // 📲 토스 사용자 식별키(anonKey) → 비회원 (144)
    // ============================================

    /** 토스가 주는 식별키 모양 (영문 · 숫자 · 일부 기호, 16~256자) */
    public static boolean tossKeyOk(String hash) {

        return hash != null && hash.matches("[A-Za-z0-9+/=_.:\\-]{16,256}");

    }

    /** DB 에 넣는 값: 'toss:' + SHA-256(식별키) — 원래 값은 저장하지 않음 */
    public static String tossProviderId(String hash) {

        try {
            byte[] d = MessageDigest.getInstance("SHA-256").digest(hash.getBytes(StandardCharsets.UTF_8));
            return "toss:" + HexFormat.of().formatHex(d);
        } catch (NoSuchAlgorithmException e) {
            throw new IllegalStateException(e);
        }

    }

    /** 처음 온 토스 사용자에게 붙여 주는 닉네임 (마이페이지에서 바꿀 수 있음) */
    public static String autoNickname(int number) {

        return "투자자" + String.format("%04d", Math.floorMod(number, 10000));

    }
}
```

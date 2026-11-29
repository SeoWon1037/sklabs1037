key: src-admin-presence
title: Presence.java
topics: spring, admin
links: code-admin
---
파일: backend/src/main/java/com/sklabs1037/sklabs1037/admin/service/Presence.java

```java
package com.sklabs1037.sklabs1037.admin.service;

import java.time.Duration;
import java.time.Instant;
import java.util.ArrayList;
import java.util.Comparator;
import java.util.List;
import java.util.Map;
import java.util.concurrent.ConcurrentHashMap;

/**
 * 🟢 지금 접속 중 (메모리만, 순수 로직 → PresenceTest)
 *
 * - 화면을 열 때마다 오는 /api/track 에서 seen(...) — 회원은 회원 번호로, 손님은 방문자 해시로
 * - "접속 중" = 최근 window(5분) 안에 화면을 연 사람
 * - DB에 저장하지 않음 → 배포(재시작)하면 비어서 다시 쌓임. 30분 지난 기록은 지움, 손님은 최대 20,000명까지만 기억
 */
public final class Presence {

    public static final Duration WINDOW = Duration.ofMinutes(5);
    static final Duration KEEP = Duration.ofMinutes(30);
    static final int MAX_GUESTS = 20_000;

    // 회원: 번호 → 마지막으로 본 것 (닉네임 · 화면 · 시각)
    public record Seen(Long userId, String nickname, String path, Instant at) {
    }

    private final Map<Long, Seen> members = new ConcurrentHashMap<>();
    private final Map<String, Instant> guests = new ConcurrentHashMap<>();

    public void member(Long userId, String nickname, String path, Instant now) {

        if (userId == null) return;
        members.put(userId, new Seen(userId, nickname, path, now));

    }

    public void guest(String visitorHash, Instant now) {

        if (visitorHash == null || visitorHash.isBlank()) return;
        if (guests.size() >= MAX_GUESTS && !guests.containsKey(visitorHash)) return;
        guests.put(visitorHash, now);

    }

    // 지금 접속 중인 회원 (최근에 본 순)
    public List<Seen> onlineMembers(Instant now) {

        Instant from = now.minus(WINDOW);
        List<Seen> out = new ArrayList<>();
        for (Seen s : members.values()) if (!s.at().isBefore(from)) out.add(s);
        out.sort(Comparator.comparing(Seen::at).reversed());
        return out;

    }

    // 지금 접속 중인 손님 수 (로그인 안 한 브라우저)
    public int onlineGuests(Instant now) {

        Instant from = now.minus(WINDOW);
        int n = 0;
        for (Instant at : guests.values()) if (!at.isBefore(from)) n++;
        return n;

    }

    // 회원이 마지막으로 화면을 연 시각 (서버가 켜진 뒤로, 없으면 null)
    public Instant lastSeen(Long userId) {

        Seen s = members.get(userId);
        return s == null ? null : s.at();

    }

    // 오래된 기록 지우기
    public void clean(Instant now) {

        Instant before = now.minus(KEEP);
        members.values().removeIf(s -> s.at().isBefore(before));
        guests.values().removeIf(at -> at.isBefore(before));

    }
}
```

key: src-admin-adminmembersservice
title: AdminMembersService.java
topics: spring, admin
links: code-admin
---
파일: backend/src/main/java/com/sklabs1037/sklabs1037/admin/service/AdminMembersService.java

```java
package com.sklabs1037.sklabs1037.admin.service;

import com.sklabs1037.sklabs1037.admin.dao.AdminMembersDao;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Service;

import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.time.Instant;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.time.ZoneId;
import java.util.ArrayList;
import java.util.HexFormat;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;

/**
 * 👥 관리자: 회원 현황 + 🟢 지금 접속 중
 *
 * - 회원 수 · 오늘/7일/30일 가입 · 탈퇴 · 가입 경로 · 30일 가입 추이 · 회원 목록(가입 순번)
 * - 접속 중: /api/track(화면 열 때마다)에서 seen → Presence(메모리) — 최근 5분 안에 화면을 연 회원 · 손님
 *   손님은 브라우저 무작위 번호를 해시한 값만 메모리에 둠 (DB · 로그에 남기지 않음)
 */
@Service
public class AdminMembersService {

    private static final ZoneId KST = ZoneId.of("Asia/Seoul");
    static final int MEMBER_LIMIT = 500;

    @Autowired
    private AdminMembersDao adminMembersDao;

    private final Presence presence = new Presence();

    // ===== 접속 기록 (UsageStatController.track) =====
    public void seen(Long userId, String nickname, String path, String visitorId) {

        Instant now = Instant.now();
        String page = path == null ? null : path.split("[?#]")[0];
        if (page != null && page.length() > 60) page = page.substring(0, 60);

        if (userId != null) presence.member(userId, nickname, page, now);
        else if (visitorId != null && visitorId.matches("[A-Za-z0-9-]{8,64}")) presence.guest(hash(visitorId), now);

    }

    // 지금 접속 중인 사람 수 (회원 + 손님) — 서버 상태 화면 "실시간 접속"
    public int onlineCount() {

        Instant now = Instant.now();
        return presence.onlineMembers(now).size() + presence.onlineGuests(now);

    }

    @Scheduled(fixedDelay = 600_000)
    public void clean() {

        presence.clean(Instant.now());

    }

    // ===== 화면 =====
    public Map<String, Object> dashboard() {

        LocalDate today = LocalDate.now(KST);
        Instant now = Instant.now();

        Map<String, Object> out = new LinkedHashMap<>();
        out.put("summary", adminMembersDao.selectSummary(today.atStartOfDay(), today.minusDays(6).atStartOfDay(), today.minusDays(29).atStartOfDay()));
        out.put("providers", adminMembersDao.selectByProvider());
        out.put("daily", fillDays(adminMembersDao.selectDaily(today.minusDays(29).atStartOfDay()), today, 30));

        // 회원 목록 + 서버가 켜진 뒤 마지막으로 화면을 연 시각
        List<Map<String, Object>> members = new ArrayList<>();
        for (Map<String, Object> m : adminMembersDao.selectMembers(MEMBER_LIMIT)) {
            Map<String, Object> row = new LinkedHashMap<>(m);
            Instant last = m.get("id") instanceof Number n ? presence.lastSeen(n.longValue()) : null;
            row.put("lastSeen", last == null ? null : last.toString());
            row.put("joinedToday", String.valueOf(m.get("joinedAt")).startsWith(today.toString()));
            members.add(row);
        }
        out.put("members", members);

        List<Map<String, Object>> online = new ArrayList<>();
        for (Presence.Seen s : presence.onlineMembers(now)) {
            Map<String, Object> row = new LinkedHashMap<>();
            row.put("id", s.userId());
            row.put("nickname", s.nickname());
            row.put("path", s.path());
            row.put("at", s.at().toString());
            online.add(row);
        }
        out.put("online", online);
        out.put("onlineGuests", presence.onlineGuests(now));
        out.put("onlineWindowMinutes", Presence.WINDOW.toMinutes());
        out.put("now", now.toString());
        return out;

    }

    // 가입이 없던 날도 0으로 채워서 days일 (오래된 날부터)
    static List<Map<String, Object>> fillDays(List<Map<String, Object>> rows, LocalDate today, int days) {

        Map<String, Object> byDay = new LinkedHashMap<>();
        if (rows != null) for (Map<String, Object> r : rows) byDay.put(String.valueOf(r.get("day")), r.get("count"));

        List<Map<String, Object>> out = new ArrayList<>();
        for (int i = days - 1; i >= 0; i--) {
            String day = today.minusDays(i).toString();
            Map<String, Object> m = new LinkedHashMap<>();
            m.put("day", day);
            m.put("count", byDay.get(day) instanceof Number n ? n.intValue() : 0);
            out.add(m);
        }
        return out;

    }

    private static String hash(String s) {

        try {
            byte[] d = MessageDigest.getInstance("SHA-256").digest(("presence|" + s).getBytes(StandardCharsets.UTF_8));
            return HexFormat.of().formatHex(d, 0, 8);
        } catch (Exception e) {
            return null;
        }

    }
}
```

key: src-sponsor-sponsorservice
title: SponsorService.java
topics: spring, sponsor
links: code-sponsor
---
파일: backend/src/main/java/com/sklabs1037/sklabs1037/sponsor/service/SponsorService.java

```java
package com.sklabs1037.sklabs1037.sponsor.service;

import com.sklabs1037.sklabs1037.sponsor.dao.SponsorDao;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.stereotype.Service;

import java.time.LocalDate;
import java.time.ZoneId;
import java.util.List;
import java.util.Map;

/**
 * 💛 후원자 목록 (공개) · 관리자 추가 / 숨기기
 * - 공개 목록은 1분 캐시 (누구나 보는 화면)
 */
@Service
public class SponsorService {

    private static final long CACHE_MS = 60_000;

    @Autowired
    private SponsorDao sponsorDao;

    private volatile List<Map<String, Object>> cache;
    private volatile long cacheUntil;

    public List<Map<String, Object>> publicList() {

        long now = System.currentTimeMillis();
        List<Map<String, Object>> c = cache;
        if (c != null && now < cacheUntil) return c;
        c = sponsorDao.selectSponsors(false);
        cache = c;
        cacheUntil = now + CACHE_MS;
        return c;

    }

    public List<Map<String, Object>> adminList() {

        return sponsorDao.selectSponsors(true);

    }

    public void add(String name, String message, String link, String date) {

        sponsorDao.insertSponsor(SponsorRules.clean(name, message, link, date, LocalDate.now(ZoneId.of("Asia/Seoul"))));
        cache = null;

    }

    public void show(Long id, boolean show) {

        if (id == null) throw new IllegalArgumentException("후원자를 골라주세요.");
        sponsorDao.updateShow(id, show ? "Y" : "N");
        cache = null;

    }
}
```

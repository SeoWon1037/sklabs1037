key: src-user-consentservice
title: ConsentService.java
topics: spring, user
links: code-user
---
파일: backend/src/main/java/com/sklabs1037/sklabs1037/user/consent/ConsentService.java

```java
package com.sklabs1037.sklabs1037.user.consent;

import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.stereotype.Service;

import java.util.*;

/**
 * ✅ 가입 동의 Service
 * - record : 가입할 때 4개 항목을 한 번에 기록 (필수 검사는 부르는 쪽에서 ConsentRules.requireAll 먼저)
 * - status : 지금 판 기준으로 다시 동의가 필요한 필수 항목 + 마케팅 수신 상태
 * - agree  : 약관이 바뀐 뒤(또는 동의 기록이 없는 예전 회원) 다시 동의
 * - setMarketing : 마이페이지에서 혜택 알림 켜고 끄기 (철회도 한 줄 기록)
 */
@Service
public class ConsentService {

    @Autowired
    private ConsentDao consentDao;

    public void record(Long userId, Map<String, Boolean> agree, String channel) {

        List<Map<String, Object>> rows = new ArrayList<>();
        for (ConsentRules.Item i : ConsentRules.ITEMS) {
            Map<String, Object> r = new HashMap<>();
            r.put("item", i.code());
            r.put("agreed", Boolean.TRUE.equals(agree.get(i.code())));
            rows.add(r);
        }
        consentDao.insertConsents(userId, ConsentRules.VERSION, channel, rows);

    }

    public Map<String, Object> status(Long userId) {

        List<Map<String, Object>> latest = consentDao.selectLatest(userId);
        Map<String, Object> out = new LinkedHashMap<>();
        out.put("version", ConsentRules.VERSION);
        out.put("needAgain", ConsentRules.needAgain(latest));
        out.put("marketing", ConsentRules.marketing(latest));
        return out;

    }

    public Map<String, Object> agree(Long userId, Object raw) {

        record(userId, ConsentRules.requireAll(raw), "AGAIN");
        return status(userId);

    }

    public Map<String, Object> setMarketing(Long userId, boolean on) {

        Map<String, Object> r = new HashMap<>();
        r.put("item", "MARKETING");
        r.put("agreed", on);
        consentDao.insertConsents(userId, ConsentRules.VERSION, "MYPAGE", List.of(r));
        return status(userId);

    }
}
```

key: src-user-guestscheduler
title: GuestScheduler.java
topics: spring, user
links: code-user
---
파일: backend/src/main/java/com/sklabs1037/sklabs1037/user/guest/GuestScheduler.java

```java
package com.sklabs1037.sklabs1037.user.guest;

import com.sklabs1037.sklabs1037.ops.service.OpsJobs;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Component;

/**
 * 👋 매일 새벽 04:40 오래 안 들어온 손님 정리 (작업 내용은 OpsJobs "GUEST_CLEANUP", 기록 · 실패 메일은 JobRunService)
 */
@Component
public class GuestScheduler {

    @Autowired
    private OpsJobs opsJobs;

    @Scheduled(cron = "0 40 4 * * *", zone = "Asia/Seoul")
    public void cleanup() {

        opsJobs.run("GUEST_CLEANUP", "SCHEDULE");

    }
}
```

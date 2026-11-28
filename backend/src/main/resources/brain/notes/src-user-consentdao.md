key: src-user-consentdao
title: ConsentDao.java
topics: spring, user
links: code-user
---
파일: backend/src/main/java/com/sklabs1037/sklabs1037/user/consent/ConsentDao.java

```java
package com.sklabs1037.sklabs1037.user.consent;

import org.apache.ibatis.annotations.Mapper;
import org.apache.ibatis.annotations.Param;

import java.util.List;
import java.util.Map;

/**
 * ✅ 가입 동의 기록 DAO (SQL: resources/mapper/ConsentMapper.xml, 표: T_USER_CONSENT)
 * - 지우거나 고치지 않고 한 줄씩 쌓음 (언제 · 어떤 판에 · 동의/철회했는지 증거)
 */
@Mapper
public interface ConsentDao {

    // 여러 항목을 한 번에 (INSERT 한 번)  rows: [{ item, agreed }]
    int insertConsents(@Param("userId") Long userId, @Param("version") String version, @Param("channel") String channel, @Param("rows") List<Map<String, Object>> rows);

    // 항목마다 가장 최근 줄 { item, version, agreed }
    List<Map<String, Object>> selectLatest(Long userId);

}
```

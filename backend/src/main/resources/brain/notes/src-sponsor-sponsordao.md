key: src-sponsor-sponsordao
title: SponsorDao.java
topics: spring, sponsor
links: code-sponsor
---
파일: backend/src/main/java/com/sklabs1037/sklabs1037/sponsor/dao/SponsorDao.java

```java
package com.sklabs1037.sklabs1037.sponsor.dao;

import org.apache.ibatis.annotations.Mapper;
import org.apache.ibatis.annotations.Param;

import java.util.List;
import java.util.Map;

/**
 * 💛 후원자 (SQL: resources/mapper/SponsorMapper.xml, 표: db/auto/2026-11-29-01-sponsor.sql)
 */
@Mapper
public interface SponsorDao {

    // all = false → 공개(SHOW_YN='Y')만
    List<Map<String, Object>> selectSponsors(@Param("all") boolean all);

    int insertSponsor(Map<String, Object> row);

    int updateShow(@Param("id") Long id, @Param("show") String show);
}
```

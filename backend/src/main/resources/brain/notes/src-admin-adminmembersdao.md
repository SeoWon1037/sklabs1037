key: src-admin-adminmembersdao
title: AdminMembersDao.java
topics: spring, admin
links: code-admin
---
파일: backend/src/main/java/com/sklabs1037/sklabs1037/admin/dao/AdminMembersDao.java

```java
package com.sklabs1037.sklabs1037.admin.dao;

import org.apache.ibatis.annotations.Mapper;
import org.apache.ibatis.annotations.Param;

import java.time.LocalDateTime;
import java.util.List;
import java.util.Map;

/**
 * 👥 관리자: 회원 현황 (SQL: resources/mapper/AdminMembersMapper.xml) — 읽기만 함
 * - 날짜 경계(오늘 0시 · 7일 전 · 30일 전)는 서비스가 한국 시간으로 만들어 넘김 (T_USER.INS_DAY는 한국 시간 그대로 저장됨)
 * - AI 투자자(PROVIDER='AI') · 체험 계정(DEMO)은 회원 수에서 뺌
 */
@Mapper
public interface AdminMembersDao {

    // { total, today, week, month, withdrawn }
    Map<String, Object> selectSummary(@Param("today") LocalDateTime today, @Param("week") LocalDateTime week, @Param("month") LocalDateTime month);

    // 가입 경로별 [{ provider, count }]
    List<Map<String, Object>> selectByProvider();

    // 하루 가입 수 [{ day, count }] (from부터)
    List<Map<String, Object>> selectDaily(@Param("from") LocalDateTime from);

    // 회원 목록 (가입 순번 포함, 최근 가입 먼저) [{ seq, id, nickname, email, provider, role, joinedAt }]
    List<Map<String, Object>> selectMembers(@Param("limit") int limit);
}
```

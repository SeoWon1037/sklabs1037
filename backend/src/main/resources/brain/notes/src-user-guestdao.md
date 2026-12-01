key: src-user-guestdao
title: GuestDao.java
topics: spring, user
links: code-user
---
파일: backend/src/main/java/com/sklabs1037/sklabs1037/user/guest/GuestDao.java

```java
package com.sklabs1037.sklabs1037.user.guest;

import org.apache.ibatis.annotations.Mapper;
import org.apache.ibatis.annotations.Param;

import java.time.LocalDateTime;
import java.util.List;
import java.util.Map;

/**
 * 👋 손님 계정 DAO (SQL: resources/mapper/GuestMapper.xml)
 */
@Mapper
public interface GuestDao {

    // 살아 있는 회원 중 같은 닉네임 (대소문자 · 띄어쓰기 무시)
    int countNickname(@Param("key") String key);

    // row: nickname → id 채워짐
    int insertGuest(Map<String, Object> row);

    // 🛟 기록 지키기: 손님 → 소셜 회원 (손님일 때만 바뀜)
    int linkSocial(@Param("id") Long id, @Param("email") String email, @Param("provider") String provider, @Param("providerId") String providerId);

    // 📲 토스 식별키 비회원 (144)
    com.sklabs1037.sklabs1037.user.vo.UserLoginVO selectTossGuest(@Param("providerId") String providerId);

    // row: nickname, providerId → id 채워짐
    int insertTossGuest(Map<String, Object> row);

    String selectProvider(@Param("id") Long id);

    // 정리 대상: 마지막으로 쓴 때(로그인 유지 표 · 가입일 중 늦은 것)가 before 보다 오래된 손님
    // 90일 안 들어옴 + (145) 열쇠가 하나도 없는 웹 비회원 (orphanBefore 전에 만든 것만)
    List<Long> selectIdleGuests(@Param("before") LocalDateTime before, @Param("orphanBefore") LocalDateTime orphanBefore, @Param("limit") int limit);

    // 🚪 로그아웃하면 지울 웹 비회원인지 (145)
    int countWebGuest(@Param("id") Long id);
}
```

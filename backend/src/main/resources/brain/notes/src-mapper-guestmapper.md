key: src-mapper-guestmapper
title: GuestMapper.xml
topics: spring, user, mapper
links: code-user
---
파일: backend/src/main/resources/mapper/GuestMapper.xml

```xml
<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE mapper PUBLIC "-//mybatis.org//DTD Mapper 3.0//EN"
        "https://mybatis.org/dtd/mybatis-3-mapper.dtd">

<!--
    👋 손님 계정 SQL (142)
    - 손님 = T_USER.PROVIDER 'GUEST' (이메일 · 비밀번호 없음)
-->
<mapper namespace="com.sklabs1037.sklabs1037.user.guest.GuestDao">

    <select id="countNickname" resultType="int">
        SELECT  COUNT(*)
          FROM T_USER U
         WHERE 1=1
           AND U.DEL_DAY IS NULL
           AND REPLACE(LOWER(U.NICKNAME), ' ', '') = #{key}
    </select>

    <insert id="insertGuest" parameterType="java.util.Map" useGeneratedKeys="true" keyProperty="id" keyColumn="id">
        INSERT INTO T_USER
        ( EMAIL
         ,NICKNAME
         ,ROLE
         ,PROVIDER
         ,INS_DAY
        ) VALUES (
          NULL
         ,#{nickname}
         ,'USER'
         ,'GUEST'
         ,NOW()
        )
    </insert>

    <!-- 🚪 로그아웃하면 지울 비회원인지 (웹 비회원 = 토스 식별키 없음 · 145) -->
    <select id="countWebGuest" resultType="int">
        SELECT  COUNT(*)
          FROM T_USER U
         WHERE 1=1
           AND U.ID          = #{id}
           AND U.PROVIDER    = 'GUEST'
           AND U.PROVIDER_ID IS NULL
           AND U.DEL_DAY     IS NULL
    </select>

    <!-- 📲 토스 식별키로 연결된 비회원 찾기 (144) -->
    <select id="selectTossGuest" resultType="com.sklabs1037.sklabs1037.user.vo.UserLoginVO">
        SELECT  U.ID
               ,U.NICKNAME
               ,U.ROLE
               ,U.PROVIDER
          FROM T_USER U
         WHERE 1=1
           AND U.PROVIDER    = 'GUEST'
           AND U.PROVIDER_ID = #{providerId}
           AND U.DEL_DAY     IS NULL
    </select>

    <!-- 📲 토스 식별키 비회원 만들기 (같은 키로 동시에 두 번 오면 UX_USER_GUEST_TOSS 가 막음) -->
    <insert id="insertTossGuest" parameterType="java.util.Map" useGeneratedKeys="true" keyProperty="id" keyColumn="id">
        INSERT INTO T_USER
        ( EMAIL
         ,NICKNAME
         ,ROLE
         ,PROVIDER
         ,PROVIDER_ID
         ,INS_DAY
        ) VALUES (
          NULL
         ,#{nickname}
         ,'USER'
         ,'GUEST'
         ,#{providerId}
         ,NOW()
        )
    </insert>

    <!-- 손님일 때만 소셜 회원으로 (두 번 눌러도 한 번만) -->
    <update id="linkSocial">
        UPDATE T_USER
           SET EMAIL       = #{email}
              ,PROVIDER    = #{provider}
              ,PROVIDER_ID = #{providerId}
              ,UPT_DAY     = NOW()
         WHERE 1=1
           AND ID       = #{id}
           AND PROVIDER = 'GUEST'
           AND DEL_DAY  IS NULL
    </update>

    <select id="selectProvider" resultType="string">
        SELECT  U.PROVIDER
          FROM T_USER U
         WHERE 1=1
           AND U.ID      = #{id}
           AND U.DEL_DAY IS NULL
    </select>

    <!-- 오래 안 들어온 손님 (IX_USER_GUEST 로 손님만 훑음) -->
    <select id="selectIdleGuests" resultType="long">
        SELECT  U.ID
          FROM T_USER U
          LEFT JOIN (
                SELECT  K.USER_ID
                       ,MAX(COALESCE(K.LAST_USED_AT, K.CREATED_AT)) AS LAST_AT
                  FROM T_LOGIN_KEEP K
                 GROUP BY K.USER_ID
          ) K ON K.USER_ID = U.ID
         WHERE 1=1
           AND U.PROVIDER = 'GUEST'
           AND U.DEL_DAY  IS NULL
           AND (
                    -- 90일 동안 안 들어옴
                    GREATEST(COALESCE(K.LAST_AT, U.INS_DAY), U.INS_DAY) <![CDATA[<]]> #{before}
                    -- 🚪 웹 비회원인데 열쇠가 하나도 없음 = 로그아웃 · 만료로 아무도 다시 들어갈 수 없음 (145)
                    --    (토스 비회원은 식별키로 다시 연결되니 빼고, 막 만든 계정은 1시간 기다림)
                 OR (K.USER_ID IS NULL AND U.PROVIDER_ID IS NULL AND U.INS_DAY <![CDATA[<]]> #{orphanBefore})
               )
         ORDER BY U.ID
         LIMIT #{limit}
    </select>

</mapper>
```

key: src-mapper-couplemapper
title: CoupleMapper.xml
topics: spring, couple, mapper
links: code-couple
---
파일: backend/src/main/resources/mapper/CoupleMapper.xml

```xml
<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE mapper PUBLIC "-//mybatis.org//DTD Mapper 3.0//EN"
        "https://mybatis.org/dtd/mybatis-3-mapper.dtd">

<!--
    💕 커플 맺기
-->
<mapper namespace="com.sklabs1037.sklabs1037.couple.dao.CoupleDao">

    <select id="selectUsersByNickname" resultType="java.util.LinkedHashMap">
        SELECT  ID          AS "id"
               ,NICKNAME    AS "nickname"
          FROM T_USER
         WHERE 1=1
           AND NICKNAME = #{nickname}
           AND DEL_DAY IS NULL
         LIMIT 2
    </select>

    <select id="selectActive" resultType="java.util.LinkedHashMap">
        SELECT  C.ID                                        AS "id"
               ,TO_CHAR(C.START_DATE, 'YYYY-MM-DD')         AS "startDate"
               ,ME.NICKNAME                                 AS "myName"
               ,P.NICKNAME                                  AS "partnerName"
          FROM T_COUPLE C
          JOIN T_USER ME ON ME.ID = #{userId}
          JOIN T_USER P  ON P.ID = CASE WHEN C.REQUESTER_ID = #{userId} THEN C.PARTNER_ID ELSE C.REQUESTER_ID END
         WHERE 1=1
           AND C.STATUS = 'ACTIVE'
           AND (C.REQUESTER_ID = #{userId} OR C.PARTNER_ID = #{userId})
         ORDER BY C.ID DESC
         LIMIT 1
    </select>

    <select id="selectSent" resultType="java.util.LinkedHashMap">
        SELECT  C.ID                                        AS "id"
               ,U.NICKNAME                                  AS "nickname"
               ,TO_CHAR(C.START_DATE, 'YYYY-MM-DD')         AS "startDate"
               ,(EXTRACT(EPOCH FROM C.INS_DAY) * 1000)::BIGINT AS "insAt"
          FROM T_COUPLE C
          JOIN T_USER U ON U.ID = C.PARTNER_ID
         WHERE 1=1
           AND C.REQUESTER_ID = #{userId}
           AND C.STATUS = 'PENDING'
         ORDER BY C.ID DESC
    </select>

    <select id="selectReceived" resultType="java.util.LinkedHashMap">
        SELECT  C.ID                                        AS "id"
               ,U.NICKNAME                                  AS "nickname"
               ,TO_CHAR(C.START_DATE, 'YYYY-MM-DD')         AS "startDate"
               ,(EXTRACT(EPOCH FROM C.INS_DAY) * 1000)::BIGINT AS "insAt"
          FROM T_COUPLE C
          JOIN T_USER U ON U.ID = C.REQUESTER_ID
         WHERE 1=1
           AND C.PARTNER_ID = #{userId}
           AND C.STATUS = 'PENDING'
         ORDER BY C.ID DESC
    </select>

    <select id="selectCouple" resultType="java.util.LinkedHashMap">
        SELECT  ID              AS "id"
               ,REQUESTER_ID    AS "requesterId"
               ,PARTNER_ID      AS "partnerId"
               ,STATUS          AS "status"
          FROM T_COUPLE
         WHERE ID = #{id}
    </select>

    <select id="countActive" resultType="int">
        SELECT COUNT(*)
          FROM T_COUPLE
         WHERE 1=1
           AND STATUS = 'ACTIVE'
           AND (REQUESTER_ID = #{userId} OR PARTNER_ID = #{userId})
    </select>

    <select id="countPendingBetween" resultType="int">
        SELECT COUNT(*)
          FROM T_COUPLE
         WHERE 1=1
           AND STATUS = 'PENDING'
           AND ((REQUESTER_ID = #{a} AND PARTNER_ID = #{b}) OR (REQUESTER_ID = #{b} AND PARTNER_ID = #{a}))
    </select>

    <select id="countSentPending" resultType="int">
        SELECT COUNT(*)
          FROM T_COUPLE
         WHERE 1=1
           AND REQUESTER_ID = #{userId}
           AND STATUS = 'PENDING'
    </select>

    <insert id="insertRequest">
        INSERT INTO T_COUPLE (REQUESTER_ID, PARTNER_ID, START_DATE)
        VALUES (#{requesterId}, #{partnerId}, #{startDate})
    </insert>

    <update id="accept">
        UPDATE T_COUPLE C
           SET STATUS       = 'ACTIVE'
              ,ACCEPTED_DAY = NOW()
         WHERE 1=1
           AND C.ID         = #{id}
           AND C.PARTNER_ID = #{partnerId}
           AND C.STATUS     = 'PENDING'
           AND NOT EXISTS (
                SELECT 1
                  FROM T_COUPLE X
                 WHERE X.STATUS = 'ACTIVE'
                   AND (X.REQUESTER_ID IN (C.REQUESTER_ID, C.PARTNER_ID) OR X.PARTNER_ID IN (C.REQUESTER_ID, C.PARTNER_ID))
           )
    </update>

    <update id="decline">
        UPDATE T_COUPLE
           SET STATUS    = 'DECLINED'
              ,ENDED_DAY = NOW()
         WHERE 1=1
           AND ID         = #{id}
           AND PARTNER_ID = #{partnerId}
           AND STATUS     = 'PENDING'
    </update>

    <update id="cancel">
        UPDATE T_COUPLE
           SET STATUS    = 'CANCELED'
              ,ENDED_DAY = NOW()
         WHERE 1=1
           AND ID           = #{id}
           AND REQUESTER_ID = #{requesterId}
           AND STATUS       = 'PENDING'
    </update>

    <update id="end">
        UPDATE T_COUPLE
           SET STATUS    = 'ENDED'
              ,ENDED_DAY = NOW()
         WHERE 1=1
           AND ID     = #{id}
           AND STATUS = 'ACTIVE'
           AND (REQUESTER_ID = #{userId} OR PARTNER_ID = #{userId})
    </update>

    <update id="cancelOthers">
        UPDATE T_COUPLE
           SET STATUS    = 'CANCELED'
              ,ENDED_DAY = NOW()
         WHERE 1=1
           AND STATUS = 'PENDING'
           AND (REQUESTER_ID IN (#{a}, #{b}) OR PARTNER_ID IN (#{a}, #{b}))
    </update>

    <!-- ===== 💗 하트 ===== -->
    <insert id="insertHeart">
        INSERT INTO T_COUPLE_HEART (COUPLE_ID, FROM_ID)
        VALUES (#{coupleId}, #{fromId})
    </insert>

    <select id="selectHeartCounts" resultType="java.util.LinkedHashMap">
        SELECT  COUNT(*)::INT                                                       AS "total"
               ,COUNT(*) FILTER (WHERE INS_DAY >= (CURRENT_TIMESTAMP AT TIME ZONE 'Asia/Seoul')::DATE::TIMESTAMP AT TIME ZONE 'Asia/Seoul')::INT AS "today"
          FROM T_COUPLE_HEART
         WHERE 1=1
           AND COUPLE_ID = #{coupleId}
           AND FROM_ID   = #{fromId}
    </select>

    <delete id="deleteUnreadHeartNotifications">
        DELETE FROM T_NOTIFICATION
         WHERE 1=1
           AND USER_ID = #{userId}
           AND KIND    = 'HEART'
           AND READ_YN = 'N'
    </delete>

    <!-- ===== 📸 기념일 앨범 ===== -->
    <insert id="insertPhoto" parameterType="java.util.Map" useGeneratedKeys="true" keyProperty="id" keyColumn="id">
        INSERT INTO T_COUPLE_PHOTO (COUPLE_ID, UPLOADER_ID, MILESTONE, CAPTION, CONTENT_TYPE, BYTES, DATA)
        VALUES (#{coupleId}, #{uploaderId}, #{milestone}, #{caption}, #{contentType}, #{bytes}, #{data})
    </insert>

    <select id="selectPhotos" resultType="java.util.LinkedHashMap">
        SELECT  ID                                          AS "id"
               ,UPLOADER_ID                                 AS "uploaderId"
               ,MILESTONE                                   AS "milestone"
               ,CAPTION                                     AS "caption"
               ,(EXTRACT(EPOCH FROM INS_DAY) * 1000)::BIGINT AS "insAt"
          FROM T_COUPLE_PHOTO
         WHERE COUPLE_ID = #{coupleId}
         ORDER BY ID
    </select>

    <select id="selectPhotoData" resultType="java.util.LinkedHashMap">
        SELECT  COUPLE_ID       AS "coupleId"
               ,CONTENT_TYPE    AS "contentType"
               ,DATA            AS "data"
          FROM T_COUPLE_PHOTO
         WHERE ID = #{id}
    </select>

    <select id="countPhotos" resultType="int">
        SELECT COUNT(*)
          FROM T_COUPLE_PHOTO
         WHERE 1=1
           AND COUPLE_ID = #{coupleId}
        <if test="milestone != null">
           AND MILESTONE = #{milestone}
        </if>
    </select>

    <delete id="deletePhoto">
        DELETE FROM T_COUPLE_PHOTO
         WHERE 1=1
           AND ID        = #{id}
           AND COUPLE_ID = #{coupleId}
    </delete>
    <!-- ===== 💌 한마디 ===== -->
    <insert id="insertNote">
        INSERT INTO T_COUPLE_NOTE (COUPLE_ID, FROM_ID, CONTENT)
        VALUES (#{coupleId}, #{fromId}, #{content})
    </insert>

    <select id="selectNotes" resultType="java.util.LinkedHashMap">
        SELECT  N.ID                                            AS "id"
               ,N.FROM_ID                                       AS "fromId"
               ,N.CONTENT                                       AS "content"
               ,(EXTRACT(EPOCH FROM N.INS_DAY) * 1000)::BIGINT  AS "insAt"
          FROM T_COUPLE_NOTE N
         WHERE N.COUPLE_ID = #{coupleId}
         ORDER BY N.ID DESC
         LIMIT 10
    </select>

    <select id="countNotesToday" resultType="int">
        SELECT COUNT(*)
          FROM T_COUPLE_NOTE
         WHERE COUPLE_ID = #{coupleId}
           AND FROM_ID   = #{fromId}
           AND INS_DAY  &gt;= NOW() - INTERVAL '1 day'
    </select>

    <select id="selectActiveCouples" resultType="java.util.LinkedHashMap">
        SELECT  C.ID                                  AS "id"
               ,C.REQUESTER_ID                        AS "requesterId"
               ,C.PARTNER_ID                          AS "partnerId"
               ,TO_CHAR(C.START_DATE, 'YYYY-MM-DD')   AS "startDate"
          FROM T_COUPLE C
         WHERE C.STATUS = 'ACTIVE'
         ORDER BY C.ID
    </select>

    <!-- ===== 🎂 생일 ===== -->
    <select id="selectBirthdays" resultType="java.util.LinkedHashMap">
        SELECT  B.USER_ID       AS "userId"
               ,B.BIRTH_MONTH   AS "month"
               ,B.BIRTH_DAY     AS "day"
          FROM T_COUPLE_BIRTHDAY B
         WHERE B.COUPLE_ID = #{coupleId}
    </select>

    <insert id="upsertBirthday">
        INSERT INTO T_COUPLE_BIRTHDAY (COUPLE_ID, USER_ID, BIRTH_MONTH, BIRTH_DAY, UPD_BY)
        VALUES (#{coupleId}, #{userId}, #{month}, #{day}, #{updBy})
        ON CONFLICT (COUPLE_ID, USER_ID) DO UPDATE
           SET  BIRTH_MONTH = EXCLUDED.BIRTH_MONTH
               ,BIRTH_DAY   = EXCLUDED.BIRTH_DAY
               ,UPD_BY      = EXCLUDED.UPD_BY
               ,UPD_DAY     = NOW()
    </insert>

    <delete id="deleteBirthday">
        DELETE FROM T_COUPLE_BIRTHDAY WHERE COUPLE_ID = #{coupleId} AND USER_ID = #{userId}
    </delete>

    <select id="selectBirthdaysOn" resultType="java.util.LinkedHashMap">
        SELECT  B.COUPLE_ID     AS "coupleId"
               ,B.USER_ID       AS "userId"
               ,U.NICKNAME      AS "name"
               ,CASE WHEN C.REQUESTER_ID = B.USER_ID THEN C.PARTNER_ID ELSE C.REQUESTER_ID END AS "partnerId"
               ,B.BIRTH_MONTH   AS "month"
               ,B.BIRTH_DAY     AS "day"
          FROM T_COUPLE_BIRTHDAY B
          JOIN T_COUPLE C ON C.ID = B.COUPLE_ID AND C.STATUS = 'ACTIVE'
          JOIN T_USER U   ON U.ID = B.USER_ID AND U.DEL_DAY IS NULL
         WHERE 1=1
           AND B.BIRTH_MONTH = #{month}
           AND B.BIRTH_DAY   = #{day}
           AND (C.REQUESTER_ID = B.USER_ID OR C.PARTNER_ID = B.USER_ID)
         ORDER BY B.COUPLE_ID, B.USER_ID
    </select>
</mapper>
```

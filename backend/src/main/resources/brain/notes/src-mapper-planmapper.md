key: src-mapper-planmapper
title: PlanMapper.xml
topics: spring, plan, mapper
links: code-plan
---
파일: backend/src/main/resources/mapper/PlanMapper.xml

```xml
<?xml version="1.0" encoding="UTF-8" ?>
<!DOCTYPE mapper PUBLIC "-//mybatis.org//DTD Mapper 3.0//EN" "http://mybatis.org/dtd/mybatis-3-mapper.dtd">

<!-- 🗓️ 내 약속 (T_PLAN) + 🔊 음성 브리핑 설정 (T_VOICE_BRIEF) -->
<mapper namespace="com.sklabs1037.sklabs1037.plan.dao.PlanDao">

    <insert id="insertPlan" parameterType="map" useGeneratedKeys="true" keyProperty="id" keyColumn="id">
        INSERT INTO T_PLAN (USER_ID, TITLE, PLACE, PLAN_AT, SHARED_YN, REPEAT_ID)
        VALUES (#{userId}, #{title}, #{place}, #{planAt}, #{shared}, #{repeatId})
    </insert>

    <select id="countUpcoming" resultType="int">
        SELECT COUNT(*) FROM T_PLAN WHERE USER_ID = #{userId} AND PLAN_AT &gt;= #{from}
    </select>

    <!-- 내 약속 + (커플이면) 상대가 "함께"로 만든 약속 -->
    <select id="selectMine" resultType="java.util.LinkedHashMap">
        SELECT  P.ID        AS "id"
               ,P.USER_ID   AS "ownerId"
               ,P.TITLE     AS "title"
               ,P.PLACE     AS "place"
               ,P.PLAN_AT   AS "planAt"
               ,P.SHARED_YN AS "shared"
               ,P.REPEAT_ID AS "repeatId"
          FROM T_PLAN P
         WHERE 1=1
           AND (P.USER_ID = #{userId}
                <if test="partnerId != null">OR (P.USER_ID = #{partnerId} AND P.SHARED_YN = 'Y')</if>)
           AND P.PLAN_AT &gt;= #{from}
           <if test="to != null">AND P.PLAN_AT &lt; #{to}</if>
         ORDER BY P.PLAN_AT, P.ID
         LIMIT 100
    </select>

    <delete id="deletePlan">
        DELETE FROM T_PLAN WHERE ID = #{id} AND USER_ID = #{userId}
    </delete>

    <select id="selectAllBetween" resultType="java.util.LinkedHashMap">
        SELECT  P.USER_ID   AS "userId"
               ,P.SHARED_YN AS "shared"
               ,P.TITLE     AS "title"
               ,P.PLACE     AS "place"
               ,P.PLAN_AT   AS "planAt"
          FROM T_PLAN P
          JOIN T_USER U ON U.ID = P.USER_ID AND U.DEL_DAY IS NULL
         WHERE 1=1
           AND P.PLAN_AT &gt;= #{from}
           AND P.PLAN_AT &lt; #{to}
         ORDER BY P.USER_ID, P.PLAN_AT, P.ID
    </select>

    <!-- 반복 약속: 그 약속부터 뒤의 것 전부 (만든 사람만) -->
    <delete id="deleteRepeat">
        DELETE FROM T_PLAN
         WHERE USER_ID = #{userId}
           AND REPEAT_ID = (SELECT R.REPEAT_ID FROM T_PLAN R WHERE R.ID = #{id} AND R.USER_ID = #{userId})
           AND PLAN_AT &gt;= (SELECT R.PLAN_AT FROM T_PLAN R WHERE R.ID = #{id} AND R.USER_ID = #{userId})
    </delete>

    <update id="updateRepeatId">
        UPDATE T_PLAN SET REPEAT_ID = #{repeatId} WHERE ID = #{id}
    </update>

    <!-- 아침 브리핑: 내 관심 종목의 최근 하루 뉴스 제목 1개 -->
    <select id="selectWatchNews" resultType="java.util.LinkedHashMap">
        SELECT  N.TITLE     AS "title"
               ,S.NAME      AS "stock"
          FROM T_WATCHLIST W
          JOIN T_STOCK S ON S.ID = W.STOCK_ID
          JOIN T_NEWS N  ON N.STOCK_ID = W.STOCK_ID
         WHERE W.USER_ID = #{userId}
           AND N.PUB_DATE &gt;= NOW() - INTERVAL '1 day'
         ORDER BY N.PUB_DATE DESC
         LIMIT 1
    </select>

    <!-- ===== 📷 약속 사진 ===== -->
    <select id="selectPlan" resultType="java.util.LinkedHashMap">
        SELECT  P.ID        AS "id"
               ,P.USER_ID   AS "ownerId"
               ,P.TITLE     AS "title"
               ,P.SHARED_YN AS "shared"
          FROM T_PLAN P
         WHERE P.ID = #{id}
    </select>

    <insert id="insertPhoto" parameterType="map">
        INSERT INTO T_PLAN_PHOTO (PLAN_ID, UPLOADER_ID, CONTENT_TYPE, BYTES, DATA)
        VALUES (#{planId}, #{uploaderId}, #{contentType}, #{bytes}, #{data})
    </insert>

    <select id="countPhotos" resultType="int">
        SELECT COUNT(*) FROM T_PLAN_PHOTO WHERE PLAN_ID = #{planId}
    </select>

    <select id="selectPhotos" resultType="java.util.LinkedHashMap">
        SELECT  F.ID            AS "id"
               ,F.PLAN_ID       AS "planId"
               ,F.UPLOADER_ID   AS "uploaderId"
          FROM T_PLAN_PHOTO F
         WHERE F.PLAN_ID IN
        <foreach collection="planIds" item="pid" open="(" separator="," close=")">#{pid}</foreach>
         ORDER BY F.PLAN_ID, F.ID
    </select>

    <select id="selectPhotoData" resultType="java.util.LinkedHashMap">
        SELECT  F.PLAN_ID       AS "planId"
               ,F.UPLOADER_ID   AS "uploaderId"
               ,F.CONTENT_TYPE  AS "contentType"
               ,F.DATA          AS "data"
          FROM T_PLAN_PHOTO F
         WHERE F.ID = #{id}
    </select>

    <delete id="deletePhoto">
        DELETE FROM T_PLAN_PHOTO WHERE ID = #{id}
    </delete>

    <delete id="deletePhotosOfPlan">
        DELETE FROM T_PLAN_PHOTO WHERE PLAN_ID = #{planId}
    </delete>

    <delete id="deleteOrphanPhotos">
        DELETE FROM T_PLAN_PHOTO F WHERE NOT EXISTS (SELECT 1 FROM T_PLAN P WHERE P.ID = F.PLAN_ID)
    </delete>

    <delete id="deleteOld">
        DELETE FROM T_PLAN WHERE PLAN_AT &lt; #{before}
    </delete>

    <select id="selectSetting" resultType="java.util.LinkedHashMap">
        SELECT  MORNING_YN  AS "morning"
               ,CLOSE_YN    AS "close"
               ,REGION      AS "region"
          FROM T_VOICE_BRIEF
         WHERE USER_ID = #{userId}
    </select>

    <insert id="upsertSetting">
        INSERT INTO T_VOICE_BRIEF (USER_ID, MORNING_YN, CLOSE_YN, REGION)
        VALUES (#{userId}, #{morning}, #{close}, #{region})
        ON CONFLICT (USER_ID) DO UPDATE
           SET  MORNING_YN = EXCLUDED.MORNING_YN
               ,CLOSE_YN   = EXCLUDED.CLOSE_YN
               ,REGION     = EXCLUDED.REGION
               ,UPD_DAY    = NOW()
    </insert>

    <select id="selectMorningUsers" resultType="java.util.LinkedHashMap">
        SELECT  V.USER_ID   AS "userId"
               ,U.NICKNAME  AS "nickname"
               ,V.REGION    AS "region"
          FROM T_VOICE_BRIEF V
          JOIN T_USER U ON U.ID = V.USER_ID AND U.DEL_DAY IS NULL
         WHERE V.MORNING_YN = 'Y'
         ORDER BY V.USER_ID
    </select>

    <select id="selectCloseUsers" resultType="java.util.LinkedHashMap">
        SELECT  V.USER_ID   AS "userId"
               ,U.NICKNAME  AS "nickname"
          FROM T_VOICE_BRIEF V
          JOIN T_USER U ON U.ID = V.USER_ID AND U.DEL_DAY IS NULL
         WHERE V.CLOSE_YN = 'Y'
         ORDER BY V.USER_ID
    </select>

    <select id="selectNickname" resultType="java.lang.String">
        SELECT NICKNAME FROM T_USER WHERE ID = #{userId}
    </select>

    <!--
        내 관심 종목 + 오늘 전 마지막 종가(prev) + 오늘 종가가 이미 들어와 있으면 그 값(todayClose)
        - 장 마감 브리핑의 등락률 = (지금 가격 − prev) ÷ prev
    -->
    <select id="selectWatchPrev" resultType="java.util.LinkedHashMap">
        SELECT  W.STOCK_ID      AS "stockId"
               ,S.NAME          AS "name"
               ,(SELECT P.CLOSE_PRICE FROM T_STOCK_PRICE P
                  WHERE P.STOCK_ID = W.STOCK_ID AND P.TRADE_DATE &lt; #{today}
                  ORDER BY P.TRADE_DATE DESC LIMIT 1)   AS "prev"
               ,(SELECT P.CLOSE_PRICE FROM T_STOCK_PRICE P
                  WHERE P.STOCK_ID = W.STOCK_ID AND P.TRADE_DATE = #{today}
                  LIMIT 1)                              AS "todayClose"
          FROM T_WATCHLIST W
          JOIN T_STOCK S ON S.ID = W.STOCK_ID
         WHERE W.USER_ID = #{userId}
         ORDER BY W.CREATED_AT
         LIMIT 30
    </select>
</mapper>
```

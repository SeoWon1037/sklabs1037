key: src-mapper-coupleledgermapper
title: CoupleLedgerMapper.xml
topics: spring, couple, mapper
links: code-couple
---
파일: backend/src/main/resources/mapper/CoupleLedgerMapper.xml

```xml
<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE mapper PUBLIC "-//mybatis.org//DTD Mapper 3.0//EN"
        "https://mybatis.org/dtd/mybatis-3-mapper.dtd">

<!--
    📒 커플 가계부 SQL (132)
    - 모든 SQL에 COUPLE_ID 조건 (다른 커플 것은 보지도 고치지도 못함)
    - 한 달 · 한 해 조회는 IX_LEDGER_TX_DATE (COUPLE_ID, TX_DATE) 범위 검색
-->
<mapper namespace="com.sklabs1037.sklabs1037.couple.dao.CoupleLedgerDao">

    <insert id="insertBook">
        INSERT INTO T_LEDGER_BOOK (COUPLE_ID)
        VALUES (#{coupleId})
        ON CONFLICT (COUPLE_ID) DO NOTHING
    </insert>

    <!-- ===== 카테고리 ===== -->
    <select id="selectCategories" resultType="java.util.LinkedHashMap">
        SELECT  C.ID        AS "id"
               ,C.KIND      AS "kind"
               ,C.NAME      AS "name"
               ,C.BUDGET    AS "budget"
          FROM T_LEDGER_CATEGORY C
         WHERE 1=1
           AND C.COUPLE_ID = #{coupleId}
         ORDER BY C.SORT_NO
                 ,C.ID
    </select>

    <select id="selectCategory" resultType="java.util.LinkedHashMap">
        SELECT  C.ID        AS "id"
               ,C.KIND      AS "kind"
               ,C.NAME      AS "name"
               ,C.BUDGET    AS "budget"
          FROM T_LEDGER_CATEGORY C
         WHERE 1=1
           AND C.COUPLE_ID = #{coupleId}
           AND C.ID        = #{id}
    </select>

    <select id="countCategoryName" resultType="int">
        SELECT  COUNT(*)
          FROM T_LEDGER_CATEGORY C
         WHERE 1=1
           AND C.COUPLE_ID = #{coupleId}
           AND C.KIND      = #{kind}
           AND C.NAME      = #{name}
        <if test="exceptId != null">
           AND C.ID <![CDATA[<>]]> #{exceptId}
        </if>
    </select>

    <!-- 새 카테고리는 맨 뒤로 -->
    <insert id="insertCategory">
        INSERT INTO T_LEDGER_CATEGORY (COUPLE_ID, KIND, NAME, BUDGET, SORT_NO)
        SELECT  #{coupleId}, #{kind}, #{name}, #{budget}
               ,COALESCE(MAX(C.SORT_NO), 0) + 1
          FROM T_LEDGER_CATEGORY C
         WHERE C.COUPLE_ID = #{coupleId}
    </insert>

    <update id="updateCategory">
        UPDATE T_LEDGER_CATEGORY
           SET NAME   = #{name}
              ,BUDGET = #{budget}
         WHERE 1=1
           AND COUPLE_ID = #{coupleId}
           AND ID        = #{id}
    </update>

    <delete id="deleteCategory">
        DELETE FROM T_LEDGER_CATEGORY
         WHERE 1=1
           AND COUPLE_ID = #{coupleId}
           AND ID        = #{id}
    </delete>

    <!-- 지출 카테고리 이름이 바뀌면 지출 · 저축 거래 모두 (저축/투자처럼 저축에도 씀), 수입은 수입 거래만 -->
    <update id="renameTxCategory">
        UPDATE T_LEDGER_TX
           SET CATEGORY = #{newName}
              ,UPT_DAY  = NOW()
         WHERE 1=1
           AND COUPLE_ID = #{coupleId}
           AND CATEGORY  = #{oldName}
           AND DEL_DAY   IS NULL
        <choose>
            <when test="kind == '수입'">AND KIND = '수입'</when>
            <otherwise>AND KIND IN ('지출', '저축')</otherwise>
        </choose>
    </update>

    <!-- ===== 자산 (저축 누적은 한 번에 묶어서) ===== -->
    <select id="selectAssets" resultType="java.util.LinkedHashMap">
        SELECT  A.ID                        AS "id"
               ,A.TYPE                      AS "type"
               ,A.NAME                      AS "name"
               ,A.INSTITUTION               AS "institution"
               ,A.START_AMOUNT              AS "startAmount"
               ,COALESCE(S.SAVED, 0)        AS "saved"
               ,A.MEMO                      AS "memo"
          FROM T_LEDGER_ASSET A
          LEFT JOIN (
                SELECT  T.ASSET_ID
                       ,SUM(T.AMOUNT)       AS SAVED
                  FROM T_LEDGER_TX T
                 WHERE 1=1
                   AND T.COUPLE_ID = #{coupleId}
                   AND T.KIND      = '저축'
                   AND T.DEL_DAY   IS NULL
                   AND T.ASSET_ID  IS NOT NULL
                 GROUP BY T.ASSET_ID
          ) S ON S.ASSET_ID = A.ID
         WHERE 1=1
           AND A.COUPLE_ID = #{coupleId}
           AND A.DEL_DAY   IS NULL
         ORDER BY A.SORT_NO
                 ,A.ID
    </select>

    <select id="selectAsset" resultType="java.util.LinkedHashMap">
        SELECT  A.ID        AS "id"
               ,A.NAME      AS "name"
               ,A.TYPE      AS "type"
          FROM T_LEDGER_ASSET A
         WHERE 1=1
           AND A.COUPLE_ID = #{coupleId}
           AND A.ID        = #{id}
           AND A.DEL_DAY   IS NULL
    </select>

    <insert id="insertAsset" parameterType="java.util.Map" useGeneratedKeys="true" keyProperty="id" keyColumn="id">
        INSERT INTO T_LEDGER_ASSET (COUPLE_ID, TYPE, NAME, INSTITUTION, START_AMOUNT, MEMO, SORT_NO)
        SELECT  #{coupleId}, #{type}, #{name}, #{institution}, #{startAmount}, #{memo}
               ,COALESCE(MAX(A.SORT_NO), 0) + 1
          FROM T_LEDGER_ASSET A
         WHERE A.COUPLE_ID = #{coupleId}
    </insert>

    <update id="updateAsset" parameterType="java.util.Map">
        UPDATE T_LEDGER_ASSET
           SET TYPE         = #{type}
              ,NAME         = #{name}
              ,INSTITUTION  = #{institution}
              ,START_AMOUNT = #{startAmount}
              ,MEMO         = #{memo}
         WHERE 1=1
           AND COUPLE_ID = #{coupleId}
           AND ID        = #{id}
           AND DEL_DAY   IS NULL
    </update>

    <update id="deleteAsset">
        UPDATE T_LEDGER_ASSET
           SET DEL_DAY = NOW()
         WHERE 1=1
           AND COUPLE_ID = #{coupleId}
           AND ID        = #{id}
           AND DEL_DAY   IS NULL
    </update>

    <select id="selectSavingByAssetMonth" resultType="java.util.LinkedHashMap">
        SELECT  T.ASSET_ID                          AS "assetId"
               ,TO_CHAR(T.TX_DATE, 'YYYY-MM')       AS "month"
               ,SUM(T.AMOUNT)                       AS "amount"
          FROM T_LEDGER_TX T
         WHERE 1=1
           AND T.COUPLE_ID = #{coupleId}
           AND T.KIND      = '저축'
           AND T.DEL_DAY   IS NULL
           AND T.ASSET_ID  IS NOT NULL
           AND T.TX_DATE   <![CDATA[<]]> #{to}
         GROUP BY T.ASSET_ID
                 ,TO_CHAR(T.TX_DATE, 'YYYY-MM')
    </select>

    <!-- ===== 거래내역 ===== -->
    <sql id="txColumns">
        T.ID                                    AS "id"
       ,TO_CHAR(T.TX_DATE, 'YYYY-MM-DD')        AS "date"
       ,T.KIND                                  AS "kind"
       ,T.CATEGORY                              AS "category"
       ,T.CONTENT                               AS "content"
       ,T.AMOUNT                                AS "amount"
       ,T.METHOD                                AS "method"
       ,T.MEMO                                  AS "memo"
       ,T.ASSET_ID                              AS "assetId"
       ,T.WRITER_ID                             AS "writerId"
       ,U.NICKNAME                              AS "writerName"
    </sql>

    <!-- 한 달 (from 이상 to 미만), 최근 날짜 · 최근에 적은 것부터 -->
    <select id="selectTxs" resultType="java.util.LinkedHashMap">
        SELECT  <include refid="txColumns"/>
          FROM T_LEDGER_TX T
          LEFT JOIN T_USER U ON U.ID = T.WRITER_ID
         WHERE 1=1
           AND T.COUPLE_ID = #{coupleId}
           AND T.DEL_DAY   IS NULL
           AND T.TX_DATE   <![CDATA[>=]]> #{from}
           AND T.TX_DATE   <![CDATA[<]]>  #{to}
         ORDER BY T.TX_DATE DESC
                 ,T.ID DESC
    </select>

    <select id="selectTx" resultType="java.util.LinkedHashMap">
        SELECT  <include refid="txColumns"/>
          FROM T_LEDGER_TX T
          LEFT JOIN T_USER U ON U.ID = T.WRITER_ID
         WHERE 1=1
           AND T.COUPLE_ID = #{coupleId}
           AND T.ID        = #{id}
           AND T.DEL_DAY   IS NULL
    </select>

    <insert id="insertTx" parameterType="java.util.Map" useGeneratedKeys="true" keyProperty="id" keyColumn="id">
        INSERT INTO T_LEDGER_TX (COUPLE_ID, TX_DATE, KIND, CATEGORY, CONTENT, AMOUNT, METHOD, MEMO, ASSET_ID, WRITER_ID)
        VALUES (#{coupleId}, #{txDate}, #{kind}, #{category}, #{content}, #{amount}, #{method}, #{memo}, #{assetId}, #{writerId})
    </insert>

    <update id="updateTx" parameterType="java.util.Map">
        UPDATE T_LEDGER_TX
           SET TX_DATE  = #{txDate}
              ,KIND     = #{kind}
              ,CATEGORY = #{category}
              ,CONTENT  = #{content}
              ,AMOUNT   = #{amount}
              ,METHOD   = #{method}
              ,MEMO     = #{memo}
              ,ASSET_ID = #{assetId}
              ,UPT_DAY  = NOW()
         WHERE 1=1
           AND COUPLE_ID = #{coupleId}
           AND ID        = #{id}
           AND DEL_DAY   IS NULL
    </update>

    <update id="deleteTx">
        UPDATE T_LEDGER_TX
           SET DEL_DAY = NOW()
         WHERE 1=1
           AND COUPLE_ID = #{coupleId}
           AND ID        = #{id}
           AND DEL_DAY   IS NULL
    </update>

    <!-- ===== 한 해 집계 (GROUP BY 한 번씩, 행은 많아야 12 × 3 / 12 × 카테고리 수) ===== -->
    <select id="selectYearByKind" resultType="java.util.LinkedHashMap">
        SELECT  EXTRACT(MONTH FROM T.TX_DATE)::INT      AS "month"
               ,T.KIND                                  AS "kind"
               ,SUM(T.AMOUNT)                           AS "amount"
          FROM T_LEDGER_TX T
         WHERE 1=1
           AND T.COUPLE_ID = #{coupleId}
           AND T.DEL_DAY   IS NULL
           AND T.TX_DATE   <![CDATA[>=]]> #{from}
           AND T.TX_DATE   <![CDATA[<]]>  #{to}
         GROUP BY EXTRACT(MONTH FROM T.TX_DATE)
                 ,T.KIND
    </select>

    <select id="selectYearByCategory" resultType="java.util.LinkedHashMap">
        SELECT  EXTRACT(MONTH FROM T.TX_DATE)::INT      AS "month"
               ,T.CATEGORY                              AS "category"
               ,SUM(T.AMOUNT)                           AS "amount"
          FROM T_LEDGER_TX T
         WHERE 1=1
           AND T.COUPLE_ID = #{coupleId}
           AND T.DEL_DAY   IS NULL
           AND T.KIND      IN ('지출', '저축')
           AND T.TX_DATE   <![CDATA[>=]]> #{from}
           AND T.TX_DATE   <![CDATA[<]]>  #{to}
         GROUP BY EXTRACT(MONTH FROM T.TX_DATE)
                 ,T.CATEGORY
    </select>

</mapper>
```

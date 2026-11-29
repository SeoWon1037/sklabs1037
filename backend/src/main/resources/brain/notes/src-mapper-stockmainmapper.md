key: src-mapper-stockmainmapper
title: StockMainMapper.xml
topics: spring, stock, mapper
links: code-stock
---
파일: backend/src/main/resources/mapper/StockMainMapper.xml

```xml
<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE mapper PUBLIC "-//mybatis.org//DTD Mapper 3.0//EN"
        "https://mybatis.org/dtd/mybatis-3-mapper.dtd">

<!--
    주식 종목 화면 SQL
    namespace: 이 SQL을 쓸 Dao의 전체 경로
-->
<mapper namespace="com.sklabs1037.sklabs1037.stock.dao.StockMainDao">

    <!-- 목록·검색 공통 칸: T_STOCK에 복사해 둔 최신 종가로 (시세 테이블을 뒤지지 않음) -->
    <sql id="stockColumns">
        S.ID                                                          AS STOCK_ID
       ,S.SYMBOL
       ,S.NAME
       ,S.MARKET
       ,S.SECURITY_TYPE
       ,(S.FEATURED_YN = 'Y')                                         AS FEATURED
       ,S.LAST_TRADE_DATE                                             AS TRADE_DATE
       ,S.LAST_CLOSE                                                  AS CLOSE_PRICE
       ,S.LAST_VOLUME                                                 AS VOLUME
       ,S.PREV_CLOSE
       ,S.LAST_CLOSE - S.PREV_CLOSE                                   AS CHANGE_AMOUNT
       ,ROUND((S.LAST_CLOSE - S.PREV_CLOSE) / NULLIF(S.PREV_CLOSE, 0) * 100, 2) AS CHANGE_RATE
       ,S.SHARES_OUTSTANDING
       ,S.LAST_CLOSE * S.SHARES_OUTSTANDING                           AS MARKET_CAP
    </sql>

    <!--
        주식 종목 화면 기본 목록 + 메인 시가총액 TOP 3
        - 시가총액 상위 N개 (주식만, ETF 제외) + 주요 종목(FEATURED_YN = 'Y')
        - 시가총액 큰 순
    -->
    <select id="selectStockSummary"
            parameterType="com.sklabs1037.sklabs1037.stock.vo.StockMainVO"
            resultType="com.sklabs1037.sklabs1037.stock.vo.StockMainVO">
        WITH TOP_CAP AS (
            SELECT  T.ID
              FROM T_STOCK T
             WHERE 1=1
               AND T.USE_YN         = 'Y'
               AND T.DEL_DAY        IS NULL
               AND T.SECURITY_TYPE  = 'STOCK'
               AND COALESCE(T.MARKET, 'KOSPI') NOT IN ('NYSE','NASDAQ','AMEX','US_ETC')   -- 국내만 (원·달러 시가총액이 섞이지 않게)
               AND T.LAST_CLOSE     IS NOT NULL
               AND T.SHARES_OUTSTANDING IS NOT NULL
             ORDER BY T.LAST_CLOSE * T.SHARES_OUTSTANDING DESC
             LIMIT #{limit}
        )
        SELECT  <include refid="stockColumns"/>
          FROM T_STOCK S
         WHERE 1=1
           AND S.USE_YN     = 'Y'
           AND S.DEL_DAY    IS NULL
           AND S.LAST_CLOSE IS NOT NULL
           AND COALESCE(S.MARKET, 'KOSPI') NOT IN ('NYSE','NASDAQ','AMEX','US_ETC')
           AND (
                S.FEATURED_YN = 'Y'
                OR S.ID IN (SELECT ID FROM TOP_CAP)
           )
         ORDER BY MARKET_CAP DESC NULLS LAST
                 ,S.ID
    </select>

    <!-- 목록 탭 조건: 시세가 있는 종목만 -->
    <sql id="pageWhere">
         WHERE 1=1
           AND S.USE_YN     = 'Y'
           AND S.DEL_DAY    IS NULL
           AND S.LAST_CLOSE IS NOT NULL
        <choose>
            <when test="marketFilter == 'ETF'">
           AND S.SECURITY_TYPE = 'ETF'
           AND COALESCE(S.MARKET, 'KOSPI') NOT IN ('NYSE','NASDAQ','AMEX','US_ETC')
            </when>
            <when test="marketFilter == 'KOSPI' or marketFilter == 'KOSDAQ'">
           AND S.SECURITY_TYPE = 'STOCK'
           AND S.MARKET        = #{marketFilter}
            </when>
            <!-- 🇺🇸 미국 (121): 전체 / 나스닥 / 뉴욕 / ETF -->
            <when test="marketFilter == 'US'">
           AND S.SECURITY_TYPE IN ('STOCK', 'DEPOSITARY_RECEIPT', 'FOREIGN_STOCK')
           AND S.MARKET        IN ('NYSE','NASDAQ','AMEX','US_ETC')
            </when>
            <when test="marketFilter == 'NASDAQ' or marketFilter == 'NYSE'">
           AND S.SECURITY_TYPE IN ('STOCK', 'DEPOSITARY_RECEIPT', 'FOREIGN_STOCK')
           AND S.MARKET        = #{marketFilter}
            </when>
            <when test="marketFilter == 'US_ETF'">
           AND S.SECURITY_TYPE IN ('ETF', 'FOREIGN_ETF')
           AND S.MARKET        IN ('NYSE','NASDAQ','AMEX','US_ETC')
            </when>
            <otherwise>
           AND S.SECURITY_TYPE = 'STOCK'
           AND COALESCE(S.MARKET, 'KOSPI') NOT IN ('NYSE','NASDAQ','AMEX','US_ETC')
            </otherwise>
        </choose>
    </sql>

    <!--
        주식 종목 화면 목록 탭 (전체 / 코스피 / 코스닥 / ETF)
        - 정렬: 시가총액(기본) / 상승률 / 하락률 / 거래대금 (정해진 값만)
        - 50개씩 더보기 (OFFSET)
    -->
    <select id="selectStockPage"
            parameterType="com.sklabs1037.sklabs1037.stock.vo.StockMainVO"
            resultType="com.sklabs1037.sklabs1037.stock.vo.StockMainVO">
        SELECT  <include refid="stockColumns"/>
          FROM T_STOCK S
        <include refid="pageWhere"/>
         ORDER BY
        <choose>
            <when test="sortKey == 'UP'">    CHANGE_RATE DESC NULLS LAST</when>
            <when test="sortKey == 'DOWN'">  CHANGE_RATE ASC NULLS LAST</when>
            <when test="sortKey == 'VALUE'"> S.LAST_CLOSE * S.LAST_VOLUME DESC NULLS LAST</when>
            <otherwise>                      MARKET_CAP DESC NULLS LAST</otherwise>
        </choose>
                 ,S.LAST_VOLUME DESC NULLS LAST
                 ,S.ID
         LIMIT #{limit} OFFSET #{offset}
    </select>

    <select id="countStockPage"
            parameterType="com.sklabs1037.sklabs1037.stock.vo.StockMainVO"
            resultType="int">
        SELECT  COUNT(*)
          FROM T_STOCK S
        <include refid="pageWhere"/>
    </select>

    <!--
        종목 검색 (이름 일부 또는 종목코드 앞자리)
        - 이름이 똑같은 종목 → 이름이 검색어로 시작 → 주요 종목 → 시가총액 큰 순
    -->
    <select id="selectStockSearch"
            parameterType="com.sklabs1037.sklabs1037.stock.vo.StockMainVO"
            resultType="com.sklabs1037.sklabs1037.stock.vo.StockMainVO">
        SELECT  <include refid="stockColumns"/>
          FROM T_STOCK S
         WHERE 1=1
           AND S.USE_YN  = 'Y'
           AND S.DEL_DAY IS NULL
           AND (
                S.NAME   ILIKE '%' || #{query} || '%'
                OR S.SYMBOL LIKE UPPER(#{query}) || '%'
           )
         ORDER BY (S.SYMBOL = UPPER(#{query})) DESC            -- 🇺🇸 티커를 그대로 쳤으면 그 종목 먼저 (AAPL)
                 ,(UPPER(S.NAME) = UPPER(#{query})) DESC
                 ,(S.NAME ILIKE #{query} || '%') DESC
                 ,(S.FEATURED_YN = 'Y') DESC
                 ,MARKET_CAP DESC NULLS LAST
                 ,S.NAME
         LIMIT #{limit}
    </select>

    <!-- 미니 차트용: 정해진 종목들의 최근 N거래일 종가 (오래된 날짜부터) -->
    <select id="selectRecentPrices"
            parameterType="com.sklabs1037.sklabs1037.stock.vo.StockMainVO"
            resultType="com.sklabs1037.sklabs1037.stock.vo.StockMainVO">
        SELECT  R.STOCK_ID
               ,R.TRADE_DATE
               ,R.CLOSE_PRICE
               ,R.VOLUME
          FROM (
                SELECT  P.STOCK_ID
                       ,P.TRADE_DATE
                       ,P.CLOSE_PRICE
                       ,P.VOLUME
                       ,ROW_NUMBER() OVER (PARTITION BY P.STOCK_ID ORDER BY P.TRADE_DATE DESC) AS RN
                  FROM T_STOCK_PRICE P
                 WHERE 1=1
                   AND P.STOCK_ID IN
                   <foreach collection="stockIds" item="id" open="(" separator="," close=")">#{id}</foreach>
                   AND P.TRADE_DATE <![CDATA[>=]]> CURRENT_DATE - (#{days} * 2 + 14)
          ) R
         WHERE 1=1
           AND R.RN <![CDATA[<=]]> #{days}
         ORDER BY R.STOCK_ID
                 ,R.TRADE_DATE
    </select>

    <!-- 종목 상세: 종목 정보 + 사업 개요 문서 -->
    <select id="selectStockDetail"
            parameterType="com.sklabs1037.sklabs1037.stock.vo.StockMainVO"
            resultType="com.sklabs1037.sklabs1037.stock.vo.StockMainVO">
        SELECT  S.ID      AS STOCK_ID
        ,S.SYMBOL
        ,S.NAME
        ,S.MARKET
        ,D.TITLE   AS DOC_TITLE
        ,D.CONTENT AS DOC_CONTENT
        FROM T_STOCK S
        LEFT JOIN T_STOCK_DOC D ON D.STOCK_ID = S.ID
        AND D.DEL_DAY IS NULL
        WHERE 1=1
        AND S.SYMBOL = #{symbol}
        AND S.DEL_DAY IS NULL
        ORDER BY D.ID
        LIMIT 1
    </select>

    <!-- 종목 상세: 캔들 차트용 일봉 전체 (오래된 날짜부터) -->
    <select id="selectCandles"
            parameterType="com.sklabs1037.sklabs1037.stock.vo.StockMainVO"
            resultType="com.sklabs1037.sklabs1037.stock.vo.StockMainVO">
        SELECT  P.TRADE_DATE
        ,P.OPEN_PRICE
        ,P.HIGH_PRICE
        ,P.LOW_PRICE
        ,P.CLOSE_PRICE
        ,P.VOLUME
        FROM T_STOCK_PRICE P
        JOIN T_STOCK S ON S.ID = P.STOCK_ID
        WHERE 1=1
        AND S.SYMBOL = #{symbol}
        ORDER BY P.TRADE_DATE
    </select>

</mapper>
```

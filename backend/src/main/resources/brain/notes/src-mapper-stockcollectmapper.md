key: src-mapper-stockcollectmapper
title: StockCollectMapper.xml
topics: spring, stock, mapper
links: code-stock
---
파일: backend/src/main/resources/mapper/StockCollectMapper.xml

```xml
<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE mapper PUBLIC "-//mybatis.org//DTD Mapper 3.0//EN"
        "https://mybatis.org/dtd/mybatis-3-mapper.dtd">

<!--
    시세 수집(데이터 파이프라인) SQL
    namespace: 이 SQL을 쓸 Dao의 전체 경로
-->
<mapper namespace="com.sklabs1037.sklabs1037.stock.dao.StockCollectDao">

    <!--
        지역 조건 (121 미국 주식): region = 'US' → 나스닥·뉴욕·아멕스 / 'KR' → 그 밖(코스피·코스닥 등) / 없으면 전체
        - 예전 종목은 MARKET이 비어 있을 수 있어서 COALESCE로 국내로 봄
    -->
    <sql id="regionWhere">
        <if test="region == 'US'">
        AND MARKET IN ('NYSE','NASDAQ','AMEX','US_ETC')
        </if>
        <if test="region == 'KR'">
        AND COALESCE(MARKET, 'KOSPI') NOT IN ('NYSE','NASDAQ','AMEX','US_ETC')
        </if>
    </sql>

    <!-- 수집 대상 종목 -->
    <select id="selectTargetStocks"
            resultType="com.sklabs1037.sklabs1037.stock.vo.StockCollectVO">
        SELECT  ID AS STOCK_ID
        ,SYMBOL
        ,NAME
        ,MARKET
        FROM T_STOCK
        WHERE 1=1
        AND USE_YN = 'Y'
        AND DEL_DAY IS NULL
        <include refid="regionWhere"/>
        ORDER BY ID
    </select>

    <!-- 아직 종가가 없는 종목 (새로 등록된 종목) -->
    <select id="selectStocksWithoutPrice"
            resultType="com.sklabs1037.sklabs1037.stock.vo.StockCollectVO">
        SELECT  ID AS STOCK_ID
        ,SYMBOL
        ,NAME
        ,MARKET
        FROM T_STOCK
        WHERE 1=1
        AND USE_YN = 'Y'
        AND DEL_DAY IS NULL
        AND LAST_CLOSE IS NULL
        ORDER BY ID
    </select>

    <!--
        최신 시세가 기준 거래일보다 오래된 종목 (정기 수집을 놓친 종목)
        - 주요 종목 → 시가총액 큰 순
    -->
    <select id="selectStaleStocks"
            resultType="com.sklabs1037.sklabs1037.stock.vo.StockCollectVO">
        SELECT  ID AS STOCK_ID
        ,SYMBOL
        ,NAME
        ,MARKET
        FROM T_STOCK
        WHERE 1=1
        AND USE_YN = 'Y'
        AND DEL_DAY IS NULL
        AND (LAST_TRADE_DATE IS NULL
             OR LAST_TRADE_DATE &lt; CASE WHEN MARKET IN ('NYSE','NASDAQ','AMEX','US_ETC') THEN #{expectedUs}::DATE ELSE #{expected}::DATE END)
        ORDER BY (MARKET IN ('NYSE','NASDAQ','AMEX','US_ETC')) ASC NULLS FIRST   -- 국내 먼저
                ,(FEATURED_YN = 'Y') DESC
                ,LAST_CLOSE * SHARES_OUTSTANDING DESC NULLS LAST
                ,ID
    </select>

    <!-- 시세 전체 건수 -->
    <select id="countPrices"
            resultType="int">
        SELECT  COUNT(*)
        FROM T_STOCK_PRICE
        WHERE 1=1
    </select>

    <!-- 시세 이력이 minRows개보다 적은 종목 (새로 추가한 종목 등) -->
    <select id="selectStocksNeedingHistory"
            parameterType="int"
            resultType="com.sklabs1037.sklabs1037.stock.vo.StockCollectVO">
        SELECT  S.ID AS STOCK_ID
        ,S.SYMBOL
        ,S.NAME
        ,S.MARKET
        FROM T_STOCK S
        LEFT JOIN T_STOCK_PRICE P ON P.STOCK_ID = S.ID
        WHERE 1=1
        AND S.USE_YN = 'Y'
        AND S.DEL_DAY IS NULL
        AND S.HISTORY_DAY IS NULL   -- 한 번 받은 종목은 짧아도(최근 상장) 다시 안 받음
        GROUP BY S.ID
        ,S.SYMBOL
        ,S.NAME
        ,S.FEATURED_YN
        ,S.MARKET
        ,S.SHARES_OUTSTANDING
        HAVING COUNT(P.ID) &lt; #{minRows}
        -- 국내 → 주요 종목 → 코스피 → 상장 주식 수 많은 순 (큰 종목부터 목록에 빨리 나오게)
        ORDER BY (S.MARKET IN ('NYSE','NASDAQ','AMEX','US_ETC')) ASC NULLS FIRST
                ,(S.FEATURED_YN = 'Y') DESC
                ,(S.MARKET = 'KOSPI') DESC
                ,S.SHARES_OUTSTANDING DESC NULLS LAST
                ,S.ID
    </select>

    <!-- 일봉 저장 (같은 종목·같은 날짜가 있으면 덮어씀) -->
    <insert id="upsertStockPrice"
            parameterType="com.sklabs1037.sklabs1037.stock.vo.StockCollectVO">
        INSERT INTO T_STOCK_PRICE
        ( STOCK_ID
        ,TRADE_DATE
        ,OPEN_PRICE
        ,HIGH_PRICE
        ,LOW_PRICE
        ,CLOSE_PRICE
        ,VOLUME
        ) VALUES (
        #{stockId}
        ,#{tradeDate}
        ,#{openPrice}
        ,#{highPrice}
        ,#{lowPrice}
        ,#{closePrice}
        ,#{volume}
        )
        ON CONFLICT (STOCK_ID, TRADE_DATE) DO UPDATE
        SET  OPEN_PRICE  = EXCLUDED.OPEN_PRICE
        ,HIGH_PRICE  = EXCLUDED.HIGH_PRICE
        ,LOW_PRICE   = EXCLUDED.LOW_PRICE
        ,CLOSE_PRICE = EXCLUDED.CLOSE_PRICE
        ,VOLUME      = EXCLUDED.VOLUME
        ,UPT_DAY     = NOW()
    </insert>

    <!--
        일봉 여러 개 한 번에 저장 (종목 하나의 일봉 전체를 SQL 1번으로)
        - DB가 멀리 있어도(로컬 → RDS) 종목당 왕복 1번이라 빠름
    -->
    <insert id="upsertStockPriceBatch"
            parameterType="java.util.List">
        INSERT INTO T_STOCK_PRICE
        ( STOCK_ID
        ,TRADE_DATE
        ,OPEN_PRICE
        ,HIGH_PRICE
        ,LOW_PRICE
        ,CLOSE_PRICE
        ,VOLUME
        ) VALUES
        <foreach collection="list" item="p" separator=",">
        ( #{p.stockId}
        ,#{p.tradeDate}
        ,#{p.openPrice}
        ,#{p.highPrice}
        ,#{p.lowPrice}
        ,#{p.closePrice}
        ,#{p.volume}
        )
        </foreach>
        ON CONFLICT (STOCK_ID, TRADE_DATE) DO UPDATE
        SET  OPEN_PRICE  = EXCLUDED.OPEN_PRICE
        ,HIGH_PRICE  = EXCLUDED.HIGH_PRICE
        ,LOW_PRICE   = EXCLUDED.LOW_PRICE
        ,CLOSE_PRICE = EXCLUDED.CLOSE_PRICE
        ,VOLUME      = EXCLUDED.VOLUME
        ,UPT_DAY     = NOW()
    </insert>

    <!--
        종목 목록 여러 개 한 번에 저장 (500개씩)
        - 종목코드(SYMBOL)가 같으면 이름·시장·종류만 갱신 (주요 종목 표시 FEATURED_YN은 그대로)
    -->
    <insert id="upsertStockMasterBatch"
            parameterType="java.util.List">
        INSERT INTO T_STOCK (
               SYMBOL
              ,NAME
              ,MARKET
              ,SECURITY_TYPE
              ,USE_YN
        ) VALUES
        <foreach collection="list" item="s" separator=",">
        (      #{s.symbol}
              ,#{s.name}
              ,#{s.market}
              ,#{s.securityType}
              ,'Y'
        )
        </foreach>
        ON CONFLICT (SYMBOL) DO UPDATE
           SET NAME          = EXCLUDED.NAME
              ,MARKET        = EXCLUDED.MARKET
              ,SECURITY_TYPE = EXCLUDED.SECURITY_TYPE
              ,UPT_DAY       = NOW()
    </insert>

    <!-- 상장 주식 수 여러 개 한 번에 저장 (200개씩) -->
    <update id="updateSharesBatch"
            parameterType="java.util.List">
        UPDATE T_STOCK S
           SET SHARES_OUTSTANDING = V.SHARES
          FROM (VALUES
        <foreach collection="list" item="s" separator=",">
                (#{s.stockId}::BIGINT, #{s.sharesOutstanding}::BIGINT)
        </foreach>
          ) AS V(ID, SHARES)
         WHERE 1=1
           AND S.ID = V.ID
    </update>

    <!--
        시세 이력이 아직 없는 종목에 토스 현재가를 임시로 채움 (200개씩)
        - 이력을 다 받기 전에도 목록에 바로 나오게 (전일 대비는 이력을 받은 뒤부터)
        - 이미 종가가 있는 종목은 건드리지 않음
    -->
    <update id="fillMissingLastPrice"
            parameterType="java.util.List">
        UPDATE T_STOCK S
           SET LAST_CLOSE      = V.PRICE
              ,LAST_TRADE_DATE = V.TRADE_DATE
          FROM (VALUES
        <foreach collection="list" item="s" separator=",">
                (#{s.stockId}::BIGINT, #{s.closePrice}::NUMERIC, #{s.tradeDate}::DATE)
        </foreach>
          ) AS V(ID, PRICE, TRADE_DATE)
         WHERE 1=1
           AND S.ID = V.ID
           AND S.LAST_CLOSE IS NULL
    </update>

    <!--
        종목 목록 저장 (토스 /api/v1/stocks/all)
        - 종목코드(SYMBOL)가 같으면 이름·시장·종류만 갱신 (주요 종목 표시 FEATURED_YN은 그대로)
        - 새 종목은 주요 종목 아님(N)으로 추가
    -->
    <insert id="upsertStockMaster"
            parameterType="com.sklabs1037.sklabs1037.stock.vo.StockCollectVO">
        INSERT INTO T_STOCK (
               SYMBOL
              ,NAME
              ,MARKET
              ,SECURITY_TYPE
              ,USE_YN
        ) VALUES (
               #{symbol}
              ,#{name}
              ,#{market}
              ,#{securityType}
              ,'Y'
        )
        ON CONFLICT (SYMBOL) DO UPDATE
           SET NAME          = EXCLUDED.NAME
              ,MARKET        = EXCLUDED.MARKET
              ,SECURITY_TYPE = EXCLUDED.SECURITY_TYPE
              ,UPT_DAY       = NOW()
    </insert>

    <!-- 토스에 없는 종목 (404 stock-not-found) → 수집 대상에서 빼기 -->
    <update id="deactivateStock"
            parameterType="long">
        UPDATE T_STOCK
           SET USE_YN  = 'N'
              ,UPT_DAY = NOW()
         WHERE 1=1
           AND ID = #{stockId}
    </update>

    <!-- 토스 종목 목록에 없는 종목 전부 빼기 (상장폐지 등) -->
    <update id="deactivateMissing">
        UPDATE T_STOCK
           SET USE_YN  = 'N'
              ,UPT_DAY = NOW()
         WHERE 1=1
           AND USE_YN = 'Y'
           AND DEL_DAY IS NULL
           <include refid="regionWhere"/>
           AND SYMBOL NOT IN
        <foreach collection="symbols" item="s" open="(" separator="," close=")">#{s}</foreach>
    </update>

    <!-- 시세 가격 칸 종류 (미국 가격 $189.25를 넣을 수 있는지: 정수 칸이면 소수점이 잘림) -->
    <select id="selectPriceColumnType" resultType="java.util.LinkedHashMap">
        SELECT  DATA_TYPE        AS "dataType"
               ,NUMERIC_SCALE    AS "scale"
          FROM INFORMATION_SCHEMA.COLUMNS
         WHERE 1=1
           AND TABLE_NAME  = 't_stock_price'
           AND COLUMN_NAME = 'close_price'
         LIMIT 1
    </select>

    <!-- 과거 시세를 받은 날 표시 -->
    <update id="markHistoryDone"
            parameterType="long">
        UPDATE T_STOCK
           SET HISTORY_DAY = CURRENT_DATE
         WHERE 1=1
           AND ID = #{stockId}
    </update>

    <!-- 최신 종가 · 전일 종가 · 거래량을 T_STOCK에 복사 (종목 하나 수집할 때마다) -->
    <update id="updateLatestPrice">
        UPDATE T_STOCK S
           SET LAST_TRADE_DATE = L.TRADE_DATE
              ,LAST_CLOSE      = L.CLOSE_PRICE
              ,PREV_CLOSE      = L.PREV_CLOSE
              ,LAST_VOLUME     = L.VOLUME
          FROM (
                SELECT  MAX(CASE WHEN X.RN = 1 THEN X.TRADE_DATE  END) AS TRADE_DATE
                       ,MAX(CASE WHEN X.RN = 1 THEN X.CLOSE_PRICE END) AS CLOSE_PRICE
                       ,MAX(CASE WHEN X.RN = 2 THEN X.CLOSE_PRICE END) AS PREV_CLOSE
                       ,MAX(CASE WHEN X.RN = 1 THEN X.VOLUME      END) AS VOLUME
                  FROM (
                        SELECT  P.TRADE_DATE
                               ,P.CLOSE_PRICE
                               ,P.VOLUME
                               ,ROW_NUMBER() OVER (ORDER BY P.TRADE_DATE DESC) AS RN
                          FROM T_STOCK_PRICE P
                         WHERE 1=1
                           AND P.STOCK_ID = #{stockId}
                         ORDER BY P.TRADE_DATE DESC
                         LIMIT 2
                  ) X
          ) L
         WHERE 1=1
           AND S.ID = #{stockId}
           AND L.TRADE_DATE IS NOT NULL
    </update>

    <!-- 상장 주식 수 저장 (시가총액 = 상장 주식 수 × 종가) -->
    <update id="updateSharesOutstanding"
            parameterType="com.sklabs1037.sklabs1037.stock.vo.StockCollectVO">
        UPDATE T_STOCK
           SET SHARES_OUTSTANDING = #{sharesOutstanding}
         WHERE 1=1
           AND ID = #{stockId}
    </update>

</mapper>
```

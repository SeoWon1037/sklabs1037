key: src-mapper-aichatmapper
title: AIChatMapper.xml
topics: spring, ai, mapper
links: code-ai
---
파일: backend/src/main/resources/mapper/AIChatMapper.xml

```xml
<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE mapper PUBLIC "-//mybatis.org//DTD Mapper 3.0//EN"
        "https://mybatis.org/dtd/mybatis-3-mapper.dtd">

<!--
    AI 챗봇 SQL
    - 도구(tool)가 사용하는 조회 SQL
    - 대화 기록 / 피드백 저장 SQL
-->
<mapper namespace="com.sklabs1037.sklabs1037.ai.dao.AiChatDao">

    <!--
        [도구] find_stock: 종목명/코드로 종목 찾기 (검색어 없으면 주요 종목)
        - 전 종목(약 3,000개)이라 최대 20개, 이름이 똑같은 종목 → 주요 종목 → 시가총액 큰 순
    -->
    <select id="selectStocks"
            parameterType="com.sklabs1037.sklabs1037.ai.vo.AiStockVO"
            resultType="com.sklabs1037.sklabs1037.ai.vo.AiStockVO">
        SELECT  ID AS STOCK_ID
        ,SYMBOL
        ,NAME
        ,MARKET
        FROM T_STOCK
        WHERE 1=1
        AND DEL_DAY IS NULL
        AND USE_YN = 'Y'
        <if test="query != null and query != ''">
            AND ( NAME ILIKE '%' || #{query} || '%'
            OR SYMBOL = #{query} )
        </if>
        <if test="query == null or query == ''">
            AND FEATURED_YN = 'Y'
        </if>
        ORDER BY (UPPER(NAME) = UPPER(COALESCE(#{query}, ''))) DESC
        ,(FEATURED_YN = 'Y') DESC
        ,LAST_CLOSE * SHARES_OUTSTANDING DESC NULLS LAST
        ,ID
        LIMIT 20
    </select>

    <!-- [도구] get_price_history: 최근 N일 일봉 (최신 날짜부터) -->
    <select id="selectPriceHistory"
            parameterType="com.sklabs1037.sklabs1037.ai.vo.AiStockVO"
            resultType="com.sklabs1037.sklabs1037.ai.vo.AiStockVO">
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
        ORDER BY P.TRADE_DATE DESC
        LIMIT #{days}
    </select>

    <!-- [도구] search_stock_docs: 키워드로 종목 설명 문서 검색 (RAG) -->
    <select id="searchDocs"
            parameterType="com.sklabs1037.sklabs1037.ai.vo.AiStockVO"
            resultType="com.sklabs1037.sklabs1037.ai.vo.AiStockVO">
        SELECT  S.SYMBOL
        ,S.NAME
        ,D.TITLE
        ,D.CONTENT
        FROM T_STOCK_DOC D
        JOIN T_STOCK S ON S.ID = D.STOCK_ID
        WHERE 1=1
        AND D.DEL_DAY IS NULL
        AND (
        <foreach collection="keywords" item="kw" separator=" OR ">
            D.TITLE   ILIKE '%' || #{kw} || '%'
            OR D.CONTENT ILIKE '%' || #{kw} || '%'
            OR S.NAME    ILIKE '%' || #{kw} || '%'
        </foreach>
        )
        ORDER BY D.ID
        LIMIT 5
    </select>

    <!-- 대화 기록 저장 (생성된 ID를 chatId에 담아줌 → 화면에서 피드백 보낼 때 사용) -->
    <insert id="insertChatLog"
            parameterType="com.sklabs1037.sklabs1037.ai.vo.AiChatVO"
            useGeneratedKeys="true" keyProperty="chatId" keyColumn="id">
        INSERT INTO T_AI_CHAT_LOG
        ( USER_ID
        ,QUESTION
        ,ANSWER
        ,TOOLS_USED
        ,PROMPT_VERSION
        ) VALUES (
        #{userId}
        ,#{message}
        ,#{answer}
        ,#{toolsText}
        ,COALESCE(#{promptVersion}, 0)
        )
    </insert>

    <!-- 피드백 저장 (본인이 받은 답변에만 평가 가능) -->
    <update id="updateRating"
            parameterType="com.sklabs1037.sklabs1037.ai.vo.AiChatVO">
        UPDATE T_AI_CHAT_LOG
        SET  RATING       = #{rating}
        ,FEEDBACK_DAY = NOW()
        WHERE 1=1
        AND ID      = #{chatId}
        AND USER_ID = #{userId}
    </update>


    <!--
        [도구] get_return_ranking: N거래일 수익률 순위 (계산은 SQL이 정확하게)
        - 전 종목이 너무 많아서 주식(ETF 제외) 중 상위 15 + 하위 15만
        - 최근 날짜만 읽게 기간을 잘라서 빠르게
    -->
    <select id="selectReturnRanking"
            parameterType="com.sklabs1037.sklabs1037.ai.vo.AiStockVO"
            resultType="com.sklabs1037.sklabs1037.ai.vo.AiStockVO">
        WITH RANKED AS (
        SELECT  P.STOCK_ID
        ,P.TRADE_DATE
        ,P.CLOSE_PRICE
        ,ROW_NUMBER() OVER (PARTITION BY P.STOCK_ID ORDER BY P.TRADE_DATE DESC) AS RN
        FROM T_STOCK_PRICE P
        WHERE 1=1
        AND P.TRADE_DATE <![CDATA[>=]]> CURRENT_DATE - (#{days} * 2 + 14)
        ),
        RESULT AS (
        SELECT  S.SYMBOL
        ,S.NAME
        ,B.TRADE_DATE  AS START_DATE
        ,B.CLOSE_PRICE AS START_PRICE
        ,E.TRADE_DATE  AS END_DATE
        ,E.CLOSE_PRICE AS END_PRICE
        ,ROUND((E.CLOSE_PRICE - B.CLOSE_PRICE) / B.CLOSE_PRICE * 100, 2) AS RETURN_RATE
        FROM RANKED E
        JOIN RANKED B  ON B.STOCK_ID = E.STOCK_ID
        AND B.RN       = #{days} + 1
        JOIN T_STOCK S ON S.ID       = E.STOCK_ID
        WHERE 1=1
        AND E.RN = 1
        AND S.DEL_DAY IS NULL
        AND S.SECURITY_TYPE = 'STOCK'
        )
        SELECT  *
        FROM (
        (SELECT * FROM RESULT ORDER BY RETURN_RATE DESC LIMIT 15)
        UNION
        (SELECT * FROM RESULT ORDER BY RETURN_RATE ASC LIMIT 15)
        ) X
        ORDER BY RETURN_RATE DESC
    </select>


    <!--
        [도구] screen_stocks: 조건 검색 (스크리너)
        - AI는 조건 값만 고르고 SQL은 여기 고정 → 정렬도 정해진 값만 (choose)
        - 최근 (기간 + 1)거래일만 읽음 (연속 상승·하락은 최대 20일까지 봄)
        - 기준일: 종목 대부분이 가진 최신 거래일 (장중에 미리 받은 몇 종목의 오늘 일봉 때문에 기준이 흔들리지 않게)
    -->
    <select id="selectScreen"
            parameterType="com.sklabs1037.sklabs1037.ai.vo.AiScreenVO"
            resultType="com.sklabs1037.sklabs1037.ai.vo.AiScreenVO">
        WITH RANKED AS (
            SELECT  P.STOCK_ID
                   ,P.TRADE_DATE
                   ,P.CLOSE_PRICE
                   ,P.VOLUME
                   ,ROW_NUMBER() OVER (PARTITION BY P.STOCK_ID ORDER BY P.TRADE_DATE DESC) AS RN
                   ,P.CLOSE_PRICE - LEAD(P.CLOSE_PRICE) OVER (PARTITION BY P.STOCK_ID ORDER BY P.TRADE_DATE DESC) AS DIFF
              FROM T_STOCK_PRICE P
             WHERE 1=1
               AND P.TRADE_DATE <![CDATA[>=]]> CURRENT_DATE - (GREATEST(#{days}, 21) * 2 + 14)
        ),
        AGG AS (
            SELECT  R.STOCK_ID
                   ,MAX(CASE WHEN R.RN = 1 THEN R.TRADE_DATE END)                     AS END_DATE
                   ,MAX(CASE WHEN R.RN = 1 THEN R.CLOSE_PRICE END)                    AS END_PRICE
                   ,MAX(CASE WHEN R.RN = 2 THEN R.CLOSE_PRICE END)                    AS PREV_PRICE
                   ,MAX(CASE WHEN R.RN = #{days} + 1 THEN R.TRADE_DATE END)           AS START_DATE
                   ,MAX(CASE WHEN R.RN = #{days} + 1 THEN R.CLOSE_PRICE END)          AS START_PRICE
                   ,MAX(CASE WHEN R.RN = 1 THEN R.VOLUME END)                         AS LAST_VOLUME
                   ,AVG(CASE WHEN R.RN BETWEEN 2 AND #{days} + 1 THEN R.VOLUME END)   AS AVG_VOLUME
                   ,MAX(CASE WHEN R.RN <![CDATA[<=]]> #{days} + 1 THEN R.CLOSE_PRICE END) AS PERIOD_HIGH
                   ,COALESCE(MIN(CASE WHEN R.DIFF IS NULL OR R.DIFF <![CDATA[<=]]> 0 THEN R.RN END), MAX(R.RN) + 1) - 1 AS UP_STREAK
                   ,COALESCE(MIN(CASE WHEN R.DIFF IS NULL OR R.DIFF <![CDATA[>=]]> 0 THEN R.RN END), MAX(R.RN) + 1) - 1 AS DOWN_STREAK
              FROM RANKED R
             WHERE 1=1
               AND R.RN <![CDATA[<=]]> GREATEST(#{days} + 1, 21)
             GROUP BY R.STOCK_ID
        ),
        BASE AS (
            SELECT  MODE() WITHIN GROUP (ORDER BY A.END_DATE) AS BASE_DATE
              FROM AGG A
        ),
        RESULT AS (
            SELECT  S.SYMBOL
                   ,S.NAME
                   ,S.MARKET                                                              AS STOCK_MARKET
                   ,S.SECURITY_TYPE
                   ,A.START_DATE
                   ,A.END_DATE
                   ,A.END_PRICE                                                           AS CLOSE_PRICE
                   ,ROUND((A.END_PRICE - A.START_PRICE) / NULLIF(A.START_PRICE, 0) * 100, 2) AS RETURN_RATE
                   ,ROUND((A.END_PRICE - A.PREV_PRICE) / NULLIF(A.PREV_PRICE, 0) * 100, 2)   AS CHANGE_RATE
                   ,ROUND(A.END_PRICE * S.SHARES_OUTSTANDING / 100000000)                AS MARKET_CAP_EOK
                   ,A.UP_STREAK
                   ,A.DOWN_STREAK
                   ,ROUND(A.LAST_VOLUME / NULLIF(A.AVG_VOLUME, 0), 2)                    AS VOLUME_RATIO
                   ,ROUND((A.END_PRICE - A.PERIOD_HIGH) / NULLIF(A.PERIOD_HIGH, 0) * 100, 2) AS FROM_HIGH
              FROM AGG A
              JOIN T_STOCK S ON S.ID = A.STOCK_ID
             CROSS JOIN BASE B
             WHERE 1=1
               AND S.USE_YN  = 'Y'
               AND S.DEL_DAY IS NULL
               AND A.END_DATE <![CDATA[>=]]> B.BASE_DATE
               AND A.START_PRICE IS NOT NULL
            <choose>
                <when test="market == 'KOSPI' or market == 'KOSDAQ'">
               AND S.SECURITY_TYPE = 'STOCK'
               AND S.MARKET        = #{market}
                </when>
                <when test="market == 'ETF'">
               AND S.SECURITY_TYPE = 'ETF'
                </when>
                <when test="market == 'ALL'">
                </when>
                <otherwise>
               AND S.SECURITY_TYPE = 'STOCK'
                </otherwise>
            </choose>
        )
        SELECT  X.*
               ,COUNT(*) OVER () AS MATCH_COUNT
          FROM RESULT X
         WHERE 1=1
        <if test="minReturn != null">      AND X.RETURN_RATE    <![CDATA[>=]]> #{minReturn}</if>
        <if test="maxReturn != null">      AND X.RETURN_RATE    <![CDATA[<=]]> #{maxReturn}</if>
        <if test="minChange != null">      AND X.CHANGE_RATE    <![CDATA[>=]]> #{minChange}</if>
        <if test="maxChange != null">      AND X.CHANGE_RATE    <![CDATA[<=]]> #{maxChange}</if>
        <if test="minCapEok != null">      AND X.MARKET_CAP_EOK <![CDATA[>=]]> #{minCapEok}</if>
        <if test="maxCapEok != null">      AND X.MARKET_CAP_EOK <![CDATA[<=]]> #{maxCapEok}</if>
        <if test="minPrice != null">       AND X.CLOSE_PRICE    <![CDATA[>=]]> #{minPrice}</if>
        <if test="maxPrice != null">       AND X.CLOSE_PRICE    <![CDATA[<=]]> #{maxPrice}</if>
        <if test="minUpStreak != null">    AND X.UP_STREAK      <![CDATA[>=]]> #{minUpStreak}</if>
        <if test="minDownStreak != null">  AND X.DOWN_STREAK    <![CDATA[>=]]> #{minDownStreak}</if>
        <if test="minVolumeRatio != null"> AND X.VOLUME_RATIO   <![CDATA[>=]]> #{minVolumeRatio}</if>
        <if test="maxFromHigh != null">    AND X.FROM_HIGH      <![CDATA[>=]]> 0 - #{maxFromHigh}</if>
         ORDER BY
        <choose>
            <when test="sort == 'return_asc'">       X.RETURN_RATE ASC</when>
            <when test="sort == 'change_desc'">      X.CHANGE_RATE DESC</when>
            <when test="sort == 'change_asc'">       X.CHANGE_RATE ASC</when>
            <when test="sort == 'market_cap_desc'">  X.MARKET_CAP_EOK DESC NULLS LAST</when>
            <when test="sort == 'volume_ratio_desc'"> X.VOLUME_RATIO DESC NULLS LAST</when>
            <when test="sort == 'up_streak_desc'">   X.UP_STREAK DESC, X.RETURN_RATE DESC</when>
            <when test="sort == 'down_streak_desc'"> X.DOWN_STREAK DESC, X.RETURN_RATE ASC</when>
            <otherwise>                              X.RETURN_RATE DESC</otherwise>
        </choose>
                 ,X.SYMBOL
         LIMIT #{limit}
    </select>


    <!-- [도구] search_news: 최근 N일 뉴스를 키워드로 검색 (RAG, 같은 제목은 1건만) -->
    <select id="searchNews"
            parameterType="com.sklabs1037.sklabs1037.ai.vo.AiStockVO"
            resultType="com.sklabs1037.sklabs1037.ai.vo.AiStockVO">
        SELECT  X.TITLE
        ,X.PRESS
        ,X.LINK
        ,X.PUB_DATE
        ,X.NAME
        FROM (
        SELECT  DISTINCT ON (N.TITLE)
        N.TITLE
        ,N.PRESS
        ,N.LINK
        ,N.PUB_DATE
        ,S.NAME
        FROM T_NEWS N
        LEFT JOIN T_STOCK S ON S.ID = N.STOCK_ID
        WHERE 1=1
        AND N.PUB_DATE &gt;= NOW() - (#{days} || ' days')::INTERVAL
        AND (
        <foreach collection="keywords" item="kw" separator=" OR ">
            N.TITLE ILIKE '%' || #{kw} || '%'
            OR S.NAME  ILIKE '%' || #{kw} || '%'
        </foreach>
        )
        ORDER BY N.TITLE
        ,N.PUB_DATE DESC
        ) X
        ORDER BY X.PUB_DATE DESC
        LIMIT 10
    </select>

</mapper>
```

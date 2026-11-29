key: src-mapper-mocktrademapper-2
title: MockTradeMapper.xml (2/2)
topics: spring, mock, mapper
links: code-mock
---
파일: backend/src/main/resources/mapper/MockTradeMapper.xml · 2/2

```xml
           SET TOTAL_ASSET = EXCLUDED.TOTAL_ASSET
              ,RETURN_RATE = EXCLUDED.RETURN_RATE
              ,INS_DAY     = NOW()
    </insert>

    <!-- 내 기록 (오래된 날짜부터, 최근 1년) -->
    <select id="selectSnapshots"
            resultType="com.sklabs1037.sklabs1037.mock.vo.MockTradeVO">
        SELECT  N.SNAP_DATE
               ,N.TOTAL_ASSET
               ,N.RETURN_RATE
          FROM T_MOCK_SNAPSHOT N
         WHERE 1=1
           AND N.USER_ID   = #{userId}
           AND N.SNAP_DATE <![CDATA[>=]]> CURRENT_DATE - 365
         ORDER BY N.SNAP_DATE
    </select>

    <!-- 🏆 주간 시즌 -->
    <insert id="insertSeasonWinner" parameterType="java.util.Map">
        INSERT INTO T_MOCK_SEASON (WEEK_START, RANK_NO, USER_ID, NICKNAME, RETURN_RATE, TOTAL_ASSET)
        VALUES (#{weekStart}, #{rank}, #{userId}, #{nickname}, #{returnRate}, #{totalAsset})
        ON CONFLICT (WEEK_START, USER_ID) DO NOTHING
    </insert>

    <select id="selectSeasons" resultType="java.util.LinkedHashMap">
        SELECT  TO_CHAR(S.WEEK_START, 'YYYY-MM-DD')   AS "weekStart"
               ,S.RANK_NO                             AS "rank"
               ,S.NICKNAME                            AS "nickname"
               ,S.RETURN_RATE                         AS "returnRate"
               ,S.TOTAL_ASSET                         AS "totalAsset"
          FROM T_MOCK_SEASON S
         WHERE 1=1
           AND S.WEEK_START &gt;= (NOW() AT TIME ZONE 'Asia/Seoul')::DATE - (#{weeks} * 7)
         ORDER BY S.WEEK_START DESC, S.RANK_NO, S.RETURN_RATE DESC
    </select>

    <!-- 📈 비교 지수 (코스피200을 따라가는 KODEX 200) 최근 1년 종가 -->
    <select id="selectBenchmarkPrices" resultType="java.util.LinkedHashMap">
        SELECT  S.ID                            AS "stockId"
               ,TO_CHAR(P.TRADE_DATE, 'YYYY-MM-DD') AS "date"
               ,P.CLOSE_PRICE                   AS "close"
          FROM T_STOCK S
          JOIN T_STOCK_PRICE P ON P.STOCK_ID = S.ID
         WHERE 1=1
           AND S.SYMBOL = #{symbol}
           AND P.TRADE_DATE <![CDATA[>=]]> CURRENT_DATE - 366
           AND P.CLOSE_PRICE IS NOT NULL
         ORDER BY P.TRADE_DATE
    </select>

    <!-- 내 기록 전체 삭제 (초기화) -->
    <delete id="deleteSnapshots">
        DELETE FROM T_MOCK_SNAPSHOT
         WHERE 1=1
           AND USER_ID = #{userId}
    </delete>

</mapper>
```

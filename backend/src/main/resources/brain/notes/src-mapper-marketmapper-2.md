key: src-mapper-marketmapper-2
title: MarketMapper.xml (2/2)
topics: spring, market, mapper
links: code-market
---
파일: backend/src/main/resources/mapper/MarketMapper.xml · 2/2

```xml
    <select id="selectPriceGuide" resultType="java.util.LinkedHashMap">
        SELECT  COUNT(*)::INT                                                       AS "count"
               ,(PERCENTILE_CONT(0.25) WITHIN GROUP (ORDER BY I.PRICE))::BIGINT     AS "low"
               ,(PERCENTILE_CONT(0.5)  WITHIN GROUP (ORDER BY I.PRICE))::BIGINT     AS "median"
               ,(PERCENTILE_CONT(0.75) WITHIN GROUP (ORDER BY I.PRICE))::BIGINT     AS "high"
          FROM T_MARKET_ITEM I
         WHERE 1=1
           AND I.DEL_DAY IS NULL
           AND I.STATUS &lt;&gt; 'HIDDEN'
           AND I.PRICE &gt; 0
           AND I.CATEGORY = #{category}
           AND I.TITLE ILIKE '%' || #{word} || '%'
           AND I.INS_DAY &gt; NOW() - INTERVAL '90 days'
        <if test="exceptId != null">
           AND I.ID &lt;&gt; #{exceptId}
        </if>
    </select>

    <!-- ===== 💰 가격 제안 ===== -->
    <update id="cancelPendingOffer">
        UPDATE T_MARKET_OFFER
           SET  STATUS  = 'CANCELED'
               ,UPD_DAY = NOW()
         WHERE 1=1
           AND ITEM_ID = #{itemId}
           AND BUYER_ID = #{buyerId}
           AND STATUS = 'PENDING'
    </update>

    <insert id="insertOffer">
        INSERT INTO T_MARKET_OFFER (ITEM_ID, BUYER_ID, PRICE) VALUES (#{itemId}, #{buyerId}, #{price})
    </insert>

    <select id="countOffers" resultType="int">
        SELECT COUNT(*) FROM T_MARKET_OFFER WHERE ITEM_ID = #{itemId} AND BUYER_ID = #{buyerId}
    </select>

    <select id="selectPendingOffers" resultType="java.util.LinkedHashMap">
        SELECT  O.ID                                            AS "id"
               ,O.BUYER_ID                                      AS "buyerId"
               ,U.NICKNAME                                      AS "buyerName"
               ,O.PRICE                                         AS "price"
               ,(EXTRACT(EPOCH FROM O.INS_DAY) * 1000)::BIGINT  AS "at"
          FROM T_MARKET_OFFER O
          JOIN T_USER U ON U.ID = O.BUYER_ID
         WHERE 1=1
           AND O.ITEM_ID = #{itemId}
           AND O.STATUS = 'PENDING'
           AND U.DEL_DAY IS NULL
         ORDER BY O.PRICE DESC, O.ID
         LIMIT 30
    </select>

    <!-- 내가 이 상품에 보낸 가장 최근 제안 -->
    <select id="selectMyOffer" resultType="java.util.LinkedHashMap">
        SELECT  O.ID        AS "id"
               ,O.PRICE     AS "price"
               ,O.STATUS    AS "status"
          FROM T_MARKET_OFFER O
         WHERE 1=1
           AND O.ITEM_ID = #{itemId}
           AND O.BUYER_ID = #{buyerId}
         ORDER BY O.ID DESC
         LIMIT 1
    </select>

    <select id="selectOffer" resultType="java.util.LinkedHashMap">
        SELECT  O.ID            AS "id"
               ,O.ITEM_ID       AS "itemId"
               ,O.BUYER_ID      AS "buyerId"
               ,O.PRICE         AS "price"
               ,O.STATUS        AS "status"
               ,I.SELLER_ID     AS "sellerId"
               ,I.TITLE         AS "title"
          FROM T_MARKET_OFFER O
          JOIN T_MARKET_ITEM I ON I.ID = O.ITEM_ID
         WHERE 1=1
           AND O.ID = #{offerId}
           AND I.DEL_DAY IS NULL
    </select>

    <update id="updateOfferStatus">
        UPDATE T_MARKET_OFFER
           SET  STATUS  = #{status}
               ,UPD_DAY = NOW()
         WHERE 1=1
           AND ID = #{offerId}
           AND STATUS = 'PENDING'
    </update>

    <!-- ===== 📈 판매자 통계: 하루 조회 수 ===== -->
    <insert id="bumpViewDay">
        INSERT INTO T_MARKET_VIEW_DAY (ITEM_ID, DAY, VIEWS)
        VALUES (#{itemId}, (NOW() AT TIME ZONE 'Asia/Seoul')::DATE, 1)
        ON CONFLICT (ITEM_ID, DAY) DO UPDATE SET VIEWS = T_MARKET_VIEW_DAY.VIEWS + 1
    </insert>

    <select id="selectViewDays" resultType="java.util.LinkedHashMap">
        SELECT  TO_CHAR(D.DAY, 'MM/DD')         AS "day"
               ,COALESCE(V.VIEWS, 0)::INT       AS "views"
          FROM GENERATE_SERIES((NOW() AT TIME ZONE 'Asia/Seoul')::DATE - 6, (NOW() AT TIME ZONE 'Asia/Seoul')::DATE, INTERVAL '1 day') AS D(DAY)
          LEFT JOIN T_MARKET_VIEW_DAY V ON V.ITEM_ID = #{itemId} AND V.DAY = D.DAY::DATE
         ORDER BY D.DAY
    </select>

    <delete id="deleteOldViewDays">
        DELETE FROM T_MARKET_VIEW_DAY WHERE DAY &lt; (NOW() AT TIME ZONE 'Asia/Seoul')::DATE - 60
    </delete>
</mapper>
```

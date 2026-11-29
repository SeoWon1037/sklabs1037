key: src-mapper-mocktrademapper-1
title: MockTradeMapper.xml (1/2)
topics: spring, mock, mapper
links: code-mock
---
파일: backend/src/main/resources/mapper/MockTradeMapper.xml · 1/2

```xml
<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE mapper PUBLIC "-//mybatis.org//DTD Mapper 3.0//EN"
        "https://mybatis.org/dtd/mybatis-3-mapper.dtd">

<!--
    모의투자 SQL
    namespace: 이 SQL을 쓸 Dao의 전체 경로
    사용 테이블: T_MOCK_ACCOUNT, T_MOCK_HOLDING, T_MOCK_TRADE, T_MOCK_ORDER, T_MOCK_SNAPSHOT (+ T_STOCK, T_STOCK_PRICE, T_USER)
-->
<mapper namespace="com.sklabs1037.sklabs1037.mock.dao.MockTradeDao">

    <!-- ============================================
         종목 + 최근 종가 (토스 현재가를 못 받을 때 대신 쓰는 가격)
         - 전 종목이 아니라 필요한 종목만 (T_STOCK에 복사해 둔 최신 종가)
         ============================================ -->
    <select id="selectStocksByIds"
            resultType="com.sklabs1037.sklabs1037.mock.vo.MockTradeVO">
        SELECT  S.ID              AS STOCK_ID
               ,S.SYMBOL
               ,S.NAME
               ,S.LAST_TRADE_DATE AS TRADE_DATE
               ,S.LAST_CLOSE      AS CLOSE_PRICE
          FROM T_STOCK S
         WHERE 1=1
           AND S.DEL_DAY IS NULL       -- USE_YN은 안 봄: 상장폐지로 수집에서 빠진 종목도 이미 산 건 마지막 종가로 평가
           AND S.ID IN
           <foreach collection="list" item="id" open="(" separator="," close=")">#{id}</foreach>
    </select>

    <!-- 종목코드로 종목 1개 (주문 칸에서 검색해 고른 종목) -->
    <select id="selectStockIdBySymbol"
            resultType="java.lang.Long">
        SELECT  S.ID
          FROM T_STOCK S
         WHERE 1=1
           AND S.SYMBOL  = #{symbol}
           AND S.USE_YN  = 'Y'
           AND S.DEL_DAY IS NULL
           AND COALESCE(S.MARKET, 'KOSPI') NOT IN ('NYSE','NASDAQ','AMEX','US_ETC')   -- 국내 종목만 (121)
    </select>

    <!-- 🇺🇸 미국 종목인지 (주문 막기) -->
    <select id="isUsStock" resultType="boolean">
        SELECT  EXISTS (
                SELECT  1
                  FROM T_STOCK S
                 WHERE 1=1
                   AND S.ID     = #{stockId}
                   AND S.MARKET IN ('NYSE','NASDAQ','AMEX','US_ETC')
        )
    </select>

    <!-- 주요 종목 (주문 칸 빠른 선택) -->
    <select id="selectFeaturedStockIds"
            resultType="java.lang.Long">
        SELECT  S.ID
          FROM T_STOCK S
         WHERE 1=1
           AND S.FEATURED_YN = 'Y'
           AND S.USE_YN      = 'Y'
           AND S.DEL_DAY     IS NULL
         ORDER BY S.ID
    </select>

    <!-- ============================================
         계좌
         ============================================ -->

    <!-- 계좌 만들기 (이미 있으면 그대로) -->
    <insert id="insertAccount"
            parameterType="com.sklabs1037.sklabs1037.mock.vo.MockTradeVO">
        INSERT INTO T_MOCK_ACCOUNT (
               USER_ID
              ,CASH
              ,INIT_CASH
        ) VALUES (
               #{userId}
              ,#{initCash}
              ,#{initCash}
        )
        ON CONFLICT (USER_ID) DO NOTHING
    </insert>

    <!-- 계좌 조회 -->
    <select id="selectAccount"
            resultType="com.sklabs1037.sklabs1037.mock.vo.MockTradeVO">
        SELECT  A.USER_ID
               ,A.CASH
               ,A.INIT_CASH
               ,A.RESET_COUNT
          FROM T_MOCK_ACCOUNT A
         WHERE 1=1
           AND A.USER_ID = #{userId}
    </select>

    <!--
        계좌 조회 + 잠금 (주문, 초기화할 때)
        - FOR UPDATE: 이 트랜잭션이 끝날 때까지 같은 계좌의 다른 주문은 여기서 기다림
          → 버튼을 빠르게 두 번 눌러도 잔고 확인과 차감이 섞이지 않음
    -->
    <select id="selectAccountForUpdate"
            resultType="com.sklabs1037.sklabs1037.mock.vo.MockTradeVO">
        SELECT  A.USER_ID
               ,A.CASH
               ,A.INIT_CASH
               ,A.RESET_COUNT
          FROM T_MOCK_ACCOUNT A
         WHERE 1=1
           AND A.USER_ID = #{userId}
           FOR UPDATE
    </select>

    <!-- 현금 변경 -->
    <update id="updateCash"
            parameterType="com.sklabs1037.sklabs1037.mock.vo.MockTradeVO">
        UPDATE T_MOCK_ACCOUNT
           SET CASH    = #{cash}
              ,UPD_DAY = NOW()
         WHERE 1=1
           AND USER_ID = #{userId}
    </update>

    <!-- 초기화: 현금 = 시작 자금 = 지금 기준 금액 -->
    <update id="resetAccount">
        UPDATE T_MOCK_ACCOUNT
           SET CASH        = #{initCash}
              ,INIT_CASH   = #{initCash}
              ,RESET_COUNT = RESET_COUNT + 1
              ,RESET_DAY   = NOW()
              ,UPD_DAY     = NOW()
         WHERE 1=1
           AND USER_ID = #{userId}
    </update>

    <!-- ============================================
         보유 종목
         ============================================ -->

    <!-- 내 보유 종목 -->
    <select id="selectHoldings"
            resultType="com.sklabs1037.sklabs1037.mock.vo.MockTradeVO">
        SELECT  H.STOCK_ID
               ,S.SYMBOL
               ,S.NAME
               ,H.QUANTITY
               ,H.AVG_PRICE
          FROM T_MOCK_HOLDING H
          JOIN T_STOCK S ON S.ID = H.STOCK_ID
         WHERE 1=1
           AND H.USER_ID = #{userId}
         ORDER BY H.INS_DAY
    </select>

    <!-- 보유 종목 1개 (주문할 때) -->
    <select id="selectHolding"
            parameterType="com.sklabs1037.sklabs1037.mock.vo.MockTradeVO"
            resultType="com.sklabs1037.sklabs1037.mock.vo.MockTradeVO">
        SELECT  H.STOCK_ID
               ,H.QUANTITY
               ,H.AVG_PRICE
          FROM T_MOCK_HOLDING H
         WHERE 1=1
           AND H.USER_ID  = #{userId}
           AND H.STOCK_ID = #{stockId}
    </select>

    <!-- 보유 종목 저장 (없으면 추가, 있으면 수량·평균 단가 교체. 계산은 서비스에서) -->
    <insert id="upsertHolding"
            parameterType="com.sklabs1037.sklabs1037.mock.vo.MockTradeVO">
        INSERT INTO T_MOCK_HOLDING (
               USER_ID
              ,STOCK_ID
              ,QUANTITY
              ,AVG_PRICE
        ) VALUES (
               #{userId}
              ,#{stockId}
              ,#{quantity}
              ,#{avgPrice}
        )
        ON CONFLICT (USER_ID, STOCK_ID) DO UPDATE
           SET QUANTITY  = EXCLUDED.QUANTITY
              ,AVG_PRICE = EXCLUDED.AVG_PRICE
              ,UPD_DAY   = NOW()
    </insert>

    <!-- 보유 종목 삭제 (전량 매도) -->
    <delete id="deleteHolding"
            parameterType="com.sklabs1037.sklabs1037.mock.vo.MockTradeVO">
        DELETE FROM T_MOCK_HOLDING
         WHERE 1=1
           AND USER_ID  = #{userId}
           AND STOCK_ID = #{stockId}
    </delete>

    <!-- 보유 종목 전체 삭제 (초기화) -->
    <delete id="deleteAllHoldings">
        DELETE FROM T_MOCK_HOLDING
         WHERE 1=1
           AND USER_ID = #{userId}
    </delete>

    <!-- ============================================
         거래 내역
         ============================================ -->

    <!-- 거래 기록 -->
    <insert id="insertTrade"
            parameterType="com.sklabs1037.sklabs1037.mock.vo.MockTradeVO"
            useGeneratedKeys="true" keyProperty="tradeId" keyColumn="id">
        INSERT INTO T_MOCK_TRADE (
               USER_ID
              ,STOCK_ID
              ,SIDE
              ,QUANTITY
              ,PRICE
              ,AMOUNT
              ,PROFIT
              ,PRICE_SOURCE
              ,ORDER_ID
        ) VALUES (
               #{userId}
              ,#{stockId}
              ,#{side}
              ,#{quantity}
              ,#{price}
              ,#{amount}
              ,#{profit}
              ,#{priceSource}
              ,#{orderId}
        )
    </insert>

    <!--
        내 거래 내역 (최신순)
        - 거래 시각은 밀리초 숫자로 (화면에서 시간대 문제 없게)
    -->
    <select id="selectTrades"
            parameterType="com.sklabs1037.sklabs1037.mock.vo.MockTradeVO"
            resultType="com.sklabs1037.sklabs1037.mock.vo.MockTradeVO">
        SELECT  T.ID                                        AS TRADE_ID
               ,T.STOCK_ID
               ,S.SYMBOL
               ,S.NAME
               ,T.SIDE
               ,T.QUANTITY
               ,T.PRICE
               ,T.AMOUNT
               ,T.PROFIT
               ,T.PRICE_SOURCE
               ,T.ORDER_ID
               ,(EXTRACT(EPOCH FROM T.INS_DAY) * 1000)::BIGINT AS INS_AT
          FROM T_MOCK_TRADE T
          JOIN T_STOCK S ON S.ID = T.STOCK_ID
         WHERE 1=1
           AND T.USER_ID = #{userId}
         ORDER BY T.ID DESC
         LIMIT  #{limit}
        OFFSET  #{offset}
    </select>

    <!-- 내 거래 수 -->
    <select id="countTrades"
            resultType="int">
        SELECT  COUNT(*)
          FROM T_MOCK_TRADE T
         WHERE 1=1
           AND T.USER_ID = #{userId}
    </select>

    <!-- 거래 내역 전체 삭제 (초기화) -->
    <delete id="deleteAllTrades">
        DELETE FROM T_MOCK_TRADE
         WHERE 1=1
           AND USER_ID = #{userId}
    </delete>

    <!-- ============================================
         지정가 주문
         ============================================ -->

    <!-- 주문 넣기 -->
    <insert id="insertOrder"
            parameterType="com.sklabs1037.sklabs1037.mock.vo.MockTradeVO"
            useGeneratedKeys="true" keyProperty="orderId" keyColumn="id">
        INSERT INTO T_MOCK_ORDER (
               USER_ID
              ,STOCK_ID
              ,SIDE
              ,QUANTITY
              ,LIMIT_PRICE
              ,RESERVED_AMOUNT
              ,ORDER_DATE
        ) VALUES (
               #{userId}
              ,#{stockId}
              ,#{side}
              ,#{quantity}
              ,#{limitPrice}
              ,#{reservedAmount}
              ,#{orderDate}
        )
    </insert>

    <!-- 주문 1개 (누구 주문인지 먼저 알아야 계좌를 잠글 수 있어서, 잠그지 않고 조회) -->
    <select id="selectOrder"
            resultType="com.sklabs1037.sklabs1037.mock.vo.MockTradeVO">
        SELECT  O.ID          AS ORDER_ID
               ,O.USER_ID
               ,O.STOCK_ID
               ,O.STATUS
          FROM T_MOCK_ORDER O
         WHERE 1=1
           AND O.ID = #{orderId}
    </select>

    <!-- 주문 1개 + 잠금 (계좌를 잠근 다음에, 상태를 다시 확인할 때) -->
    <select id="selectOrderForUpdate"
            resultType="com.sklabs1037.sklabs1037.mock.vo.MockTradeVO">
        SELECT  O.ID          AS ORDER_ID
               ,O.USER_ID
               ,O.STOCK_ID
               ,O.SIDE
               ,O.QUANTITY
               ,O.LIMIT_PRICE
               ,O.RESERVED_AMOUNT
               ,O.STATUS
               ,O.ORDER_DATE
          FROM T_MOCK_ORDER O
         WHERE 1=1
           AND O.ID = #{orderId}
           FOR UPDATE
    </select>

    <!-- 주문 상태 변경 (체결 / 취소 / 만료) -->
    <update id="updateOrderStatus"
            parameterType="com.sklabs1037.sklabs1037.mock.vo.MockTradeVO">
        UPDATE T_MOCK_ORDER
           SET STATUS   = #{status}
              ,TRADE_ID = #{tradeId}
              ,UPD_DAY  = NOW()
         WHERE 1=1
           AND ID     = #{orderId}
           AND STATUS = 'PENDING'
    </update>

    <!-- 내 미체결 주문 (최신순) -->
    <select id="selectPendingOrders"
            resultType="com.sklabs1037.sklabs1037.mock.vo.MockTradeVO">
        SELECT  O.ID                                        AS ORDER_ID
               ,O.STOCK_ID
               ,S.SYMBOL
               ,S.NAME
               ,O.SIDE
               ,O.QUANTITY
               ,O.LIMIT_PRICE
               ,O.RESERVED_AMOUNT
               ,O.ORDER_DATE
               ,(EXTRACT(EPOCH FROM O.INS_DAY) * 1000)::BIGINT AS INS_AT
          FROM T_MOCK_ORDER O
          JOIN T_STOCK S ON S.ID = O.STOCK_ID
         WHERE 1=1
           AND O.USER_ID = #{userId}
           AND O.STATUS  = 'PENDING'
         ORDER BY O.ID DESC
    </select>

    <!-- 내 미체결 주문 수 (너무 많이 걸지 못하게) -->
    <select id="countPendingOrders"
            resultType="int">
        SELECT  COUNT(*)
          FROM T_MOCK_ORDER O
         WHERE 1=1
           AND O.USER_ID = #{userId}
           AND O.STATUS  = 'PENDING'
    </select>

    <!-- 이 종목에 걸어둔 매도 수량 (그만큼은 다른 매도 주문에 못 씀) -->
    <select id="sumPendingSellQuantity"
            parameterType="com.sklabs1037.sklabs1037.mock.vo.MockTradeVO"
            resultType="int">
        SELECT  COALESCE(SUM(O.QUANTITY), 0)
          FROM T_MOCK_ORDER O
         WHERE 1=1
           AND O.USER_ID  = #{userId}
           AND O.STOCK_ID = #{stockId}
           AND O.SIDE     = 'SELL'
           AND O.STATUS   = 'PENDING'
    </select>

    <!-- 매수 주문에 묶여 있는 돈 합계 -->
    <select id="sumPendingCash"
            resultType="java.math.BigDecimal">
        SELECT  COALESCE(SUM(O.RESERVED_AMOUNT), 0)
          FROM T_MOCK_ORDER O
         WHERE 1=1
           AND O.USER_ID = #{userId}
           AND O.STATUS  = 'PENDING'
    </select>

    <!-- 오늘 체결을 기다리는 전체 주문 (스케줄러) -->
    <select id="selectMatchableOrders"
            resultType="com.sklabs1037.sklabs1037.mock.vo.MockTradeVO">
        SELECT  O.ID          AS ORDER_ID
               ,O.USER_ID
               ,O.STOCK_ID
               ,O.SIDE
               ,O.LIMIT_PRICE
          FROM T_MOCK_ORDER O
         WHERE 1=1
           AND O.STATUS     = 'PENDING'
           AND O.ORDER_DATE = #{today}
         ORDER BY O.ID
    </select>

    <!-- 만료할 주문 (유효한 거래일이 기준일 이전 또는 같은 날) -->
    <select id="selectExpiredOrders"
            parameterType="com.sklabs1037.sklabs1037.mock.vo.MockTradeVO"
            resultType="com.sklabs1037.sklabs1037.mock.vo.MockTradeVO">
        SELECT  O.ID          AS ORDER_ID
               ,O.USER_ID
          FROM T_MOCK_ORDER O
         WHERE 1=1
           AND O.STATUS     = 'PENDING'
           AND O.ORDER_DATE <![CDATA[<=]]> #{orderDate}
         ORDER BY O.ID
    </select>

    <!-- 주문 전체 삭제 (초기화, 거래 내역보다 먼저 지워야 함) -->
    <delete id="deleteAllOrders">
        DELETE FROM T_MOCK_ORDER
         WHERE 1=1
           AND USER_ID = #{userId}
    </delete>

    <!-- ============================================
         수익률 랭킹
         - 평가금액은 현재가가 필요해서 서비스에서 계산
         - 거래를 1번 이상 한 계좌만, 탈퇴한 회원 제외
         ============================================ -->

    <!--
        랭킹 대상 계좌
        - WEEK_BASE: 이번 주 수익률 기준 = 이번 주 월요일 전 마지막 기록의 총자산 (없으면 시작 자금)
    -->
    <select id="selectRankingAccounts"
            resultType="com.sklabs1037.sklabs1037.mock.vo.MockTradeVO">
        <!--
            ⚡ 2026-11-28 최적화
            - 예전: 계좌마다 거래 수 COUNT · 거래 있는지 EXISTS · 미체결 SUM · AI 여부를 하위 쿼리로 (계좌 N개 → 쿼리 4N번 꼴)
            - 지금: 거래 수 · 미체결 금액을 회원별로 한 번씩만 묶어서 JOIN (T_MOCK_TRADE · T_MOCK_ORDER를 한 번씩만 읽음)
              · 거래가 있는 계좌만 = 거래 수 묶음과 INNER JOIN
              · 미체결 금액은 IX_MOCK_ORDER_PENDING(부분 인덱스, PENDING만)으로 작은 범위만
            - 📦 AI 투자 리그를 닫아서 AI 투자자 계좌는 랭킹 · 시즌에서 뺌 (AI_CODE는 항상 NULL)
            - WEEK_BASE: 이번 주 월요일 전 마지막 기록의 총자산 → PK(USER_ID, SNAP_DATE)를 거꾸로 1줄만
        -->
        SELECT  A.USER_ID
               ,U.NICKNAME
               ,A.CASH
               ,A.INIT_CASH
               ,COALESCE((
                    SELECT  N.TOTAL_ASSET
                      FROM T_MOCK_SNAPSHOT N
                     WHERE 1=1
                       AND N.USER_ID   = A.USER_ID
                       AND N.SNAP_DATE <![CDATA[<]]> #{weekStart}
                     ORDER BY N.SNAP_DATE DESC
                     LIMIT 1
                ), A.INIT_CASH)                             AS WEEK_BASE
               ,COALESCE(P.PENDING_CASH, 0)                 AS PENDING_CASH
               ,T.TRADE_COUNT                               AS TRADE_COUNT
               ,NULL                                        AS AI_CODE
          FROM T_MOCK_ACCOUNT A
          JOIN T_USER U ON U.ID = A.USER_ID
          JOIN (
                SELECT  USER_ID
                       ,COUNT(*)::INT AS TRADE_COUNT
                  FROM T_MOCK_TRADE
                 GROUP BY USER_ID
               ) T ON T.USER_ID = A.USER_ID
          LEFT JOIN (
                SELECT  USER_ID
                       ,SUM(RESERVED_AMOUNT) AS PENDING_CASH
                  FROM T_MOCK_ORDER
                 WHERE STATUS = 'PENDING'
                 GROUP BY USER_ID
               ) P ON P.USER_ID = A.USER_ID
         WHERE 1=1
           AND U.DEL_DAY IS NULL
           AND COALESCE(U.PROVIDER, '') &lt;&gt; 'DEMO'   -- 🧪 체험 계정은 랭킹에서 뺌
           AND NOT EXISTS (SELECT 1 FROM T_AI_TRADER X WHERE X.USER_ID = A.USER_ID)
    </select>

    <!-- 랭킹 대상 계좌들의 보유 종목 (AI 투자자 제외 → 실시간 가격을 물어볼 종목 수도 줄어듦) -->
    <select id="selectRankingHoldings"
            resultType="com.sklabs1037.sklabs1037.mock.vo.MockTradeVO">
        SELECT  H.USER_ID
               ,H.STOCK_ID
               ,H.QUANTITY
          FROM T_MOCK_HOLDING H
          JOIN T_USER U ON U.ID = H.USER_ID
         WHERE 1=1
           AND U.DEL_DAY IS NULL
           AND COALESCE(U.PROVIDER, '') &lt;&gt; 'DEMO'
           AND NOT EXISTS (SELECT 1 FROM T_AI_TRADER X WHERE X.USER_ID = H.USER_ID)
    </select>

    <!-- ============================================
         일별 자산 기록 (수익률 그래프 + 주간 랭킹)
         ============================================ -->

    <!-- 기록 저장 (같은 날이면 덮어씀) -->
    <insert id="upsertSnapshot"
            parameterType="com.sklabs1037.sklabs1037.mock.vo.MockTradeVO">
        INSERT INTO T_MOCK_SNAPSHOT (
               USER_ID
              ,SNAP_DATE
              ,TOTAL_ASSET
              ,RETURN_RATE
        ) VALUES (
               #{userId}
              ,#{snapDate}
              ,#{totalAsset}
              ,#{returnRate}
        )
        ON CONFLICT (USER_ID, SNAP_DATE) DO UPDATE
```

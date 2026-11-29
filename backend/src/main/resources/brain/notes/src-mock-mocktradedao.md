key: src-mock-mocktradedao
title: MockTradeDao.java
topics: spring, mock
links: code-mock
---
파일: backend/src/main/java/com/sklabs1037/sklabs1037/mock/dao/MockTradeDao.java

```java
package com.sklabs1037.sklabs1037.mock.dao;

import com.sklabs1037.sklabs1037.mock.vo.MockTradeVO;
import org.apache.ibatis.annotations.Mapper;
import org.apache.ibatis.annotations.Param;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.util.List;

/**
 * 모의투자 Dao
 * - 메서드 이름 = MockTradeMapper.xml의 id
 */
@Mapper
public interface MockTradeDao {

    // 종목 + 최근 종가 (필요한 종목만)
    List<MockTradeVO> selectStocksByIds(List<Long> stockIds);

    // 종목코드 → 종목 번호 (없으면 null) — 국내 종목만 (🇺🇸 미국 주식 모의투자는 아직 없음)
    Long selectStockIdBySymbol(String symbol);

    // 🇺🇸 미국 종목인지 (달러 가격이라 원화 계좌로 주문하면 금액이 틀어짐 → 주문을 막음)
    boolean isUsStock(Long stockId);

    // 주요 종목 번호들
    List<Long> selectFeaturedStockIds();

    // ===== 계좌 =====
    int insertAccount(MockTradeVO vo);

    MockTradeVO selectAccount(Long userId);

    MockTradeVO selectAccountForUpdate(Long userId);

    int updateCash(MockTradeVO vo);

    // 초기화: 현금 = 시작 자금 = 지금 기준 금액 (예전 1,000만 원 계좌도 초기화하면 3,000만 원)
    int resetAccount(@Param("userId") Long userId, @Param("initCash") BigDecimal initCash);

    // ===== 보유 종목 =====
    List<MockTradeVO> selectHoldings(Long userId);

    MockTradeVO selectHolding(MockTradeVO vo);

    int upsertHolding(MockTradeVO vo);

    int deleteHolding(MockTradeVO vo);

    int deleteAllHoldings(Long userId);

    // ===== 거래 내역 =====
    int insertTrade(MockTradeVO vo);

    List<MockTradeVO> selectTrades(MockTradeVO vo);

    int countTrades(Long userId);

    int deleteAllTrades(Long userId);

    // ===== 지정가 주문 =====
    int insertOrder(MockTradeVO vo);

    MockTradeVO selectOrder(Long orderId);

    MockTradeVO selectOrderForUpdate(Long orderId);

    int updateOrderStatus(MockTradeVO vo);

    List<MockTradeVO> selectPendingOrders(Long userId);

    int countPendingOrders(Long userId);

    int sumPendingSellQuantity(MockTradeVO vo);

    BigDecimal sumPendingCash(Long userId);

    List<MockTradeVO> selectMatchableOrders(LocalDate today);

    List<MockTradeVO> selectExpiredOrders(MockTradeVO vo);

    int deleteAllOrders(Long userId);

    // ===== 랭킹 =====
    List<MockTradeVO> selectRankingAccounts(LocalDate weekStart);

    List<MockTradeVO> selectRankingHoldings();

    // ===== 일별 자산 기록 =====
    int upsertSnapshot(MockTradeVO vo);

    List<MockTradeVO> selectSnapshots(Long userId);

    // 🏆 주간 시즌 TOP 3 기록 (같은 주·같은 사람은 한 번만)
    int insertSeasonWinner(java.util.Map<String, Object> row);

    // 🏆 최근 n주 시즌 기록 (최근 주부터)
    List<java.util.Map<String, Object>> selectSeasons(int weeks);

    // 📈 비교 지수 (KODEX 200) 최근 1년 종가 { stockId, date, close } 오래된 날부터
    List<java.util.Map<String, Object>> selectBenchmarkPrices(String symbol);

    int deleteSnapshots(Long userId);
}
```

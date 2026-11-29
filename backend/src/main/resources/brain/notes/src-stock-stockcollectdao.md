key: src-stock-stockcollectdao
title: StockCollectDao.java
topics: spring, stock
links: code-stock
---
파일: backend/src/main/java/com/sklabs1037/sklabs1037/stock/dao/StockCollectDao.java

```java
package com.sklabs1037.sklabs1037.stock.dao;

import com.sklabs1037.sklabs1037.stock.vo.StockCollectVO;
import org.apache.ibatis.annotations.Mapper;
import org.apache.ibatis.annotations.Param;

import java.time.LocalDate;
import java.util.List;

/**
 * 시세 수집 Dao
 * - 메서드 이름 = StockCollectMapper.xml의 id
 */
@Mapper
public interface StockCollectDao {

    // 수집 대상 종목 (region: KR / US / null = 전체)
    List<StockCollectVO> selectTargetStocks(@Param("region") String region);

    // 아직 종가가 없는 종목
    List<StockCollectVO> selectStocksWithoutPrice();

    // 최신 시세가 기준 거래일보다 오래된 종목
    // - 국내는 expected, 미국은 expectedUs 기준
    List<StockCollectVO> selectStaleStocks(@Param("expected") LocalDate expected, @Param("expectedUs") LocalDate expectedUs);

    // 시세 전체 건수
    int countPrices();

    // 시세 이력이 부족한 종목
    List<StockCollectVO> selectStocksNeedingHistory(int minRows);

    // 일봉 저장 (UPSERT)
    void upsertStockPrice(StockCollectVO vo);

    // 상장 주식 수 저장
    int updateSharesOutstanding(StockCollectVO vo);

    // 종목 목록 저장 (종목코드가 있으면 이름·시장·종류 갱신, 없으면 추가)
    int upsertStockMaster(StockCollectVO vo);

    // 일봉 여러 개 한 번에 저장 (UPSERT)
    int upsertStockPriceBatch(List<StockCollectVO> list);

    // 종목 목록 여러 개 한 번에 저장
    int upsertStockMasterBatch(List<StockCollectVO> list);

    // 상장 주식 수 여러 개 한 번에 저장
    int updateSharesBatch(List<StockCollectVO> list);

    // 이력이 아직 없는 종목에 현재가를 임시 종가로
    int fillMissingLastPrice(List<StockCollectVO> list);

    // 과거 시세를 받은 날 표시 (다시 받지 않게)
    int markHistoryDone(Long stockId);

    // 토스에 없는 종목 (404 stock-not-found) → 수집 대상에서 빼기 (USE_YN = 'N')
    int deactivateStock(Long stockId);

    // 토스 종목 목록에 없는 종목 전부 빼기 → 뺀 개수
    // - region(KR / US) 안에서만 (한 지역 목록으로 다른 지역 종목을 빼지 않게)
    int deactivateMissing(@Param("symbols") java.util.List<String> symbols, @Param("region") String region);

    // T_STOCK_PRICE.CLOSE_PRICE 칸 종류 { dataType, scale } (표가 없으면 null) — 미국 가격(소수점)을 넣을 수 있는지
    java.util.Map<String, Object> selectPriceColumnType();

    // 최신 종가 · 전일 종가 · 거래량을 T_STOCK에 복사 (목록·시가총액을 빠르게)
    int updateLatestPrice(Long stockId);
}
```

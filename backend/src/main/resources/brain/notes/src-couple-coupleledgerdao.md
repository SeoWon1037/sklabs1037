key: src-couple-coupleledgerdao
title: CoupleLedgerDao.java
topics: spring, couple
links: code-couple
---
파일: backend/src/main/java/com/sklabs1037/sklabs1037/couple/dao/CoupleLedgerDao.java

```java
package com.sklabs1037.sklabs1037.couple.dao;

import org.apache.ibatis.annotations.Mapper;
import org.apache.ibatis.annotations.Param;

import java.time.LocalDate;
import java.util.List;
import java.util.Map;

/**
 * 📒 커플 가계부 DAO (SQL: resources/mapper/CoupleLedgerMapper.xml)
 * - 모든 조회 · 수정은 COUPLE_ID 조건을 같이 걸어서 다른 커플 것은 절대 건드리지 않음
 */
@Mapper
public interface CoupleLedgerDao {

    // 가계부 처음 열기 (이미 있으면 0 → 시트 내용을 다시 옮기지 않음)
    int insertBook(@Param("coupleId") Long coupleId);

    // ===== 카테고리 =====
    List<Map<String, Object>> selectCategories(@Param("coupleId") Long coupleId);

    Map<String, Object> selectCategory(@Param("coupleId") Long coupleId, @Param("id") Long id);

    int countCategoryName(@Param("coupleId") Long coupleId, @Param("kind") String kind, @Param("name") String name, @Param("exceptId") Long exceptId);

    int insertCategory(@Param("coupleId") Long coupleId, @Param("kind") String kind, @Param("name") String name, @Param("budget") Long budget);

    int updateCategory(@Param("coupleId") Long coupleId, @Param("id") Long id, @Param("name") String name, @Param("budget") Long budget);

    int deleteCategory(@Param("coupleId") Long coupleId, @Param("id") Long id);

    // 카테고리 이름을 바꾸면 지난 거래의 카테고리 글자도 같이
    int renameTxCategory(@Param("coupleId") Long coupleId, @Param("kind") String kind, @Param("oldName") String oldName, @Param("newName") String newName);

    // ===== 자산 =====
    List<Map<String, Object>> selectAssets(@Param("coupleId") Long coupleId);

    Map<String, Object> selectAsset(@Param("coupleId") Long coupleId, @Param("id") Long id);

    // row: coupleId, type, name, institution, startAmount, memo → id 채워짐
    int insertAsset(Map<String, Object> row);

    int updateAsset(Map<String, Object> row);

    int deleteAsset(@Param("coupleId") Long coupleId, @Param("id") Long id);

    // 자산별 · 달별 저축 합 (to 까지) → 월말 순자산 추이
    List<Map<String, Object>> selectSavingByAssetMonth(@Param("coupleId") Long coupleId, @Param("to") LocalDate to);

    // ===== 거래내역 =====
    List<Map<String, Object>> selectTxs(@Param("coupleId") Long coupleId, @Param("from") LocalDate from, @Param("to") LocalDate to);

    Map<String, Object> selectTx(@Param("coupleId") Long coupleId, @Param("id") Long id);

    // row: coupleId, txDate, kind, category, content, amount, method, memo, assetId, writerId → id 채워짐
    int insertTx(Map<String, Object> row);

    int updateTx(Map<String, Object> row);

    int deleteTx(@Param("coupleId") Long coupleId, @Param("id") Long id);

    // 한 해: 달별 · 구분별 합 / 달별 · 카테고리별 합
    List<Map<String, Object>> selectYearByKind(@Param("coupleId") Long coupleId, @Param("from") LocalDate from, @Param("to") LocalDate to);

    List<Map<String, Object>> selectYearByCategory(@Param("coupleId") Long coupleId, @Param("from") LocalDate from, @Param("to") LocalDate to);
}
```

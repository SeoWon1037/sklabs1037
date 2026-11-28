package com.sklabs1037.sklabs1037.ops.config;

import org.junit.jupiter.api.Test;

import static org.junit.jupiter.api.Assertions.*;

// 📦 닫은 기능 API · 작업 (주식 감 잡기 정리)
class ProductScopeTest {

    @Test
    void 닫은_기능만_막고_남긴_기능은_통과() {

        assertTrue(ProductScope.retiredApi("/api/market"));
        assertTrue(ProductScope.retiredApi("/api/market/12"));
        assertTrue(ProductScope.retiredApi("/api/dm/rooms"));
        assertTrue(ProductScope.retiredApi("/api/ai/chat"));
        assertTrue(ProductScope.retiredApi("/api/stock/board/recent"));
        assertTrue(ProductScope.retiredApi("/api/user/demo"));
        assertTrue(ProductScope.retiredApi("/api/og/market/12"));

        assertFalse(ProductScope.retiredApi("/api/marketplace-like"));   // 앞부분만 같은 다른 주소는 통과
        assertFalse(ProductScope.retiredApi("/api/mock/account"));
        assertFalse(ProductScope.retiredApi("/api/predict"));
        assertFalse(ProductScope.retiredApi("/api/whatif"));
        assertFalse(ProductScope.retiredApi("/api/og/whatif"));
        assertFalse(ProductScope.retiredApi("/api/stock/detail"));
        assertFalse(ProductScope.retiredApi("/api/user/signup"));
        assertFalse(ProductScope.retiredApi("/api/user/consent"));
        assertFalse(ProductScope.retiredApi("/api/admin/ai-cost"));
        assertFalse(ProductScope.retiredApi(null));

    }

    @Test
    void 닫은_작업() {

        assertTrue(ProductScope.retiredJob("AI_LEAGUE"));
        assertTrue(ProductScope.retiredJob("NEWS_SUMMARY"));
        assertFalse(ProductScope.retiredJob("STOCK_DAILY"));
        assertFalse(ProductScope.retiredJob("PREDICT_GRADE"));
        assertFalse(ProductScope.retiredJob("SEASON_CLOSE"));

    }
}

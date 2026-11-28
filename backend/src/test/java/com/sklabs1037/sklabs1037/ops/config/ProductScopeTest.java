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
        assertFalse(ProductScope.retiredApi("/api/couple/photos"));   // 커플 · 약속은 닫지 않고 둘만 쓰게 함
        assertFalse(ProductScope.retiredApi("/api/plans"));

    }

    @Test
    void 닫은_작업() {

        assertTrue(ProductScope.retiredJob("AI_LEAGUE"));
        assertTrue(ProductScope.retiredJob("NEWS_SUMMARY"));
        assertFalse(ProductScope.retiredJob("STOCK_DAILY"));
        assertFalse(ProductScope.retiredJob("PREDICT_GRADE"));
        assertFalse(ProductScope.retiredJob("SEASON_CLOSE"));

    }

    @Test
    void 커플과_약속은_관리자와_지정한_회원만() {

        assertTrue(ProductScope.privateApi("/api/couple"));
        assertTrue(ProductScope.privateApi("/api/couple/photos/3/image"));
        assertTrue(ProductScope.privateApi("/api/plans/12/delete"));
        assertFalse(ProductScope.privateApi("/api/plansx"));
        assertFalse(ProductScope.privateApi("/api/mock/account"));
        assertFalse(ProductScope.privateApi(null));

        assertTrue(ProductScope.canUsePrivate(1L, "ADMIN"));    // 관리자
        assertTrue(ProductScope.canUsePrivate(7L, "USER"));     // 삐뽀삐
        assertFalse(ProductScope.canUsePrivate(8L, "USER"));    // 다른 회원
        assertFalse(ProductScope.canUsePrivate(null, "ADMIN")); // 로그인 전
        assertFalse(ProductScope.canUsePrivate(8L, null));

    }

    @Test
    void 커플_생일_약속_알림_작업은_다시_켬() {

        assertFalse(ProductScope.retiredJob("PLAN_REMIND"));
        assertFalse(ProductScope.retiredJob("COUPLE_BIRTHDAY"));
        assertTrue(ProductScope.retiredJob("AI_LEAGUE"));

    }
}

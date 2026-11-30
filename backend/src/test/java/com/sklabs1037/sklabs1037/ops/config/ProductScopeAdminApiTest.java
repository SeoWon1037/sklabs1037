package com.sklabs1037.sklabs1037.ops.config;

import org.junit.jupiter.api.Test;

import static org.junit.jupiter.api.Assertions.*;

/**
 * 140: 세컨드 브레인은 다시 열렸고 (410 아님), 관리자 혼자만 (ADMIN_API)
 */
class ProductScopeAdminApiTest {

    @Test
    void 브레인은_관리자_전용이고_닫힌_기능이_아님() {

        assertTrue(ProductScope.adminApi("/api/brain"));
        assertTrue(ProductScope.adminApi("/api/brain/notes/3"));
        assertFalse(ProductScope.adminApi("/api/brainx"));
        assertFalse(ProductScope.adminApi("/api/couple/ledger"));
        assertFalse(ProductScope.retiredApi("/api/brain/graph"));

    }
}

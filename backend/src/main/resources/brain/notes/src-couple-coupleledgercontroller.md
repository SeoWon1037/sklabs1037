key: src-couple-coupleledgercontroller
title: CoupleLedgerController.java
topics: spring, couple
links: code-couple
---
파일: backend/src/main/java/com/sklabs1037/sklabs1037/couple/controller/CoupleLedgerController.java

```java
package com.sklabs1037.sklabs1037.couple.controller;

import com.sklabs1037.sklabs1037.couple.service.CoupleLedgerService;
import com.sklabs1037.sklabs1037.user.controller.UserLoginController;
import com.sklabs1037.sklabs1037.user.vo.UserLoginVO;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpSession;
import lombok.extern.slf4j.Slf4j;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import java.util.HashMap;
import java.util.Map;

/**
 * 📒 커플 가계부 (132~134) — 로그인 + 커플 + 관리자 · 지정 회원만 (/api/couple 은 ProductScope.PRIVATE_API)
 *
 *   GET  /api/couple/ledger?month=2026-12                 그 달 화면 전부 (거래 · 요약 · 예산 · 연간 · 자산 · 카테고리)
 *   POST /api/couple/ledger/tx?month=…  { id?, date, kind, category, content, amount, method, memo, assetId }   적기 · 고치기
 *   POST /api/couple/ledger/tx/{id}/delete?month=…
 *   POST /api/couple/ledger/category?month=…  { id?, kind, name, budget }   카테고리 · 예산
 *   POST /api/couple/ledger/category/{id}/delete?month=…
 *   POST /api/couple/ledger/asset?month=…  { id?, type, name, institution, startAmount, memo }
 *   POST /api/couple/ledger/asset/{id}/delete?month=…
 *
 * - 고친 뒤에는 GET 과 같은 모양을 돌려줌 → 화면이 다시 부르지 않고 바로 그림
 */
@Slf4j
@RestController
@RequestMapping("/api/couple/ledger")
public class CoupleLedgerController {

    @Autowired
    private CoupleLedgerService ledgerService;

    @GetMapping
    public ResponseEntity<Map<String, Object>> ledger(@RequestParam(required = false) String month, HttpServletRequest request) {

        Long userId = userId(request);
        if (userId == null) return fail(HttpStatus.UNAUTHORIZED, "로그인이 필요해요.");

        return run("가계부", () -> ledgerService.ledger(userId, month));

    }

    @PostMapping("/tx")
    public ResponseEntity<Map<String, Object>> saveTx(@RequestBody Map<String, Object> req, @RequestParam(required = false) String month, HttpServletRequest request) {

        Long userId = userId(request);
        if (userId == null) return fail(HttpStatus.UNAUTHORIZED, "로그인이 필요해요.");

        return run("가계부 기록", () -> ledgerService.saveTx(userId, req, month));

    }

    @PostMapping("/tx/{id}/delete")
    public ResponseEntity<Map<String, Object>> deleteTx(@PathVariable Long id, @RequestParam(required = false) String month, HttpServletRequest request) {

        Long userId = userId(request);
        if (userId == null) return fail(HttpStatus.UNAUTHORIZED, "로그인이 필요해요.");

        return run("가계부 기록 지우기", () -> ledgerService.deleteTx(userId, id, month));

    }

    @PostMapping("/category")
    public ResponseEntity<Map<String, Object>> saveCategory(@RequestBody Map<String, Object> req, @RequestParam(required = false) String month, HttpServletRequest request) {

        Long userId = userId(request);
        if (userId == null) return fail(HttpStatus.UNAUTHORIZED, "로그인이 필요해요.");

        return run("카테고리", () -> ledgerService.saveCategory(userId, req, month));

    }

    @PostMapping("/category/{id}/delete")
    public ResponseEntity<Map<String, Object>> deleteCategory(@PathVariable Long id, @RequestParam(required = false) String month, HttpServletRequest request) {

        Long userId = userId(request);
        if (userId == null) return fail(HttpStatus.UNAUTHORIZED, "로그인이 필요해요.");

        return run("카테고리 지우기", () -> ledgerService.deleteCategory(userId, id, month));

    }

    @PostMapping("/asset")
    public ResponseEntity<Map<String, Object>> saveAsset(@RequestBody Map<String, Object> req, @RequestParam(required = false) String month, HttpServletRequest request) {

        Long userId = userId(request);
        if (userId == null) return fail(HttpStatus.UNAUTHORIZED, "로그인이 필요해요.");

        return run("자산", () -> ledgerService.saveAsset(userId, req, month));

    }

    @PostMapping("/asset/{id}/delete")
    public ResponseEntity<Map<String, Object>> deleteAsset(@PathVariable Long id, @RequestParam(required = false) String month, HttpServletRequest request) {

        Long userId = userId(request);
        if (userId == null) return fail(HttpStatus.UNAUTHORIZED, "로그인이 필요해요.");

        return run("자산 지우기", () -> ledgerService.deleteAsset(userId, id, month));

    }

    // ============================================
    // 공통 (CoupleController 와 같은 모양)
    // ============================================
    private interface Body {
        Map<String, Object> get() throws Exception;
    }

    private ResponseEntity<Map<String, Object>> run(String what, Body body) {

        try {

            Map<String, Object> m = new HashMap<>(body.get());
            m.put("success", true);
            return ResponseEntity.ok(m);

        } catch (IllegalArgumentException | IllegalStateException e) {

            return fail(HttpStatus.BAD_REQUEST, e.getMessage());

        } catch (Exception e) {

            log.error("{} 오류", what, e);
            return fail(HttpStatus.INTERNAL_SERVER_ERROR, what + "을(를) 처리하지 못했어요.");

        }

    }

    private Long userId(HttpServletRequest request) {

        HttpSession session = request.getSession(false);
        UserLoginVO user = (session == null) ? null : (UserLoginVO) session.getAttribute(UserLoginController.LOGIN_USER);

        return user == null ? null : user.getId();

    }

    private ResponseEntity<Map<String, Object>> fail(HttpStatus status, String message) {

        Map<String, Object> body = new HashMap<>();
        body.put("success", false);
        body.put("message", message);

        return ResponseEntity.status(status).body(body);

    }
}
```

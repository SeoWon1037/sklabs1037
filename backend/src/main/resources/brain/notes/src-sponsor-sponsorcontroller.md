key: src-sponsor-sponsorcontroller
title: SponsorController.java
topics: spring, sponsor
links: code-sponsor
---
파일: backend/src/main/java/com/sklabs1037/sklabs1037/sponsor/controller/SponsorController.java

```java
package com.sklabs1037.sklabs1037.sponsor.controller;

import com.sklabs1037.sklabs1037.admin.service.IAdminFeedbackService;
import com.sklabs1037.sklabs1037.sponsor.service.SponsorService;
import com.sklabs1037.sklabs1037.user.controller.UserLoginController;
import com.sklabs1037.sklabs1037.user.vo.UserLoginVO;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpSession;
import lombok.extern.slf4j.Slf4j;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RestController;

import java.util.HashMap;
import java.util.Map;

/**
 * 💛 후원자
 *   GET  /api/sponsors                         → { success, sponsors[] }  누구나
 *   GET  /api/admin/sponsors                   → { success, sponsors[] }  관리자 (숨긴 것 포함)
 *   POST /api/admin/sponsors { name, message, link, date }    관리자: 추가
 *   POST /api/admin/sponsors/{id}/show { show }               관리자: 보이기 / 숨기기
 */
@Slf4j
@RestController
public class SponsorController {

    @Autowired
    private SponsorService sponsorService;

    @Autowired
    private IAdminFeedbackService adminFeedbackService;

    @GetMapping("/api/sponsors")
    public ResponseEntity<Map<String, Object>> list() {

        return run(() -> Map.of("sponsors", sponsorService.publicList()));

    }

    @GetMapping("/api/admin/sponsors")
    public ResponseEntity<Map<String, Object>> adminList(HttpServletRequest request) {

        if (!admin(request)) return fail(HttpStatus.FORBIDDEN, "관리자만 볼 수 있어요.");
        return run(() -> Map.of("sponsors", sponsorService.adminList()));

    }

    @PostMapping("/api/admin/sponsors")
    public ResponseEntity<Map<String, Object>> add(@RequestBody(required = false) Map<String, Object> req, HttpServletRequest request) {

        if (!admin(request)) return fail(HttpStatus.FORBIDDEN, "관리자만 할 수 있어요.");
        Map<String, Object> r = req == null ? Map.of() : req;
        return run(() -> {
            sponsorService.add(str(r.get("name")), str(r.get("message")), str(r.get("link")), str(r.get("date")));
            return Map.of("sponsors", sponsorService.adminList());
        });

    }

    @PostMapping("/api/admin/sponsors/{id}/show")
    public ResponseEntity<Map<String, Object>> show(@PathVariable Long id, @RequestBody(required = false) Map<String, Object> req, HttpServletRequest request) {

        if (!admin(request)) return fail(HttpStatus.FORBIDDEN, "관리자만 할 수 있어요.");
        boolean show = req != null && Boolean.TRUE.equals(req.get("show"));
        return run(() -> {
            sponsorService.show(id, show);
            return Map.of("sponsors", sponsorService.adminList());
        });

    }

    // ===== 공통 =====
    private interface Body {
        Map<String, Object> get();
    }

    private ResponseEntity<Map<String, Object>> run(Body body) {

        try {
            Map<String, Object> out = new HashMap<>(body.get());
            out.put("success", true);
            return ResponseEntity.ok(out);
        } catch (IllegalArgumentException e) {
            return fail(HttpStatus.BAD_REQUEST, e.getMessage());
        } catch (Exception e) {
            log.error("후원자 처리 오류", e);
            return fail(HttpStatus.INTERNAL_SERVER_ERROR, "잠시 후 다시 시도해주세요.");
        }

    }

    private boolean admin(HttpServletRequest request) {

        HttpSession session = request.getSession(false);
        UserLoginVO u = session == null ? null : (UserLoginVO) session.getAttribute(UserLoginController.LOGIN_USER);
        return u != null && adminFeedbackService.isAdmin(u.getId());

    }

    private static String str(Object o) {

        return o == null ? null : String.valueOf(o);

    }

    private static ResponseEntity<Map<String, Object>> fail(HttpStatus status, String message) {

        Map<String, Object> body = new HashMap<>();
        body.put("success", false);
        body.put("message", message);
        return ResponseEntity.status(status).body(body);

    }
}
```

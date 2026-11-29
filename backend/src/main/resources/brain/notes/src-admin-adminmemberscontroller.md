key: src-admin-adminmemberscontroller
title: AdminMembersController.java
topics: spring, admin
links: code-admin
---
파일: backend/src/main/java/com/sklabs1037/sklabs1037/admin/controller/AdminMembersController.java

```java
package com.sklabs1037.sklabs1037.admin.controller;

import com.sklabs1037.sklabs1037.admin.service.AdminMembersService;
import com.sklabs1037.sklabs1037.admin.service.IAdminFeedbackService;
import com.sklabs1037.sklabs1037.user.controller.UserLoginController;
import com.sklabs1037.sklabs1037.user.vo.UserLoginVO;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpSession;
import lombok.extern.slf4j.Slf4j;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RestController;

import java.util.HashMap;
import java.util.Map;

/**
 * 👥 관리자: 회원 현황
 *   GET /api/admin/members → { success, summary{total,today,week,month,withdrawn}, providers[], daily[30], members[], online[], onlineGuests, onlineWindowMinutes, now }
 * - 로그인 + ROLE = 'ADMIN' 만 (요청마다 DB에서 확인)
 */
@Slf4j
@RestController
public class AdminMembersController {

    @Autowired
    private AdminMembersService adminMembersService;

    @Autowired
    private IAdminFeedbackService adminFeedbackService;

    @GetMapping("/api/admin/members")
    public ResponseEntity<Map<String, Object>> members(HttpServletRequest request) {

        HttpSession session = request.getSession(false);
        UserLoginVO u = session == null ? null : (UserLoginVO) session.getAttribute(UserLoginController.LOGIN_USER);
        Map<String, Object> body = new HashMap<>();
        if (u == null || !adminFeedbackService.isAdmin(u.getId())) {
            body.put("success", false);
            body.put("message", "관리자만 볼 수 있어요.");
            return ResponseEntity.status(HttpStatus.FORBIDDEN).body(body);
        }

        try {
            body.putAll(adminMembersService.dashboard());
            body.put("success", true);
            return ResponseEntity.ok(body);
        } catch (Exception e) {
            log.error("회원 현황 오류", e);
            body.put("success", false);
            body.put("message", "회원 현황을 불러오지 못했어요.");
            return ResponseEntity.status(HttpStatus.INTERNAL_SERVER_ERROR).body(body);
        }

    }
}
```

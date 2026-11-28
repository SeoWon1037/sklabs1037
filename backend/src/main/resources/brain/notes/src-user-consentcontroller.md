key: src-user-consentcontroller
title: ConsentController.java
topics: spring, user
links: code-user
---
파일: backend/src/main/java/com/sklabs1037/sklabs1037/user/consent/ConsentController.java

```java
package com.sklabs1037.sklabs1037.user.consent;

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
import java.util.List;
import java.util.Map;

/**
 * ✅ 가입 동의 API (로그인한 회원)
 *
 *   GET  /api/user/consent              { loggedIn, version, needAgain: [필수 중 다시 동의할 것], marketing } (로그인 전이면 loggedIn=false, 빈 목록)
 *   POST /api/user/consent              다시 동의 { agree: { AGE14, TERMS, PRIVACY, MARKETING } } — 필수가 빠지면 400
 *   POST /api/user/consent/marketing    혜택 알림 켜기/끄기 { agreed: true|false }
 *
 * - 새로 가입할 때의 동의는 가입 API(이메일 · 소셜)가 같이 받음 — 여기는 예전 회원 · 약관 변경 · 수신 설정용
 */
@Slf4j
@RestController
@RequestMapping("/api/user/consent")
public class ConsentController {

    @Autowired
    private ConsentService consentService;

    // 로그인 안 했어도 오류가 아니라 loggedIn: false 로 정상 응답 (/api/user/me 와 같은 규칙 — 화면이 401을 만들지 않게)
    @GetMapping
    public ResponseEntity<Map<String, Object>> status(HttpServletRequest request) {

        Long userId = userId(request);

        if (userId == null) {
            Map<String, Object> guest = new HashMap<>();
            guest.put("loggedIn", false);
            guest.put("needAgain", List.of());
            guest.put("marketing", false);
            return ok(guest);
        }

        Map<String, Object> body = new HashMap<>(consentService.status(userId));
        body.put("loggedIn", true);
        return ok(body);

    }

    @PostMapping
    public ResponseEntity<Map<String, Object>> agree(@RequestBody Map<String, Object> req, HttpServletRequest request) {

        Long userId = userId(request);
        if (userId == null) return fail(HttpStatus.UNAUTHORIZED, "로그인이 필요해요.");

        try {
            return ok(consentService.agree(userId, req.get("agree")));
        } catch (IllegalArgumentException e) {
            return fail(HttpStatus.BAD_REQUEST, e.getMessage());
        }

    }

    @PostMapping("/marketing")
    public ResponseEntity<Map<String, Object>> marketing(@RequestBody Map<String, Object> req, HttpServletRequest request) {

        Long userId = userId(request);
        if (userId == null) return fail(HttpStatus.UNAUTHORIZED, "로그인이 필요해요.");
        return ok(consentService.setMarketing(userId, Boolean.TRUE.equals(req.get("agreed"))));

    }

    private static Long userId(HttpServletRequest request) {

        HttpSession session = request.getSession(false);
        Object u = session == null ? null : session.getAttribute(UserLoginController.LOGIN_USER);
        return u instanceof UserLoginVO v ? v.getId() : null;

    }

    private static ResponseEntity<Map<String, Object>> ok(Map<String, Object> body) {

        Map<String, Object> m = new HashMap<>(body);
        m.put("success", true);
        return ResponseEntity.ok(m);

    }

    private static ResponseEntity<Map<String, Object>> fail(HttpStatus status, String message) {

        Map<String, Object> m = new HashMap<>();
        m.put("success", false);
        m.put("message", message);
        return ResponseEntity.status(status).body(m);

    }
}
```

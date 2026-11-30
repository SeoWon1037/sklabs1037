key: src-user-guestcontroller
title: GuestController.java
topics: spring, user
links: code-user
---
파일: backend/src/main/java/com/sklabs1037/sklabs1037/user/guest/GuestController.java

```java
package com.sklabs1037.sklabs1037.user.guest;

import com.sklabs1037.sklabs1037.user.controller.UserLoginController;
import com.sklabs1037.sklabs1037.user.keep.KeepLoginService;
import com.sklabs1037.sklabs1037.user.vo.UserLoginVO;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import jakarta.servlet.http.HttpSession;
import lombok.extern.slf4j.Slf4j;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import java.util.HashMap;
import java.util.Map;

/**
 * 👋 손님으로 시작 (142)
 *
 *   POST /api/user/guest  { nickname, agree: { AGE14, TERMS, PRIVACY, MARKETING } }
 *        → { success, user: { id, nickname, guest: true }, key? }
 *        - 로그인 상태 + 기기 열쇠(쿠키 SKL_KEEP, 1년). 앱을 껐다 켜도 같은 손님으로 이어짐
 *        - 📲 토스 미니앱(머리글 X-SKL-Client: toss)은 쿠키가 안 가서 key 를 돌려줌 → 기기에 저장해 X-SKL-Key 로 보냄
 *        - 이미 로그인한 사람은 400, IP당 1시간 10번 (RateLimitGuard)
 */
@Slf4j
@RestController
@RequestMapping("/api/user/guest")
public class GuestController {

    @Autowired
    private GuestService guestService;

    @Autowired
    private KeepLoginService keepLoginService;

    @PostMapping
    public ResponseEntity<Map<String, Object>> start(@RequestBody Map<String, Object> req, HttpServletRequest request, HttpServletResponse response) {

        HttpSession old = request.getSession(false);
        if (old != null && old.getAttribute(UserLoginController.LOGIN_USER) != null) return fail(HttpStatus.BAD_REQUEST, "이미 로그인돼 있어요.");

        try {

            UserLoginVO user = guestService.start(req.get("nickname") == null ? null : String.valueOf(req.get("nickname")), req.get("agree"));

            // 로그인 (세션 고정 공격 방지: 새 세션) + 기기 열쇠
            if (old != null) old.invalidate();
            request.getSession(true).setAttribute(UserLoginController.LOGIN_USER, user);
            String key = keepLoginService.issue(user.getId(), GuestRules.PROVIDER, response);

            Map<String, Object> info = new HashMap<>();
            info.put("id", user.getId());
            info.put("nickname", user.getNickname());
            info.put("role", user.getRole());
            info.put("guest", true);

            Map<String, Object> body = new HashMap<>();
            body.put("success", true);
            body.put("user", info);
            if ("toss".equals(request.getHeader("X-SKL-Client")) && key != null) body.put("key", key);
            return ResponseEntity.ok(body);

        } catch (IllegalArgumentException e) {

            return fail(HttpStatus.BAD_REQUEST, e.getMessage());

        } catch (Exception e) {

            log.error("손님 시작 오류", e);
            return fail(HttpStatus.INTERNAL_SERVER_ERROR, "지금은 시작하지 못했어요. 잠시 후 다시 해 주세요.");

        }

    }

    /**
     * 📲 POST /api/user/guest/toss  { hash }  (토스 미니앱 전용 · 머리글 X-SKL-Client: toss)
     *      → { success, user, key } — 기기 열쇠(key)를 돌려줌 → 화면이 저장해 X-SKL-Key 로 보냄
     *      - 로그인 화면 없이 앱을 열 때 자동으로 (체크리스트: 토스 로그인 외 로그인 방식 금지 · 사용자 식별키로 기록 유지)
     */
    @PostMapping("/toss")
    public ResponseEntity<Map<String, Object>> toss(@RequestBody Map<String, Object> req, HttpServletRequest request, HttpServletResponse response) {

        if (!"toss".equals(request.getHeader("X-SKL-Client"))) return fail(HttpStatus.BAD_REQUEST, "토스 앱에서만 쓸 수 있어요.");

        try {

            UserLoginVO user = guestService.tossStart(req.get("hash") == null ? null : String.valueOf(req.get("hash")));
            String key = keepLoginService.issue(user.getId(), GuestRules.PROVIDER, response);

            Map<String, Object> info = new HashMap<>();
            info.put("id", user.getId());
            info.put("nickname", user.getNickname());
            info.put("role", user.getRole());
            info.put("guest", true);

            Map<String, Object> body = new HashMap<>();
            body.put("success", true);
            body.put("user", info);
            body.put("key", key);
            return ResponseEntity.ok(body);

        } catch (IllegalArgumentException e) {

            return fail(HttpStatus.BAD_REQUEST, e.getMessage());

        } catch (Exception e) {

            log.error("토스 비회원 연결 오류", e);
            return fail(HttpStatus.INTERNAL_SERVER_ERROR, "지금은 연결하지 못했어요. 잠시 후 다시 해 주세요.");

        }

    }

    private ResponseEntity<Map<String, Object>> fail(HttpStatus status, String message) {

        Map<String, Object> body = new HashMap<>();
        body.put("success", false);
        body.put("message", message);
        return ResponseEntity.status(status).body(body);

    }
}
```

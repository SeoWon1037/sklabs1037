key: src-user-useroauthcontroller
title: UserOAuthController.java
topics: spring, user
links: code-user
---
파일: backend/src/main/java/com/sklabs1037/sklabs1037/user/controller/UserOAuthController.java

```java
package com.sklabs1037.sklabs1037.user.controller;

import com.sklabs1037.sklabs1037.user.service.IUserOAuthService;
import com.sklabs1037.sklabs1037.user.vo.UserLoginVO;
import com.sklabs1037.sklabs1037.user.vo.UserOAuthVO;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpSession;
import lombok.extern.slf4j.Slf4j;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import java.math.BigInteger;
import java.net.URI;
import java.security.SecureRandom;

/**
 * 소셜 로그인 Controller (네이버, 카카오)
 * - JSON이 아니라 "다른 주소로 이동(redirect)"을 돌려주는 Controller
 * - 로그인 결과는 항상 프론트의 /oauth/result?status=... 로 보냄
 *   (팝업이면 그 페이지가 원래 창에 결과를 알려주고 스스로 닫힘)
 *
 * status 값
 *   success        로그인 성공
 *   cancel         사용자가 동의 화면에서 취소
 *   invalid        위조된 요청 (state 불일치)
 *   email_exists   같은 이메일로 이미 다른 방법으로 가입됨
 *   email_missing  이메일 제공 동의 안 함 / 인증 안 된 이메일 (카카오)
 *   fail           그 외 실패 (통신 오류 등)
 *   consent        ✅ 처음 온 사람 → 약관 동의 화면(/signup/consent)에서 동의해야 가입
 *
 * API 목록
 *   GET /api/oauth/naver/login      네이버 로그인 화면으로 이동
 *   GET /api/oauth/naver/callback   네이버 로그인 후 돌아오는 곳
 *   GET /api/oauth/kakao/login      카카오 로그인 화면으로 이동
 *   GET /api/oauth/kakao/callback   카카오 로그인 후 돌아오는 곳
 *   GET  /api/oauth/pending         ✅ 동의를 기다리는 신규 회원 정보 (이메일은 가림)
 *   POST /api/oauth/complete        ✅ 동의하고 가입 { agree } → 로그인까지
 */
@Slf4j
@RestController
@RequestMapping("/api/oauth")
public class UserOAuthController {

    // 위조 방지용 랜덤값(state)을 세션에 저장할 때 쓰는 이름 (네이버/카카오 따로)
    private static final String NAVER_STATE = "NAVER_OAUTH_STATE";
    private static final String KAKAO_STATE = "KAKAO_OAUTH_STATE";

    @Autowired
    private IUserOAuthService userOAuthService;

    // 로그인 끝나고 돌려보낼 프론트 주소 (개발: http://localhost:5173)
    @Value("${app.frontend-url}")
    private String frontendUrl;

    @Autowired
    private com.sklabs1037.sklabs1037.user.keep.KeepLoginService keepLoginService;

    // ✅ 약관 동의를 기다리는 소셜 신규 회원 (세션, 10분)
    private static final String PENDING_OAUTH = "PENDING_OAUTH";
    private static final String PENDING_OAUTH_AT = "PENDING_OAUTH_AT";
    private static final long PENDING_TTL_MS = 10 * 60 * 1000L;

    @Autowired
    private com.sklabs1037.sklabs1037.user.guest.GuestService guestService;

    // 예측 불가능한 랜덤값 생성기
    private final SecureRandom random = new SecureRandom();

    // "로그인 처리" 동작을 넘겨받기 위한 모양 (네이버/카카오가 각자 다른 처리를 넣음)
    @FunctionalInterface
    private interface OAuthLogin {
        UserOAuthVO login() throws Exception;
    }

    // ============================================
    // 네이버
    // ============================================

    // 네이버 로그인 화면으로 보내기
    @GetMapping("/naver/login")
    public ResponseEntity<Void> naverLogin(HttpServletRequest request) {

        String state = createState(request, NAVER_STATE);

        return redirect(userOAuthService.getNaverLoginUrl(state));

    }

    // 네이버 로그인 후 돌아오는 곳
    @GetMapping("/naver/callback")
    public ResponseEntity<Void> naverCallback(@RequestParam(required = false) String code,
                                              @RequestParam(required = false) String state,
                                              @RequestParam(required = false) String error,
                                              HttpServletRequest request,
                                              jakarta.servlet.http.HttpServletResponse response) {

        return handleCallback(request, response, NAVER_STATE, code, state, error,
                () -> userOAuthService.loginWithNaver(code, state));

    }

    // ============================================
    // 카카오
    // ============================================

    // 카카오 로그인 화면으로 보내기
    @GetMapping("/kakao/login")
    public ResponseEntity<Void> kakaoLogin(HttpServletRequest request) {

        String state = createState(request, KAKAO_STATE);

        return redirect(userOAuthService.getKakaoLoginUrl(state));

    }

    // 카카오 로그인 후 돌아오는 곳
    @GetMapping("/kakao/callback")
    public ResponseEntity<Void> kakaoCallback(@RequestParam(required = false) String code,
                                              @RequestParam(required = false) String state,
                                              @RequestParam(required = false) String error,
                                              HttpServletRequest request,
                                              jakarta.servlet.http.HttpServletResponse response) {

        return handleCallback(request, response, KAKAO_STATE, code, state, error,
                () -> userOAuthService.loginWithKakao(code));

    }

    // ============================================
    // ✅ 소셜 신규 회원: 약관 동의 → 가입 완료
    // ============================================

    // 동의 화면에 보여 줄 정보 { pending, provider, email(가림), nickname }
    @GetMapping("/pending")
    public ResponseEntity<java.util.Map<String, Object>> pending(HttpServletRequest request) {

        UserOAuthVO p = pendingOf(request);
        java.util.Map<String, Object> m = new java.util.HashMap<>();
        m.put("pending", p != null);
        if (p != null) {
            m.put("provider", p.getProvider());
            m.put("email", maskEmail(p.getEmail()));
            m.put("nickname", p.getNickname());
        }
        return ResponseEntity.ok(m);

    }

    // 동의하고 가입 { agree: { AGE14, TERMS, PRIVACY, MARKETING } }
    @PostMapping("/complete")
    public ResponseEntity<java.util.Map<String, Object>> complete(@RequestBody java.util.Map<String, Object> req,
                                                                  HttpServletRequest request,
                                                                  jakarta.servlet.http.HttpServletResponse response) {

        java.util.Map<String, Object> m = new java.util.HashMap<>();
        UserOAuthVO p = pendingOf(request);

        if (p == null) {
            m.put("success", false);
            m.put("message", "시간이 지나 다시 로그인해야 해요.");
            return ResponseEntity.status(HttpStatus.GONE).body(m);
        }

        try {

            java.util.Map<String, Boolean> agree = com.sklabs1037.sklabs1037.user.consent.ConsentRules.requireAll(req.get("agree"));

            UserOAuthVO user = userOAuthService.completeSignup(p, agree);   // 회원 저장 + 동의 기록 (한 트랜잭션)

            // 로그인 (콜백과 같은 순서: 세션 새로 → LOGIN_USER → 로그인 유지 표)
            request.getSession(false).invalidate();
            HttpSession session = request.getSession(true);
            UserLoginVO loginUser = toLoginUser(user);
            session.setAttribute(UserLoginController.LOGIN_USER, loginUser);
            keepLoginService.issue(loginUser.getId(), response);

            m.put("success", true);
            return ResponseEntity.ok(m);

        } catch (IllegalArgumentException e) {

            m.put("success", false);
            m.put("message", "email_exists".equals(e.getMessage()) ? "같은 이메일로 이미 가입한 계정이 있어요. 그 방법으로 로그인해 주세요." : e.getMessage());
            return ResponseEntity.badRequest().body(m);

        }

    }

    private static UserOAuthVO pendingOf(HttpServletRequest request) {

        HttpSession s = request.getSession(false);
        if (s == null || !(s.getAttribute(PENDING_OAUTH) instanceof UserOAuthVO p)) return null;
        Object at = s.getAttribute(PENDING_OAUTH_AT);
        if (!(at instanceof Long t) || System.currentTimeMillis() - t > PENDING_TTL_MS) {
            s.removeAttribute(PENDING_OAUTH);
            s.removeAttribute(PENDING_OAUTH_AT);
            return null;
        }
        return p;

    }

    // ab****@gmail.com
    static String maskEmail(String email) {

        if (email == null || !email.contains("@")) return "";
        int at = email.indexOf('@');
        String id = email.substring(0, at);
        String shown = id.length() <= 2 ? id.substring(0, 1) : id.substring(0, 2);
        return shown + "*".repeat(Math.max(2, id.length() - shown.length())) + email.substring(at);

    }

    // ============================================
    // 공통
    // ============================================

    // 위조 방지용 랜덤값 만들어서 세션에 저장 (돌아왔을 때 같은 값인지 확인용)
    private String createState(HttpServletRequest request, String stateKey) {

        String state = new BigInteger(130, random).toString(32);
        request.getSession(true).setAttribute(stateKey, state);

        return state;

    }

    // 돌아온 요청 처리 (네이버/카카오 공통 흐름)
    private ResponseEntity<Void> handleCallback(HttpServletRequest request,
                                                jakarta.servlet.http.HttpServletResponse response,
                                                String stateKey,
                                                String code,
                                                String state,
                                                String error,
                                                OAuthLogin loginAction) {

        // 1. 사용자가 동의 화면에서 취소한 경우
        if (error != null || code == null) {

            return result("cancel");

        }

        // 2. state 확인 (아까 저장한 값과 다르면 위조된 요청)
        HttpSession oldSession = request.getSession(false);
        String savedState = (oldSession == null) ? null : (String) oldSession.getAttribute(stateKey);

        if (savedState == null || !savedState.equals(state)) {

            return result("invalid");

        }

        try {

            // 3. 네이버/카카오에서 회원 정보 받아서 → 기존 회원이면 로그인
            UserOAuthVO user = loginAction.login();

            // 3-1. 🛟 기록 지키기 (142): 손님으로 쓰던 사람이 소셜 로그인 → 손님 계정이 그 소셜 회원이 됨 (회원 번호가 같아 기록이 그대로)
            UserLoginVO current = (UserLoginVO) oldSession.getAttribute(UserLoginController.LOGIN_USER);
            if (current != null && guestService.isGuest(current.getId())) {

                // 이 소셜 계정으로 이미 가입한 회원이 있으면 합치지 않음 → 손님은 그대로 두고 알려 줌
                if (user.getId() != null) return result("guest_exists");

                if (!guestService.link(current.getId(), user.getEmail(), user.getProvider(), user.getProviderId())) return result("fail");

                oldSession.invalidate();
                HttpSession linked = request.getSession(true);
                current.setProvider(user.getProvider());
                linked.setAttribute(UserLoginController.LOGIN_USER, current);
                keepLoginService.revokeAll(current.getId());   // 손님 때 1년짜리 열쇠는 버리고 일반 회원 열쇠로
                keepLoginService.issue(current.getId(), response);
                return result("linked");

            }

            // 4. 세션 고정 공격 방지: 기존 세션 버리고 새로 만들기
            oldSession.invalidate();
            HttpSession session = request.getSession(true);

            // 4-1. ✅ 처음 온 사람: 아직 가입시키지 않고 10분 동안 세션에 두고 약관 동의 화면으로
            if (user.getId() == null) {

                session.setAttribute(PENDING_OAUTH, user);
                session.setAttribute(PENDING_OAUTH_AT, System.currentTimeMillis());
                return result("consent");

            }

            // 5. 일반 로그인과 "같은 이름(LOGIN_USER), 같은 모양(UserLoginVO)"으로 저장
            //    → 상단바의 /api/user/me 가 코드 수정 없이 소셜 회원도 알아봄
            UserLoginVO loginUser = toLoginUser(user);
            session.setAttribute(UserLoginController.LOGIN_USER, loginUser);

            // 6. 🔑 로그인 유지 표 발급 (서버가 다시 켜져도 풀리지 않게)
            keepLoginService.issue(loginUser.getId(), response);

            return result("success");

        } catch (IllegalArgumentException e) {

            // email_exists, email_missing
            return result(e.getMessage());

        } catch (Exception e) {

            log.error("소셜 로그인 실패 ({})", stateKey, e);
            return result("fail");

        }

    }

    // 프론트 결과 페이지로 이동 (/oauth/result?status=...)
    private ResponseEntity<Void> result(String status) {

        return redirect(frontendUrl + "/oauth/result?status=" + status);

    }

    // 다른 주소로 이동시키는 응답 (HTTP 302)
    private ResponseEntity<Void> redirect(String url) {

        return ResponseEntity.status(HttpStatus.FOUND)
                .location(URI.create(url))
                .build();

    }

    // 세션에 넣을 "로그인 회원" 모양으로 바꾸기 (일반 로그인과 같은 UserLoginVO)
    private UserLoginVO toLoginUser(UserOAuthVO user) {

        UserLoginVO loginUser = new UserLoginVO();
        loginUser.setId(user.getId());
        loginUser.setEmail(user.getEmail());
        loginUser.setNickname(user.getNickname());
        loginUser.setRole(user.getRole());

        return loginUser;

    }
}
```

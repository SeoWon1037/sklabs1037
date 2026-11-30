key: src-ops-retiredguard
title: RetiredGuard.java
topics: spring, ops
links: code-ops
---
파일: backend/src/main/java/com/sklabs1037/sklabs1037/ops/config/RetiredGuard.java

```java
package com.sklabs1037.sklabs1037.ops.config;

import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import jakarta.servlet.http.HttpSession;
import com.sklabs1037.sklabs1037.user.controller.UserLoginController;
import com.sklabs1037.sklabs1037.user.vo.UserLoginVO;
import org.springframework.context.annotation.Configuration;
import org.springframework.core.Ordered;
import org.springframework.web.servlet.HandlerInterceptor;
import org.springframework.web.servlet.config.annotation.InterceptorRegistry;
import org.springframework.web.servlet.config.annotation.WebMvcConfigurer;

import java.nio.charset.StandardCharsets;

/**
 * 🚪 닫은 기능 API → 410 Gone (ProductScope.RETIRED_API)
 * - 관리자 혼자만(ADMIN_API: 세컨드 브레인) · 둘만(PRIVATE_API: 커플) 쓰는 기능은 여기서 403
 * - 다른 지킴이(요청 제한 · 체험)보다 먼저 봄 → 닫은 기능은 DB · 외부 API를 아예 건드리지 않음
 */
@Configuration
public class RetiredGuard implements WebMvcConfigurer, HandlerInterceptor {

    private static final byte[] BODY = "{\"success\":false,\"retired\":true,\"message\":\"더 이상 제공하지 않는 기능이에요.\"}"
            .getBytes(StandardCharsets.UTF_8);

    private static final byte[] PRIVATE_BODY = "{\"success\":false,\"message\":\"사용할 수 없는 기능이에요.\"}"
            .getBytes(StandardCharsets.UTF_8);

    @Override
    public void addInterceptors(InterceptorRegistry registry) {

        registry.addInterceptor(this).addPathPatterns("/api/**").order(Ordered.HIGHEST_PRECEDENCE);

    }

    @Override
    public boolean preHandle(HttpServletRequest request, HttpServletResponse response, Object handler) throws Exception {

        String uri = request.getRequestURI();

        // 관리자 혼자만 쓰는 기능 (세컨드 브레인): 관리자가 아니면 403
        if (ProductScope.adminApi(uri)) {

            HttpSession session = request.getSession(false);
            UserLoginVO user = (session == null) ? null : (UserLoginVO) session.getAttribute(UserLoginController.LOGIN_USER);

            if (user != null && "ADMIN".equals(user.getRole())) return true;

            response.setStatus(403);
            response.setContentType("application/json;charset=UTF-8");
            response.getOutputStream().write(PRIVATE_BODY);
            return false;

        }

        // 둘만 쓰는 기능: 관리자 + 지정한 회원만 (그 밖에는 403). 어떤 회원이든 접근 여부 확인(access)은 통과
        if (ProductScope.privateApi(uri) && !uri.equals("/api/couple/access")) {

            HttpSession session = request.getSession(false);
            UserLoginVO user = (session == null) ? null : (UserLoginVO) session.getAttribute(UserLoginController.LOGIN_USER);

            if (user != null && ProductScope.canUsePrivate(user.getId(), user.getRole())) return true;

            response.setStatus(403);
            response.setContentType("application/json;charset=UTF-8");
            response.getOutputStream().write(PRIVATE_BODY);
            return false;

        }

        if (!ProductScope.retiredApi(uri)) return true;

        response.setStatus(410);
        response.setContentType("application/json;charset=UTF-8");
        response.getOutputStream().write(BODY);
        return false;

    }
}
```

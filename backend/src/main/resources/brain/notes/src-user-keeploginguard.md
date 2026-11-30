key: src-user-keeploginguard
title: KeepLoginGuard.java
topics: spring, user
links: code-user
---
파일: backend/src/main/java/com/sklabs1037/sklabs1037/user/keep/KeepLoginGuard.java

```java
package com.sklabs1037.sklabs1037.user.keep;

import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import jakarta.servlet.http.HttpSession;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.context.annotation.Configuration;
import org.springframework.web.servlet.HandlerInterceptor;
import org.springframework.web.servlet.config.annotation.InterceptorRegistry;
import org.springframework.web.servlet.config.annotation.WebMvcConfigurer;

/**
 * 🔑 로그인 유지: 모든 /api 요청이 컨트롤러에 닿기 전에, 세션이 비어 있고 표(쿠키)가 있으면 로그인 상태를 되살림
 * - 컨트롤러들은 지금처럼 세션의 LOGIN_USER만 보면 됨 (코드 수정 없음)
 * - 로그아웃 요청은 되살리지 않음 (어차피 지울 것이므로)
 * - 📲 토스 미니앱은 머리글 X-SKL-Key 로 같은 일 (142), 그 요청의 세션은 끝나면 버림
 */
@Configuration
public class KeepLoginGuard implements WebMvcConfigurer, HandlerInterceptor {

    @Autowired
    private KeepLoginService keepLoginService;

    @Override
    public void addInterceptors(InterceptorRegistry registry) {

        registry.addInterceptor(this).addPathPatterns("/api/**");

    }

    @Override
    public boolean preHandle(HttpServletRequest request, HttpServletResponse response, Object handler) {

        if (!"/api/user/logout".equals(request.getRequestURI())) keepLoginService.restore(request, response);
        return true;

    }

    // 📲 머리글 표(토스 미니앱)로 만든 세션은 요청이 끝나면 버림 → 쿠키를 못 받는 곳이라 다음 요청에 쓸 일이 없고, 메모리에 쌓이지 않게
    @Override
    public void afterCompletion(HttpServletRequest request, HttpServletResponse response, Object handler, Exception ex) {

        if (!Boolean.TRUE.equals(request.getAttribute(KeepLoginService.HEADER_AUTH))) return;
        HttpSession session = request.getSession(false);
        if (session != null) {
            try {
                session.invalidate();
            } catch (IllegalStateException ignored) {
                // 이미 버려진 세션 (로그아웃 등)
            }
        }

    }
}
```

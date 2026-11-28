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
import org.springframework.context.annotation.Configuration;
import org.springframework.core.Ordered;
import org.springframework.web.servlet.HandlerInterceptor;
import org.springframework.web.servlet.config.annotation.InterceptorRegistry;
import org.springframework.web.servlet.config.annotation.WebMvcConfigurer;

import java.nio.charset.StandardCharsets;

/**
 * 🚪 닫은 기능 API → 410 Gone (ProductScope.RETIRED_API)
 * - 다른 지킴이(요청 제한 · 체험)보다 먼저 봄 → 닫은 기능은 DB · 외부 API를 아예 건드리지 않음
 */
@Configuration
public class RetiredGuard implements WebMvcConfigurer, HandlerInterceptor {

    private static final byte[] BODY = "{\"success\":false,\"retired\":true,\"message\":\"더 이상 제공하지 않는 기능이에요.\"}"
            .getBytes(StandardCharsets.UTF_8);

    @Override
    public void addInterceptors(InterceptorRegistry registry) {

        registry.addInterceptor(this).addPathPatterns("/api/**").order(Ordered.HIGHEST_PRECEDENCE);

    }

    @Override
    public boolean preHandle(HttpServletRequest request, HttpServletResponse response, Object handler) throws Exception {

        if (!ProductScope.retiredApi(request.getRequestURI())) return true;

        response.setStatus(410);
        response.setContentType("application/json;charset=UTF-8");
        response.getOutputStream().write(BODY);
        return false;

    }
}
```

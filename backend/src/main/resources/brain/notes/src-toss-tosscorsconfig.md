key: src-toss-tosscorsconfig
title: TossCorsConfig.java
topics: spring, toss
links: code-toss
---
파일: backend/src/main/java/com/sklabs1037/sklabs1037/toss/config/TossCorsConfig.java

```java
package com.sklabs1037.sklabs1037.toss.config;

import org.springframework.beans.factory.annotation.Value;
import org.springframework.context.annotation.Configuration;
import org.springframework.web.servlet.config.annotation.CorsRegistry;
import org.springframework.web.servlet.config.annotation.WebMvcConfigurer;

import java.util.ArrayList;
import java.util.List;

/**
 * 📲 /api 를 부를 수 있는 화면 주소 (CORS)
 * - 앱인토스(토스 미니앱): 화면이 토스 도메인(…tossmini.com)에서 열려서 "다른 주소"에서 온 요청
 *   실제 서비스 https://{appName}.apps.tossmini.com · 콘솔 QR 테스트 https://{appName}.private-apps.tossmini.com
 * - ★ 우리 사이트 자기 주소도 꼭 넣어야 함 (124 장애 수정)
 *   브라우저는 같은 사이트의 POST에도 Origin: https://sklabs1037.com 을 붙이는데, 서버는 nginx 뒤(http · 내부 주소)라
 *   Spring이 "다른 주소에서 온 요청"으로 보고, 목록에 없으면 403 "Invalid CORS request"를 돌려줌
 *   → 119부터 사이트의 POST(알림 읽음 · 투표 · 주문 · 로그인 등)가 막혔던 원인. GET은 Origin이 없어서 됐음
 * - 사이트 주소: https://sklabs1037.com · https://www.sklabs1037.com + app.frontend-url(로컬이면 http://localhost:5173)
 * - 쿠키는 다른 주소로 보내지 않음 (allowCredentials false) — 같은 사이트 요청은 원래대로 쿠키가 감
 * - appName을 바꾸면 여기와 frontend/apps-in-toss.config.ts를 같이 고칠 것
 */
@Configuration
public class TossCorsConfig implements WebMvcConfigurer {

    public static final String APP_NAME = "sklabs1037";
    static final List<String> SITE = List.of("https://sklabs1037.com", "https://www.sklabs1037.com");

    @Value("${app.frontend-url:}")
    private String frontendUrl;

    // 토스 미니앱 주소 2개
    public static List<String> origins() {

        return List.of(
                "https://" + APP_NAME + ".apps.tossmini.com",
                "https://" + APP_NAME + ".private-apps.tossmini.com");

    }

    // 허용할 전체 주소 (토스 + 우리 사이트 + 설정의 화면 주소, 중복 없이, 끝의 / 제거)
    public static List<String> allowed(String frontendUrl) {

        List<String> out = new ArrayList<>(origins());
        out.addAll(SITE);
        if (frontendUrl != null && !frontendUrl.isBlank()) {
            String f = frontendUrl.strip().replaceAll("/+$", "");
            if (!f.contains("*") && !out.contains(f)) out.add(f);
        }
        return out;

    }

    @Override
    public void addCorsMappings(CorsRegistry registry) {

        registry.addMapping("/api/**")
                .allowedOrigins(allowed(frontendUrl).toArray(new String[0]))
                .allowedMethods("GET", "POST", "PUT", "DELETE", "OPTIONS")
                .allowedHeaders("*")
                .allowCredentials(false)
                .maxAge(3600);

    }
}
```

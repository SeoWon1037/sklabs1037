key: src-toss-tosscorsconfig
title: TossCorsConfig.java
topics: spring, toss
links: code-toss
---
파일: backend/src/main/java/com/sklabs1037/sklabs1037/toss/config/TossCorsConfig.java

```java
package com.sklabs1037.sklabs1037.toss.config;

import org.springframework.context.annotation.Configuration;
import org.springframework.web.servlet.config.annotation.CorsRegistry;
import org.springframework.web.servlet.config.annotation.WebMvcConfigurer;

import java.util.List;

/**
 * 📲 앱인토스(토스 미니앱) 화면이 우리 서버(/api)를 부를 수 있게 허용 (CORS)
 * - 미니앱 화면은 토스 도메인(…tossmini.com)에서 열려서, 우리 서버(sklabs1037.com) 입장에서는 "다른 주소"에서 온 요청
 * - 허용 주소(공식 문서, SDK 3.1 이상): 실제 서비스 https://{appName}.apps.tossmini.com · 콘솔 QR 테스트 https://{appName}.private-apps.tossmini.com
 * - 그 밖의 주소는 막힘 (지금 사이트 sklabs1037.com 은 같은 주소라 CORS와 무관)
 * - 쿠키는 허용하지 않음 (allowCredentials false) — 미니앱의 로그인은 쿠키가 아니라 토큰으로 할 예정 (토스 로그인 번들)
 * - appName을 바꾸면(앱인토스 콘솔 등록 이름) 여기와 frontend/apps-in-toss.config.ts를 같이 고칠 것
 */
@Configuration
public class TossCorsConfig implements WebMvcConfigurer {

    public static final String APP_NAME = "sklabs1037";

    public static List<String> origins() {

        return List.of(
                "https://" + APP_NAME + ".apps.tossmini.com",
                "https://" + APP_NAME + ".private-apps.tossmini.com");

    }

    @Override
    public void addCorsMappings(CorsRegistry registry) {

        registry.addMapping("/api/**")
                .allowedOrigins(origins().toArray(new String[0]))
                .allowedMethods("GET", "POST", "PUT", "DELETE", "OPTIONS")
                .allowedHeaders("*")
                .allowCredentials(false)
                .maxAge(3600);

    }
}
```

key: src-client-claudeapiclient
title: ClaudeApiClient.java
topics: spring, client
links: code-client
---
파일: backend/src/main/java/com/sklabs1037/sklabs1037/client/ClaudeApiClient.java

```java
package com.sklabs1037.sklabs1037.client;

import com.sklabs1037.sklabs1037.ops.service.AiUsageService;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.core.ParameterizedTypeReference;
import org.springframework.http.MediaType;
import org.springframework.stereotype.Component;
import org.springframework.web.client.RestClient;
import org.springframework.web.client.RestClientResponseException;

import java.util.HashMap;
import java.util.List;
import java.util.Map;

/**
 * Claude API 클라이언트 (LLM 호출 담당)
 * - POST https://api.anthropic.com/v1/messages
 * - 질문(messages) + 쓸 수 있는 도구 목록(tools)을 보내면
 *   Claude가 "답변" 또는 "이 도구를 써줘(tool_use)"를 돌려줌
 * - 도구가 필요 없는 호출(뉴스 요약 등)은 tools 에 null 을 넘기면 됨
 * - 💸 AI 비용 안전장치: 부르기 전 한도 확인(넘으면 AiBudgetException), 부른 뒤 토큰 수로 비용 기록 (AiUsageService)
 *   → 모든 AI 기능이 이 한 곳을 지나가서 기능마다 따로 막을 필요가 없음
 */
@Component
public class ClaudeApiClient {

    private static final String MESSAGES_URL = "https://api.anthropic.com/v1/messages";
    private static final String API_VERSION  = "2023-06-01";

    private static final ParameterizedTypeReference<Map<String, Object>> MAP_TYPE =
            new ParameterizedTypeReference<>() {};

    @Value("${anthropic.api-key}")
    private String apiKey;

    @Value("${anthropic.model}")
    private String model;

    @Value("${anthropic.max-tokens}")
    private int maxTokens;

    @Autowired
    private AiUsageService aiUsageService;

    private final RestClient restClient = RestClients.withTimeout("CLAUDE", 120);   // 긴 답변도 있어서 120초

    // 키가 설정돼 있는지
    public boolean isConfigured() {

        return apiKey != null && !apiKey.isBlank();

    }

    // 메시지 보내기 → Claude 응답 전체 (content, stop_reason 등)
    public Map<String, Object> createMessage(String system,
                                             List<Map<String, Object>> tools,
                                             List<Map<String, Object>> messages) {

        return createMessage(system, tools, messages, null, maxTokens);

    }

    // 정해진 도구 하나를 반드시 쓰게 해서 "정해진 모양의 JSON"으로 답을 받기 (뷰티 랩 성분 읽기, 기획 브리프)
    // - toolChoice: {"type":"tool","name":"도구 이름"}
    // - 이미지(사진)는 messages의 content에 {"type":"image","source":{...base64}} 블록으로 넣음
    public Map<String, Object> createMessage(String system,
                                             List<Map<String, Object>> tools,
                                             List<Map<String, Object>> messages,
                                             Map<String, Object> toolChoice,
                                             int maxTokensOverride) {

        Map<String, Object> body = new HashMap<>();
        body.put("model", model);
        body.put("max_tokens", maxTokensOverride > 0 ? maxTokensOverride : maxTokens);
        body.put("system", system);
        body.put("messages", messages);

        // 도구가 있을 때만 보냄
        if (tools != null && !tools.isEmpty()) {
            body.put("tools", tools);
        }

        if (toolChoice != null) {
            body.put("tool_choice", toolChoice);
        }

        // 💸 한도 확인 (넘었으면 여기서 멈춤, Claude를 부르지 않음)
        aiUsageService.check();
        String feature = AiUsageService.feature(StackWalker.getInstance().walk(f -> f.limit(12).toArray(StackWalker.StackFrame[]::new)));

        try {

            Map<String, Object> res = restClient.post()
                    .uri(MESSAGES_URL)
                    .header("x-api-key", apiKey)
                    .header("anthropic-version", API_VERSION)
                    .contentType(MediaType.APPLICATION_JSON)
                    .body(body)
                    .retrieve()
                    .body(MAP_TYPE);

            aiUsageService.record(feature, res, false);
            return res;

        } catch (RuntimeException e) {

            aiUsageService.record(feature, null, true);
            throw e;

        }

    }

    /**
     * 🔌 연결 시험 (관리자가 AI를 다시 켜기 전에): 아주 짧은 요청 하나로 키가 받아들여지는지
     * - 긴급 정지 중에도 보냄(한도 확인을 건너뜀). 답은 1토큰이라 비용은 거의 0
     * - 돌려주는 것: { ok, code(HTTP 상태, 연결 실패면 0), message(사람이 읽을 말) } — 키 값은 절대 넣지 않음
     */
    public Map<String, Object> ping() {

        Map<String, Object> out = new HashMap<>();
        if (!isConfigured()) {
            out.put("ok", false);
            out.put("code", 0);
            out.put("message", "서버에 API 키가 없어요. EC2 .env의 ANTHROPIC_API_KEY를 확인해 주세요.");
            return out;
        }

        Map<String, Object> body = new HashMap<>();
        body.put("model", model);
        body.put("max_tokens", 1);
        body.put("messages", List.of(Map.of("role", "user", "content", "ping")));

        try {
            restClient.post()
                    .uri(MESSAGES_URL)
                    .header("x-api-key", apiKey)
                    .header("anthropic-version", API_VERSION)
                    .contentType(MediaType.APPLICATION_JSON)
                    .body(body)
                    .retrieve()
                    .toBodilessEntity();
            out.put("ok", true);
            out.put("code", 200);
            out.put("message", "연결 정상 — API 키가 받아들여졌어요.");
        } catch (RestClientResponseException e) {
            int code = e.getStatusCode().value();
            out.put("ok", false);
            out.put("code", code);
            out.put("message", pingMessage(code));
        } catch (RuntimeException e) {
            out.put("ok", false);
            out.put("code", 0);
            out.put("message", "Claude 서버에 연결하지 못했어요. 잠시 뒤 다시 시험해 주세요.");
        }
        return out;

    }

    // 상태 코드 → 무엇을 고쳐야 하는지
    static String pingMessage(int code) {

        return switch (code) {
            case 401 -> "API 키가 거절됐어요(401). Console에서 새 키를 만들어 EC2 .env의 ANTHROPIC_API_KEY를 바꾸고 docker compose up -d backend 로 다시 띄워 주세요.";
            case 403 -> "이 키로는 쓸 수 없어요(403). Console에서 키의 권한 · 워크스페이스를 확인해 주세요.";
            case 400 -> "요청이 거절됐어요(400). 크레딧이 남았는지(Billing), 모델 이름(anthropic.model)이 맞는지 확인해 주세요.";
            case 404 -> "모델을 찾지 못했어요(404). anthropic.model 설정을 확인해 주세요.";
            case 429 -> "요청이 너무 많거나 사용 한도에 걸렸어요(429). 잠시 뒤 다시 시험해 주세요.";
            case 500, 502, 503, 529 -> "Claude 서버가 바빠요(" + code + "). 잠시 뒤 다시 시험해 주세요.";
            default -> "연결 시험 실패(" + code + ").";
        };

    }

}
```

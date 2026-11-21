key: update-114
title: 업데이트 114 · AI 다시 켜기 전 연결 시험
topics: spring, 업데이트, ai, ops, client
links: code-client, code-ops
---
## 요약
API 키 401로 멈춰 둔 AI를 다시 켤 때, 서버가 먼저 아주 짧은 요청으로 키를 확인하고 통과해야만 켜지게 함. 2026-11-21.

## 바뀐 스프링 코드
- ClaudeApiClient.ping(): max_tokens 1 요청, 한도 확인(check)을 건너뜀 → { ok, code, message } (키 값은 넣지 않음)
- ClaudeApiClient.pingMessage(code): 401 · 403 · 400 · 404 · 429 · 5xx 마다 무엇을 고칠지
- AiCostController: POST /api/admin/ai-cost/ping, 긴급 정지 → 다시 켜기는 ping 통과 시에만 (실패면 400 + 이유, 멈춘 채로)
- StatusService: 긴급 정지면 "현재 보류 중이에요 (관리자 점검)" (예전엔 한도 초과와 같은 문구)

## 배운 점 · 설계
- 되돌릴 수 있는 일이라도 "켜자마자 실패 메일이 쏟아지는" 일은 먼저 확인하고 함
- 401은 코드 버그가 아니라 설정 문제 → 오류 문구에 고칠 곳(EC2 .env, docker compose up -d)을 바로 적음
- RestClientResponseException.getStatusCode().value() 로 상태 코드를 꺼내 사람이 읽을 말로 바꿈

```java
if (!pause && aiUsageService.paused()) {
    Map<String, Object> ping = claudeApiClient.ping();
    if (!Boolean.TRUE.equals(ping.get("ok"))) {
        return ResponseEntity.badRequest().body(…"아직 켜지 않았어요. " + ping.get("message"));
    }
}
```

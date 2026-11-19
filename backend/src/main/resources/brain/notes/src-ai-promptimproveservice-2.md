key: src-ai-promptimproveservice-2
title: PromptImproveService.java (2/2)
topics: spring, ai
links: code-ai
---
파일: backend/src/main/java/com/sklabs1037/sklabs1037/ai/service/PromptImproveService.java · 2/2

```java
        String name = String.valueOf(tool.get("name"));
        Map<String, Object> response = claudeApiClient.createMessage(system, List.of(tool),
                List.of(Map.of("role", "user", "content", userText)), Map.of("type", "tool", "name", name), maxTokens);

        Object content = response == null ? null : response.get("content");

        if (content instanceof List<?> list) {
            for (Object block : list) {
                if (block instanceof Map<?, ?> b && "tool_use".equals(b.get("type")) && name.equals(b.get("name"))
                        && b.get("input") instanceof Map<?, ?> input) {
                    return (Map<String, Object>) input;
                }
            }
        }

        throw new IllegalStateException("AI가 " + name + " 양식으로 답하지 않았습니다.");

    }

    private String json(Object o) {

        try {
            return o == null ? null : jsonMapper.writeValueAsString(o);
        } catch (Exception e) {
            return null;
        }

    }

    private Object parse(String json) {

        if (json == null || json.isBlank()) return List.of();

        try {
            return jsonMapper.readValue(json, Object.class);
        } catch (Exception e) {
            return List.of();
        }

    }

    private static int clampScore(Object o) {

        try {
            return Math.max(1, Math.min(10, (int) Math.round(Double.parseDouble(String.valueOf(o)))));
        } catch (NumberFormatException e) {
            return 5;
        }

    }

    private static String str(Object o) {

        return o == null ? "" : String.valueOf(o);

    }

    private static String cut(String s, int max) {

        if (s == null) return "";

        return s.length() <= max ? s : s.substring(0, max) + "…";

    }
}
```

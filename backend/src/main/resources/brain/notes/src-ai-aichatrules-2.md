key: src-ai-aichatrules-2
title: AiChatRules.java (2/2)
topics: spring, ai
links: code-ai
---
파일: backend/src/main/java/com/sklabs1037/sklabs1037/ai/service/AiChatRules.java · 2/2

```java
        String key = day + ":" + ip;
        int used = counts.getOrDefault(key, 0);
        if (used >= ANON_DAILY) return false;
        counts.put(key, used + 1);
        return true;

    }
}
```

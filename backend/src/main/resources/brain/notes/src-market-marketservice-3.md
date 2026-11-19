key: src-market-marketservice-3
title: MarketService.java (3/3)
topics: spring, market
links: code-market
---
파일: backend/src/main/java/com/sklabs1037/sklabs1037/market/service/MarketService.java · 3/3

```java
            }

            Map<String, Object> p = new HashMap<>();
            p.put("contentType", type);
            p.put("bytes", data.length);
            p.put("data", data);
            p.put("thumb", thumb);
            out.add(p);
        }
        return out;

    }

    private static Map<String, Object> toRow(Draft d) {

        Map<String, Object> row = new HashMap<>();
        row.put("category", d.category());
        row.put("title", d.title());
        row.put("price", d.price());
        row.put("description", d.description());
        row.put("cond", d.cond());
        row.put("tradeType", d.tradeType());
        row.put("region", d.region());
        return row;

    }

    private static List<Map<String, Object>> decorate(List<Map<String, Object>> rows) {

        List<Map<String, Object>> out = new ArrayList<>();
        for (Map<String, Object> r : rows) out.add(decorateOne(r));
        return out;

    }

    // 화면용: 이름 붙이기 + 목록 그림 주소
    static Map<String, Object> decorateOne(Map<String, Object> r) {

        Map<String, Object> m = new LinkedHashMap<>(r);
        m.put("categoryName", MarketRules.CATEGORIES.getOrDefault(String.valueOf(r.get("category")), "기타"));
        m.put("condName", MarketRules.CONDITIONS.getOrDefault(String.valueOf(r.get("cond")), ""));
        m.put("tradeName", MarketRules.TRADE_TYPES.getOrDefault(String.valueOf(r.get("tradeType")), ""));
        m.put("statusName", MarketRules.STATUSES.getOrDefault(String.valueOf(r.get("status")), ""));
        m.put("thumb", r.get("photoId") == null ? null : "/api/market/photos/" + r.get("photoId") + "?thumb=1");
        m.remove("photoId");
        return m;

    }

    private static Map<?, ?> toolInput(Map<String, Object> res) {

        if (res != null && res.get("content") instanceof List<?> blocks) {
            for (Object b : blocks) {
                if (b instanceof Map<?, ?> m && "tool_use".equals(m.get("type")) && m.get("input") instanceof Map<?, ?> in) return in;
            }
        }
        throw new IllegalStateException("AI가 글을 쓰지 못했어요. 잠시 후 다시 시도해주세요.");

    }

    private static Long num(Object o) {

        return o instanceof Number n ? n.longValue() : null;

    }
}
```

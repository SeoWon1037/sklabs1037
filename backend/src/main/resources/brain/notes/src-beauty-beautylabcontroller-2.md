key: src-beauty-beautylabcontroller-2
title: BeautyLabController.java (2/2)
topics: spring, beauty
links: code-beauty
---
파일: backend/src/main/java/com/sklabs1037/sklabs1037/beauty/controller/BeautyLabController.java · 2/2

```java
        List<IngredientVO> list = dictionary.search(query, query.isEmpty() ? 200 : 50);

        Map<String, Object> body = new HashMap<>();
        body.put("success", true);
        body.put("ingredients", list);
        body.put("total", dictionary.all().size());

        return ResponseEntity.ok(body);

    }

    // ============================================
    // 내 기록
    // ============================================
    @GetMapping("/history")
    public ResponseEntity<Map<String, Object>> history(HttpServletRequest request) {

        Long userId = getLoginUserId(request);

        Map<String, Object> body = new HashMap<>();
        body.put("success", true);
        body.put("loggedIn", userId != null);
        body.put("limit", BeautyLabService.DAILY_LIMIT);

        if (userId == null) return ResponseEntity.ok(body);

        try {

            body.put("logs", beautyLabService.myLogs(userId));
            body.put("remainingAnalyze", beautyLabService.remaining(userId, "ANALYZE"));
            body.put("remainingBrief", beautyLabService.remaining(userId, "BRIEF"));
            body.put("remainingCompare", beautyLabService.remaining(userId, "COMPARE"));
            body.put("remainingAdcopy", adCopyService.remaining(userId));

            return ResponseEntity.ok(body);

        } catch (Exception e) {

            log.error("뷰티 랩 기록 조회 오류", e);
            return fail(HttpStatus.INTERNAL_SERVER_ERROR, "기록을 불러오지 못했어요.");

        }

    }

    @GetMapping("/history/{logId}")
    public ResponseEntity<Map<String, Object>> historyOne(@PathVariable Long logId, HttpServletRequest request) {

        Long userId = getLoginUserId(request);
        if (userId == null) return fail(HttpStatus.UNAUTHORIZED, "로그인 후 이용할 수 있습니다.");

        try {

            Map<String, Object> result = beautyLabService.myLog(userId, logId);
            if (result == null) return fail(HttpStatus.NOT_FOUND, "기록을 찾을 수 없어요.");

            Map<String, Object> body = new LinkedHashMap<>(result);
            body.put("success", true);

            return ResponseEntity.ok(body);

        } catch (Exception e) {

            log.error("뷰티 랩 기록 조회 오류: {}", logId, e);
            return fail(HttpStatus.INTERNAL_SERVER_ERROR, "기록을 불러오지 못했어요.");

        }

    }

    // ============================================
    // 공통
    // ============================================

    @SuppressWarnings("unchecked")
    private Long getLoginUserId(HttpServletRequest request) {

        HttpSession session = request.getSession(false);
        if (session == null) return null;

        Object loginUser = session.getAttribute(UserLoginController.LOGIN_USER);
        if (loginUser == null) return null;

        Map<String, Object> map = jsonMapper.convertValue(loginUser, Map.class);
        Object id = map.get("id");

        return (id instanceof Number n) ? n.longValue() : null;

    }

    private ResponseEntity<Map<String, Object>> fail(HttpStatus status, String message) {

        Map<String, Object> body = new HashMap<>();
        body.put("success", false);
        body.put("message", message);

        return ResponseEntity.status(status).body(body);

    }
}
```

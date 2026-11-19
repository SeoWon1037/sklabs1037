key: src-beauty-beautylabservice-2
title: BeautyLabService.java (2/2)
topics: spring, beauty
links: code-beauty
---
파일: backend/src/main/java/com/sklabs1037/sklabs1037/beauty/service/BeautyLabService.java · 2/2

```java
                        skinCautions.add(c);
                    }

                }

            } else {

                String role = items.get(i)[1];
                row.put("aiRole", role.isEmpty() ? null : role);   // 사전에 없을 때만, "AI 추정"으로 표시

            }

            rows.add(row);

        }

        // 한눈에 보는 요약 문장 (규칙으로 만듦)
        List<String> highlights = new ArrayList<>();

        List<String> top = items.subList(0, Math.min(5, items.size())).stream().map(x -> x[0]).toList();
        highlights.add("앞쪽 성분일수록 많이 들어 있어요. 이 제품의 바탕(앞쪽 " + top.size() + "개): " + String.join(", ", top));

        functional.forEach((type, names) -> highlights.add(
                type + " 기능성 고시 성분이 들어 있어요: " + String.join(", ", names)
                        + " (포장에 '기능성화장품' 표시가 있어야 효능을 인정받은 제품이에요)"));

        if (!allergens.isEmpty()) {
            highlights.add("알레르기 유발 가능 착향제 " + allergens.size() + "개(" + String.join(", ", allergens) + ")가 표시돼 있어요.");
        }

        if (fragrance) highlights.add("향료가 들어 있어요. 향에 민감하다면 무향 제품도 비교해보세요.");
        if (!fragrance && allergens.isEmpty()) highlights.add("향료와 알레르기 유발 가능 착향제가 표시돼 있지 않아요.");

        highlights.add(preservatives.isEmpty()
                ? "사전에 있는 방부제는 보이지 않아요. (1,2-헥산다이올 같은 방부 보조 성분으로 대신하는 제품도 많아요)"
                : "방부제: " + String.join(", ", preservatives));

        if (skinType != null) {
            highlights.add(skinCautions.isEmpty()
                    ? skinType + " 피부에 특히 주의가 필요한 성분은 사전 기준으로 보이지 않아요."
                    : skinType + " 피부라면 " + skinCautions.size() + "개 성분을 확인해보세요.");
        }

        Map<String, Object> result = new LinkedHashMap<>();
        result.put("count", items.size());
        result.put("matchedCount", matched);
        result.put("highlights", highlights);
        result.put("functional", functional);
        result.put("allergens", allergens);
        result.put("fragrance", fragrance);
        result.put("skinCautions", skinCautions);
        result.put("categories", categories);
        result.put("ingredients", rows);

        return result;

    }

    // ============================================
    // 2. 기획 브리프
    // ============================================
    public Map<String, Object> brief(Long userId, String request) {

        checkLimit(userId, "BRIEF");
        if (!claudeApiClient.isConfigured()) throw new IllegalStateException("AI 기능이 설정되지 않았습니다.");

        Map<String, Object> response = claudeApiClient.createMessage(BRIEF_PROMPT, List.of(WRITE_BRIEF_TOOL),
                List.of(Map.of("role", "user", "content", request)),
                Map.of("type", "tool", "name", "write_brief"), 3000);

        Map<String, Object> b = toolInput(response, "write_brief");

        // AI가 준 값 정리 (모양·길이 고정)
        Map<String, Object> brief = new LinkedHashMap<>();
        brief.put("productName", cut(str(b.get("productName")), 60));
        brief.put("category", cut(str(b.get("category")), 20));
        brief.put("target", cut(str(b.get("target")), 120));
        brief.put("skinTypes", strings(b.get("skinTypes"), 6, 10));
        brief.put("texture", cut(str(b.get("texture")), 120));
        List<String> benefits = strings(b.get("keyBenefits"), 6, 10).stream().filter(BENEFITS::contains).toList();
        brief.put("keyBenefits", benefits);
        brief.put("mustHave", strings(b.get("mustHave"), 10, 40));
        brief.put("avoid", strings(b.get("avoid"), 10, 40));
        brief.put("fragrance", cut(str(b.get("fragrance")), 80));
        brief.put("volume", cut(str(b.get("volume")), 40));
        brief.put("targetPrice", cut(str(b.get("targetPrice")), 60));
        brief.put("packaging", cut(str(b.get("packaging")), 80));
        brief.put("claims", strings(b.get("claims"), 8, 60));
        brief.put("channel", cut(str(b.get("channel")), 60));
        brief.put("timeline", cut(str(b.get("timeline")), 60));
        brief.put("missingQuestions", strings(b.get("missingQuestions"), 8, 120));
        brief.put("summary", cut(str(b.get("summary")), 400));

        // 서버가 덧붙이는 것
        @SuppressWarnings("unchecked")
        List<String> avoid = (List<String>) brief.get("avoid");
        @SuppressWarnings("unchecked")
        List<String> skinTypes = (List<String>) brief.get("skinTypes");
        @SuppressWarnings("unchecked")
        List<String> mustHave = (List<String>) brief.get("mustHave");

        boolean sensitive = skinTypes.stream().anyMatch(s -> s.contains("민감"))
                || avoid.stream().anyMatch(a -> a.contains("향"));

        Set<String> avoidNames = avoidIngredients(avoid);

        brief.put("suggestions", suggest(benefits, avoidNames, sensitive));
        brief.put("mustHaveCheck", mustHave.stream().map(name -> {
            IngredientVO hit = dictionary.find(name);
            Map<String, Object> m = new LinkedHashMap<>();
            m.put("name", name);
            m.put("known", hit != null);
            m.put("description", hit == null ? null : hit.getDescription());
            m.put("functional", hit == null ? null : hit.getFunctional());
            return m;
        }).toList());
        brief.put("avoidIngredients", List.copyOf(avoidNames));
        brief.put("regulatory", regulatory(brief, benefits, sensitive, request));
        brief.put("request", request);

        String title = !str(brief.get("productName")).isEmpty() ? str(brief.get("productName")) : cut(request.replaceAll("\\s+", " "), 40);
        brief.put("logId", saveLog(userId, "BRIEF", "TEXT", title, null, brief));
        brief.put("remaining", Math.max(0, DAILY_LIMIT - countToday(userId, "BRIEF")));

        return brief;

    }

    // 효능별 추천 성분 (빼달라는 성분·민감성이면 알레르기 착향제 제외)
    private List<Map<String, Object>> suggest(List<String> benefits, Set<String> avoidNames, boolean sensitive) {

        List<Map<String, Object>> out = new ArrayList<>();

        for (String benefit : benefits) {

            List<Map<String, Object>> picks = new ArrayList<>();

            for (String name : BENEFIT_PICKS.getOrDefault(benefit, List.of())) {

                if (picks.size() >= 4) break;

                IngredientVO i = dictionary.find(name);
                if (i == null || avoidNames.contains(i.getNameKo())) continue;
                if (sensitive && ("Y".equals(i.getAllergenYn()) || (i.getCautionSkin() != null && i.getCautionSkin().contains("민감성")))) continue;

                Map<String, Object> p = new LinkedHashMap<>();
                p.put("name", i.getNameKo());
                p.put("description", i.getDescription());
                p.put("functional", i.getFunctional());
                picks.add(p);

            }

            if (!picks.isEmpty()) {
                Map<String, Object> group = new LinkedHashMap<>();
                group.put("benefit", benefit);
                group.put("ingredients", picks);
                out.add(group);
            }

        }

        return out;

    }

    // "향료 빼주세요", "파라벤 프리" → 사전 성분 이름
    private Set<String> avoidIngredients(List<String> avoid) {

        Set<String> names = new LinkedHashSet<>();

        for (String a : avoid) {

            AVOID_KEYWORDS.forEach((keyword, list) -> {
                if (a.contains(keyword)) names.addAll(list);
            });

            IngredientVO hit = dictionary.find(a);
            if (hit != null) names.add(hit.getNameKo());

            // 향료를 빼면 알레르기 착향제도 같이
            if (a.contains("향")) {
                dictionary.all().stream().filter(i -> "Y".equals(i.getAllergenYn())).forEach(i -> names.add(i.getNameKo()));
            }

        }

        return names;

    }

    // 규제·표시 확인 포인트 (확정 판단이 아니라 "확인할 것" 목록)
    private List<String> regulatory(Map<String, Object> brief, List<String> benefits, boolean sensitive, String request) {

        List<String> notes = new ArrayList<>();
        String claims = String.join(" ", strings(brief.get("claims"), 20, 100)) + " " + request;

        List<String> functional = benefits.stream().filter(b -> List.of("미백", "주름", "자외선차단").contains(b)).toList();
        if (!functional.isEmpty()) {
            notes.add(String.join("·", functional) + " 효능을 표방하려면 기능성화장품 심사 또는 보고가 필요해요. 고시 성분·함량 범위를 쓰면 보고로 간소화할 수 있어요.");
        }

        if (benefits.contains("트러블") || claims.contains("여드름")) {
            notes.add("'여드름성 피부 완화' 기능성은 씻어내는 제품(인체 세정용)에만 인정돼요. 바르는 제품은 '진정'·'피지 케어' 같은 일반 표현으로 검토해요.");
        }

        if (claims.contains("탈모")) {
            notes.add("탈모 증상 완화 기능성은 고시 성분(덱스판테놀, 비오틴, 엘-멘톨, 징크피리치온) 기준을 확인해요.");
        }

        if (sensitive) {
            notes.add("민감성 대상이라 향료와 알레르기 유발 가능 착향제 25종은 빼는 걸 권해요. 들어가면 씻어내지 않는 제품 0.001%, 씻어내는 제품 0.01% 초과 시 성분명을 표시해야 해요.");
        }

        if (claims.contains("천연") || claims.contains("유기농") || claims.contains("오가닉")) {
            notes.add("'천연화장품'·'유기농화장품' 표시는 식약처 인증 기준(함량 등)을 충족해야 해요.");
        }

        if (claims.contains("비건")) {
            notes.add("'비건'은 법정 인증이 아니라 민간 인증이에요. 쓰려는 인증 기관 기준을 확인해요.");
        }

        if (claims.contains("유아") || claims.contains("어린이") || claims.contains("키즈") || claims.contains("아기")) {
            notes.add("영유아·어린이용으로 표시·광고하면 제품별 안전성 자료를 작성·보관해야 해요.");
        }

        if (claims.contains("의약") || claims.contains("치료") || claims.contains("재생") || claims.contains("아토피")) {
            notes.add("'치료', '재생', 질병 이름 같은 의약품 오인 표현은 화장품 광고에 쓸 수 없어요. 문구를 다시 검토해요.");
        }

        if (notes.isEmpty()) notes.add("일반 화장품 기준으로 보여요. 광고 문구가 정해지면 표시·광고 기준을 한 번 더 확인해요.");

        return notes;

    }

    // ============================================
    // 기록
    // ============================================
    public List<BeautyLogVO> myLogs(Long userId) {

        BeautyLogVO param = new BeautyLogVO();
        param.setUserId(userId);
        param.setLimit(20);

        return beautyLabDao.selectMyLogs(param);

    }

    @SuppressWarnings("unchecked")
    public Map<String, Object> myLog(Long userId, Long logId) {

        BeautyLogVO param = new BeautyLogVO();
        param.setUserId(userId);
        param.setLogId(logId);

        BeautyLogVO saved = beautyLabDao.selectMyLog(param);
        if (saved == null) return null;

        Map<String, Object> result = jsonMapper.readValue(saved.getResultJson(), Map.class);
        result.put("kind", saved.getKind());
        result.put("logId", saved.getLogId());

        return result;

    }

    public int remaining(Long userId, String kind) {

        return Math.max(0, DAILY_LIMIT - countToday(userId, kind));

    }

    // ============================================
    // 공통
    // ============================================

    private void checkLimit(Long userId, String kind) {

        if (countToday(userId, kind) >= DAILY_LIMIT) {
            throw new IllegalArgumentException("오늘은 " + DAILY_LIMIT + "번까지 쓸 수 있어요. 내일 다시 시도해주세요.");
        }

    }

    private int countToday(Long userId, String kind) {

        BeautyLogVO param = new BeautyLogVO();
        param.setUserId(userId);
        param.setKind(kind);

        return beautyLabDao.countToday(param);

    }

    private Long saveLog(Long userId, String kind, String inputType, String title, Integer count, Map<String, Object> result) {

        try {

            BeautyLogVO vo = new BeautyLogVO();
            vo.setUserId(userId);
            vo.setKind(kind);
            vo.setInputType(inputType);
            vo.setTitle(cut(title, 200));
            vo.setItemCount(count);
            vo.setResultJson(jsonMapper.writeValueAsString(result));
            beautyLabDao.insertLog(vo);

            return vo.getLogId();

        } catch (Exception e) {

            // 기록 저장이 실패해도 결과는 보여줌
            log.warn("뷰티 랩 기록 저장 실패: {}", e.getMessage());
            return null;

        }

    }

    // 강제한 도구의 입력(JSON)만 꺼내기
    @SuppressWarnings("unchecked")
    private Map<String, Object> toolInput(Map<String, Object> response, String toolName) {

        Object content = response == null ? null : response.get("content");

        if (content instanceof List<?> blocks) {
            for (Object block : blocks) {
                if (block instanceof Map<?, ?> m && "tool_use".equals(m.get("type")) && toolName.equals(m.get("name"))
                        && m.get("input") instanceof Map<?, ?> input) {
                    return (Map<String, Object>) input;
                }
            }
        }

        throw new IllegalStateException("AI 응답에서 결과를 찾지 못했어요.");

    }

    // 붙여넣은 전성분 글 → 성분 이름 목록 (AI 호출 없음, 🧴 내 화장대에서도 같이 씀)
    static List<String> splitIngredients(String text) {

        List<String> names = new ArrayList<>();

        for (String part : SPLIT.split(stripLabel(text))) {
            String name = part.trim();
            if (name.length() > MAX_NAME) name = name.substring(0, MAX_NAME);
            if (!name.isEmpty()) names.add(name);
        }

        return names;

    }

    // "[전성분]", "전성분:" 같은 머리말 빼기
    private static String stripLabel(String text) {

        if (text == null) return "";

        return text.replaceFirst("^\\s*[\\[【(]?\\s*(전\\s*성분|성분|ingredients)\\s*[\\]】)]?\\s*[:：]?", "");

    }

    private List<String> strings(Object value, int maxItems, int maxLength) {

        if (!(value instanceof List<?> list)) return List.of();

        return list.stream()
                .map(this::str)
                .map(String::trim)
                .filter(s -> !s.isEmpty())
                .map(s -> cut(s, maxLength))
                .limit(maxItems)
                .toList();

    }

    private String str(Object value) {

        return value == null ? "" : String.valueOf(value);

    }

    private String cut(String text, int max) {

        if (text == null) return "";

        return text.length() > max ? text.substring(0, max) : text;

    }

    // 브리프 입력 형식
    private static Map<String, Object> briefProperties() {

        Map<String, Object> p = new LinkedHashMap<>();
        Map<String, Object> strArray = Map.of("type", "array", "items", Map.of("type", "string"));

        p.put("productName", Map.of("type", "string", "description", "가제 (요청에 없으면 특징을 살린 짧은 가제)"));
        p.put("category", Map.of("type", "string", "description", "스킨케어 / 메이크업 / 선케어 / 클렌징 / 헤어 / 바디 중 하나 + 제품 종류 (예: 스킨케어 - 크림)"));
        p.put("target", Map.of("type", "string", "description", "타깃 고객 (나이·성별·특징)"));
        p.put("skinTypes", Map.of("type", "array", "items", Map.of("type", "string"), "description", "대상 피부 타입 (민감성, 건성, 지성, 복합성, 여드름 등)"));
        p.put("texture", Map.of("type", "string", "description", "제형·사용감 (예: 가벼운 젤 크림, 끈적임 없음)"));
        p.put("keyBenefits", Map.of("type", "array", "items", Map.of("type", "string", "enum", BENEFITS), "description", "핵심 효능"));
        p.put("mustHave", Map.of("type", "array", "items", Map.of("type", "string"), "description", "꼭 넣고 싶은 성분"));
        p.put("avoid", Map.of("type", "array", "items", Map.of("type", "string"), "description", "빼달라는 성분·개념"));
        p.put("fragrance", Map.of("type", "string", "description", "향 (예: 무향, 은은한 플로럴)"));
        p.put("volume", Map.of("type", "string", "description", "용량 (요청에 없으면 빈 문자열)"));
        p.put("targetPrice", Map.of("type", "string", "description", "목표 원가·단가 (요청에 없으면 빈 문자열)"));
        p.put("packaging", Map.of("type", "string", "description", "용기 (예: 튜브, 펌프)"));
        p.put("claims", strArray);
        p.put("channel", Map.of("type", "string", "description", "판매 채널 (올리브영, 해외 등)"));
        p.put("timeline", Map.of("type", "string", "description", "출시 일정"));
        p.put("missingQuestions", Map.of("type", "array", "items", Map.of("type", "string"), "description", "브랜드에 되물을 질문 3~6개"));
        p.put("summary", Map.of("type", "string", "description", "연구소 전달용 한두 문장 요약"));

        return p;

    }
}
```

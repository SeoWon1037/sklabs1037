key: src-ai-aichatserviceimpl-2
title: AiChatServiceImpl.java (2/3)
topics: spring, ai
links: code-ai
---
파일: backend/src/main/java/com/sklabs1037/sklabs1037/ai/service/AiChatServiceImpl.java · 2/3

```java
                Map<String, Object> input = (Map<String, Object>) block.get("input");

                log.info("AI 도구 호출: {} {}", toolName, input);
                toolsUsed.add(describeTool(toolName, input));

                Map<String, Object> result = new HashMap<>();
                result.put("type", "tool_result");
                result.put("tool_use_id", block.get("id"));

                try {

                    // 로그인해야 하는 도구를 로그인 없이 부르면 실행하지 않고 "로그인 필요"만 알려줌 → AI가 로그인하라고 안내
                    boolean needLogin = AiChatRules.needsLogin(toolName, userId);
                    if (needLogin) loginRequired = true;
                    Object out;
                    if ("launch_program".equals(toolName)) {
                        // 🖥️ 서버는 실행하지 않음: 목록에 있는 이름인지 확인만 하고, 화면이 그 PC의 도우미에게 실행을 시킴
                        Map<String, Object> picked = AiChatRules.launch(input.get("name"), programs);
                        launch = String.valueOf(picked.get("launch"));
                        out = picked;
                    } else {
                        out = needLogin ? AiChatRules.loginRequired(toolName) : runTool(toolName, input, userId);
                    }
                    if (("open_page".equals(toolName) || "organize_memos".equals(toolName)) && out instanceof Map<?, ?> opened && opened.get("open") != null) navigate = String.valueOf(opened.get("open"));
                    if ("open_website".equals(toolName) && out instanceof Map<?, ?> site) openUrl = String.valueOf(site.get("openUrl"));
                    collectSources(toolName, input, out, sources);
                    // 기사 주소는 화면용 (AI에게는 안 보냄 → 토큰 절약)
                    result.put("content", jsonMapper.writeValueAsString(withoutLinks(out)));

                } catch (Exception e) {

                    // 도구 실패는 Claude에게 알려서 스스로 다른 방법을 찾게
                    log.warn("AI 도구 실패: {}", toolName, e);
                    result.put("content", "도구 실행 실패: " + e.getMessage());
                    result.put("is_error", true);

                }

                toolResults.add(result);

            }

            messages.add(Map.of("role", "user", "content", toolResults));

        }

        // 최대 횟수 안에 답을 못 끝낸 경우
        return new AgentResult("질문이 복잡해서 답변을 끝내지 못했어요. 조금 더 구체적으로 질문해주세요.", toolsUsed, sources, loginRequired, navigate, launch, openUrl);

    }

    // ============================================
    // 피드백 저장
    // ============================================
    @Override
    public boolean saveRating(AiChatVO vo) {

        return aiChatDao.updateRating(vo) > 0;

    }

    // ============================================
    // 답변 마무리: 결과 담기 + 대화 기록 저장
    // ============================================
    private AiChatVO finish(AiChatVO vo, String answer, List<String> toolsUsed) {

        vo.setAnswer(answer);
        vo.setToolsUsed(toolsUsed);
        vo.setToolsText(String.join(", ", toolsUsed));

        // 로그인하지 않은 사람의 질문은 기록하지 않음 (누구 것인지 모르고, 👍/👎도 받지 않음)
        if (vo.getUserId() == null) return vo;

        // 기록 저장이 실패해도 답변은 보여줘야 하니까 따로 처리 (chatId가 없으면 화면에서 피드백 버튼만 숨김)
        try {

            aiChatDao.insertChatLog(vo);

        } catch (Exception e) {

            log.warn("AI 대화 기록 저장 실패", e);

        }

        return vo;

    }

    // ============================================
    // 도구 실행
    // ============================================
    // userId: 질문한 회원 (내 포트폴리오 조회용, AI가 고를 수 없게 서버 세션 값만 사용)
    // ============================================
    // 🧾 답변 근거 모으기 (순수 계산, 테스트 가능)
    // - NEWS: 기사 제목 · 언론사 · 주소 (search_news)
    // - STOCK: 종목 화면 (시세·이력·문서를 본 종목)
    // - MOCK: 내 모의투자 계좌 / DATA: 순위·조건 검색 (주소 없음)
    // - 같은 것은 한 번만, 최대 8개
    // ============================================
    static final int MAX_SOURCES = 8;

    @SuppressWarnings("unchecked")
    static void collectSources(String tool, Map<String, Object> input, Object out, List<Map<String, Object>> sources) {

        List<Map<String, Object>> rows = out instanceof List<?> l ? (List<Map<String, Object>>) l : List.of();

        switch (tool) {
            case "search_news" -> rows.forEach(r -> {
                if (r.get("link") != null) addSource(sources, "NEWS", str(r.get("title")), str(r.get("press")), str(r.get("link")));
            });
            case "get_current_price", "get_price_history" -> {
                String sym = str(input.get("symbol"));
                if (!sym.isBlank()) addSource(sources, "STOCK", nameOf(sources, sym), sym, "/stock?symbol=" + sym);
            }
            case "find_stock" -> rows.stream().limit(1).forEach(r ->
                    addSource(sources, "STOCK", str(r.get("name")), str(r.get("symbol")), "/stock?symbol=" + str(r.get("symbol"))));
            case "search_stock_docs" -> rows.stream().limit(3).forEach(r ->
                    addSource(sources, "DOC", str(r.get("name")) + " · " + str(r.get("title")), str(r.get("symbol")), "/stock?symbol=" + str(r.get("symbol"))));
            case "get_my_mock_portfolio" -> addSource(sources, "MOCK", "내 모의투자 계좌", "", "/mock");
            case "add_plan", "list_plans" -> addSource(sources, "PLAN", "내 약속", "", "/plans");
            case "save_memo", "search_memos", "organize_memos" -> addSource(sources, "BRAIN", "세컨드 브레인", "", "/brain");
            case "search_market" -> {
                if (out instanceof Map<?, ?> m && m.get("items") instanceof List<?> items) {
                    items.stream().limit(5).forEach(o -> {
                        Map<String, Object> it = (Map<String, Object>) o;
                        addSource(sources, "MARKET", str(it.get("title")), str(it.get("price")) + "원", "/market/" + it.get("id"));
                    });
                }
            }
            case "get_weather" -> addSource(sources, "DATA", "오늘 날씨 (Open-Meteo 예보)", "", null);
            case "get_return_ranking" -> addSource(sources, "DATA", "수익률 순위 (" + input.get("days") + "거래일, 우리 DB 종가)", "", null);
            case "screen_stocks" -> addSource(sources, "DATA", "조건 검색 (우리 DB 종가·거래량)", "", null);
            default -> {
            }
        }

    }

    private static void addSource(List<Map<String, Object>> sources, String type, String title, String sub, String link) {

        if (sources.size() >= MAX_SOURCES || title == null || title.isBlank()) return;
        // 같은 주소(없으면 같은 제목)는 한 번만 · 종목은 이름을 나중에 알게 되면 채움
        for (Map<String, Object> s : sources) {
            boolean same = link != null ? link.equals(s.get("link")) : title.equals(s.get("title"));
            if (same) {
                if ("STOCK".equals(type) && String.valueOf(s.get("title")).equals(sub) && !title.equals(sub)) s.put("title", title);
                return;
            }
        }
        Map<String, Object> m = new LinkedHashMap<>();
        m.put("type", type);
        m.put("title", title.length() > 80 ? title.substring(0, 80) : title);
        m.put("sub", sub);
        m.put("link", link);
        sources.add(m);

    }

    // 앞에서 find_stock으로 이름을 알았으면 그 이름, 아니면 코드
    private static String nameOf(List<Map<String, Object>> sources, String symbol) {

        return sources.stream().filter(s -> "STOCK".equals(s.get("type")) && symbol.equals(s.get("sub")))
                .map(s -> String.valueOf(s.get("title"))).findFirst().orElse(symbol);

    }

    // AI에게 보낼 때는 기사 주소 빼기
    @SuppressWarnings("unchecked")
    static Object withoutLinks(Object out) {

        if (!(out instanceof List<?> l) || l.isEmpty() || !(l.get(0) instanceof Map<?, ?> first) || !first.containsKey("link")) return out;
        List<Map<String, Object>> copy = new ArrayList<>();
        for (Object o : l) {
            Map<String, Object> m = new LinkedHashMap<>((Map<String, Object>) o);
            m.remove("link");
            copy.add(m);
        }
        return copy;

    }

    // 🛍️ 장터에서 판매 중인 상품 찾기 (가격 조건은 여기서 거름)
    @SuppressWarnings("unchecked")
    private Map<String, Object> searchMarket(String query, Object maxPrice) {

        Long max = maxPrice instanceof Number n ? Long.valueOf(n.longValue()) : null;
        List<Map<String, Object>> rows = (List<Map<String, Object>>) marketService.list(null, query, null, true, false, 0).get("items");

        List<Map<String, Object>> items = new ArrayList<>();
        for (Map<String, Object> r : rows) {
            long price = r.get("price") instanceof Number n ? n.longValue() : 0;
            if (max != null && price > max) continue;
            Map<String, Object> m = new LinkedHashMap<>();
            m.put("id", r.get("id"));
            m.put("title", r.get("title"));
            m.put("price", price);
            m.put("region", r.get("region"));
            m.put("seller", r.get("sellerName"));
            items.add(m);
            if (items.size() >= 8) break;
        }

        Map<String, Object> result = new LinkedHashMap<>();
        result.put("items", items);
        result.put("note", "판매 중인 상품만. 가격 단위는 원, 0원은 무료 나눔. 더 보려면 중고거래 화면(/market)에서 검색.");
        return result;

    }

    private Object runTool(String toolName, Map<String, Object> input, Long userId) {

        switch (toolName) {

            case "find_stock": {

                AiStockVO param = new AiStockVO();
                param.setQuery(str(input.get("query")).trim());

                List<Map<String, Object>> list = new ArrayList<>();
                for (AiStockVO s : aiChatDao.selectStocks(param)) {
                    list.add(Map.of("symbol", s.getSymbol(), "name", s.getName(), "market", String.valueOf(s.getMarket())));
                }

                return list;

            }

            case "get_current_price": {

                return tossApiClient.getPrices(str(input.get("symbol")));

            }

            case "get_price_history": {

                int days = intValue(input.get("days"), 20, 1, 100);

                AiStockVO param = new AiStockVO();
                param.setSymbol(str(input.get("symbol")));
                param.setDays(days);

                List<Map<String, Object>> list = new ArrayList<>();
                for (AiStockVO p : aiChatDao.selectPriceHistory(param)) {
                    Map<String, Object> row = new LinkedHashMap<>();
                    row.put("date", p.getTradeDate().toString());
                    row.put("open", p.getOpenPrice());
                    row.put("high", p.getHighPrice());
                    row.put("low", p.getLowPrice());
                    row.put("close", p.getClosePrice());
                    row.put("volume", p.getVolume());
                    list.add(row);
                }

                return list;

            }

            case "get_return_ranking": {

                int days = intValue(input.get("days"), 20, 1, 99);   // DB에 100일치

                AiStockVO param = new AiStockVO();
                param.setDays(days);

                List<Map<String, Object>> list = new ArrayList<>();
                for (AiStockVO r : aiChatDao.selectReturnRanking(param)) {
                    Map<String, Object> row = new LinkedHashMap<>();
                    row.put("symbol", r.getSymbol());
                    row.put("name", r.getName());
                    row.put("startDate", r.getStartDate().toString());
                    row.put("startPrice", r.getStartPrice());
                    row.put("endDate", r.getEndDate().toString());
                    row.put("endPrice", r.getEndPrice());
                    row.put("returnRate", r.getReturnRate());
                    list.add(row);
                }

                return list;

            }

            case "search_stock_docs": {

                List<String> keywords = splitKeywords(input.get("query"));
                if (keywords.isEmpty()) return List.of();

                AiStockVO param = new AiStockVO();
                param.setKeywords(keywords);

                List<Map<String, Object>> list = new ArrayList<>();
                for (AiStockVO d : aiChatDao.searchDocs(param)) {
                    list.add(Map.of("symbol", d.getSymbol(), "name", d.getName(), "title", d.getTitle(), "content", d.getContent()));
                }

                return list;

            }

            case "search_news": {

                List<String> keywords = splitKeywords(input.get("query"));
                if (keywords.isEmpty()) return List.of();

                AiStockVO param = new AiStockVO();
                param.setKeywords(keywords);
                param.setDays(intValue(input.get("days"), 3, 1, 7));

                List<Map<String, Object>> list = new ArrayList<>();
                for (AiStockVO n : aiChatDao.searchNews(param)) {
                    Map<String, Object> row = new LinkedHashMap<>();
                    row.put("title", n.getTitle());
                    row.put("press", n.getPress());
                    row.put("publishedAt", n.getPubDate().toString());
                    row.put("stock", n.getName());
                    row.put("link", n.getLink());
                    list.add(row);
                }

                return list;

            }

            case "get_my_mock_portfolio": {

                if (userId == null) throw new IllegalArgumentException("로그인 정보가 없습니다.");

                Map<String, Object> account = mockTradeService.getAccount(userId);

                Map<String, Object> result = new LinkedHashMap<>();
                result.put("account", account.get("account"));
                result.put("holdings", account.get("holdings"));
                result.put("pendingOrders", account.get("pendingOrders"));
                result.put("recentTrades", mockTradeService.getTrades(userId, 1, 5).get("trades"));
                result.put("note", "가격 출처 LIVE=토스 현재가, CLOSE=최근 종가. 금액 단위는 원, 비율 단위는 %.");

                return result;

            }

            case "send_couple_heart": {

                // 받는 사람은 세션의 회원과 커플인 사람 (AI가 고를 수 없음). 커플이 아니거나 하루 한도면 예외 → AI가 이유를 전함
                if (userId == null) throw new IllegalArgumentException("로그인 정보가 없습니다.");
                return coupleService.heart(userId);

            }

            case "send_couple_message": {

                if (userId == null) throw new IllegalArgumentException("로그인 정보가 없습니다.");
                return coupleService.sendNote(userId, input.get("text"));

            }

            case "get_couple_info": {

                if (userId == null) throw new IllegalArgumentException("로그인 정보가 없습니다.");
                return coupleService.info(userId);

            }

            case "get_weather": {

                return voiceBriefService.weatherFor(input.get("region"));

            }

            case "add_plan": {

                if (userId == null) throw new IllegalArgumentException("로그인 정보가 없습니다.");
                Map<String, Object> plan = planService.add(userId, input.get("title"), input.get("date"), input.get("time"), input.get("place"),
                        com.sklabs1037.sklabs1037.plan.service.PlanRules.yes(input.get("shared")), com.sklabs1037.sklabs1037.plan.service.PlanRules.yes(input.get("weekly")));
                return Map.of("saved", plan, "reminders", "하루 전 오전 9시 · 당일 오전 9시");

            }

            case "list_plans": {

                if (userId == null) throw new IllegalArgumentException("로그인 정보가 없습니다.");
                return Map.of("plans", planService.upcoming(userId));

            }

            case "delete_plan": {

                if (userId == null) throw new IllegalArgumentException("로그인 정보가 없습니다.");
                int deleted = planService.delete(userId, input.get("id") instanceof Number n ? n.longValue() : null,
                        com.sklabs1037.sklabs1037.plan.service.PlanRules.yes(input.get("all")));
                return Map.of("deleted", deleted);

            }

            case "open_website": {

                return AiChatRules.website(input.get("site"), input.get("query"));

            }

            case "open_page": {

                return AiChatRules.openPage(input.get("page"));

            }

            case "save_memo": {

                if (userId == null) throw new IllegalArgumentException("로그인 정보가 없습니다.");
                Map<String, Object> note = brainService.create(userId, "RAW", null, input.get("text"), input.get("topics"), null);
                return Map.of("saved", Map.of("id", note.get("id"), "title", note.get("title"), "topics", note.get("topics")));

            }

            case "search_memos": {

                if (userId == null) throw new IllegalArgumentException("로그인 정보가 없습니다.");
                return Map.of("memos", brainService.search(userId, input.get("query")));

            }

            case "organize_memos": {

                if (userId == null) throw new IllegalArgumentException("로그인 정보가 없습니다.");
                Map<String, Object> wiki = brainService.organize(userId, input.get("query"));
```

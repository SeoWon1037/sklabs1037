key: src-ai-aichatserviceimpl-3
title: AiChatServiceImpl.java (3/3)
topics: spring, ai
links: code-ai
---
파일: backend/src/main/java/com/sklabs1037/sklabs1037/ai/service/AiChatServiceImpl.java · 3/3

```java
                // 화면이 이 주소로 이동해서 정리 문서를 보여 줌 (AgentResult.navigate)
                return Map.of("open", "/brain?note=" + wiki.get("id"), "title", wiki.get("title"), "memoCount", wiki.get("sourceCount"));

            }

            case "search_market": {

                return searchMarket(str(input.get("query")), input.get("max_price"));

            }

            case "screen_stocks": {

                AiScreenVO param = new AiScreenVO();
                String market = str(input.get("market")).toUpperCase();
                param.setMarket(Set.of("STOCK", "KOSPI", "KOSDAQ", "ETF", "ALL").contains(market) ? market : "STOCK");
                param.setDays(intValue(input.get("days"), 20, 1, 60));
                param.setMinReturn(decimal(input.get("min_return"), -100, 1000));
                param.setMaxReturn(decimal(input.get("max_return"), -100, 1000));
                param.setMinChange(decimal(input.get("min_change"), -30, 30));
                param.setMaxChange(decimal(input.get("max_change"), -30, 30));
                param.setMinCapEok(decimal(input.get("min_market_cap_eok"), 0, 100_000_000));
                param.setMaxCapEok(decimal(input.get("max_market_cap_eok"), 0, 100_000_000));
                param.setMinPrice(decimal(input.get("min_price"), 0, 100_000_000));
                param.setMaxPrice(decimal(input.get("max_price"), 0, 100_000_000));
                param.setMinUpStreak(input.get("min_up_streak") == null ? null : intValue(input.get("min_up_streak"), 1, 1, 20));
                param.setMinDownStreak(input.get("min_down_streak") == null ? null : intValue(input.get("min_down_streak"), 1, 1, 20));
                param.setMinVolumeRatio(decimal(input.get("min_volume_ratio"), 0, 100));
                param.setMaxFromHigh(decimal(input.get("max_from_high"), 0, 100));
                String sort = str(input.get("sort"));
                param.setSort(SCREEN_SORTS.contains(sort) ? sort : "return_desc");
                param.setLimit(intValue(input.get("limit"), 15, 1, 30));

                List<AiScreenVO> rows = aiChatDao.selectScreen(param);

                List<Map<String, Object>> list = new ArrayList<>();
                for (AiScreenVO r : rows) {
                    Map<String, Object> row = new LinkedHashMap<>();
                    row.put("symbol", r.getSymbol());
                    row.put("name", r.getName());
                    row.put("market", "ETF".equals(r.getSecurityType()) ? "ETF" : r.getStockMarket());
                    row.put("close", r.getClosePrice());
                    row.put("returnRate", r.getReturnRate());
                    row.put("changeRate", r.getChangeRate());
                    row.put("marketCapEok", r.getMarketCapEok());
                    row.put("upStreak", r.getUpStreak());
                    row.put("downStreak", r.getDownStreak());
                    row.put("volumeRatio", r.getVolumeRatio());
                    row.put("fromHigh", r.getFromHigh());
                    list.add(row);
                }

                Map<String, Object> result = new LinkedHashMap<>();
                result.put("matchCount", rows.isEmpty() ? 0 : rows.get(0).getMatchCount());
                result.put("baseDate", rows.isEmpty() ? null : String.valueOf(rows.get(0).getEndDate()));
                result.put("periodStart", rows.isEmpty() ? null : String.valueOf(rows.get(0).getStartDate()));
                result.put("periodDays", param.getDays());
                result.put("stocks", list);

                return result;

            }

            default:
                throw new IllegalArgumentException("알 수 없는 도구: " + toolName);

        }

    }

    // ============================================
    // 공통
    // ============================================

    // 도구 정의 만들기 (Claude가 이해하는 형식)
    private static Map<String, Object> tool(String name, String description,
                                            Map<String, Object> properties, List<String> required) {

        return Map.of(
                "name", name,
                "description", description,
                "input_schema", Map.of("type", "object", "properties", properties, "required", required)
        );

    }

    // 화면에 보여줄 도구 사용 기록 ("시세 이력 조회 (005930, 30일)")
    private String describeTool(String toolName, Map<String, Object> input) {

        return switch (toolName) {
            case "find_stock"         -> "종목 찾기 (" + str(input.get("query")) + ")";
            case "get_current_price"  -> "현재가 조회 (" + str(input.get("symbol")) + ")";
            case "get_price_history"  -> "시세 이력 조회 (" + str(input.get("symbol")) + ", " + input.get("days") + "일)";
            case "get_return_ranking" -> "수익률 순위 (" + input.get("days") + "거래일)";
            case "search_stock_docs"  -> "문서 검색 (" + str(input.get("query")) + ")";
            case "search_news"        -> "뉴스 검색 (" + str(input.get("query")) + ")";
            case "get_my_mock_portfolio" -> "내 모의투자 계좌 조회";
            case "send_couple_heart"  -> "💗 커플에게 하트 보내기";
            case "get_couple_info"    -> "💕 커플 정보 조회";
            case "send_couple_message" -> "💌 커플에게 한마디 보내기";
            case "get_weather"        -> "날씨 조회 (" + (str(input.get("region")).isBlank() ? "서울" : str(input.get("region"))) + ")";
            case "add_plan"           -> "🗓️ 약속 저장 (" + str(input.get("title")) + ")";
            case "list_plans"         -> "내 약속 조회";
            case "delete_plan"        -> "약속 지우기";
            case "launch_program"     -> "🖥️ 프로그램 실행 (" + str(input.get("name")) + ")";
            case "open_website"       -> "🌐 사이트 열기 (" + str(input.get("site")) + (str(input.get("query")).isBlank() ? "" : " · " + str(input.get("query"))) + ")";
            case "open_page"          -> "🧭 화면 열기 (" + str(input.get("page")) + ")";
            case "save_memo"          -> "🧠 메모 남기기";
            case "search_memos"       -> "🧠 메모 찾기 (" + str(input.get("query")) + ")";
            case "organize_memos"     -> "🧠 메모 정리 (" + str(input.get("query")) + ")";
            case "search_market"      -> "🛍️ 장터 검색 (" + str(input.get("query")) + ")";
            case "screen_stocks"      -> "조건 검색 (" + describeScreen(input) + ")";
            default                   -> toolName;
        };

    }

    // screen_stocks 입력 형식
    private static Map<String, Object> screenProperties() {

        Map<String, Object> p = new LinkedHashMap<>();
        p.put("market", Map.of("type", "string", "enum", List.of("STOCK", "KOSPI", "KOSDAQ", "ETF", "ALL"),
                "description", "STOCK=코스피+코스닥 주식(기본), ALL=주식+ETF"));
        p.put("days", Map.of("type", "integer", "description", "수익률·평균 거래량·최고가를 볼 기간 (거래일 1~60, 기본 20)"));
        p.put("min_return", Map.of("type", "number", "description", "기간 수익률 % 이상 (예: 10)"));
        p.put("max_return", Map.of("type", "number", "description", "기간 수익률 % 이하 (예: -10 → 10% 넘게 하락)"));
        p.put("min_change", Map.of("type", "number", "description", "최근 하루 등락률 % 이상"));
        p.put("max_change", Map.of("type", "number", "description", "최근 하루 등락률 % 이하"));
        p.put("min_market_cap_eok", Map.of("type", "number", "description", "시가총액 하한 (억 원, 1조=10000)"));
        p.put("max_market_cap_eok", Map.of("type", "number", "description", "시가총액 상한 (억 원)"));
        p.put("min_price", Map.of("type", "number", "description", "종가 하한 (원)"));
        p.put("max_price", Map.of("type", "number", "description", "종가 상한 (원)"));
        p.put("min_up_streak", Map.of("type", "integer", "description", "최근 연속 상승 일수 이상 (1~20)"));
        p.put("min_down_streak", Map.of("type", "integer", "description", "최근 연속 하락 일수 이상 (1~20)"));
        p.put("min_volume_ratio", Map.of("type", "number", "description", "최근 거래량 ÷ 기간 평균 거래량 이상 (거래량 급증, 예: 2)"));
        p.put("max_from_high", Map.of("type", "number", "description", "기간 최고 종가에서 몇 % 이내 (최고가 근처, 예: 3)"));
        p.put("sort", Map.of("type", "string", "enum", List.copyOf(new java.util.TreeSet<>(SCREEN_SORTS)),
                "description", "정렬 (기본 return_desc)"));
        p.put("limit", Map.of("type", "integer", "description", "보여줄 개수 (1~30, 기본 15)"));

        return p;

    }

    // 도구 사용 기록용 조건 요약 ("KOSDAQ, 20일, 연속상승≥3")
    private String describeScreen(Map<String, Object> input) {

        List<String> parts = new ArrayList<>();
        parts.add(str(input.getOrDefault("market", "STOCK")));
        if (input.get("days") != null) parts.add(input.get("days") + "일");
        input.forEach((k, v) -> {
            if (v != null && !Set.of("market", "days", "sort", "limit").contains(k)) parts.add(k + "=" + v);
        });

        return String.join(", ", parts);

    }

    // 숫자 입력 (없으면 null, min~max로 제한)
    private BigDecimal decimal(Object value, double min, double max) {

        double d;

        if (value instanceof Number n) {
            d = n.doubleValue();
        } else if (value instanceof String text && !text.isBlank()) {
            try {
                d = Double.parseDouble(text.trim());
            } catch (NumberFormatException e) {
                return null;
            }
        } else {
            return null;
        }

        if (Double.isNaN(d) || Double.isInfinite(d)) return null;
        d = Math.max(min, Math.min(d, max));

        return BigDecimal.valueOf(d);

    }

    // 검색어를 단어로 쪼개기 (2글자 이상, 최대 5개)
    private List<String> splitKeywords(Object query) {

        return Arrays.stream(str(query).trim().split("\\s+"))
                .filter(k -> k.length() >= 2)
                .limit(5)
                .toList();

    }

    // 숫자 입력 꺼내기 (없으면 기본값, min~max로 제한)
    private int intValue(Object value, int defaultValue, int min, int max) {

        int n = (value instanceof Number num) ? num.intValue() : defaultValue;

        return Math.max(min, Math.min(n, max));

    }

    // 응답에서 글자(text) 부분만 모으기
    private String extractText(List<Map<String, Object>> content) {

        StringBuilder sb = new StringBuilder();

        for (Map<String, Object> block : content) {
            if ("text".equals(block.get("type"))) {
                sb.append(block.get("text"));
            }
        }

        return sb.toString().trim();

    }

    // null 안전 문자열 변환
    private static String str(Object value) {

        return (value == null) ? "" : String.valueOf(value);

    }
}
```

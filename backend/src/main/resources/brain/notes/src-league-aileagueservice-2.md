key: src-league-aileagueservice-2
title: AiLeagueService.java (2/2)
topics: spring, league
links: code-league
---
파일: backend/src/main/java/com/sklabs1037/sklabs1037/league/service/AiLeagueService.java · 2/2

```java
                Map<String, Object> summary = (Map<String, Object>) account.get("account");
                Map<String, Object> rank = aiRows.get(t.getCode());

                List<Map<String, Object>> holdings = new ArrayList<>();
                for (Map<String, Object> h : (List<Map<String, Object>>) account.get("holdings")) {
                    Map<String, Object> m = new LinkedHashMap<>();
                    m.put("symbol", h.get("symbol"));
                    m.put("name", h.get("name"));
                    m.put("weight", h.get("weight"));
                    m.put("returnRate", h.get("returnRate"));
                    holdings.add(m);
                }
                holdings.sort(Comparator.comparing((Map<String, Object> m) -> num(m.get("weight"))).reversed());

                Map<String, Object> row = new LinkedHashMap<>();
                row.put("code", t.getCode());
                row.put("nickname", t.getNickname());
                row.put("label", style == null ? t.getCode() : style.label);
                row.put("persona", style == null ? "" : style.persona);
                row.put("rules", style == null ? null : Map.of(
                        "maxPositions", style.maxPositions, "maxWeightPct", style.maxWeightPct,
                        "minCashPct", style.minCashPct, "maxOrders", style.maxOrders));
                row.put("totalAsset", summary.get("totalAsset"));
                row.put("returnRate", summary.get("returnRate"));
                row.put("cashWeight", pct(num(summary.get("cash")), num(summary.get("totalAsset"))));
                row.put("rank", rank == null ? null : rank.get("rank"));
                row.put("holdings", holdings);
                row.put("points", history.get("points"));
                traders.add(row);

            }

            // ===== 사람 =====
            Map<String, Object> human = new LinkedHashMap<>();
            human.put("participants", humans.size());
            human.put("avgReturn", avg(humans.stream().map(r -> num(r.get("returnRate"))).toList()));
            human.put("best", humans.isEmpty() ? null : Map.of(
                    "nickname", humans.get(0).get("nickname"),
                    "returnRate", humans.get(0).get("returnRate"),
                    "rank", humans.get(0).get("rank")));

            // ===== 최근 일지 =====
            List<Map<String, Object>> logs = new ArrayList<>();

            for (AiLeagueVO l : aiLeagueDao.selectRecentLogs(RECENT_LOGS)) {

                Map<String, Object> m = new LinkedHashMap<>();
                m.put("logId", l.getLogId());
                m.put("code", l.getCode());
                m.put("nickname", l.getNickname());
                m.put("tradeDate", l.getTradeDate().toString());
                m.put("status", l.getStatus());
                m.put("marketView", l.getMarketView());
                m.put("diary", l.getDiary());
                m.put("orders", parseOrders(l.getOrdersJson()));
                logs.add(m);

            }

            Map<String, Object> result = new LinkedHashMap<>();
            result.put("traders", traders);
            result.put("aiAvgReturn", avg(traders.stream().map(r -> num(r.get("returnRate"))).toList()));
            result.put("human", human);
            result.put("participants", ranking.get("participants"));
            result.put("logs", logs);
            result.put("updatedAt", MockMarketHours.now().toString());

            cache = result;
            cachedAt = Instant.now();

            return result;

        }

    }

    // ============================================
    // 프롬프트
    // ============================================
    private static String systemPrompt(AiTraderStyle style) {

        return """
                너는 한국 주식 모의투자 리그에 참가한 AI 투자자 '%s'다. 사람 참가자들과 수익률로 경쟁한다.
                투자 철학: %s

                규칙
                - 주어진 후보 종목(시가총액 상위)과 지금 보유 종목 안에서만 고른다. 목록에 없는 종목코드는 쓰지 않는다.
                - 숫자 근거(수익률·변동성·비중·뉴스 제목)로 판단하고, 근거가 약하면 아무것도 하지 않는다.
                - 서버 규칙: 보유 종목 최대 %d개, 한 종목 최대 %d%%, 현금 최소 %d%% 유지, 하루 주문 최대 %d건. 넘는 주문은 서버가 버린다.
                - 일지는 투자 권유가 아니라 이 AI의 판단 기록이다. "무조건", "확실" 같은 말은 쓰지 않는다.
                - 반드시 decide_trades 도구로만 답한다.
                """.formatted(style.label, style.persona, style.maxPositions, style.maxWeightPct, style.minCashPct, style.maxOrders);

    }

    private static String buildPrompt(AiLeagueVO trader, AiTraderStyle style, LocalDate today,
                                      Map<String, Object> summary, List<Map<String, Object>> holdings,
                                      List<AiLeagueVO> universe, List<AiLeagueVO> stockNews, List<AiLeagueVO> marketNews) {

        StringBuilder sb = new StringBuilder();

        sb.append("오늘: ").append(today).append(" (장 시작 직후, 시장가로 체결)\n\n");

        sb.append("## 내 계좌\n");
        sb.append("총자산 ").append(won(summary.get("totalAsset")))
                .append(" / 현금 ").append(won(summary.get("cash")))
                .append(" / 시작 대비 ").append(summary.get("returnRate")).append("%\n");

        if (holdings.isEmpty()) {
            sb.append("보유 종목 없음 (첫 매매)\n");
        } else {
            sb.append("종목코드 | 이름 | 수량 | 평단 | 현재가 | 수익률 | 비중\n");
            for (Map<String, Object> h : holdings) {
                sb.append(h.get("symbol")).append(" | ").append(h.get("name")).append(" | ").append(h.get("quantity"))
                        .append(" | ").append(won(h.get("avgPrice"))).append(" | ").append(won(h.get("price")))
                        .append(" | ").append(h.get("returnRate")).append("% | ").append(h.get("weight")).append("%\n");
            }
        }

        sb.append("\n## 후보 종목 (시가총액 순)\n종목코드 | 이름 | 시장 | 종가 | 5일 | 20일 | 변동성(연) | 시총(억)\n");
        for (AiLeagueVO u : universe) {
            sb.append(u.getSymbol()).append(" | ").append(u.getName()).append(" | ").append(u.getMarket())
                    .append(" | ").append(won(u.getClosePrice())).append(" | ").append(pctText(u.getRet5()))
                    .append(" | ").append(pctText(u.getRet20())).append(" | ").append(u.getVolAnnual() == null ? "-" : u.getVolAnnual() + "%")
                    .append(" | ").append(u.getCapEok()).append('\n');
        }

        int stockLimit = style.newsHeavy ? stockNews.size() : Math.min(12, stockNews.size());
        if (stockLimit > 0) {
            sb.append("\n## 최근 종목 뉴스 제목\n");
            for (AiLeagueVO n : stockNews.subList(0, stockLimit)) {
                sb.append("- [").append(n.getName()).append(' ').append(n.getSymbol()).append("] ").append(n.getTitle())
                        .append(" (").append(n.getPubAt()).append(")\n");
            }
        }

        if (!marketNews.isEmpty()) {
            sb.append("\n## 최근 시장 뉴스 제목\n");
            for (AiLeagueVO n : marketNews) sb.append("- ").append(n.getTitle()).append(" (").append(n.getPubAt()).append(")\n");
        }

        sb.append("\n").append(trader.getNickname()).append("로서 오늘의 주문과 매매 일지를 정해줘.");

        return sb.toString();

    }

    // ============================================
    // 작은 도구들
    // ============================================
    @SuppressWarnings("unchecked")
    private static Map<String, Object> toolInput(Map<String, Object> response) {

        Object content = response == null ? null : response.get("content");

        if (content instanceof List<?> list) {
            for (Object block : list) {
                if (block instanceof Map<?, ?> b && "tool_use".equals(b.get("type")) && TOOL_NAME.equals(b.get("name"))
                        && b.get("input") instanceof Map<?, ?> input) {
                    return (Map<String, Object>) input;
                }
            }
        }

        throw new IllegalStateException("AI가 주문 양식으로 답하지 않았습니다.");

    }

    private List<Map<String, Object>> parseOrders(String json) {

        if (json == null || json.isBlank()) return List.of();

        try {
            @SuppressWarnings("unchecked")
            List<Map<String, Object>> list = jsonMapper.readValue(json, List.class);
            return list;
        } catch (Exception e) {
            return List.of();
        }

    }

    private static <T> List<T> safe(java.util.function.Supplier<List<T>> s) {

        try {
            return s.get();
        } catch (Exception e) {
            log.warn("AI 리그 자료 조회 실패: {}", e.getMessage());
            return List.of();
        }

    }

    private static void skip(Planned p, String why) {

        p.status = "SKIP";
        p.note = why;

    }

    private static double clamp(Object value, double min, double max, double fallback) {

        double v;
        try {
            v = value == null ? fallback : Double.parseDouble(String.valueOf(value));
        } catch (NumberFormatException e) {
            v = fallback;
        }
        if (Double.isNaN(v)) v = fallback;

        return Math.max(min, Math.min(max, v));

    }

    static BigDecimal num(Object o) {

        if (o == null) return BigDecimal.ZERO;
        if (o instanceof BigDecimal b) return b;
        if (o instanceof Number n) return new BigDecimal(n.toString());

        try {
            return new BigDecimal(String.valueOf(o));
        } catch (NumberFormatException e) {
            return BigDecimal.ZERO;
        }

    }

    private static BigDecimal pct(BigDecimal part, BigDecimal total) {

        return total.signum() == 0 ? BigDecimal.ZERO : part.multiply(BigDecimal.valueOf(100)).divide(total, 2, RoundingMode.HALF_UP);

    }

    private static BigDecimal avg(List<BigDecimal> list) {

        if (list.isEmpty()) return null;

        return list.stream().reduce(BigDecimal.ZERO, BigDecimal::add).divide(BigDecimal.valueOf(list.size()), 2, RoundingMode.HALF_UP);

    }

    private static String str(Object o) {

        return o == null ? "" : String.valueOf(o);

    }

    private static String cut(String s, int max) {

        if (s == null) return null;

        return s.length() <= max ? s : s.substring(0, max);

    }

    private static String won(Object o) {

        return String.format("%,d원", num(o).setScale(0, RoundingMode.HALF_UP).longValue());

    }

    private static String pctText(BigDecimal v) {

        return v == null ? "-" : (v.signum() > 0 ? "+" : "") + v + "%";

    }

    private static String fmt(double v) {

        return BigDecimal.valueOf(v).stripTrailingZeros().toPlainString();

    }
}
```

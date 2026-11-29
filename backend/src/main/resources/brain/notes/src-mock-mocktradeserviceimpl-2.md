key: src-mock-mocktradeserviceimpl-2
title: MockTradeServiceImpl.java (2/3)
topics: spring, mock
links: code-mock
---
파일: backend/src/main/java/com/sklabs1037/sklabs1037/mock/service/MockTradeServiceImpl.java · 2/3

```java
        if (stock == null || !"LIVE".equals(stock.getPriceSource())) return false;
        if (!crosses(order.getSide(), stock.getPrice(), order.getLimitPrice())) return false;

        fillLocked(account, order, stock);

        return true;

    }

    @Override
    public List<Long> findExpiredOrderIds(LocalDate upTo) {

        MockTradeVO param = new MockTradeVO();
        param.setOrderDate(upTo);

        return mockTradeDao.selectExpiredOrders(param).stream().map(MockTradeVO::getOrderId).toList();

    }

    @Override
    @Transactional
    public boolean expireOrder(Long orderId) {

        MockTradeVO order = mockTradeDao.selectOrder(orderId);

        return order != null && closeOrder(order.getUserId(), orderId, "EXPIRED");

    }

    // 지정가 체결 (계좌·주문이 잠긴 상태에서만 호출)
    private MockTradeVO fillLocked(MockTradeVO account, MockTradeVO order, MockTradeVO stock) {

        // 매수: 묶어둔 돈을 현금으로 되돌린 다음 실제 체결 금액만큼 뺌 (차액 환불)
        BigDecimal cashBefore = account.getCash().add(order.getReservedAmount());

        MockTradeVO trade = execute(order.getUserId(), stock, order.getSide(), order.getQuantity(),
                stock.getPrice(), cashBefore, order.getOrderId());

        account.setCash(trade.getCash());

        MockTradeVO status = new MockTradeVO();
        status.setOrderId(order.getOrderId());
        status.setStatus("FILLED");
        status.setTradeId(trade.getTradeId());
        mockTradeDao.updateOrderStatus(status);

        return trade;

    }

    // 취소 / 만료: 계좌 잠금 → 주문이 아직 대기 중이면 묶어둔 돈 돌려주고 상태 변경
    private boolean closeOrder(Long userId, Long orderId, String newStatus) {

        MockTradeVO account = mockTradeDao.selectAccountForUpdate(userId);
        MockTradeVO order = mockTradeDao.selectOrderForUpdate(orderId);

        if (order == null || !"PENDING".equals(order.getStatus())) return false;

        if (order.getReservedAmount().signum() > 0) {
            updateCash(userId, account.getCash().add(order.getReservedAmount()));
        }

        MockTradeVO status = new MockTradeVO();
        status.setOrderId(orderId);
        status.setStatus(newStatus);
        mockTradeDao.updateOrderStatus(status);

        return true;

    }

    // ============================================
    // 체결 공통: 보유 종목 · 현금 · 거래 내역 저장
    // - cashBefore: 이번 체결에 쓸 수 있는 현금 (지정가 매수면 묶어둔 돈 포함)
    // ============================================
    private MockTradeVO execute(Long userId, MockTradeVO stock, String side, int quantity,
                                BigDecimal price, BigDecimal cashBefore, Long orderId) {

        BigDecimal qty = BigDecimal.valueOf(quantity);
        BigDecimal amount = price.multiply(qty);

        MockTradeVO key = new MockTradeVO();
        key.setUserId(userId);
        key.setStockId(stock.getStockId());
        MockTradeVO holding = mockTradeDao.selectHolding(key);

        int holdingQty = (holding == null) ? 0 : holding.getQuantity();
        BigDecimal cash;
        BigDecimal profit = null;

        if ("BUY".equals(side)) {

            // 평균 단가 다시 계산
            BigDecimal oldCost = (holding == null) ? BigDecimal.ZERO
                    : holding.getAvgPrice().multiply(BigDecimal.valueOf(holdingQty));
            int newQty = holdingQty + quantity;

            key.setQuantity(newQty);
            key.setAvgPrice(oldCost.add(amount).divide(BigDecimal.valueOf(newQty), 2, RoundingMode.HALF_UP));
            mockTradeDao.upsertHolding(key);

            cash = cashBefore.subtract(amount);

        } else {

            // 실현손익 (평균 단가는 그대로)
            if (holding == null || holdingQty < quantity) throw new IllegalStateException("보유 수량 부족: " + stock.getSymbol());

            profit = price.subtract(holding.getAvgPrice()).multiply(qty).setScale(0, RoundingMode.HALF_UP);

            if (holdingQty == quantity) {

                mockTradeDao.deleteHolding(key);   // 전량 매도

            } else {

                key.setQuantity(holdingQty - quantity);
                key.setAvgPrice(holding.getAvgPrice());
                mockTradeDao.upsertHolding(key);

            }

            cash = cashBefore.add(amount);

        }

        updateCash(userId, cash);

        MockTradeVO trade = new MockTradeVO();
        trade.setUserId(userId);
        trade.setStockId(stock.getStockId());
        trade.setSide(side);
        trade.setQuantity(quantity);
        trade.setPrice(price);
        trade.setAmount(amount);
        trade.setProfit(profit);
        trade.setPriceSource(stock.getPriceSource());
        trade.setOrderId(orderId);
        mockTradeDao.insertTrade(trade);

        trade.setCash(cash);

        return trade;

    }

    // ============================================
    // 초기화
    // ============================================
    @Override
    @Transactional
    public void reset(Long userId) {

        ensureAccount(userId);
        mockTradeDao.selectAccountForUpdate(userId);   // 주문·체결과 겹치지 않게 잠금

        mockTradeDao.deleteAllOrders(userId);          // 거래 내역을 가리키고 있어서 먼저 삭제
        mockTradeDao.deleteAllHoldings(userId);
        mockTradeDao.deleteAllTrades(userId);
        mockTradeDao.deleteSnapshots(userId);          // 수익률 그래프도 처음부터
        mockTradeDao.resetAccount(userId, INIT_CASH);
        rankingCache = null;   // 초기화한 계좌가 랭킹에 바로 반영되게

    }

    // ============================================
    // 수익률 랭킹
    // ============================================
    @Override
    public Map<String, Object> getRanking(Long userId, int size, String period) {

        boolean week = "WEEK".equals(period);

        // 1. 회원별 총자산 · 수익률 (⚡ 30초 동안은 같은 계산 결과를 같이 씀)
        List<Map<String, Object>> rows = new ArrayList<>();

        for (MockTradeVO a : rankingTotals()) {

            BigDecimal base = week ? a.getWeekBase() : a.getInitCash();

            Map<String, Object> row = new LinkedHashMap<>();
            row.put("nickname", a.getNickname());
            row.put("totalAsset", a.getTotalAsset());
            row.put("returnRate", rate(a.getTotalAsset().subtract(base), base));
            row.put("tradeCount", a.getTradeCount());
            row.put("ai", a.getAiCode() != null);           // 🤖 AI 투자 리그 참가자
            row.put("aiCode", a.getAiCode());
            row.put("me", a.getUserId().equals(userId));
            rows.add(row);

        }

        // 2. 수익률 높은 순 (같으면 총자산 큰 순), 같은 수익률은 같은 순위
        rows.sort(Comparator
                .comparing((Map<String, Object> r) -> (BigDecimal) r.get("returnRate")).reversed()
                .thenComparing(r -> (BigDecimal) r.get("totalAsset"), Comparator.reverseOrder()));

        Map<String, Object> me = null;

        for (int i = 0; i < rows.size(); i++) {

            Map<String, Object> row = rows.get(i);
            boolean sameAsPrev = i > 0
                    && ((BigDecimal) row.get("returnRate")).compareTo((BigDecimal) rows.get(i - 1).get("returnRate")) == 0;

            row.put("rank", sameAsPrev ? rows.get(i - 1).get("rank") : i + 1);

            if (Boolean.TRUE.equals(row.get("me"))) me = row;

        }

        Map<String, Object> result = new LinkedHashMap<>();
        result.put("period", week ? "WEEK" : "ALL");
        result.put("weekStart", MockMarketHours.weekStart(MockMarketHours.now().toLocalDate()).toString());
        result.put("ranking", rows.subList(0, Math.min(size, rows.size())));
        result.put("me", me);                    // 나 (TOP N 밖이어도 내 순위를 보여주려고)
        result.put("participants", rows.size());

        return result;

    }

    // 🏆 이번 주 수익률 (MockSeasonService가 토요일에 TOP 3를 뽑음)
    @Override
    public List<Map<String, Object>> weekStandings() {

        List<Map<String, Object>> rows = new ArrayList<>();
        for (MockTradeVO a : accountTotals()) {
            Map<String, Object> row = new LinkedHashMap<>();
            row.put("userId", a.getUserId());
            row.put("nickname", a.getNickname());
            row.put("returnRate", rate(a.getTotalAsset().subtract(a.getWeekBase()), a.getWeekBase()));
            row.put("totalAsset", a.getTotalAsset());
            row.put("ai", a.getAiCode() != null);
            rows.add(row);
        }
        return rows;

    }

    // ⚡ 랭킹 화면용: 모든 계좌 · 보유 종목 · 실시간 가격을 읽는 계산이라, 화면을 열 때마다 하지 않고 30초에 한 번
    // - 장 마감 기록 · 시즌 마감(weekStandings)은 정확해야 해서 accountTotals()를 그대로 씀
    // - 읽기만 하는 목록이라 여러 요청이 같이 써도 안전 (List.copyOf)
    private static final long RANKING_CACHE_MS = 30_000;
    private volatile List<MockTradeVO> rankingCache;
    private volatile long rankingCacheAt;

    private List<MockTradeVO> rankingTotals() {

        long now = System.currentTimeMillis();
        List<MockTradeVO> cached = rankingCache;
        if (cached != null && now - rankingCacheAt < RANKING_CACHE_MS) return cached;

        List<MockTradeVO> fresh = List.copyOf(accountTotals());
        rankingCache = fresh;
        rankingCacheAt = now;
        return fresh;

    }

    // 거래한 적 있는 계좌들의 지금 총자산 (= 현금 + 매수 주문에 묶인 돈 + 주식 평가금액)
    // - 랭킹(전체·이번 주)과 장 마감 기록에서 같이 씀
    private List<MockTradeVO> accountTotals() {

        List<MockTradeVO> holdings = mockTradeDao.selectRankingHoldings();
        Map<Long, MockTradeVO> prices = mockPriceService.getPrices(holdings.stream().map(MockTradeVO::getStockId).toList());

        // 회원별 주식 평가금액
        Map<Long, BigDecimal> stockValues = new HashMap<>();

        for (MockTradeVO h : holdings) {

            MockTradeVO p = prices.get(h.getStockId());
            if (p == null) continue;

            BigDecimal value = p.getPrice().multiply(BigDecimal.valueOf(h.getQuantity()));
            stockValues.merge(h.getUserId(), value, BigDecimal::add);

        }

        List<MockTradeVO> accounts = mockTradeDao.selectRankingAccounts(
                MockMarketHours.weekStart(MockMarketHours.now().toLocalDate()));

        for (MockTradeVO a : accounts) {

            BigDecimal pending = (a.getPendingCash() == null) ? BigDecimal.ZERO : a.getPendingCash();
            a.setTotalAsset(a.getCash().add(pending).add(stockValues.getOrDefault(a.getUserId(), BigDecimal.ZERO)));

        }

        return accounts;

    }

    // ============================================
    // 수익률 추이 (그래프)
    // ============================================
    @Override
    public Map<String, Object> getHistory(Long userId) {

        Map<String, Object> account = getAccount(userId);
        @SuppressWarnings("unchecked")
        Map<String, Object> summary = (Map<String, Object>) account.get("account");

        LocalDate today = MockMarketHours.now().toLocalDate();
        List<Map<String, Object>> points = new ArrayList<>();

        // 1. 장 마감 기록 (오늘 기록은 아래 "지금"으로 대신)
        for (MockTradeVO n : mockTradeDao.selectSnapshots(userId)) {

            if (!n.getSnapDate().isBefore(today)) continue;

            Map<String, Object> p = new LinkedHashMap<>();
            p.put("date", n.getSnapDate().toString());
            p.put("totalAsset", n.getTotalAsset());
            p.put("returnRate", n.getReturnRate());
            points.add(p);

        }

        // 2. 지금 (실시간 가격 기준)
        Map<String, Object> now = new LinkedHashMap<>();
        now.put("date", today.toString());
        now.put("totalAsset", summary.get("totalAsset"));
        now.put("returnRate", summary.get("returnRate"));
        now.put("live", true);
        points.add(now);

        Map<String, Object> result = new LinkedHashMap<>();
        result.put("initCash", summary.get("initCash"));
        result.put("points", points);
        result.put("benchmark", benchmark(points));

        return result;

    }

    // 📈 같은 날들의 KODEX 200 종가 (코스피200 대신) → 화면이 "그때 지수에 넣었다면"으로 선을 겹쳐 그림
    // - 각 점 날짜의 종가, 그날 종가가 없으면(휴장 등) 바로 전 종가, 마지막 "지금"은 실시간 가격
    // - 시세가 없으면 null (그래프만 혼자)
    private Map<String, Object> benchmark(List<Map<String, Object>> points) {

        try {

            List<Map<String, Object>> rows = mockTradeDao.selectBenchmarkPrices(BENCHMARK_SYMBOL);
            if (rows.isEmpty()) return null;

            Long stockId = ((Number) rows.get(0).get("stockId")).longValue();
            MockTradeVO live = mockPriceService.getPrice(stockId);

            List<Object> closes = alignCloses(points, rows, live == null ? null : live.getPrice());
            Map<String, Object> b = new LinkedHashMap<>();
            b.put("name", "코스피200 (KODEX 200)");
            b.put("closes", closes);
            return b;

        } catch (Exception e) {

            log.warn("비교 지수 불러오기 실패: {}", e.getMessage());
            return null;

        }

    }

    // 점 날짜마다 그날(없으면 그 전) 종가 · 마지막 live 점은 지금 가격 (순수 계산, 테스트 가능)
    static List<Object> alignCloses(List<Map<String, Object>> points, List<Map<String, Object>> rows, BigDecimal livePrice) {

        List<Object> out = new ArrayList<>();
        int j = 0;
        Object last = null;
        for (Map<String, Object> p : points) {
            if (Boolean.TRUE.equals(p.get("live")) && livePrice != null) {
                out.add(livePrice);
                continue;
            }
            String d = String.valueOf(p.get("date"));
            while (j < rows.size() && String.valueOf(rows.get(j).get("date")).compareTo(d) <= 0) {
                last = rows.get(j).get("close");
                j++;
            }
            out.add(last);
        }
        return out;

    }

    // ============================================
    // 장 마감 기록 (스케줄러)
    // ============================================
    @Override
    public int snapshotAll(LocalDate day) {

        int saved = 0;

        for (MockTradeVO a : accountTotals()) {

            MockTradeVO snap = new MockTradeVO();
            snap.setUserId(a.getUserId());
            snap.setSnapDate(day);
            snap.setTotalAsset(a.getTotalAsset().setScale(0, RoundingMode.HALF_UP));
            snap.setReturnRate(rate(a.getTotalAsset().subtract(a.getInitCash()), a.getInitCash()));

            saved += mockTradeDao.upsertSnapshot(snap);

        }

        return saved;

    }

    // ============================================
    // 공통
    // ============================================

    // 계좌가 없으면 시작 자금으로 만들기 (이미 있으면 아무 일 없음)
    private void ensureAccount(Long userId) {

        MockTradeVO vo = new MockTradeVO();
        vo.setUserId(userId);
        vo.setInitCash(INIT_CASH);

        mockTradeDao.insertAccount(vo);

    }

    // 팔 수 있는 수량 확인 (보유 수량 - 이미 걸어둔 매도 주문 수량)
    private void checkSellable(Long userId, Long stockId, int quantity) {

        MockTradeVO key = new MockTradeVO();
        key.setUserId(userId);
        key.setStockId(stockId);

        MockTradeVO holding = mockTradeDao.selectHolding(key);
        int holdingQty = (holding == null) ? 0 : holding.getQuantity();
        int pending = mockTradeDao.sumPendingSellQuantity(key);
        int sellable = holdingQty - pending;

        if (holdingQty == 0) throw new IllegalArgumentException("보유하지 않은 종목입니다.");

        if (sellable < quantity) {
            throw new IllegalArgumentException(pending > 0
                    ? "팔 수 있는 수량이 부족해요. (보유 " + won(holdingQty) + "주 중 " + won(pending) + "주는 매도 주문 대기 중)"
                    : "보유 수량이 부족해요. (보유 " + won(holdingQty) + "주)");
        }

    }

    // 지정가 체결 조건 (매수: 현재가 ≤ 지정가 / 매도: 현재가 ≥ 지정가)
    private boolean crosses(String side, BigDecimal price, BigDecimal limitPrice) {

        return "BUY".equals(side) ? price.compareTo(limitPrice) <= 0 : price.compareTo(limitPrice) >= 0;

    }

    private void updateCash(Long userId, BigDecimal cash) {

        MockTradeVO vo = new MockTradeVO();
        vo.setUserId(userId);
        vo.setCash(cash);

        mockTradeDao.updateCash(vo);

    }

    // 체결 결과 (화면 안내용)
    private Map<String, Object> tradeResult(MockTradeVO stock, MockTradeVO trade) {

        Map<String, Object> result = new LinkedHashMap<>();
        result.put("tradeId", trade.getTradeId());
        result.put("symbol", stock.getSymbol());
        result.put("name", stock.getName());
        result.put("side", trade.getSide());
        result.put("quantity", trade.getQuantity());
        result.put("price", trade.getPrice());
        result.put("amount", trade.getAmount());
        result.put("profit", trade.getProfit());
        result.put("priceSource", trade.getPriceSource());
        result.put("cash", trade.getCash());

        return result;

    }

    // 주문 화면 종목 목록
    private List<Map<String, Object>> stockList(List<Long> stockIds, Map<Long, MockTradeVO> prices) {

        List<Map<String, Object>> list = new ArrayList<>();

        for (Long id : stockIds) {

            MockTradeVO s = prices.get(id);
            if (s == null) continue;

            list.add(quoteRow(s));

        }

        return list;

    }

    // 종목 하나의 현재가 정보 (주문 칸)
    private Map<String, Object> quoteRow(MockTradeVO s) {

        Map<String, Object> row = new LinkedHashMap<>();
        row.put("stockId", s.getStockId());
        row.put("symbol", s.getSymbol());
```

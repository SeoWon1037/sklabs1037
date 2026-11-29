key: src-mock-mocktradeserviceimpl-1
title: MockTradeServiceImpl.java (1/3)
topics: spring, mock
links: code-mock
---
파일: backend/src/main/java/com/sklabs1037/sklabs1037/mock/service/MockTradeServiceImpl.java · 1/3

```java
package com.sklabs1037.sklabs1037.mock.service;

import com.sklabs1037.sklabs1037.mock.dao.MockTradeDao;
import com.sklabs1037.sklabs1037.mock.vo.MockTradeVO;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import lombok.extern.slf4j.Slf4j;
import java.math.BigDecimal;
import java.math.RoundingMode;
import java.time.LocalDate;
import java.time.ZonedDateTime;
import java.util.*;

/**
 * 모의투자 Service 구현
 *
 * 주문 처리 (한 트랜잭션)
 *   1. 계좌 행을 잠금 (SELECT ... FOR UPDATE) → 같은 사람의 주문·체결·취소는 한 줄로 서서 하나씩 처리
 *   2. 현금 / 보유 수량 확인
 *   3. 보유 종목(수량·평균 단가), 현금, 거래 내역을 같이 저장
 *   → 중간에 하나라도 실패하면 전부 취소 (돈만 빠지고 주식이 안 들어오는 일 없음)
 *   → 그래도 혹시 모를 경우를 위해 DB에도 CASH >= 0, QUANTITY > 0 CHECK 조건
 *
 * 시장가: 지금 가격으로 바로 체결
 * 지정가: 조건이 맞을 때까지 대기
 *   - 매수: (지정가 × 수량)만큼 현금을 미리 빼서 주문에 묶어둠 → 같은 돈으로 두 번 주문 못 함
 *           체결되면 (묶어둔 돈 - 실제 체결 금액)을 돌려줌, 취소·만료되면 전부 돌려줌
 *   - 매도: 주식은 그대로 두고, 대기 중인 매도 수량만큼은 다른 매도를 막음
 *   - 체결 가격: 현재가가 지정가보다 같거나 유리하면 현재가로 (매수는 현재가 ≤ 지정가, 매도는 현재가 ≥ 지정가)
 *   - 정규장(09:00~15:30)에 1분마다 MockOrderScheduler가 확인, 그 거래일 15:35에 미체결은 만료
 *
 * 일별 기록 (T_MOCK_SNAPSHOT)
 *   - 평일 15:40 거래한 적 있는 계좌의 총자산을 하루 한 줄 저장 → 수익률 그래프, 이번 주 랭킹 기준
 *
 * 평균 단가 (추가 매수할 때만 바뀜)
 *   (기존 수량 × 기존 평균 단가 + 이번 체결 금액) ÷ (기존 수량 + 이번 수량)
 * 실현손익 (매도할 때)
 *   (체결 가격 - 평균 단가) × 매도 수량
 */
@Slf4j
@Service
public class MockTradeServiceImpl implements IMockTradeService {

    // 📈 수익률 비교 기준: KODEX 200 (코스피200 지수를 따라가는 ETF, 지수 자체는 시세 API에 없어서)
    static final String BENCHMARK_SYMBOL = "069500";

    // 시작 자금 3,000만 원 (2026-10-21 1,000만 → 3,000만, 기존 계좌는 sql/mock-cash-30m.sql 로 2,000만 원 추가)
    private static final BigDecimal INIT_CASH = new BigDecimal("30000000");

    // 한 번에 주문할 수 있는 최대 수량
    private static final int MAX_ORDER_QUANTITY = 100_000;

    // 한 사람이 동시에 걸어둘 수 있는 지정가 주문 수
    private static final int MAX_PENDING_ORDERS = 20;

    // 지정가는 현재가 ±30% 안에서만 (실제 상·하한가 범위)
    private static final BigDecimal PRICE_BAND = new BigDecimal("0.30");

    private static final BigDecimal HUNDRED = new BigDecimal("100");

    @Autowired
    private MockTradeDao mockTradeDao;

    @Autowired
    private MockPriceService mockPriceService;

    // ============================================
    // 내 계좌
    // ============================================
    @Override
    public Map<String, Object> getAccount(Long userId) {

        ensureAccount(userId);

        MockTradeVO account = mockTradeDao.selectAccount(userId);
        List<MockTradeVO> pendingList = mockTradeDao.selectPendingOrders(userId);
        List<MockTradeVO> holdingList = mockTradeDao.selectHoldings(userId);
        List<Long> featuredIds = mockTradeDao.selectFeaturedStockIds();

        // 현재가는 이 화면에 필요한 종목만 (보유 + 미체결 + 주요 종목)
        Set<Long> ids = new LinkedHashSet<>(featuredIds);
        pendingList.forEach(o -> ids.add(o.getStockId()));
        holdingList.forEach(h -> ids.add(h.getStockId()));
        Map<Long, MockTradeVO> prices = mockPriceService.getPrices(ids);

        // 1. 미체결 주문 (종목별 대기 중인 매도 수량도 같이 계산)
        List<Map<String, Object>> pendingOrders = new ArrayList<>();
        Map<Long, Integer> pendingSell = new HashMap<>();
        BigDecimal pendingCash = BigDecimal.ZERO;

        for (MockTradeVO o : pendingList) {

            MockTradeVO p = prices.get(o.getStockId());

            Map<String, Object> row = new LinkedHashMap<>();
            row.put("orderId", o.getOrderId());
            row.put("stockId", o.getStockId());
            row.put("symbol", o.getSymbol());
            row.put("name", o.getName());
            row.put("side", o.getSide());
            row.put("quantity", o.getQuantity());
            row.put("limitPrice", o.getLimitPrice());
            row.put("reservedAmount", o.getReservedAmount());
            row.put("orderDate", o.getOrderDate().toString());
            row.put("price", p == null ? null : p.getPrice());
            row.put("insAt", o.getInsAt());
            pendingOrders.add(row);

            if ("SELL".equals(o.getSide())) pendingSell.merge(o.getStockId(), o.getQuantity(), Integer::sum);
            pendingCash = pendingCash.add(o.getReservedAmount());

        }

        // 2. 보유 종목별 평가
        List<Map<String, Object>> holdings = new ArrayList<>();
        BigDecimal stockValue = BigDecimal.ZERO;
        BigDecimal buyTotal = BigDecimal.ZERO;

        for (MockTradeVO h : holdingList) {

            MockTradeVO p = prices.get(h.getStockId());
            BigDecimal price = (p == null) ? h.getAvgPrice() : p.getPrice();   // 가격을 못 구하면 평균 단가로

            BigDecimal qty = BigDecimal.valueOf(h.getQuantity());
            BigDecimal buyAmount = h.getAvgPrice().multiply(qty).setScale(0, RoundingMode.HALF_UP);
            BigDecimal value = price.multiply(qty);
            BigDecimal profit = value.subtract(buyAmount);

            Map<String, Object> row = new LinkedHashMap<>();
            row.put("stockId", h.getStockId());
            row.put("symbol", h.getSymbol());
            row.put("name", h.getName());
            row.put("quantity", h.getQuantity());
            row.put("sellable", h.getQuantity() - pendingSell.getOrDefault(h.getStockId(), 0));   // 매도 주문 걸린 수량 빼고
            row.put("avgPrice", h.getAvgPrice());
            row.put("price", price);
            row.put("priceSource", p == null ? "AVG" : p.getPriceSource());
            row.put("buyAmount", buyAmount);
            row.put("value", value);
            row.put("profit", profit);
            row.put("returnRate", rate(profit, buyAmount));
            holdings.add(row);

            stockValue = stockValue.add(value);
            buyTotal = buyTotal.add(buyAmount);

        }

        // 3. 계좌 합계 (총자산 = 현금 + 매수 주문에 묶인 돈 + 주식 평가금액)
        BigDecimal totalAsset = account.getCash().add(pendingCash).add(stockValue);
        BigDecimal totalProfit = totalAsset.subtract(account.getInitCash());

        // 4. 종목 비중 (총자산 대비 %)
        for (Map<String, Object> row : holdings) {
            row.put("weight", rate((BigDecimal) row.get("value"), totalAsset));
        }

        ZonedDateTime now = MockMarketHours.now();

        Map<String, Object> summary = new LinkedHashMap<>();
        summary.put("cash", account.getCash());                      // 주문 가능 현금
        summary.put("pendingCash", pendingCash);                     // 매수 주문에 묶인 돈
        summary.put("initCash", account.getInitCash());
        summary.put("stockValue", stockValue);
        summary.put("buyTotal", buyTotal);
        summary.put("stockProfit", stockValue.subtract(buyTotal));   // 지금 들고 있는 종목의 평가손익
        summary.put("totalAsset", totalAsset);
        summary.put("profit", totalProfit);                          // 시작 자금 대비 전체 손익 (매도로 확정된 손익 포함)
        summary.put("returnRate", rate(totalProfit, account.getInitCash()));
        summary.put("resetCount", account.getResetCount());

        Map<String, Object> market = new LinkedHashMap<>();
        market.put("open", MockMarketHours.isOpen(now));             // 지금 정규장인지
        market.put("tradingDay", MockMarketHours.tradingDay(now).toString());   // 지금 지정가 주문을 넣으면 유효한 거래일

        Map<String, Object> result = new LinkedHashMap<>();
        result.put("account", summary);
        result.put("holdings", holdings);
        result.put("pendingOrders", pendingOrders);
        result.put("stocks", stockList(featuredIds, prices));   // 주문 칸 빠른 선택 (주요 종목)
        result.put("market", market);

        return result;

    }

    // ============================================
    // 거래 내역
    // ============================================
    @Override
    public Map<String, Object> getTrades(Long userId, int page, int size) {

        MockTradeVO param = new MockTradeVO();
        param.setUserId(userId);
        param.setLimit(size);
        param.setOffset((page - 1) * size);

        List<Map<String, Object>> trades = new ArrayList<>();

        for (MockTradeVO t : mockTradeDao.selectTrades(param)) {

            Map<String, Object> row = new LinkedHashMap<>();
            row.put("tradeId", t.getTradeId());
            row.put("symbol", t.getSymbol());
            row.put("name", t.getName());
            row.put("side", t.getSide());
            row.put("orderType", t.getOrderId() == null ? "MARKET" : "LIMIT");
            row.put("quantity", t.getQuantity());
            row.put("price", t.getPrice());
            row.put("amount", t.getAmount());
            row.put("profit", t.getProfit());
            row.put("priceSource", t.getPriceSource());
            row.put("insAt", t.getInsAt());
            trades.add(row);

        }

        Map<String, Object> result = new LinkedHashMap<>();
        result.put("trades", trades);
        result.put("total", mockTradeDao.countTrades(userId));
        result.put("page", page);
        result.put("size", size);

        return result;

    }

    // ============================================
    // 주문
    // ============================================
    @Override
    @Transactional
    public Map<String, Object> order(Long userId, MockTradeVO request) {

        // 1. 입력 확인
        Long stockId = request.getStockId();
        String side = request.getSide();
        int quantity = (request.getQuantity() == null) ? 0 : request.getQuantity();
        boolean limit = "LIMIT".equals(request.getOrderType());

        if (stockId == null) throw new IllegalArgumentException("종목을 선택해주세요.");
        if (!"BUY".equals(side) && !"SELL".equals(side)) throw new IllegalArgumentException("매수 / 매도를 선택해주세요.");
        if (quantity < 1) throw new IllegalArgumentException("수량은 1주 이상 입력해주세요.");
        if (quantity > MAX_ORDER_QUANTITY) throw new IllegalArgumentException("한 번에 " + won(MAX_ORDER_QUANTITY) + "주까지 주문할 수 있어요.");
        if (mockTradeDao.isUsStock(stockId)) throw new IllegalArgumentException("미국 주식 모의투자는 준비 중이에요. 지금은 국내 주식만 주문할 수 있어요.");

        MockTradeVO stock = mockPriceService.getPrice(stockId);
        if (stock == null) throw new IllegalArgumentException("주문할 수 없는 종목입니다. (시세가 아직 없어요)");

        // 2. 계좌 잠금 (이 트랜잭션이 끝날 때까지 같은 계좌의 다른 주문·체결은 대기)
        ensureAccount(userId);
        MockTradeVO account = mockTradeDao.selectAccountForUpdate(userId);

        return limit
                ? placeLimitOrder(userId, account, stock, side, quantity, request.getLimitPrice())
                : placeMarketOrder(userId, account, stock, side, quantity);

    }

    // 시장가: 지금 가격으로 바로 체결
    private Map<String, Object> placeMarketOrder(Long userId, MockTradeVO account, MockTradeVO stock, String side, int quantity) {

        BigDecimal price = stock.getPrice();
        BigDecimal amount = price.multiply(BigDecimal.valueOf(quantity));

        if ("BUY".equals(side)) {

            if (account.getCash().compareTo(amount) < 0) {

                long max = account.getCash().divide(price, 0, RoundingMode.DOWN).longValue();
                throw new IllegalArgumentException("현금이 부족해요. 지금 가격으로 최대 " + won(max) + "주까지 살 수 있어요.");

            }

        } else {

            checkSellable(userId, stock.getStockId(), quantity);

        }

        MockTradeVO trade = execute(userId, stock, side, quantity, price, account.getCash(), null);

        Map<String, Object> result = tradeResult(stock, trade);
        result.put("orderType", "MARKET");
        result.put("status", "FILLED");

        return result;

    }

    // 지정가: 돈/수량 묶고 대기 (정규장이고 조건이 이미 맞으면 바로 체결)
    private Map<String, Object> placeLimitOrder(Long userId, MockTradeVO account, MockTradeVO stock,
                                                String side, int quantity, BigDecimal limitPrice) {

        // 1. 지정가 확인 (호가 단위, 현재가 ±30%)
        if (limitPrice == null || limitPrice.signum() <= 0) throw new IllegalArgumentException("지정가를 입력해주세요.");

        limitPrice = limitPrice.setScale(0, RoundingMode.DOWN);
        BigDecimal tick = MockMarketHours.tickSize(limitPrice);

        if (limitPrice.remainder(tick).signum() != 0) {
            throw new IllegalArgumentException("이 가격대는 " + won(tick.longValue()) + "원 단위로 주문할 수 있어요.");
        }

        BigDecimal current = stock.getPrice();
        BigDecimal band = current.multiply(PRICE_BAND);

        if (limitPrice.compareTo(current.add(band)) > 0 || limitPrice.compareTo(current.subtract(band)) < 0) {
            throw new IllegalArgumentException("지정가는 현재가의 ±30% 안에서만 정할 수 있어요.");
        }

        if (mockTradeDao.countPendingOrders(userId) >= MAX_PENDING_ORDERS) {
            throw new IllegalArgumentException("미체결 주문은 " + MAX_PENDING_ORDERS + "개까지 걸 수 있어요. 기존 주문을 먼저 취소해주세요.");
        }

        // 2. 매수는 돈을 묶고, 매도는 팔 수 있는 수량 확인
        BigDecimal reserved = BigDecimal.ZERO;

        if ("BUY".equals(side)) {

            reserved = limitPrice.multiply(BigDecimal.valueOf(quantity));

            if (account.getCash().compareTo(reserved) < 0) {

                long max = account.getCash().divide(limitPrice, 0, RoundingMode.DOWN).longValue();
                throw new IllegalArgumentException("현금이 부족해요. 이 가격으로 최대 " + won(max) + "주까지 주문할 수 있어요.");

            }

            account.setCash(account.getCash().subtract(reserved));
            updateCash(userId, account.getCash());

        } else {

            checkSellable(userId, stock.getStockId(), quantity);

        }

        // 3. 주문 저장
        ZonedDateTime now = MockMarketHours.now();

        MockTradeVO order = new MockTradeVO();
        order.setUserId(userId);
        order.setStockId(stock.getStockId());
        order.setSide(side);
        order.setQuantity(quantity);
        order.setLimitPrice(limitPrice);
        order.setReservedAmount(reserved);
        order.setOrderDate(MockMarketHours.tradingDay(now));
        mockTradeDao.insertOrder(order);

        Map<String, Object> result = new LinkedHashMap<>();
        result.put("orderType", "LIMIT");
        result.put("orderId", order.getOrderId());
        result.put("symbol", stock.getSymbol());
        result.put("name", stock.getName());
        result.put("side", side);
        result.put("quantity", quantity);
        result.put("limitPrice", limitPrice);
        result.put("orderDate", order.getOrderDate().toString());

        // 4. 정규장인데 조건이 이미 맞으면 바로 체결 (실시간 가격일 때만)
        if (MockMarketHours.isOpen(now) && "LIVE".equals(stock.getPriceSource()) && crosses(side, current, limitPrice)) {

            order.setStatus("PENDING");
            MockTradeVO trade = fillLocked(account, order, stock);

            result.putAll(tradeResult(stock, trade));
            result.put("status", "FILLED");

        } else {

            result.put("status", "PENDING");
            result.put("cash", account.getCash());

        }

        return result;

    }

    // ============================================
    // 지정가 주문 취소 / 체결 / 만료
    // ============================================
    @Override
    @Transactional
    public void cancelOrder(Long userId, Long orderId) {

        MockTradeVO order = (orderId == null) ? null : mockTradeDao.selectOrder(orderId);

        if (order == null || !order.getUserId().equals(userId)) throw new IllegalArgumentException("주문을 찾을 수 없습니다.");

        if (!closeOrder(order.getUserId(), orderId, "CANCELED")) {
            throw new IllegalArgumentException("이미 체결됐거나 취소된 주문입니다.");
        }

    }

    @Override
    public List<Long> findFillableOrderIds() {

        List<MockTradeVO> orders = mockTradeDao.selectMatchableOrders(MockMarketHours.now().toLocalDate());
        if (orders.isEmpty()) return List.of();   // 대기 주문이 없으면 토스도 호출하지 않음

        Map<Long, MockTradeVO> prices = mockPriceService.getPrices(orders.stream().map(MockTradeVO::getStockId).toList());
        List<Long> ids = new ArrayList<>();

        for (MockTradeVO o : orders) {

            MockTradeVO p = prices.get(o.getStockId());

            // 실시간 가격일 때만 체결 (토스 실패로 종가를 쓰는 중이면 기다림)
            if (p != null && "LIVE".equals(p.getPriceSource()) && crosses(o.getSide(), p.getPrice(), o.getLimitPrice())) {
                ids.add(o.getOrderId());
            }

        }

        return ids;

    }

    @Override
    @Transactional
    public boolean fillOrder(Long orderId) {

        MockTradeVO first = mockTradeDao.selectOrder(orderId);
        if (first == null || !"PENDING".equals(first.getStatus())) return false;

        // 계좌 잠금 → 주문 상태 다시 확인 (그사이 취소됐을 수 있음)
        MockTradeVO account = mockTradeDao.selectAccountForUpdate(first.getUserId());
        MockTradeVO order = mockTradeDao.selectOrderForUpdate(orderId);
        if (order == null || !"PENDING".equals(order.getStatus())) return false;

        MockTradeVO stock = mockPriceService.getPrice(order.getStockId());
        if (stock == null || !"LIVE".equals(stock.getPriceSource())) return false;
        if (!crosses(order.getSide(), stock.getPrice(), order.getLimitPrice())) return false;

        fillLocked(account, order, stock);

        return true;

    }

```

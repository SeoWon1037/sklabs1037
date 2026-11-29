package com.sklabs1037.sklabs1037.stock.service;

import com.sklabs1037.sklabs1037.client.TossApiClient;
import com.sklabs1037.sklabs1037.stock.dao.StockCollectDao;
import com.sklabs1037.sklabs1037.stock.vo.CollectResult;
import com.sklabs1037.sklabs1037.stock.vo.StockCollectVO;
import lombok.extern.slf4j.Slf4j;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Service;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.time.ZoneId;
import java.util.ArrayList;
import java.util.HashMap;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;

/**
 * 시세 수집 Service 구현 (데이터 파이프라인)
 *
 *   0. 종목 목록 : 토스 /api/v1/stocks/all → 코스피·코스닥 주식(보통주·우선주) + ETF 약 3,900개
 *                 + 🇺🇸 나스닥·뉴욕·아멕스 주식 · ETF · ADR (121) 을 T_STOCK에 UPSERT
 *                 시장 하나가 실패해도 나머지는 저장, "목록에서 빠진 종목 빼기"는 국내 · 미국을 따로 (한쪽 실패로 다른 쪽이 빠지지 않게)
 *   Extract   : 토스증권 API 일봉 조회 (한 번에 한 종목)
 *   Transform : 문자열 가격 → BigDecimal, ISO 시간 → 날짜
 *   Load      : T_STOCK_PRICE UPSERT (다시 받아도 중복 없음) + T_STOCK 최신 종가 복사
 *   + 상장 주식 수(T_STOCK.SHARES_OUTSTANDING)도 200개씩 묶어서 갱신 → 시가총액 계산용
 *
 * - 수집 시간: 국내 = 평일 20:30 (STOCK_DAILY), 미국 = 화~토 07:30 한국 시간 (STOCK_DAILY_US, 뉴욕 장 마감 뒤)
 * - 미국 일봉의 날짜는 뉴욕 날짜 (StockMarkets.tradeDates), 가격은 달러 그대로 저장 (원 환산은 화면 · 그때 샀더라면에서)
 * - 종목 하나가 실패해도 나머지는 계속 수집 (종목별 try/catch)
 * - 일부러 @Transactional을 쓰지 않음 (한 종목 실패로 전체가 롤백되지 않게)
 * - 종목 사이에 stock.collect.delay-ms만큼 쉬어서 토스 호출 제한에 덜 걸리게 (걸리면 TossApiClient가 쉬고 재시도)
 *   → 3,000종목이면 10분 남짓
 * - DB 저장은 묶어서 (종목 하나의 일봉 전체 = SQL 1번, 종목 목록 500개 = SQL 1번)
 *   → DB가 멀리 있어도(로컬 PC → RDS) 왕복 횟수가 적어서 빠름
 */
@Slf4j
@Service
public class StockCollectServiceImpl implements IStockCollectService {

    // 지역 (selectTargetStocks 등의 region 값)
    static final String KR = "KR";
    static final String US = "US";

    // 진행 상황 로그 간격 (종목 수)
    private static final int PROGRESS_EVERY = 300;

    // 종목 목록 한 번에 저장할 개수
    private static final int MASTER_BATCH = 500;

    @Autowired
    private TossApiClient tossApiClient;

    @Autowired
    private StockCollectDao stockCollectDao;

    // 종목 사이 쉬는 시간 (밀리초)
    @Value("${stock.collect.delay-ms:150}")
    private long delayMs;

    // 처음 보는 종목을 열었을 때 받아올 일수
    @Value("${stock.collect.initial-count:200}")
    private int initialCount;

    // ============================================
    // 0. 종목 목록 동기화
    // ============================================
    @Override
    public int syncStockMaster() {

        if (!tossApiClient.isConfigured()) return 0;

        int saved = syncRegion(StockMarkets.KR_MARKETS, false);
        int savedUs = 0;

        try {
            savedUs = syncRegion(StockMarkets.US_MARKETS, true);
        } catch (Exception e) {
            // 미국 목록이 실패해도 국내는 그대로 (정기 수집 · 시작 점검이 멈추지 않게)
            log.warn("미국 종목 목록 동기화 실패: {}", e.getMessage());
        }

        log.info("종목 목록 동기화: 국내 {}종목 · 미국 {}종목", saved, savedUs);

        return saved + savedUs;

    }

    // 한 지역(국내 / 미국)의 시장들 → T_STOCK (시장 하나라도 실패하면 그 지역은 "빠진 종목 빼기"를 건너뜀)
    private int syncRegion(List<String> markets, boolean us) {

        // 종목코드별로 모으기 (같은 SQL 안에 같은 종목코드가 두 번 있으면 안 됨)
        Map<String, StockCollectVO> bySymbol = new LinkedHashMap<>();
        boolean allOk = true;
        RuntimeException firstError = null;

        for (String market : markets) {

            List<Map<String, Object>> rows;
            try {
                rows = tossApiClient.listStocks(market);
            } catch (RuntimeException e) {
                allOk = false;
                if (firstError == null) firstError = e;
                log.warn("종목 목록 받기 실패 ({}): {}", market, e.getMessage());
                continue;
            }
            if (rows == null) {
                allOk = false;
                continue;
            }

            for (Map<String, Object> row : rows) {

                String type = String.valueOf(row.get("securityType"));
                if (!StockMarkets.accepts(market, type)) continue;   // 리츠·ETN·워런트 등은 제외

                String symbol = String.valueOf(row.get("symbol"));
                String name = String.valueOf(row.get("name"));
                if (symbol.isBlank() || "null".equals(symbol) || name.isBlank() || "null".equals(name)) continue;

                StockCollectVO vo = new StockCollectVO();
                vo.setSymbol(symbol);
                vo.setName(name);
                vo.setMarket(market);
                vo.setSecurityType(type);

                bySymbol.put(symbol, vo);

            }

        }

        // 시장을 하나도 못 받았으면 실패로 (운영 기록에 남게)
        if (bySymbol.isEmpty() && firstError != null) throw firstError;

        // 500개씩 한 번에 저장
        List<StockCollectVO> all = new ArrayList<>(bySymbol.values());
        int saved = 0;

        for (int from = 0; from < all.size(); from += MASTER_BATCH) {
            List<StockCollectVO> chunk = all.subList(from, Math.min(from + MASTER_BATCH, all.size()));
            try {
                saved += stockCollectDao.upsertStockMasterBatch(chunk);
            } catch (RuntimeException e) {
                // 한 줄이 문제여도(이름이 너무 긴 종목 등) 나머지는 저장되게 하나씩 다시
                log.warn("종목 목록 묶음 저장 실패 → 하나씩 다시: {}", e.getMessage());
                for (StockCollectVO vo : chunk) {
                    try {
                        saved += stockCollectDao.upsertStockMaster(vo);
                    } catch (RuntimeException one) {
                        log.warn("종목 저장 실패 {} {}: {}", vo.getSymbol(), vo.getName(), one.getMessage());
                    }
                }
            }
        }

        // 토스 목록에서 빠진 종목(상장폐지 등)은 수집 대상에서 뺌 — 같은 지역 안에서만
        // - 시장 하나라도 실패했거나 목록이 비정상적으로 짧으면 멀쩡한 종목까지 빠질 수 있어서 건너뜀
        if (allOk && bySymbol.size() >= StockMarkets.minListSize(us)) {
            int gone = stockCollectDao.deactivateMissing(new ArrayList<>(bySymbol.keySet()), us ? US : KR);
            if (gone > 0) log.info("토스 목록에서 빠진 {} 종목 {}개를 수집 대상에서 뺌", us ? "미국" : "국내", gone);
        }

        return saved;

    }

    // ============================================
    // 1. 정기 수집 (평일 20:30)
    // ============================================
    @Override
    public CollectResult collectAll(int count) {

        if (!tossApiClient.isConfigured()) {
            throw new IllegalStateException("토스 API 키가 없어 시세 수집을 할 수 없습니다.");
        }

        // 새로 상장한 종목도 같이 받게 목록부터 (실패해도 기존 종목은 수집)
        try {
            syncStockMaster();
        } catch (Exception e) {
            log.warn("종목 목록 동기화 실패: {}", e.getMessage());
        }

        CollectResult result = collectStocks(stockCollectDao.selectTargetStocks(KR), count);

        // 상장 주식 수는 실패해도 시세 수집 결과에 영향 없게 따로
        try {
            updateShares(KR);
        } catch (Exception e) {
            log.warn("상장 주식 수 갱신 실패: {}", e.getMessage());
        }

        return result;

    }

    // ============================================
    // 1-1. 🇺🇸 미국 정기 수집 (화~토 07:30 한국 시간 = 뉴욕 장 마감 뒤)
    // ============================================
    @Override
    public CollectResult collectAllUs(int count) {

        if (!tossApiClient.isConfigured()) {
            throw new IllegalStateException("토스 API 키가 없어 시세 수집을 할 수 없습니다.");
        }
        if (!usPricesOk()) {
            throw new IllegalStateException("T_STOCK_PRICE 가격 칸이 정수라 미국 시세(소수점)를 넣을 수 없어요. pgAdmin에서 backend/sql/us-stock.sql을 먼저 실행해주세요.");
        }

        try {
            syncStockMaster();
        } catch (Exception e) {
            log.warn("종목 목록 동기화 실패: {}", e.getMessage());
        }

        CollectResult result = collectStocks(stockCollectDao.selectTargetStocks(US), count);

        try {
            updateShares(US);
        } catch (Exception e) {
            log.warn("미국 상장 주식 수 갱신 실패: {}", e.getMessage());
        }

        return result;

    }

    @Override
    public boolean isEmpty() {

        return stockCollectDao.countPrices() == 0;

    }

    // ============================================
    // 2. 이력 보충 (서버 시작 시, 새 종목)
    // ============================================
    @Override
    public CollectResult collectMissingHistory(int minRows, int count) {

        if (!tossApiClient.isConfigured()) {
            log.warn("토스 API 키가 없어 시세 이력 보충을 건너뜀");
            return CollectResult.EMPTY;
        }

        List<StockCollectVO> targets = withoutUsIfBlocked(stockCollectDao.selectStocksNeedingHistory(minRows));

        if (targets.isEmpty()) {
            log.info("시세 이력 보충: 대상 없음");
            return CollectResult.EMPTY;
        }

        log.info("시세 이력 보충 대상: {}종목 ({}일치)", targets.size(), count);

        return collectStocks(targets, count, true);

    }

    // ============================================
    // 3. 한 종목 바로 받기 (아직 시세가 없는 종목을 화면에서 열었을 때)
    // ============================================
    @Override
    public int collectHistoryNow(Long stockId, String symbol, String market) {

        if (!tossApiClient.isConfigured()) return 0;
        if (StockMarkets.isUs(market) && !usPricesOk()) return 0;

        StockCollectVO stock = new StockCollectVO();
        stock.setStockId(stockId);
        stock.setSymbol(symbol);
        stock.setMarket(market);

        int n = collectOne(stock, initialCount);
        stockCollectDao.updateLatestPrice(stockId);
        stockCollectDao.markHistoryDone(stockId);

        log.info("시세 즉시 수집: {} → {}건", symbol, n);

        return n;

    }

    // ============================================
    // 4. 상장 주식 수 (200종목씩 묶어서)
    // ============================================
    @Override
    public int updateSharesOutstanding() {

        return updateShares(null);

    }

    // region: KR / US / null(전체)
    private int updateShares(String region) {

        if (!tossApiClient.isConfigured()) return 0;

        List<StockCollectVO> stocks = stockCollectDao.selectTargetStocks(region);
        int updated = 0;

        for (int from = 0; from < stocks.size(); from += TossApiClient.MAX_SYMBOLS) {

            List<StockCollectVO> chunk = stocks.subList(from, Math.min(from + TossApiClient.MAX_SYMBOLS, stocks.size()));

            // 1. 200종목 한 번에 조회 → 종목코드별 상장 주식 수
            String symbols = String.join(",", chunk.stream().map(StockCollectVO::getSymbol).toList());
            Map<String, Long> shares = new HashMap<>();

            try {

                for (Map<String, Object> row : tossApiClient.getStocks(symbols)) {

                    Object value = row.get("sharesOutstanding");
                    if (value == null) continue;

                    shares.put(String.valueOf(row.get("symbol")), new BigDecimal(String.valueOf(value)).longValue());

                }

            } catch (Exception e) {

                log.warn("상장 주식 수 조회 실패 ({}~{}번째): {}", from, from + chunk.size(), e.getMessage());
                continue;

            }

            // 2. 200개 한 번에 저장
            List<StockCollectVO> rows = new ArrayList<>();

            for (StockCollectVO stock : chunk) {

                Long n = shares.get(stock.getSymbol());
                if (n == null || n <= 0) continue;

                stock.setSharesOutstanding(n);
                rows.add(stock);

            }

            if (!rows.isEmpty()) updated += stockCollectDao.updateSharesBatch(rows);

            pause();

        }

        log.info("상장 주식 수 갱신: {}종목", updated);

        return updated;

    }

    // ============================================
    // 6. 놓친 수집 따라잡기
    // ============================================
    @Override
    public CollectResult collectStale(int count) {

        if (!tossApiClient.isConfigured()) return CollectResult.EMPTY;

        java.time.ZonedDateTime now = java.time.ZonedDateTime.now(StockMarkets.KST);
        LocalDate expected = StockMarkets.lastClosedKrDay(now);
        LocalDate expectedUs = StockMarkets.lastClosedUsDay(now);
        List<StockCollectVO> targets = withoutUsIfBlocked(stockCollectDao.selectStaleStocks(expected, expectedUs));

        if (targets.isEmpty()) {
            log.info("놓친 시세 수집: 없음 (기준 국내 {} · 미국 {})", expected, expectedUs);
            return CollectResult.EMPTY;
        }

        log.info("놓친 시세 수집: {}종목 (기준 국내 {} · 미국 {}, 최근 {}일치)", targets.size(), expected, expectedUs, count);

        return collectStocks(targets, count);

    }

    // 종목 화면에서 연 종목: 같은 종목은 10분에 한 번만 확인
    private final Map<Long, java.time.Instant> refreshedAt = new java.util.concurrent.ConcurrentHashMap<>();

    @Override
    public boolean refreshIfStale(Long stockId, String symbol, String market, LocalDate lastDate) {

        if (!tossApiClient.isConfigured() || stockId == null) return false;
        if (StockMarkets.isUs(market) && !usPricesOk()) return false;
        if (lastDate != null && !lastDate.isBefore(StockMarkets.lastClosedDay(market, java.time.ZonedDateTime.now(StockMarkets.KST)))) return false;

        java.time.Instant now = java.time.Instant.now();
        java.time.Instant before = refreshedAt.get(stockId);
        if (before != null && now.isBefore(before.plusSeconds(600))) return false;
        refreshedAt.put(stockId, now);

        StockCollectVO stock = new StockCollectVO();
        stock.setStockId(stockId);
        stock.setSymbol(symbol);
        stock.setMarket(market);

        int n = collectOne(stock, 5);
        stockCollectDao.updateLatestPrice(stockId);

        log.info("종목 화면에서 최신 시세 보충: {} → {}건", symbol, n);

        return n > 0;

    }

    // ============================================
    // 🇺🇸 미국 가격(소수점)을 넣을 수 있는지
    // - T_STOCK_PRICE 가격 칸이 정수면 $189.25가 189로 잘림 → 그런 DB에서는 미국 시세를 받지 않음 (종목 목록 · 현재가만)
    // - 한 번 확인한 결과는 서버가 켜져 있는 동안 기억 (pgAdmin에서 고친 뒤에는 서버 재시작 또는 배포)
    // ============================================
    private volatile Boolean usPricesOk;

    boolean usPricesOk() {

        Boolean ok = usPricesOk;
        if (ok != null) return ok;

        try {
            Map<String, Object> col = stockCollectDao.selectPriceColumnType();
            String type = col == null ? null : String.valueOf(col.get("dataType")).toLowerCase();
            Object scale = col == null ? null : col.get("scale");
            ok = type == null   // 표 정보를 못 읽으면(CI 등) 막지 않음
                    || !(type.contains("int") || ("numeric".equals(type) && scale instanceof Number n && n.intValue() < 2));
        } catch (Exception e) {
            log.warn("시세 가격 칸 종류 확인 실패: {}", e.getMessage());
            return true;
        }

        if (!ok) log.warn("T_STOCK_PRICE 가격 칸이 정수라 미국 시세를 받지 않아요 → pgAdmin에서 backend/sql/us-stock.sql 실행");
        usPricesOk = ok;
        return ok;

    }

    private List<StockCollectVO> withoutUsIfBlocked(List<StockCollectVO> stocks) {

        if (stocks == null || stocks.isEmpty() || usPricesOk()) return stocks;
        return stocks.stream().filter(s -> !StockMarkets.isUs(s.getMarket())).toList();

    }

    // ============================================
    // 5. 종가가 없는 종목에 현재가 임시로 (200개씩)
    // ============================================
    @Override
    public int fillMissingPrices() {

        if (!tossApiClient.isConfigured()) return 0;

        List<StockCollectVO> stocks = stockCollectDao.selectStocksWithoutPrice();
        int filled = 0;

        for (int from = 0; from < stocks.size(); from += TossApiClient.MAX_SYMBOLS) {

            List<StockCollectVO> chunk = stocks.subList(from, Math.min(from + TossApiClient.MAX_SYMBOLS, stocks.size()));
            Map<String, StockCollectVO> bySymbol = new HashMap<>();
            chunk.forEach(s -> bySymbol.put(s.getSymbol(), s));

            List<StockCollectVO> rows = new ArrayList<>();

            try {

                String symbols = String.join(",", bySymbol.keySet());

                for (Map<String, Object> row : tossApiClient.getPrices(symbols)) {

                    StockCollectVO stock = bySymbol.get(String.valueOf(row.get("symbol")));
                    Object price = row.get("lastPrice");
                    if (stock == null || price == null) continue;

                    BigDecimal value = new BigDecimal(String.valueOf(price));
                    if (value.signum() <= 0) continue;

                    StockCollectVO vo = new StockCollectVO();
                    vo.setStockId(stock.getStockId());
                    vo.setClosePrice(value);
                    vo.setTradeDate(toDate(row.get("timestamp"), stock.getMarket()));
                    rows.add(vo);

                }

            } catch (Exception e) {

                log.warn("현재가 임시 채우기 실패 ({}~{}번째): {}", from, from + chunk.size(), e.getMessage());
                continue;

            }

            if (!rows.isEmpty()) filled += stockCollectDao.fillMissingLastPrice(rows);

            pause();

        }

        log.info("현재가 임시 채우기: {}종목", filled);

        return filled;

    }

    // ============================================
    // 공통
    // ============================================

    // 여러 종목 수집 (종목 사이에 쉬면서)
    private CollectResult collectStocks(List<StockCollectVO> stocks, int count) {

        return collectStocks(stocks, count, false);

    }

    // markHistory: 과거 시세 보충이면 받은 종목에 "받은 날" 표시 (최근 상장 종목을 매번 다시 받지 않게)
    private CollectResult collectStocks(List<StockCollectVO> stocks, int count, boolean markHistory) {

        int saved = 0;
        int failed = 0;
        int skipped = 0;
        String firstError = null;

        for (int i = 0; i < stocks.size(); i++) {

            StockCollectVO stock = stocks.get(i);

            try {

                saved += collectOne(stock, count);
                stockCollectDao.updateLatestPrice(stock.getStockId());
                if (markHistory) stockCollectDao.markHistoryDone(stock.getStockId());

            } catch (Exception e) {

                // 토스에 없는 종목 (상장폐지·코드 변경): 다시 받아도 계속 404 → 수집 대상에서 빼고 실패로 안 침
                // (2026-11-02 장애 메일 "시세 시작 점검 일부 실패 4/14": 280320 등 404 stock-not-found)
                if (isStockGone(e)) {
                    skipped++;
                    stockCollectDao.deactivateStock(stock.getStockId());
                    log.info("토스에 없는 종목이라 수집 대상에서 뺌: {} {}", stock.getSymbol(), stock.getName());
                    pause();
                    continue;
                }

                failed++;
                if (firstError == null) firstError = stock.getSymbol() + " " + e.getMessage();

                // 실패가 많으면 로그가 넘치니 처음 몇 개만 자세히
                if (failed <= 5) log.error("시세 수집 실패: {} {}", stock.getSymbol(), stock.getName(), e);
                else log.warn("시세 수집 실패: {} {} ({})", stock.getSymbol(), stock.getName(), e.getMessage());

            }

            if ((i + 1) % PROGRESS_EVERY == 0) {
                log.info("시세 수집 진행: {}/{}종목", i + 1, stocks.size());
            }

            pause();

        }

        log.info("시세 수집 완료: 종목 {}개, 저장 {}건, 실패 {}종목, 토스에 없는 종목 {}개 제외", stocks.size(), saved, failed, skipped);

        return new CollectResult(stocks.size(), saved, failed, firstError, skipped);

    }

    // 토스 응답이 "종목을 찾을 수 없습니다"(404 stock-not-found)인지
    static boolean isStockGone(Throwable e) {

        for (Throwable t = e; t != null; t = t.getCause()) {
            String m = t.getMessage();
            if (m != null && m.toLowerCase().contains("stock-not-found")) return true;
        }
        return false;

    }

    // 종목 하나 수집
    private int collectOne(StockCollectVO stock, int count) {

        List<Map<String, Object>> candles = tossApiClient.getDailyCandles(stock.getSymbol(), count);
        if (candles == null) return 0;

        // 날짜별로 모아서 SQL 1번에 저장 (미국은 뉴욕 날짜)
        Map<LocalDate, StockCollectVO> byDate = new LinkedHashMap<>();
        List<LocalDate> dates = StockMarkets.tradeDates(candles.stream().map(c -> String.valueOf(c.get("timestamp"))).toList(), stock.getMarket());

        for (int i = 0; i < candles.size(); i++) {

            Map<String, Object> c = candles.get(i);
            if (dates.get(i) == null) continue;

            StockCollectVO vo = new StockCollectVO();
            vo.setStockId(stock.getStockId());
            vo.setTradeDate(dates.get(i));
            vo.setOpenPrice(toDecimal(c.get("openPrice")));
            vo.setHighPrice(toDecimal(c.get("highPrice")));
            vo.setLowPrice(toDecimal(c.get("lowPrice")));
            vo.setClosePrice(toDecimal(c.get("closePrice")));
            vo.setVolume(c.get("volume") == null ? 0L : toDecimal(c.get("volume")).longValue());

            byDate.put(vo.getTradeDate(), vo);

        }

        if (byDate.isEmpty()) return 0;

        stockCollectDao.upsertStockPriceBatch(new ArrayList<>(byDate.values()));

        return byDate.size();

    }

    // 토스 호출 사이 쉬기
    private void pause() {

        if (delayMs <= 0) return;

        try {
            Thread.sleep(delayMs);
        } catch (InterruptedException e) {
            Thread.currentThread().interrupt();
        }

    }

    // 토스 시각 → 그 시장의 날짜 (없거나 이상하면 오늘)
    private LocalDate toDate(Object timestamp, String market) {

        try {
            return StockMarkets.tradeDate(String.valueOf(timestamp), market);
        } catch (Exception e) {
            return LocalDate.now(StockMarkets.isUs(market) ? StockMarkets.NEW_YORK : ZoneId.of("Asia/Seoul"));
        }

    }

    // "217000" → 217000 (토스 API는 가격을 문자열로 줌)
    private BigDecimal toDecimal(Object value) {

        return new BigDecimal(String.valueOf(value));

    }
}

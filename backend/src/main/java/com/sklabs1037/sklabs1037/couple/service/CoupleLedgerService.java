package com.sklabs1037.sklabs1037.couple.service;

import com.sklabs1037.sklabs1037.couple.dao.CoupleDao;
import com.sklabs1037.sklabs1037.couple.dao.CoupleLedgerDao;
import com.sklabs1037.sklabs1037.mock.service.MockMarketHours;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.LocalDate;
import java.time.YearMonth;
import java.time.format.DateTimeParseException;
import java.util.*;

/**
 * 📒 커플 가계부 (132~134)
 *
 * 원래 엑셀 시트("나의 가계부")의 네 장을 그대로 옮김
 *   거래내역  날짜 · 구분(수입/지출/저축) · 카테고리 · 내용 · 금액 · 결제수단 · 메모 (+ 적은 사람)
 *   월별요약  고른 달의 수입 · 지출 · 저축 · 남은 돈 · 저축률 / 예산 대비 지출 / 연간 월별 / 카테고리별 월 사용액
 *   자산      시작 금액 + 저축 누적 = 현재 금액 (대출/부채는 빼기), 총자산 · 총부채 · 순자산, 유형별, 월말 순자산
 *   설정      지출 카테고리 + 월 예산, 수입 카테고리
 *
 * 시트에서 고친 점
 *   - 저축을 자산에 연결할 때 "내용에 자산명을 똑같이" 적던 것 → 자산을 골라서 연결 (오타로 안 더해지는 일 없음)
 *   - "월말 순자산 기록"을 매달 손으로 적던 것 → 저축 기록으로 자동 계산
 *   - 카테고리 이름을 바꾸면 지난 거래도 같이 바뀜 (시트는 예전 이름 거래가 예산표에서 빠졌음)
 *   - 두 사람이 같이 쓰고, 누가 적었는지 남음
 *
 * - 커플 한 쌍당 가계부 하나 (COUPLE_ID). 처음 열 때 시트 내용을 한 번만 옮겨 둠
 * - 돌려주는 값은 화면 한 장에 필요한 것 전부 (고친 뒤에도 같은 모양으로 돌려줘서 화면이 바로 새로 그림)
 */
@Service
public class CoupleLedgerService {

    public static final List<String> KINDS = List.of("지출", "수입", "저축");
    public static final List<String> METHODS = List.of("체크카드", "신용카드", "현금", "계좌이체", "간편결제");
    public static final List<String> ASSET_TYPES = List.of("현금/입출금", "예금/적금", "투자", "연금", "부동산", "기타 자산", "대출/부채");
    static final String DEBT = "대출/부채";
    static final String SAVING_CATEGORY = "저축/투자";
    static final long MAX_AMOUNT = 100_000_000_000L;   // 1,000억 (오타 방지)

    @Autowired
    private CoupleDao coupleDao;

    @Autowired
    private CoupleLedgerDao ledgerDao;

    // ============================================
    // 조회
    // ============================================
    @Transactional
    public Map<String, Object> ledger(Long userId, String monthText) {

        Long coupleId = coupleId(userId);
        seedOnce(coupleId);

        YearMonth today = YearMonth.from(MockMarketHours.now().toLocalDate());
        YearMonth month = parseMonth(monthText, today);

        List<Map<String, Object>> categories = ledgerDao.selectCategories(coupleId);
        List<Map<String, Object>> expenseCats = categories.stream().filter(c -> "지출".equals(c.get("kind"))).toList();
        List<Map<String, Object>> incomeCats = categories.stream().filter(c -> "수입".equals(c.get("kind"))).toList();

        // 거래 (이 달)
        List<Map<String, Object>> txs = new ArrayList<>();
        for (Map<String, Object> t : ledgerDao.selectTxs(coupleId, month.atDay(1), month.plusMonths(1).atDay(1))) {
            Map<String, Object> row = new LinkedHashMap<>(t);
            row.put("mine", userId.equals(num(t.get("writerId"))));
            row.remove("writerId");
            txs.add(row);
        }

        Map<String, Object> result = new LinkedHashMap<>();
        result.put("month", month.toString());
        result.put("today", MockMarketHours.now().toLocalDate().toString());
        result.put("kinds", KINDS);
        result.put("methods", METHODS);
        result.put("assetTypes", ASSET_TYPES);
        result.put("categories", Map.of("expense", expenseCats, "income", incomeCats));
        result.put("txs", txs);
        result.put("summary", summary(txs));
        result.put("budget", budget(expenseCats, txs));
        result.put("year", year(coupleId, month.getYear(), expenseCats));
        result.put("worth", worth(coupleId, month.getYear(), month.isAfter(today) ? month : today));
        return result;

    }

    // 이 달 수입 · 지출 · 저축 · 남은 돈 · 저축률
    static Map<String, Object> summary(List<Map<String, Object>> txs) {

        long income = 0, expense = 0, saving = 0;

        for (Map<String, Object> t : txs) {
            long a = lng(t.get("amount"));
            switch (String.valueOf(t.get("kind"))) {
                case "수입" -> income += a;
                case "지출" -> expense += a;
                case "저축" -> saving += a;
                default -> { }
            }
        }

        Map<String, Object> s = new LinkedHashMap<>();
        s.put("income", income);
        s.put("expense", expense);
        s.put("saving", saving);
        s.put("left", income - expense - saving);
        s.put("savingRate", income == 0 ? null : Math.round(saving * 1000.0 / income) / 10.0);
        s.put("count", txs.size());
        return s;

    }

    // 예산 대비 지출 (지출 카테고리마다: 예산 · 사용액 · 남은 예산 · 사용률) — 저축/투자 카테고리는 저축 거래도 셈 (시트와 같음)
    static Map<String, Object> budget(List<Map<String, Object>> expenseCats, List<Map<String, Object>> txs) {

        Map<String, Long> used = new HashMap<>();
        for (Map<String, Object> t : txs) {
            if ("수입".equals(t.get("kind"))) continue;
            used.merge(String.valueOf(t.get("category")), lng(t.get("amount")), Long::sum);
        }

        List<Map<String, Object>> rows = new ArrayList<>();
        long totalBudget = 0, totalUsed = 0;

        for (Map<String, Object> c : expenseCats) {
            String name = String.valueOf(c.get("name"));
            Long b = c.get("budget") == null ? null : lng(c.get("budget"));
            long u = used.getOrDefault(name, 0L);
            totalBudget += b == null ? 0 : b;
            totalUsed += u;

            Map<String, Object> r = new LinkedHashMap<>();
            r.put("category", name);
            r.put("budget", b);
            r.put("used", u);
            r.put("left", b == null ? null : b - u);
            r.put("rate", b == null || b == 0 ? null : Math.round(u * 1000.0 / b) / 10.0);
            rows.add(r);
        }

        Map<String, Object> total = new LinkedHashMap<>();
        total.put("budget", totalBudget);
        total.put("used", totalUsed);
        total.put("left", totalBudget - totalUsed);
        total.put("rate", totalBudget == 0 ? null : Math.round(totalUsed * 1000.0 / totalBudget) / 10.0);

        return Map.of("rows", rows, "total", total);

    }

    // 연간: 달별 수입 · 지출 · 저축 · 잔액 + 카테고리별 달 사용액
    private Map<String, Object> year(Long coupleId, int year, List<Map<String, Object>> expenseCats) {

        LocalDate from = LocalDate.of(year, 1, 1), to = from.plusYears(1);

        long[][] byKind = new long[12][3];   // 수입 · 지출 · 저축
        for (Map<String, Object> r : ledgerDao.selectYearByKind(coupleId, from, to)) {
            int m = (int) lng(r.get("month")) - 1;
            int k = switch (String.valueOf(r.get("kind"))) { case "수입" -> 0; case "지출" -> 1; default -> 2; };
            byKind[m][k] = lng(r.get("amount"));
        }

        List<Map<String, Object>> months = new ArrayList<>();
        long[] tot = new long[3];
        for (int m = 0; m < 12; m++) {
            Map<String, Object> row = new LinkedHashMap<>();
            row.put("month", m + 1);
            row.put("income", byKind[m][0]);
            row.put("expense", byKind[m][1]);
            row.put("saving", byKind[m][2]);
            row.put("left", byKind[m][0] - byKind[m][1] - byKind[m][2]);
            months.add(row);
            for (int k = 0; k < 3; k++) tot[k] += byKind[m][k];
        }

        Map<String, long[]> byCat = new LinkedHashMap<>();
        for (Map<String, Object> c : expenseCats) byCat.put(String.valueOf(c.get("name")), new long[12]);
        for (Map<String, Object> r : ledgerDao.selectYearByCategory(coupleId, from, to)) {
            long[] arr = byCat.get(String.valueOf(r.get("category")));
            if (arr != null) arr[(int) lng(r.get("month")) - 1] = lng(r.get("amount"));
        }

        List<Map<String, Object>> categories = new ArrayList<>();
        byCat.forEach((name, arr) -> {
            List<Long> list = new ArrayList<>();
            long sum = 0;
            for (long v : arr) { list.add(v); sum += v; }
            Map<String, Object> row = new LinkedHashMap<>();
            row.put("category", name);
            row.put("months", list);
            row.put("total", sum);
            categories.add(row);
        });

        Map<String, Object> total = new LinkedHashMap<>();
        total.put("income", tot[0]);
        total.put("expense", tot[1]);
        total.put("saving", tot[2]);
        total.put("left", tot[0] - tot[1] - tot[2]);

        Map<String, Object> result = new LinkedHashMap<>();
        result.put("year", year);
        result.put("months", months);
        result.put("total", total);
        result.put("categories", categories);
        return result;

    }

    // 자산: 현재 금액 · 총자산 · 총부채 · 순자산 · 유형별 + 월말 순자산 (그 해, 이번 달 · 보는 달 중 늦은 달까지, 앞쪽 빈 달은 뺌)
    private Map<String, Object> worth(Long coupleId, int year, YearMonth today) {

        List<Map<String, Object>> assets = new ArrayList<>();
        long totalAsset = 0, totalDebt = 0;
        Map<String, Long> byType = new LinkedHashMap<>();
        for (String t : ASSET_TYPES) byType.put(t, 0L);

        Map<Long, Map<String, Object>> byId = new HashMap<>();

        for (Map<String, Object> a : ledgerDao.selectAssets(coupleId)) {
            boolean debt = DEBT.equals(a.get("type"));
            long current = debt ? lng(a.get("startAmount")) - lng(a.get("saved")) : lng(a.get("startAmount")) + lng(a.get("saved"));
            Map<String, Object> row = new LinkedHashMap<>(a);
            row.put("current", current);
            row.put("debt", debt);
            assets.add(row);
            byId.put(num(a.get("id")), row);
            if (debt) totalDebt += current; else totalAsset += current;
            byType.merge(String.valueOf(a.get("type")), current, Long::sum);
        }

        // 월말 순자산: 시작 금액 + (그 달 말까지의) 저축 누적
        YearMonth last = YearMonth.of(year, 12).isAfter(today) ? today : YearMonth.of(year, 12);
        List<Map<String, Object>> trend = new ArrayList<>();

        if (!last.isBefore(YearMonth.of(year, 1)) && !assets.isEmpty()) {

            // 자산 → (달 → 저축)
            Map<Long, TreeMap<String, Long>> saved = new HashMap<>();
            for (Map<String, Object> r : ledgerDao.selectSavingByAssetMonth(coupleId, last.plusMonths(1).atDay(1))) {
                saved.computeIfAbsent(num(r.get("assetId")), k -> new TreeMap<>()).put(String.valueOf(r.get("month")), lng(r.get("amount")));
            }

            for (YearMonth ym = YearMonth.of(year, 1); !ym.isAfter(last); ym = ym.plusMonths(1)) {
                long a = 0, d = 0;
                String key = ym.toString();
                for (Map.Entry<Long, Map<String, Object>> e : byId.entrySet()) {
                    TreeMap<String, Long> s = saved.get(e.getKey());
                    long upTo = s == null ? 0 : s.headMap(key, true).values().stream().mapToLong(Long::longValue).sum();
                    long start = lng(e.getValue().get("startAmount"));
                    if (Boolean.TRUE.equals(e.getValue().get("debt"))) d += start - upTo; else a += start + upTo;
                }
                if (trend.isEmpty() && a == 0 && d == 0) continue;   // 기록이 시작되기 전 달
                Map<String, Object> row = new LinkedHashMap<>();
                row.put("month", key);
                row.put("asset", a);
                row.put("debt", d);
                row.put("net", a - d);
                trend.add(row);
            }
        }

        List<Map<String, Object>> types = new ArrayList<>();
        byType.forEach((t, v) -> {
            if (DEBT.equals(t)) return;
            types.add(Map.of("type", t, "amount", v));
        });

        Map<String, Object> result = new LinkedHashMap<>();
        result.put("assets", assets);
        result.put("totalAsset", totalAsset);
        result.put("totalDebt", totalDebt);
        result.put("net", totalAsset - totalDebt);
        result.put("byType", types);
        result.put("trend", trend);
        return result;

    }

    // ============================================
    // 거래 적기 · 고치기 · 지우기
    // ============================================
    @Transactional
    public Map<String, Object> saveTx(Long userId, Map<String, Object> req, String month) {

        Long coupleId = coupleId(userId);
        seedOnce(coupleId);

        Long id = num(req.get("id"));
        LocalDate date = parseDate(str(req.get("date")));
        String kind = str(req.get("kind"));
        if (!KINDS.contains(kind)) throw new IllegalArgumentException("구분은 수입 · 지출 · 저축 중에서 골라 주세요.");

        String category = clip(str(req.get("category")), 30);
        if (category == null) throw new IllegalArgumentException("카테고리를 골라 주세요.");

        long amount = amount(req.get("amount"));
        if (amount <= 0) throw new IllegalArgumentException("금액을 적어 주세요.");

        String method = str(req.get("method"));
        if (method != null && !METHODS.contains(method)) method = null;

        Long assetId = "저축".equals(kind) ? num(req.get("assetId")) : null;
        String content = clip(str(req.get("content")), 100);
        if (assetId != null) {
            Map<String, Object> asset = ledgerDao.selectAsset(coupleId, assetId);
            if (asset == null) throw new IllegalArgumentException("고른 자산을 찾지 못했어요. 새로 고침 해 주세요.");
            if (content == null) content = String.valueOf(asset.get("name"));
        }

        Map<String, Object> row = new HashMap<>();
        row.put("coupleId", coupleId);
        row.put("txDate", date);
        row.put("kind", kind);
        row.put("category", category);
        row.put("content", content);
        row.put("amount", amount);
        row.put("method", method);
        row.put("memo", clip(str(req.get("memo")), 200));
        row.put("assetId", assetId);
        row.put("writerId", userId);

        if (id == null) {
            ledgerDao.insertTx(row);
        } else {
            row.put("id", id);
            if (ledgerDao.updateTx(row) == 0) throw new IllegalArgumentException("이미 지워진 기록이에요.");
        }

        return ledger(userId, month == null ? YearMonth.from(date).toString() : month);

    }

    @Transactional
    public Map<String, Object> deleteTx(Long userId, Long id, String month) {

        Long coupleId = coupleId(userId);
        if (ledgerDao.deleteTx(coupleId, id) == 0) throw new IllegalArgumentException("이미 지워진 기록이에요.");
        return ledger(userId, month);

    }

    // ============================================
    // 카테고리 · 예산
    // ============================================
    @Transactional
    public Map<String, Object> saveCategory(Long userId, Map<String, Object> req, String month) {

        Long coupleId = coupleId(userId);
        seedOnce(coupleId);

        Long id = num(req.get("id"));
        String name = clip(str(req.get("name")), 30);
        if (name == null) throw new IllegalArgumentException("카테고리 이름을 적어 주세요.");

        Long budget = req.get("budget") == null || String.valueOf(req.get("budget")).isBlank() ? null : amount(req.get("budget"));
        if (budget != null && budget < 0) throw new IllegalArgumentException("예산은 0원 이상으로 적어 주세요.");

        if (id == null) {

            String kind = "수입".equals(str(req.get("kind"))) ? "수입" : "지출";
            if (ledgerDao.countCategoryName(coupleId, kind, name, null) > 0) throw new IllegalArgumentException("이미 있는 카테고리예요.");
            ledgerDao.insertCategory(coupleId, kind, name, "수입".equals(kind) ? null : budget);

        } else {

            Map<String, Object> old = ledgerDao.selectCategory(coupleId, id);
            if (old == null) throw new IllegalArgumentException("카테고리를 찾지 못했어요.");
            String kind = String.valueOf(old.get("kind"));
            if (ledgerDao.countCategoryName(coupleId, kind, name, id) > 0) throw new IllegalArgumentException("이미 있는 카테고리 이름이에요.");

            ledgerDao.updateCategory(coupleId, id, name, "수입".equals(kind) ? null : budget);
            String oldName = String.valueOf(old.get("name"));
            if (!oldName.equals(name)) ledgerDao.renameTxCategory(coupleId, kind, oldName, name);

        }

        return ledger(userId, month);

    }

    @Transactional
    public Map<String, Object> deleteCategory(Long userId, Long id, String month) {

        Long coupleId = coupleId(userId);
        if (ledgerDao.deleteCategory(coupleId, id) == 0) throw new IllegalArgumentException("이미 지워진 카테고리예요.");
        return ledger(userId, month);

    }

    // ============================================
    // 자산
    // ============================================
    @Transactional
    public Map<String, Object> saveAsset(Long userId, Map<String, Object> req, String month) {

        Long coupleId = coupleId(userId);
        seedOnce(coupleId);

        String type = str(req.get("type"));
        if (!ASSET_TYPES.contains(type)) throw new IllegalArgumentException("자산 유형을 골라 주세요.");

        String name = clip(str(req.get("name")), 40);
        if (name == null) throw new IllegalArgumentException("자산 이름을 적어 주세요.");

        Map<String, Object> row = new HashMap<>();
        row.put("coupleId", coupleId);
        row.put("type", type);
        row.put("name", name);
        row.put("institution", clip(str(req.get("institution")), 40));
        row.put("startAmount", req.get("startAmount") == null ? 0L : Math.max(0L, amount(req.get("startAmount"))));
        row.put("memo", clip(str(req.get("memo")), 200));

        Long id = num(req.get("id"));
        if (id == null) {
            ledgerDao.insertAsset(row);
        } else {
            row.put("id", id);
            if (ledgerDao.updateAsset(row) == 0) throw new IllegalArgumentException("자산을 찾지 못했어요.");
        }

        return ledger(userId, month);

    }

    @Transactional
    public Map<String, Object> deleteAsset(Long userId, Long id, String month) {

        Long coupleId = coupleId(userId);
        if (ledgerDao.deleteAsset(coupleId, id) == 0) throw new IllegalArgumentException("이미 지워진 자산이에요.");
        return ledger(userId, month);

    }

    // ============================================
    // 처음 열 때: 엑셀 시트 "나의 가계부"에 있던 내용을 한 번만 옮겨 둠 (2026-11-29 기준)
    // ============================================
    private static final Object[][] SEED_EXPENSE = {
            {"식비", 250_000L}, {"카페/간식", 50_000L}, {"주거/관리비", 0L}, {"통신비", 46_560L}, {"교통", 140_000L},
            {"생활용품", null}, {"의료/건강", null}, {"문화/여가", null}, {"의류/미용", null}, {"경조사/선물", null},
            {"교육", null}, {"보험", null}, {SAVING_CATEGORY, 3_000_000L}, {"기타", null}};
    private static final String[] SEED_INCOME = {"월급", "부수입", "용돈", "이자/배당", "환급", "기타수입"};

    private void seedOnce(Long coupleId) {

        if (ledgerDao.insertBook(coupleId) == 0) return;   // 이미 열어 본 가계부

        for (Object[] c : SEED_EXPENSE) ledgerDao.insertCategory(coupleId, "지출", (String) c[0], (Long) c[1]);
        for (String n : SEED_INCOME) ledgerDao.insertCategory(coupleId, "수입", n, null);

        LocalDate day = LocalDate.of(2026, 12, 1);
        for (Object[] a : new Object[][]{{"청년미래적금", 700_000L}, {"주택청약", 20_000L}}) {

            Map<String, Object> asset = new HashMap<>();
            asset.put("coupleId", coupleId);
            asset.put("type", "예금/적금");
            asset.put("name", a[0]);
            asset.put("institution", null);
            asset.put("startAmount", 0L);
            asset.put("memo", null);
            ledgerDao.insertAsset(asset);

            Map<String, Object> tx = new HashMap<>();
            tx.put("coupleId", coupleId);
            tx.put("txDate", day);
            tx.put("kind", "저축");
            tx.put("category", SAVING_CATEGORY);
            tx.put("content", a[0]);
            tx.put("amount", a[1]);
            tx.put("method", "계좌이체");
            tx.put("memo", null);
            tx.put("assetId", num(asset.get("id")));
            tx.put("writerId", null);   // 시트에서 옮긴 기록
            ledgerDao.insertTx(tx);

        }

    }

    // ============================================
    // 공통
    // ============================================
    private Long coupleId(Long userId) {

        Map<String, Object> a = coupleDao.selectActive(userId);
        if (a == null) throw new IllegalArgumentException("커플끼리만 쓸 수 있는 가계부예요.");
        return num(a.get("id"));

    }

    static YearMonth parseMonth(String text, YearMonth fallback) {

        if (text == null || text.isBlank()) return fallback;
        try {
            YearMonth m = YearMonth.parse(text.trim());
            return m.getYear() < 2000 || m.getYear() > 2100 ? fallback : m;
        } catch (DateTimeParseException e) {
            return fallback;
        }

    }

    static LocalDate parseDate(String text) {

        try {
            LocalDate d = LocalDate.parse(text == null ? "" : text.trim());
            if (d.getYear() < 2000 || d.getYear() > 2100) throw new IllegalArgumentException("날짜를 확인해 주세요.");
            return d;
        } catch (DateTimeParseException e) {
            throw new IllegalArgumentException("날짜를 확인해 주세요.");
        }

    }

    // "12,000" · "12000원" · 12000 → 12000 (숫자가 아니면 0)
    static long amount(Object v) {

        if (v instanceof Number n) return Math.min(n.longValue(), MAX_AMOUNT);
        String digits = v == null ? "" : String.valueOf(v).replaceAll("[^0-9-]", "");
        if (digits.isEmpty() || "-".equals(digits)) return 0;
        try {
            return Math.min(Long.parseLong(digits), MAX_AMOUNT);
        } catch (NumberFormatException e) {
            throw new IllegalArgumentException("금액이 너무 커요.");
        }

    }

    static String clip(String s, int max) {

        if (s == null) return null;
        String t = s.trim();
        if (t.isEmpty()) return null;
        return t.length() > max ? t.substring(0, max) : t;

    }

    private static String str(Object o) {

        return o == null ? null : String.valueOf(o);

    }

    static Long num(Object o) {

        if (o instanceof Number n) return n.longValue();
        if (o instanceof String s && s.matches("\\d{1,18}")) return Long.parseLong(s);
        return null;

    }

    static long lng(Object o) {

        return o instanceof Number n ? n.longValue() : 0L;

    }
}

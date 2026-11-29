key: src-couple-coupleledgerservice-2
title: CoupleLedgerService.java (2/2)
topics: spring, couple
links: code-couple
---
파일: backend/src/main/java/com/sklabs1037/sklabs1037/couple/service/CoupleLedgerService.java · 2/2

```java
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
```

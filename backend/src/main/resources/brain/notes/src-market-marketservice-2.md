key: src-market-marketservice-2
title: MarketService.java (2/3)
topics: spring, market
links: code-market
---
파일: backend/src/main/java/com/sklabs1037/sklabs1037/market/service/MarketService.java · 2/3

```java
    // 판매완료 때 고를 "거래한 사람" 후보 = 이 상품으로 채팅을 건 사람들
    public Map<String, Object> buyers(Long me, Long id) {

        mine(me, id);
        return Map.of("buyers", marketDao.selectChatBuyers(id));

    }

    // 판매완료 (+ 거래한 사람, 안 골라도 됨) → 고른 사람에게 후기 요청 알림
    public void sold(Long me, Long id, Long buyerId) {

        Map<String, Object> item = mine(me, id);
        if ("HIDDEN".equals(item.get("status"))) throw new IllegalArgumentException("숨겨진 상품은 바꿀 수 없어요.");
        if (marketDao.countItemReviews(id) > 0) throw new IllegalArgumentException("후기가 남겨진 거래는 바꿀 수 없어요.");

        if (buyerId != null) {
            boolean chatted = marketDao.selectChatBuyers(id).stream().anyMatch((b) -> buyerId.equals(num(b.get("userId"))));
            if (!chatted) throw new IllegalArgumentException("이 상품으로 채팅한 사람 중에서 골라주세요.");
        }

        if (marketDao.markSold(id, me, buyerId) == 0) throw new IllegalArgumentException("바꿀 수 없는 상품이에요.");

        if (buyerId != null) {
            notificationService.notify(buyerId, "MARKET", "🤝 거래는 어떠셨나요?",
                    item.get("title") + " · 판매자에게 후기를 남겨주세요", "/market/" + id, "MARKET_SOLD:" + id + ":" + buyerId);
        }

    }

    // 후기 남기기 (판매자 ↔ 거래한 사람, 한 거래에 한 번씩) { rating 1~3, tags[], comment }
    public void review(Long me, Long id, Map<String, Object> in) {

        Map<String, Object> item = marketDao.selectItem(id, me);
        if (item == null) throw new NoSuchElementException("없거나 지워진 상품이에요.");
        if (!"SOLD".equals(item.get("status"))) throw new IllegalArgumentException("판매완료된 거래에만 후기를 남길 수 있어요.");

        Long sellerId = num(item.get("sellerId"));
        Long buyerId = num(item.get("buyerId"));
        if (buyerId == null) throw new IllegalArgumentException("판매자가 거래한 사람을 아직 고르지 않았어요.");

        boolean seller = sellerId.equals(me);
        if (!seller && !buyerId.equals(me)) throw new IllegalArgumentException("거래한 두 사람만 후기를 남길 수 있어요.");

        int rating = in.get("rating") instanceof Number n ? n.intValue() : 0;
        if (rating < 1 || rating > 3) throw new IllegalArgumentException("거래가 어땠는지 골라주세요.");

        Long target = seller ? buyerId : sellerId;
        Map<String, Object> row = new HashMap<>();
        row.put("itemId", id);
        row.put("writerId", me);
        row.put("targetId", target);
        row.put("writerRole", seller ? "SELLER" : "BUYER");
        row.put("rating", rating);
        row.put("tags", MarketRules.reviewTags(rating, in.get("tags")));
        row.put("comment", MarketRules.reviewComment(in.get("comment")));
        if (marketDao.insertReview(row) == 0) throw new IllegalArgumentException("이미 후기를 남겼어요.");

        // 별로예요는 조용히 온도에만 반영 (받은 사람에게 알리지 않음)
        if (rating >= 2) {
            notificationService.notify(target, "MARKET", "⭐ 거래 후기가 도착했어요",
                    item.get("title") + " · " + (rating == 3 ? "좋아요" : "보통이에요"), "/market/user/" + target, "MARKET_REVIEW:" + id + ":" + me);
        }

    }

    // ============================================
    // 📍 지역 · 📊 시세
    // ============================================
    public Map<String, Object> regions() {

        return Map.of("regions", marketDao.selectRegions());

    }

    // 비슷한 상품 시세 { word, count, low, median, high } (비슷한 상품이 3개 미만이면 빈 Map)
    public Map<String, Object> priceGuide(String category, String title, Long exceptId) {

        String cat = category == null ? "" : category.toUpperCase(Locale.ROOT);
        String word = MarketRules.guideWord(title);
        if (word == null || !MarketRules.CATEGORIES.containsKey(cat)) return Map.of();

        Map<String, Object> row = marketDao.selectPriceGuide(cat, word, exceptId);
        if (intOf(row, "count") < MarketRules.GUIDE_MIN) return Map.of();

        Map<String, Object> out = new LinkedHashMap<>(row);
        out.put("word", word);
        return out;

    }

    // ============================================
    // 💰 가격 제안
    // ============================================
    @Transactional
    public Map<String, Object> offer(Long me, Long id, Object rawPrice) {

        Map<String, Object> item = marketDao.selectItem(id, me);
        if (item == null || "HIDDEN".equals(item.get("status"))) throw new NoSuchElementException("없거나 지워진 상품이에요.");
        Long sellerId = num(item.get("sellerId"));
        if (sellerId.equals(me)) throw new IllegalArgumentException("내 상품에는 제안할 수 없어요.");
        if (!"SALE".equals(item.get("status"))) throw new IllegalArgumentException("판매 중인 상품에만 가격을 제안할 수 있어요.");

        long price = MarketRules.offerPrice(num(item.get("price")), rawPrice);
        if (marketDao.countOffers(id, me) >= MarketRules.MAX_OFFERS) throw new IllegalArgumentException("한 상품에는 " + MarketRules.MAX_OFFERS + "번까지 제안할 수 있어요.");

        marketDao.cancelPendingOffer(id, me);
        marketDao.insertOffer(id, me, price);

        notificationService.notify(sellerId, "MARKET", "💰 가격 제안이 왔어요",
                item.get("title") + " · " + priceText(price) + " (판매가 " + priceText(num(item.get("price"))) + ")", "/market/" + id, "MARKET_OFFER:" + id + ":" + me + ":" + price);

        return Map.of("myOffer", marketDao.selectMyOffer(id, me), "offersLeft", Math.max(0, MarketRules.MAX_OFFERS - marketDao.countOffers(id, me)));

    }

    // 내 제안 취소
    public void cancelOffer(Long me, Long id) {

        if (marketDao.cancelPendingOffer(id, me) == 0) throw new IllegalArgumentException("기다리는 제안이 없어요.");

    }

    // 판매자의 답: 수락 → 두 사람 채팅방에 수락 메시지 + 알림 / 거절 → 알림 → { roomId? }
    public Map<String, Object> answerOffer(Long me, Long offerId, boolean accept) {

        Map<String, Object> offer = marketDao.selectOffer(offerId);
        if (offer == null || !me.equals(num(offer.get("sellerId")))) throw new IllegalArgumentException("내 상품에 온 제안만 답할 수 있어요.");
        if (marketDao.updateOfferStatus(offerId, accept ? "ACCEPTED" : "DECLINED") == 0) throw new IllegalArgumentException("이미 답했거나 취소된 제안이에요.");

        Long itemId = num(offer.get("itemId"));
        Long buyerId = num(offer.get("buyerId"));
        String text = offer.get("title") + " · " + priceText(num(offer.get("price")));

        if (!accept) {
            notificationService.notify(buyerId, "MARKET", "가격 제안이 거절됐어요", text, "/market/" + itemId, "MARKET_OFFER_NO:" + offerId);
            return Map.of();
        }

        notificationService.notify(buyerId, "MARKET", "🤝 가격 제안이 수락됐어요", text + " · 채팅으로 거래를 이어가세요", "/market/" + itemId, "MARKET_OFFER_OK:" + offerId);

        Map<String, Object> out = new HashMap<>();
        try {
            Long roomId = num(dmService.open(me, buyerId).get("roomId"));
            out.put("roomId", roomId);
            if (marketDao.insertChat(itemId, buyerId, roomId) > 0) marketDao.addChatCnt(itemId);   // 판매완료 때 "거래한 사람" 후보에 들어가게
            dmService.send(me, roomId, "🤝 가격 제안을 수락했어요: " + text + "\n/market/" + itemId);
        } catch (RuntimeException e) {
            // 차단 등으로 방을 못 열어도 수락은 그대로 (알림은 이미 감)
            log.info("제안 수락 메시지 생략: {}", e.getMessage());
        }
        return out;

    }

    // ============================================
    // 🔔 키워드 알림
    // ============================================
    public Map<String, Object> addKeyword(Long me, String raw) {

        String k = MarketRules.alertKeyword(raw);
        List<String> now = marketDao.selectKeywords(me);
        if (!now.contains(k) && now.size() >= MarketRules.MAX_KEYWORDS) throw new IllegalArgumentException("키워드는 " + MarketRules.MAX_KEYWORDS + "개까지 등록할 수 있어요.");
        marketDao.insertKeyword(me, k);
        return Map.of("keywords", marketDao.selectKeywords(me));

    }

    public Map<String, Object> removeKeyword(Long me, String raw) {

        marketDao.deleteKeyword(me, raw == null ? "" : raw.strip());
        return Map.of("keywords", marketDao.selectKeywords(me));

    }

    // ============================================
    // 🛠 관리자: 신고된 · 숨겨진 상품
    // ============================================
    public Map<String, Object> reported() {

        List<Map<String, Object>> out = new ArrayList<>();
        for (Map<String, Object> r : marketDao.selectReported()) {
            Map<String, Object> m = new LinkedHashMap<>(r);
            m.put("statusName", MarketRules.STATUSES.getOrDefault(String.valueOf(r.get("status")), ""));
            m.put("thumb", r.get("photoId") == null ? null : "/api/market/photos/" + r.get("photoId") + "?thumb=1");
            m.remove("photoId");
            out.add(m);
        }
        return Map.of("items", out);

    }

    // 문제없음: 숨김을 풀고(판매중) 신고 기록을 지움 → 판매자에게 알림
    @Transactional
    public void restore(Long id) {

        Map<String, Object> item = marketDao.selectItem(id, null);
        if (item == null || marketDao.restore(id) == 0) throw new IllegalArgumentException("없거나 지워진 상품이에요.");
        marketDao.deleteReports(id);

        if ("HIDDEN".equals(item.get("status"))) {
            notificationService.notify(num(item.get("sellerId")), "MARKET", "상품이 다시 보이게 됐어요",
                    item.get("title") + " · 관리자가 확인했고 문제가 없었어요", "/market/" + id, "MARKET_RESTORE:" + id + ":" + System.currentTimeMillis() / 60000);
        }

    }

    private Map<String, Object> mine(Long me, Long id) {

        Map<String, Object> item = marketDao.selectItem(id, me);
        if (item == null || !me.equals(num(item.get("sellerId")))) throw new IllegalArgumentException("내 상품만 바꿀 수 있어요.");
        return item;

    }

    public void bump(Long me, Long id) {

        if (marketDao.bump(id, me) == 0) throw new IllegalArgumentException("끌어올리기는 판매 중인 내 상품에 24시간에 한 번 할 수 있어요.");

    }

    public void delete(Long me, Long id, boolean admin) {

        if (marketDao.softDelete(id, admin ? null : me) == 0) throw new IllegalArgumentException("지울 수 없는 상품이에요.");

    }

    // ============================================
    // 찜 · 채팅 · 신고 (로그인)
    // ============================================
    public Map<String, Object> like(Long me, Long id, boolean on) {

        Map<String, Object> item = marketDao.selectItem(id, me);
        if (item == null) throw new NoSuchElementException("없거나 지워진 상품이에요.");
        if (me.equals(num(item.get("sellerId")))) throw new IllegalArgumentException("내 상품은 찜할 수 없어요.");

        if (on) marketDao.insertLike(me, id);
        else marketDao.deleteLike(me, id);
        marketDao.syncLikeCnt(id);

        Map<String, Object> after = marketDao.selectItem(id, me);
        return Map.of("liked", on, "likes", after == null ? 0 : after.get("likes"));

    }

    // 판매자와 1:1 메시지 방 열기 → { roomId } (처음이면 상품 안내 메시지를 대신 보냄)
    public Map<String, Object> chat(Long me, Long id) {

        Map<String, Object> item = marketDao.selectItem(id, me);
        if (item == null || "HIDDEN".equals(item.get("status"))) throw new NoSuchElementException("없거나 지워진 상품이에요.");
        Long sellerId = num(item.get("sellerId"));
        if (sellerId.equals(me)) throw new IllegalArgumentException("내 상품이에요. 받은 메시지는 💬 메시지에서 볼 수 있어요.");

        Long roomId = num(dmService.open(me, sellerId).get("roomId"));

        if (marketDao.insertChat(id, me, roomId) > 0) {
            marketDao.addChatCnt(id);
            try {
                dmService.send(me, roomId, introMessage(id, String.valueOf(item.get("title")), num(item.get("price"))));
            } catch (IllegalArgumentException e) {
                // 너무 빨리 보냈거나 차단 등 → 방은 열어주고, 안내 메시지만 생략
                log.info("상품 안내 메시지 생략: {}", e.getMessage());
            }
        }

        return Map.of("roomId", roomId);

    }

    public Map<String, Object> report(Long me, Long id, String reason) {

        Map<String, Object> item = marketDao.selectItem(id, me);
        if (item == null) throw new NoSuchElementException("없거나 지워진 상품이에요.");
        if (me.equals(num(item.get("sellerId")))) throw new IllegalArgumentException("내 상품은 신고할 수 없어요.");

        String r = reason == null ? "" : reason.strip();
        if (r.length() < 2) throw new IllegalArgumentException("신고 이유를 적어주세요.");
        if (r.length() > 200) r = r.substring(0, 200);

        if (marketDao.insertReport(id, me, r) == 0) throw new IllegalArgumentException("이미 신고한 상품이에요.");
        Integer count = marketDao.addReport(id, MarketRules.REPORTS_TO_HIDE);
        boolean hidden = count != null && count >= MarketRules.REPORTS_TO_HIDE;

        for (Long adminId : inquiryDao.selectAdminIds()) {
            notificationService.notify(adminId, "ADMIN", hidden ? "🚨 신고 3번으로 상품을 숨겼어요" : "🚩 상품 신고가 들어왔어요",
                    item.get("title") + " · " + r, "/market/" + id, "MARKET_REPORT:" + id + ":" + count);
        }
        if (hidden) {
            notificationService.notify(num(item.get("sellerId")), "MARKET", "상품이 숨김 처리됐어요",
                    item.get("title") + " · 신고가 여러 번 들어와 관리자가 확인하고 있어요", "/market/" + id, "MARKET_HIDDEN:" + id);
        }

        return Map.of("hidden", hidden);

    }

    // ============================================
    // ✨ AI 글쓰기 도우미 (하루 10번)
    // ============================================
    public Map<String, Object> aiWrite(Long me, String name, String memo) {

        String n = name == null ? "" : name.strip();
        String m = memo == null ? "" : memo.strip();
        if (n.length() < 2) throw new IllegalArgumentException("상품 이름을 먼저 적어주세요.");
        if (n.length() > 60) n = n.substring(0, 60);
        if (m.length() > 500) m = m.substring(0, 500);
        if (MarketRules.banned(n + "\n" + m) != null) throw new IllegalArgumentException("거래할 수 없는 품목이에요: " + MarketRules.banned(n + "\n" + m));
        if (!claudeApiClient.isConfigured()) throw new IllegalStateException("AI 기능이 설정되지 않았습니다.");

        String key = LocalDate.now(KST) + ":" + me;
        if (aiCount.getOrDefault(key, 0) >= AI_DAILY) throw new IllegalArgumentException("AI 글쓰기는 하루 " + AI_DAILY + "번까지 쓸 수 있어요.");
        if (aiCount.size() > 5000) aiCount.clear();
        aiCount.merge(key, 1, Integer::sum);

        Map<String, Object> res = claudeApiClient.createMessage(AI_SYSTEM, List.of(AI_TOOL),
                List.of(Map.of("role", "user", "content", "상품 이름: " + n + "\n<memo>\n" + (m.isEmpty() ? "(없음)" : m) + "\n</memo>")),
                Map.of("type", "tool", "name", "write_listing"), 700);

        Map<String, Object> out = cleanAi(toolInput(res), n);
        out.put("remaining", Math.max(0, AI_DAILY - aiCount.getOrDefault(key, 0)));
        return out;

    }

    // AI 답을 서버 규칙으로 정리 (순수 계산, 테스트 가능)
    static Map<String, Object> cleanAi(Map<?, ?> in, String fallbackTitle) {

        String title = String.valueOf(in.get("title") == null ? "" : in.get("title")).replaceAll("\\s+", " ").strip();
        if (title.length() < 2) title = fallbackTitle;
        if (title.length() > 40) title = title.substring(0, 40);

        String desc = String.valueOf(in.get("description") == null ? "" : in.get("description")).replace("\r\n", "\n").strip();
        if (desc.length() > 1000) desc = desc.substring(0, 1000);

        String cat = String.valueOf(in.get("category")).toUpperCase(Locale.ROOT);
        if (!MarketRules.CATEGORIES.containsKey(cat)) cat = "ETC";

        if (MarketRules.banned(title + "\n" + desc) != null) throw new IllegalArgumentException("AI가 쓴 글에 거래할 수 없는 표현이 있어요. 직접 써주세요.");

        Map<String, Object> out = new LinkedHashMap<>();
        out.put("title", title);
        out.put("description", desc);
        out.put("category", cat);
        return out;

    }

    // ============================================
    // 공통
    // ============================================
    static String introMessage(Long id, String title, Long price) {

        return "🛍️ 상품 문의: " + title + " (" + priceText(price) + ")\n/market/" + id;

    }

    static String priceText(Long price) {

        return price == null || price == 0 ? "나눔" : String.format("%,d원", price);

    }

    private static int intOf(Map<String, Object> m, String key) {

        return m != null && m.get(key) instanceof Number n ? n.intValue() : 0;

    }

    // [{ image, thumb }] → 검사한 사진 줄들 (max장까지)
    private static List<Map<String, Object>> readPhotos(Object raw, int max) {

        List<Map<String, Object>> out = new ArrayList<>();
        if (!(raw instanceof List<?> list)) return out;
        if (list.size() > Math.max(0, max)) throw new IllegalArgumentException("사진은 " + MarketRules.MAX_PHOTOS + "장까지 올릴 수 있어요.");

        for (Object o : list) {
            if (!(o instanceof Map<?, ?> m)) continue;
            byte[] data = MarketPhotos.decode(m.get("image") == null ? null : String.valueOf(m.get("image")), MarketPhotos.MAX_BYTES);
            String type = MarketPhotos.imageType(data);
            if (type == null) throw new IllegalArgumentException("JPG · PNG · WebP 사진만 올릴 수 있어요.");

            byte[] thumb = null;
            if (m.get("thumb") != null) {
                byte[] t = MarketPhotos.decode(String.valueOf(m.get("thumb")), MarketPhotos.MAX_THUMB_BYTES);
                if ("image/jpeg".equals(MarketPhotos.imageType(t))) thumb = t;
```

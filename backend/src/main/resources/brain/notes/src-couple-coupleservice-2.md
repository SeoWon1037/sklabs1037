key: src-couple-coupleservice-2
title: CoupleService.java (2/2)
topics: spring, couple
links: code-couple
---
파일: backend/src/main/java/com/sklabs1037/sklabs1037/couple/service/CoupleService.java · 2/2

```java
            notificationService.notify(partnerId, "HEART", "💗 " + active.get("myName") + "님이 하트를 보냈어요",
                    "오늘 " + counts.get("today") + "번째 하트예요", "/couple");
        }

        return Map.of("sent", counts);

    }

    private Long partnerOf(Long coupleId, Long userId) {

        Map<String, Object> c = coupleDao.selectCouple(coupleId);
        if (c == null) return null;
        return userId.equals(num(c.get("requesterId"))) ? num(c.get("partnerId")) : num(c.get("requesterId"));

    }

    // ============================================
    // 순수 계산 (테스트 가능)
    // ============================================

    // 시작일 = 1일
    static long days(LocalDate start, LocalDate today) {

        return ChronoUnit.DAYS.between(start, today) + 1;

    }

    // 다가오는 기념일: 100일 단위 · 1주년 단위 중 가장 가까운 것 (오늘이면 dDay 0)
    static Map<String, Object> nextMilestone(LocalDate start, LocalDate today) {

        long d = days(start, today);

        // 100일 단위: N00일 = 시작일 + (N00 - 1)일
        long nextHundred = Math.max(100, ((d + 99) / 100) * 100);
        LocalDate hundredDate = start.plusDays(nextHundred - 1);

        // 주년: 시작일과 같은 날짜
        long yearN = ChronoUnit.YEARS.between(start, today);
        if (yearN == 0 || start.plusYears(yearN).isBefore(today)) yearN++;
        LocalDate yearDate = start.plusYears(yearN);

        boolean hundredFirst = !hundredDate.isAfter(yearDate);
        LocalDate date = hundredFirst ? hundredDate : yearDate;
        String label = hundredFirst ? nextHundred + "일" : yearN + "주년";

        Map<String, Object> m = new LinkedHashMap<>();
        m.put("label", label);
        m.put("date", date.toString());
        m.put("dDay", ChronoUnit.DAYS.between(today, date));
        return m;

    }

    static LocalDate parseStart(String text, LocalDate today) {

        LocalDate start;
        try {
            start = LocalDate.parse(text == null ? "" : text.strip());
        } catch (DateTimeParseException e) {
            throw new IllegalArgumentException("시작일을 골라주세요.");
        }

        if (start.isAfter(today)) throw new IllegalArgumentException("시작일은 오늘이나 지난 날짜로 골라주세요.");
        if (start.isBefore(today.minusYears(80))) throw new IllegalArgumentException("시작일을 다시 확인해주세요.");
        return start;

    }

    private String myName(Long userId) {

        return Objects.toString(meDao.selectNickname(userId), "회원");

    }

    private static LocalDate today() {

        return MockMarketHours.now().toLocalDate();

    }

    private static Long num(Object o) {

        return o instanceof Number n ? n.longValue() : null;

    }
}
```

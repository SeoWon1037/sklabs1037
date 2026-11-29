key: src-mock-mocktradeserviceimpl-3
title: MockTradeServiceImpl.java (3/3)
topics: spring, mock
links: code-mock
---
파일: backend/src/main/java/com/sklabs1037/sklabs1037/mock/service/MockTradeServiceImpl.java · 3/3

```java
        row.put("name", s.getName());
        row.put("price", s.getPrice());
        row.put("priceSource", s.getPriceSource());
        row.put("priceTime", s.getPriceTime());
        row.put("market", s.getMarket());
        if (s.getUsdPrice() != null) {
            row.put("usdPrice", s.getUsdPrice());
            row.put("fxRate", s.getFxRate());
        }

        return row;

    }

    @Override
    public Map<String, Object> getQuote(String symbol) {

        Long stockId = (symbol == null) ? null : mockTradeDao.selectStockIdBySymbol(symbol);
        MockTradeVO s = mockPriceService.getPrice(stockId);

        return (s == null) ? null : quoteRow(s);

    }

    // 비율 (%) 소수점 2자리, 기준이 0이면 0
    private BigDecimal rate(BigDecimal part, BigDecimal base) {

        if (base == null || base.signum() == 0) return BigDecimal.ZERO.setScale(2);

        return part.multiply(HUNDRED).divide(base, 2, RoundingMode.HALF_UP);

    }

    // 1,234 형식
    private String won(long value) {

        return String.format("%,d", value);

    }
}
```

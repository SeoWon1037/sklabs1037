key: src-news-inewscollectservice
title: INewsCollectService.java
topics: spring, news
links: code-news
---
파일: backend/src/main/java/com/sklabs1037/sklabs1037/news/service/INewsCollectService.java

```java
package com.sklabs1037.sklabs1037.news.service;

/**
 * 뉴스 수집 Service
 */
public interface INewsCollectService {

    // 시장 뉴스 + 종목별 뉴스 수집 → 새로 저장된 건수
    int collectAll();
}
```

key: src-news-newslistserviceimpl
title: NewsListServiceImpl.java
topics: spring, news
links: code-news
---
파일: backend/src/main/java/com/sklabs1037/sklabs1037/news/service/NewsListServiceImpl.java

```java
package com.sklabs1037.sklabs1037.news.service;

import com.sklabs1037.sklabs1037.news.dao.NewsListDao;
import com.sklabs1037.sklabs1037.news.vo.NewsListVO;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.stereotype.Service;

import java.util.List;
import java.util.Map;
import java.util.concurrent.ConcurrentHashMap;

/**
 * 메인 화면(뉴스 목록) Service 구현
 *
 * ⚡ 같은 목록(분류 + 개수)은 60초 동안 다시 조회하지 않음
 * - 홈에 뉴스가 다시 올라가서 모든 방문자가 부르는 API가 됨 → 방문자가 몰려도 DB에는 1분에 한 번만
 * - 뉴스 수집은 몇 분에 한 번이라 60초 늦게 보여도 차이가 없음
 * - 종목 하나의 뉴스(stockId)는 종목 수만큼 경우가 많아서 담아 두지 않고 그때그때 조회
 * - 담아 두는 경우의 수: 분류 4가지(전체 · MARKET · STOCK · SPORTS) × 개수 1~50 → 최대 200칸이라 비우는 장치는 두지 않음
 */
@Service
public class NewsListServiceImpl implements INewsListService {

    private static final long CACHE_MS = 60_000L;

    // 담아 둔 목록 + 담은 시각
    private record Cached(long at, List<NewsListVO> list) {
    }

    private final Map<String, Cached> cache = new ConcurrentHashMap<>();

    @Autowired
    private NewsListDao newsListDao;

    @Override
    public List<NewsListVO> getNewsList(NewsListVO vo) {

        if (vo.getStockId() != null) return newsListDao.selectNewsList(vo);

        String key = vo.getCategory() + ":" + vo.getSize();
        long now = System.currentTimeMillis();

        Cached hit = cache.get(key);
        if (hit != null && now - hit.at() < CACHE_MS) return hit.list();

        List<NewsListVO> fresh = List.copyOf(newsListDao.selectNewsList(vo));
        cache.put(key, new Cached(now, fresh));

        return fresh;

    }
}
```

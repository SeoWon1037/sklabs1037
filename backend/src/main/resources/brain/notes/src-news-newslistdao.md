key: src-news-newslistdao
title: NewsListDao.java
topics: spring, news
links: code-news
---
파일: backend/src/main/java/com/sklabs1037/sklabs1037/news/dao/NewsListDao.java

```java
package com.sklabs1037.sklabs1037.news.dao;

import com.sklabs1037.sklabs1037.news.vo.NewsListVO;
import org.apache.ibatis.annotations.Mapper;

import java.util.List;

/**
 * 메인 화면(뉴스 목록) Dao
 * - 메서드 이름 = NewsListMapper.xml의 id
 */
@Mapper
public interface NewsListDao {

    // 최신 뉴스 목록
    List<NewsListVO> selectNewsList(NewsListVO vo);
}
```

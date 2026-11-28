key: src-mapper-newslistmapper
title: NewsListMapper.xml
topics: spring, news, mapper
links: code-news
---
파일: backend/src/main/resources/mapper/NewsListMapper.xml

```xml
<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE mapper PUBLIC "-//mybatis.org//DTD Mapper 3.0//EN"
        "https://mybatis.org/dtd/mybatis-3-mapper.dtd">

<!--
    메인 화면(뉴스 목록) SQL
    namespace: 이 SQL을 쓸 Dao의 전체 경로
-->
<mapper namespace="com.sklabs1037.sklabs1037.news.dao.NewsListDao">

    <!--
        최신 뉴스 목록 (분류/종목 조건은 있을 때만)
        - 같은 제목 기사가 여러 언론사/주소로 들어온 경우 가장 최신 1건만 (DISTINCT ON)
        - 분류를 지정하지 않은 "전체"는 주식 뉴스(시장 + 종목)만, 스포츠는 스포츠 탭에서만
        - ⚡ 2026-11-28: 홈에 뉴스가 다시 올라가서 모든 방문자가 부르는 쿼리가 됨
            · 예전: T_NEWS 전체를 제목순으로 정렬해 중복을 거른 뒤 최신 N건 → 기사가 쌓일수록 느려짐
            · 지금: 가장 최근에 들어온 기사(ID 큰 순, 기본키 인덱스) "개수 × 20 + 100"건만 꺼내서 그 안에서 중복을 거름
                    (같은 제목 중복은 며칠 안에 몰려 있어서 결과는 같고, 표 전체를 훑지 않음)
            · 종목 하나만 볼 때(stockId)는 그 종목 기사만 모아서 예전처럼 처리 (건수가 적음)
            · 종목 이름(T_STOCK)은 다 거른 뒤 남은 N건에만 붙임
        - 같은 목록은 NewsListServiceImpl 이 60초 동안 담아 둠
    -->
    <select id="selectNewsList"
            parameterType="com.sklabs1037.sklabs1037.news.vo.NewsListVO"
            resultType="com.sklabs1037.sklabs1037.news.vo.NewsListVO">
        SELECT  X.NEWS_ID
        ,X.CATEGORY
        ,X.STOCK_ID
        ,S.NAME     AS STOCK_NAME
        ,X.TITLE
        ,X.LINK
        ,X.PRESS
        ,X.PUB_DATE
        FROM (
        SELECT  DISTINCT ON (R.TITLE)
        R.NEWS_ID
        ,R.CATEGORY
        ,R.STOCK_ID
        ,R.TITLE
        ,R.LINK
        ,R.PRESS
        ,R.PUB_DATE
        FROM (
        SELECT  N.ID       AS NEWS_ID
        ,N.CATEGORY
        ,N.STOCK_ID
        ,N.TITLE
        ,N.LINK
        ,N.PRESS
        ,N.PUB_DATE
        FROM T_NEWS N
        WHERE 1=1
        <if test="category != null and category != ''">
            AND N.CATEGORY = #{category}
        </if>
        <if test="category == null or category == ''">
            AND N.CATEGORY <![CDATA[<>]]> 'SPORTS'
        </if>
        <if test="stockId != null">
            AND N.STOCK_ID = #{stockId}
        </if>
        <if test="stockId == null">
            ORDER BY N.ID DESC
            LIMIT #{size} * 20 + 100
        </if>
        ) R
        ORDER BY R.TITLE
        ,R.PUB_DATE DESC
        ) X
        LEFT JOIN T_STOCK S ON S.ID = X.STOCK_ID
        ORDER BY X.PUB_DATE DESC
        LIMIT #{size}
    </select>

</mapper>
```

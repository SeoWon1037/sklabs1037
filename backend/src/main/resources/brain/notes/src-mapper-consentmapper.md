key: src-mapper-consentmapper
title: ConsentMapper.xml
topics: spring, user, mapper
links: code-user
---
파일: backend/src/main/resources/mapper/ConsentMapper.xml

```xml
<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE mapper PUBLIC "-//mybatis.org//DTD Mapper 3.0//EN"
        "https://mybatis.org/dtd/mybatis-3-mapper.dtd">

<!--
    ✅ 가입 동의 기록 (T_USER_CONSENT)
    - 쌓기만 함. 지금 상태 = 항목마다 가장 최근 줄
    - IX_USER_CONSENT_LATEST (USER_ID, ITEM, ID DESC) 하나로 아래 두 쿼리 모두 인덱스만 타고 끝남
-->
<mapper namespace="com.sklabs1037.sklabs1037.user.consent.ConsentDao">

    <!-- 항목 4개를 INSERT 한 번에 (왕복 1번) -->
    <insert id="insertConsents">
        INSERT INTO T_USER_CONSENT
        ( USER_ID
         ,ITEM
         ,VERSION
         ,AGREED
         ,CHANNEL
        ) VALUES
        <foreach collection="rows" item="r" separator=",">
        ( #{userId}
         ,#{r.item}
         ,#{version}
         ,#{r.agreed}
         ,#{channel}
        )
        </foreach>
    </insert>

    <!-- DISTINCT ON: 항목마다 ID가 가장 큰(최근) 줄 하나 — 회원 한 명 것만 보므로 몇 줄 안 됨 -->
    <select id="selectLatest" parameterType="long" resultType="map">
        SELECT DISTINCT ON (ITEM)
               ITEM     AS "item"
              ,VERSION  AS "version"
              ,AGREED   AS "agreed"
          FROM T_USER_CONSENT
         WHERE USER_ID = #{userId}
         ORDER BY ITEM, ID DESC
    </select>

</mapper>
```

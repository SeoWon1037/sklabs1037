key: src-mapper-adminmembersmapper
title: AdminMembersMapper.xml
topics: spring, admin, mapper
links: code-admin
---
파일: backend/src/main/resources/mapper/AdminMembersMapper.xml

```xml
<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE mapper PUBLIC "-//mybatis.org//DTD Mapper 3.0//EN" "https://mybatis.org/dtd/mybatis-3-mapper.dtd">

<!-- 👥 관리자: 회원 현황 (읽기만) -->
<mapper namespace="com.sklabs1037.sklabs1037.admin.dao.AdminMembersDao">

    <!-- 사람 회원만 (AI 투자자 · 체험 계정 제외) -->
    <sql id="people">
           AND COALESCE(U.PROVIDER, '') NOT IN ('AI', 'DEMO')
    </sql>

    <select id="selectSummary" resultType="java.util.LinkedHashMap">
        SELECT  COUNT(*) FILTER (WHERE U.DEL_DAY IS NULL)::INT                              AS "total"
               ,COUNT(*) FILTER (WHERE U.DEL_DAY IS NULL AND U.INS_DAY &gt;= #{today})::INT AS "today"
               ,COUNT(*) FILTER (WHERE U.DEL_DAY IS NULL AND U.INS_DAY &gt;= #{week})::INT  AS "week"
               ,COUNT(*) FILTER (WHERE U.DEL_DAY IS NULL AND U.INS_DAY &gt;= #{month})::INT AS "month"
               ,COUNT(*) FILTER (WHERE U.DEL_DAY IS NOT NULL)::INT                          AS "withdrawn"
          FROM T_USER U
         WHERE 1=1
        <include refid="people"/>
    </select>

    <select id="selectByProvider" resultType="java.util.LinkedHashMap">
        SELECT  COALESCE(NULLIF(U.PROVIDER, ''), 'EMAIL')   AS "provider"
               ,COUNT(*)::INT                               AS "count"
          FROM T_USER U
         WHERE 1=1
           AND U.DEL_DAY IS NULL
        <include refid="people"/>
         GROUP BY 1
         ORDER BY 2 DESC
    </select>

    <select id="selectDaily" resultType="java.util.LinkedHashMap">
        SELECT  TO_CHAR(U.INS_DAY::DATE, 'YYYY-MM-DD')      AS "day"
               ,COUNT(*)::INT                               AS "count"
          FROM T_USER U
         WHERE 1=1
           AND U.INS_DAY &gt;= #{from}
        <include refid="people"/>
         GROUP BY 1
         ORDER BY 1
    </select>

    <!--
        회원 목록: 가입 순번(seq) = 지금 남아 있는 사람 회원을 가입한 순서대로 1, 2, 3 …
        - 회원 번호(ID)는 다른 표 40여 개가 가리키고 있어서 바꾸지 않음 (탈퇴 · 삭제로 비는 번호가 있는 건 정상)
    -->
    <select id="selectMembers" resultType="java.util.LinkedHashMap">
        SELECT  X.*
          FROM (
                SELECT  ROW_NUMBER() OVER (ORDER BY U.INS_DAY, U.ID)::INT   AS "seq"
                       ,U.ID                                                AS "id"
                       ,U.NICKNAME                                          AS "nickname"
                       ,U.EMAIL                                             AS "email"
                       ,COALESCE(NULLIF(U.PROVIDER, ''), 'EMAIL')           AS "provider"
                       ,U.ROLE                                              AS "role"
                       ,TO_CHAR(U.INS_DAY, 'YYYY-MM-DD HH24:MI')            AS "joinedAt"
                  FROM T_USER U
                 WHERE 1=1
                   AND U.DEL_DAY IS NULL
                <include refid="people"/>
          ) X
         ORDER BY X."seq" DESC
         LIMIT #{limit}
    </select>
</mapper>
```

key: src-mapper-sponsormapper
title: SponsorMapper.xml
topics: spring, sponsor, mapper
links: code-sponsor
---
파일: backend/src/main/resources/mapper/SponsorMapper.xml

```xml
<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE mapper PUBLIC "-//mybatis.org//DTD Mapper 3.0//EN" "https://mybatis.org/dtd/mybatis-3-mapper.dtd">

<!-- 💛 후원자 -->
<mapper namespace="com.sklabs1037.sklabs1037.sponsor.dao.SponsorDao">

    <select id="selectSponsors" resultType="java.util.LinkedHashMap">
        SELECT  S.ID                                        AS "id"
               ,S.NAME                                      AS "name"
               ,S.MESSAGE                                   AS "message"
               ,S.LINK                                      AS "link"
               ,TO_CHAR(S.SPONSORED_ON, 'YYYY-MM-DD')       AS "sponsoredOn"
               ,(S.SHOW_YN = 'Y')                           AS "show"
          FROM T_SPONSOR S
         WHERE 1=1
        <if test="!all">
           AND S.SHOW_YN = 'Y'
        </if>
         ORDER BY S.SPONSORED_ON DESC, S.ID DESC
         LIMIT 500
    </select>

    <insert id="insertSponsor" parameterType="java.util.Map">
        INSERT INTO T_SPONSOR (NAME, MESSAGE, LINK, SPONSORED_ON)
        VALUES (#{name}, #{message}, #{link}, #{sponsoredOn})
    </insert>

    <update id="updateShow">
        UPDATE T_SPONSOR
           SET SHOW_YN = #{show}
         WHERE ID = #{id}
    </update>
</mapper>
```

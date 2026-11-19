key: src-mapper-ideamapper
title: IdeaMapper.xml
topics: spring, idea, mapper
links: code-idea
---
파일: backend/src/main/resources/mapper/IdeaMapper.xml

```xml
<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE mapper PUBLIC "-//mybatis.org//DTD Mapper 3.0//EN"
        "https://mybatis.org/dtd/mybatis-3-mapper.dtd">

<!--
    💡 기능 제안 + 투표
-->
<mapper namespace="com.sklabs1037.sklabs1037.idea.dao.IdeaDao">

    <select id="selectIdeas" resultType="java.util.LinkedHashMap">
        SELECT  I.ID                                                AS "id"
               ,I.TITLE                                             AS "title"
               ,I.BODY                                              AS "body"
               ,I.CATEGORY                                          AS "category"
               ,I.STATUS                                            AS "status"
               ,I.ADMIN_NOTE                                        AS "adminNote"
               ,I.VOTE_COUNT                                        AS "voteCount"
               ,U.NICKNAME                                          AS "nickname"
               ,(I.USER_ID = #{userId})                             AS "mine"
               ,EXISTS (SELECT 1 FROM T_IDEA_VOTE V
                         WHERE V.IDEA_ID = I.ID AND V.USER_ID = #{userId}) AS "voted"
               ,(EXTRACT(EPOCH FROM I.INS_DAY) * 1000)::BIGINT      AS "insAt"
          FROM T_IDEA I
          JOIN T_USER U ON U.ID = I.USER_ID
         WHERE 1=1
           AND I.DEL_DAY IS NULL
        <if test="status != null">
           AND I.STATUS = #{status}
        </if>
        <choose>
            <when test="sort == 'NEW'">
         ORDER BY I.ID DESC
            </when>
            <otherwise>
         ORDER BY CASE WHEN I.STATUS IN ('DONE', 'REJECTED') THEN 1 ELSE 0 END, I.VOTE_COUNT DESC, I.ID DESC
            </otherwise>
        </choose>
         LIMIT  #{limit}
    </select>

    <select id="selectStatusCounts" resultType="java.util.LinkedHashMap">
        SELECT  STATUS          AS "status"
               ,COUNT(*)::INT   AS "count"
          FROM T_IDEA
         WHERE DEL_DAY IS NULL
         GROUP BY STATUS
    </select>

    <select id="selectCandidates" resultType="java.util.LinkedHashMap">
        SELECT  ID              AS "id"
               ,TITLE           AS "title"
               ,BODY            AS "body"
               ,STATUS          AS "status"
               ,VOTE_COUNT      AS "voteCount"
          FROM T_IDEA
         WHERE 1=1
           AND DEL_DAY IS NULL
           AND STATUS &lt;&gt; 'REJECTED'
         ORDER BY VOTE_COUNT DESC, ID DESC
         LIMIT  #{limit}
    </select>

    <select id="selectIdea" resultType="java.util.LinkedHashMap">
        SELECT  ID              AS "id"
               ,USER_ID         AS "userId"
               ,TITLE           AS "title"
               ,STATUS          AS "status"
          FROM T_IDEA
         WHERE 1=1
           AND ID = #{id}
           AND DEL_DAY IS NULL
    </select>

    <select id="countToday" resultType="int">
        SELECT COUNT(*)
          FROM T_IDEA
         WHERE 1=1
           AND USER_ID = #{userId}
           AND INS_DAY >= NOW() - INTERVAL '1 day'
    </select>

    <insert id="insertIdea" parameterType="java.util.Map" useGeneratedKeys="true" keyProperty="id" keyColumn="id">
        INSERT INTO T_IDEA (USER_ID, TITLE, BODY, CATEGORY)
        VALUES (#{userId}, #{title}, #{body}, #{category})
    </insert>

    <update id="deleteIdea">
        UPDATE T_IDEA
           SET DEL_DAY = NOW()
         WHERE 1=1
           AND ID      = #{id}
           AND USER_ID = #{userId}
           AND DEL_DAY IS NULL
    </update>

    <insert id="insertVote">
        INSERT INTO T_IDEA_VOTE (IDEA_ID, USER_ID)
        VALUES (#{ideaId}, #{userId})
        ON CONFLICT (IDEA_ID, USER_ID) DO NOTHING
    </insert>

    <delete id="deleteVote">
        DELETE FROM T_IDEA_VOTE
         WHERE 1=1
           AND IDEA_ID = #{ideaId}
           AND USER_ID = #{userId}
    </delete>

    <update id="addVoteCount">
        UPDATE T_IDEA
           SET VOTE_COUNT = GREATEST(0, VOTE_COUNT + #{delta})
         WHERE ID = #{ideaId}
    </update>

    <select id="selectVoteCount" resultType="int">
        SELECT VOTE_COUNT FROM T_IDEA WHERE ID = #{ideaId}
    </select>

    <update id="updateStatus">
        UPDATE T_IDEA
           SET STATUS     = #{status}
              ,ADMIN_NOTE = #{note}
              ,UPD_DAY    = NOW()
         WHERE 1=1
           AND ID = #{id}
           AND DEL_DAY IS NULL
    </update>

    <select id="selectVoters" resultType="java.lang.Long">
        SELECT USER_ID FROM T_IDEA_VOTE WHERE IDEA_ID = #{ideaId}
    </select>
</mapper>
```

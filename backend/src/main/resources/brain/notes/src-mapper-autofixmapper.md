key: src-mapper-autofixmapper
title: AutofixMapper.xml
topics: spring, autofix, mapper
links: code-autofix
---
파일: backend/src/main/resources/mapper/AutofixMapper.xml

```xml
<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE mapper PUBLIC "-//mybatis.org//DTD Mapper 3.0//EN"
        "https://mybatis.org/dtd/mybatis-3-mapper.dtd">

<!--
    🤖 AI 자동 수정
-->
<mapper namespace="com.sklabs1037.sklabs1037.autofix.dao.AutofixDao">

    <insert id="insertRun" parameterType="java.util.Map" useGeneratedKeys="true" keyProperty="id" keyColumn="id">
        INSERT INTO T_AUTOFIX (INQUIRY_ID, ISSUE_NO, REQUESTED_BY, SOURCE, TITLE, SIGNATURE)
        VALUES (#{inquiryId}, #{issueNo}, #{requestedBy}, COALESCE(#{source}, 'INQUIRY'), #{title}, #{signature})
    </insert>

    <select id="countToday" resultType="int">
        SELECT  COUNT(*)
          FROM T_AUTOFIX
         WHERE INS_DAY &gt;= (DATE_TRUNC('day', NOW() AT TIME ZONE 'Asia/Seoul') AT TIME ZONE 'Asia/Seoul')
    </select>

    <select id="countActive" resultType="int">
        SELECT  COUNT(*)
          FROM T_AUTOFIX
         WHERE 1=1
           AND INQUIRY_ID = #{inquiryId}
           AND STATUS IN ('REQUESTED', 'WORKING', 'READY')
    </select>

    <sql id="cols">
        A.ID                                                AS "id"
       ,A.INQUIRY_ID                                        AS "inquiryId"
       ,A.ISSUE_NO                                          AS "issueNo"
       ,A.PR_NO                                             AS "prNo"
       ,A.BRANCH                                            AS "branch"
       ,A.STATUS                                            AS "status"
       ,A.SUMMARY                                           AS "summary"
       ,A.FILES                                             AS "files"
       ,A.ERROR                                             AS "error"
       ,A.RUN_URL                                           AS "runUrl"
       ,A.SOURCE                                            AS "source"
       ,A.TITLE                                             AS "title"
       ,I.TITLE                                             AS "inquiryTitle"
       ,I.AI_SUMMARY                                        AS "inquirySummary"
       ,(EXTRACT(EPOCH FROM A.INS_DAY) * 1000)::BIGINT      AS "insAt"
       ,(EXTRACT(EPOCH FROM A.UPD_DAY) * 1000)::BIGINT      AS "updAt"
    </sql>

    <select id="selectRun" resultType="java.util.LinkedHashMap">
        SELECT <include refid="cols"/>
          FROM T_AUTOFIX A
          LEFT JOIN T_INQUIRY I ON I.ID = A.INQUIRY_ID
         WHERE A.ID = #{id}
    </select>

    <select id="selectByIssue" resultType="java.util.LinkedHashMap">
        SELECT <include refid="cols"/>
          FROM T_AUTOFIX A
          LEFT JOIN T_INQUIRY I ON I.ID = A.INQUIRY_ID
         WHERE A.ISSUE_NO = #{issueNo}
    </select>

    <select id="selectRuns" resultType="java.util.LinkedHashMap">
        SELECT <include refid="cols"/>
          FROM T_AUTOFIX A
          LEFT JOIN T_INQUIRY I ON I.ID = A.INQUIRY_ID
         ORDER BY A.ID DESC
         LIMIT 50
    </select>

    <select id="countReady" resultType="int">
        SELECT COUNT(*) FROM T_AUTOFIX WHERE STATUS = 'READY'
    </select>

    <!-- Actions 콜백: 끝난 상태(MERGED·REJECTED)는 덮어쓰지 않음 -->
    <update id="updateFromCallback" parameterType="java.util.Map">
        UPDATE T_AUTOFIX
           SET STATUS   = #{status}
              ,PR_NO    = COALESCE(#{prNo}, PR_NO)
              ,BRANCH   = COALESCE(#{branch}, BRANCH)
              ,SUMMARY  = COALESCE(#{summary}, SUMMARY)
              ,FILES    = COALESCE(#{files}, FILES)
              ,ERROR    = #{error}
              ,RUN_URL  = COALESCE(#{runUrl}, RUN_URL)
              ,UPD_DAY  = NOW()
         WHERE 1=1
           AND ISSUE_NO = #{issueNo}
           AND STATUS NOT IN ('MERGED', 'REJECTED')
    </update>

    <!-- 승인·거절은 READY 일 때 한 번만 (두 관리자가 동시에 눌러도 한 번) -->
    <update id="handle">
        UPDATE T_AUTOFIX
           SET STATUS     = #{status}
              ,HANDLED_BY = #{adminId}
              ,ERROR      = COALESCE(#{error}, ERROR)
              ,UPD_DAY    = NOW()
         WHERE 1=1
           AND ID = #{id}
           AND STATUS IN ('READY', 'FAILED', 'NO_CHANGE')
    </update>

    <!-- ===== 🔁 매일 스스로 개선: 고칠 거리 후보 ===== -->

    <select id="selectLatestQaIssues" resultType="java.util.LinkedHashMap">
        SELECT  ID              AS "id"
               ,STATUS          AS "status"
               ,SUMMARY         AS "summary"
               ,FINDINGS_JSON   AS "findingsJson"
          FROM T_QA_RUN
         WHERE 1=1
           AND STATUS IN ('WARN', 'FAIL')
           AND INS_DAY &gt;= NOW() - INTERVAL '2 days'
         ORDER BY ID DESC
         LIMIT 1
    </select>

    <select id="selectApiFailures" resultType="java.util.LinkedHashMap">
        SELECT  SERVICE                                     AS "service"
               ,ACTION                                      AS "action"
               ,COUNT(*)                                    AS "fails"
               ,MAX(STATUS_CODE)                            AS "statusCode"
               ,(ARRAY_AGG(ERROR_MSG ORDER BY CALLED_AT DESC))[1]  AS "lastError"
          FROM T_API_CALL_LOG
         WHERE 1=1
           AND SUCCESS_YN = 'N'
           AND CALLED_AT &gt;= NOW() - INTERVAL '2 days'
         GROUP BY SERVICE, ACTION
         ORDER BY COUNT(*) DESC
         LIMIT 8
    </select>

    <select id="selectJobFailures" resultType="java.util.LinkedHashMap">
        SELECT  JOB_NAME                                    AS "job"
               ,COUNT(*)                                    AS "fails"
               ,(ARRAY_AGG(MESSAGE ORDER BY ID DESC))[1]    AS "lastMessage"
          FROM T_JOB_RUN
         WHERE 1=1
           AND STATUS IN ('FAIL', 'PARTIAL')
           AND STARTED_AT &gt;= NOW() - INTERVAL '2 days'
         GROUP BY JOB_NAME
         ORDER BY COUNT(*) DESC
         LIMIT 8
    </select>

    <select id="selectRecentSignatures" resultType="java.lang.String">
        SELECT  DISTINCT SIGNATURE
          FROM T_AUTOFIX
         WHERE 1=1
           AND SIGNATURE IS NOT NULL
           AND INS_DAY &gt;= NOW() - INTERVAL '14 days'
    </select>

    <select id="countAnyActive" resultType="int">
        SELECT COUNT(*) FROM T_AUTOFIX WHERE STATUS IN ('REQUESTED', 'WORKING', 'READY')
    </select>
</mapper>
```

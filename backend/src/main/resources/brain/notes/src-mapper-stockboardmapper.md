key: src-mapper-stockboardmapper
title: StockBoardMapper.xml
topics: spring, stock, mapper
links: code-stock
---
파일: backend/src/main/resources/mapper/StockBoardMapper.xml

```xml
<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE mapper PUBLIC "-//mybatis.org//DTD Mapper 3.0//EN"
        "https://mybatis.org/dtd/mybatis-3-mapper.dtd">

<!--
    종목 토론방 SQL
    namespace: 이 SQL을 쓸 Dao의 전체 경로
-->
<mapper namespace="com.sklabs1037.sklabs1037.stock.dao.StockBoardDao">

    <!--
        목록에 보여줄 글 조건
        - 삭제 안 된 글
        - 삭제된 글이라도 살아 있는 댓글이 있으면 "삭제된 글입니다" 자리로 남김
    -->
    <sql id="visiblePost">
        AND P.STOCK_ID = #{stockId}
        AND (
        P.DEL_DAY IS NULL
        OR EXISTS (
        SELECT  1
        FROM T_STOCK_COMMENT C
        WHERE 1=1
        AND C.POST_ID = P.ID
        AND C.DEL_DAY IS NULL
        )
        )
    </sql>

    <!--
        종목 글 목록 (최신순)
        - 삭제된 글은 내용·의견을 비워서 보냄
        - 작성자 닉네임은 T_USER 에서 (탈퇴한 회원은 '탈퇴회원')
        - 작성 시각은 밀리초 숫자로 (화면에서 "3분 전" 계산할 때 시간대 문제 없게)
    -->
    <select id="selectPostList"
            parameterType="com.sklabs1037.sklabs1037.stock.vo.StockBoardVO"
            resultType="com.sklabs1037.sklabs1037.stock.vo.StockBoardVO">
        SELECT  P.ID                                                       AS POST_ID
        ,P.USER_ID
        ,U.NICKNAME
        ,CASE WHEN P.DEL_DAY IS NULL THEN P.OPINION END             AS OPINION
        ,CASE WHEN P.DEL_DAY IS NULL THEN P.CONTENT END             AS CONTENT
        ,(EXTRACT(EPOCH FROM P.INS_DAY) * 1000)::BIGINT              AS INS_AT
        ,(P.DEL_DAY IS NOT NULL)                                    AS DELETED
        ,(
        SELECT  COUNT(*)
        FROM T_STOCK_COMMENT C
        WHERE 1=1
        AND C.POST_ID = P.ID
        AND C.DEL_DAY IS NULL
        )                                                          AS COMMENT_COUNT
        ,(
        SELECT  COUNT(*)
        FROM T_STOCK_POST_LIKE L
        WHERE 1=1
        AND L.POST_ID = P.ID
        )                                                          AS LIKE_COUNT
        ,EXISTS (
        SELECT  1
        FROM T_STOCK_POST_LIKE L
        WHERE 1=1
        AND L.POST_ID = P.ID
        AND L.USER_ID = #{viewerId, jdbcType=BIGINT}
        )                                                          AS LIKED
        ,(
        SELECT  COUNT(*)
        FROM T_STOCK_POST_REPORT R
        WHERE 1=1
        AND R.POST_ID = P.ID
        AND R.STATUS  = 'OPEN'
        )                                                          AS REPORT_COUNT
        ,EXISTS (
        SELECT  1
        FROM T_STOCK_POST_REPORT R
        WHERE 1=1
        AND R.POST_ID = P.ID
        AND R.USER_ID = #{viewerId, jdbcType=BIGINT}
        )                                                          AS REPORTED
        FROM T_STOCK_POST P
        JOIN T_USER U ON U.ID = P.USER_ID
        WHERE 1=1
        <include refid="visiblePost"/>
        <choose>
            <!-- 인기순: 좋아요 많은 순 (같으면 최신) -->
            <when test="sort == 'popular'">
                ORDER BY LIKE_COUNT DESC, P.ID DESC
            </when>
            <otherwise>
                ORDER BY P.ID DESC
            </otherwise>
        </choose>
        LIMIT  #{limit}
        OFFSET  #{offset}
    </select>

    <!--
        전 종목 최근 글 (메인 화면 💬 토론 탭)
        - 삭제된 글은 빼고 최신순
        - 종목코드 / 종목 이름을 같이 (누르면 그 종목 토론 탭으로 이동)
    -->
    <select id="selectRecentPostList"
            resultType="com.sklabs1037.sklabs1037.stock.vo.StockBoardVO">
        SELECT  P.ID                                                       AS POST_ID
        ,S.SYMBOL
        ,S.NAME                                                     AS STOCK_NAME
        ,U.NICKNAME
        ,P.OPINION
        ,P.CONTENT
        ,(EXTRACT(EPOCH FROM P.INS_DAY) * 1000)::BIGINT              AS INS_AT
        ,(
        SELECT  COUNT(*)
        FROM T_STOCK_COMMENT C
        WHERE 1=1
        AND C.POST_ID = P.ID
        AND C.DEL_DAY IS NULL
        )                                                          AS COMMENT_COUNT
        ,(
        SELECT  COUNT(*)
        FROM T_STOCK_POST_LIKE L
        WHERE 1=1
        AND L.POST_ID = P.ID
        )                                                          AS LIKE_COUNT
        FROM T_STOCK_POST P
        JOIN T_STOCK S ON S.ID = P.STOCK_ID
        JOIN T_USER  U ON U.ID = P.USER_ID
        WHERE 1=1
        AND P.DEL_DAY IS NULL
        <!-- 신고가 쌓여 가려진 글은 메인에서 빼기 (기준 3개 = StockBoardServiceImpl.BLIND_AT) -->
        AND (
        SELECT  COUNT(*)
        FROM T_STOCK_POST_REPORT R
        WHERE 1=1
        AND R.POST_ID = P.ID
        AND R.STATUS  = 'OPEN'
        ) <![CDATA[<]]> 3
        ORDER BY P.ID DESC
        LIMIT  #{limit}
    </select>

    <!-- 종목 글 개수 (목록과 같은 조건) -->
    <select id="countPost"
            resultType="int">
        SELECT  COUNT(*)
        FROM T_STOCK_POST P
        WHERE 1=1
        <include refid="visiblePost"/>
    </select>

    <!-- 최근 7일 의견 비율 (삭제된 글 제외) -->
    <select id="selectOpinionCount"
            resultType="com.sklabs1037.sklabs1037.stock.vo.StockBoardVO">
        SELECT  COUNT(*) FILTER (WHERE P.OPINION = 'UP')    AS UP_COUNT
        ,COUNT(*) FILTER (WHERE P.OPINION = 'DOWN')  AS DOWN_COUNT
        FROM T_STOCK_POST P
        WHERE 1=1
        AND P.STOCK_ID = #{stockId}
        AND P.DEL_DAY  IS NULL
        AND P.INS_DAY  <![CDATA[>=]]> NOW() - INTERVAL '7 days'
    </select>

    <!-- 글 1개 (삭제 권한 확인용) -->
    <select id="selectPost"
            resultType="com.sklabs1037.sklabs1037.stock.vo.StockBoardVO">
        SELECT  P.ID        AS POST_ID
        ,P.STOCK_ID
        ,P.USER_ID
        FROM T_STOCK_POST P
        WHERE 1=1
        AND P.ID      = #{postId}
        AND P.DEL_DAY IS NULL
    </select>

    <!-- 최근 n초 안에 쓴 내 글 개수 (도배 방지) -->
    <select id="countRecentPost"
            parameterType="com.sklabs1037.sklabs1037.stock.vo.StockBoardVO"
            resultType="int">
        SELECT  COUNT(*)
        FROM T_STOCK_POST
        WHERE 1=1
        AND USER_ID = #{userId}
        AND INS_DAY <![CDATA[>=]]> NOW() - MAKE_INTERVAL(secs => #{seconds})
    </select>

    <!--
        글 쓰기
        - T_STOCK 에 있는 종목에만 써지도록 SELECT 로 넣음
    -->
    <insert id="insertPost"
            parameterType="com.sklabs1037.sklabs1037.stock.vo.StockBoardVO">
        INSERT INTO T_STOCK_POST (
        STOCK_ID
        ,USER_ID
        ,OPINION
        ,CONTENT
        )
        SELECT  S.ID
        ,#{userId}
        ,#{opinion}
        ,#{content}
        FROM T_STOCK S
        WHERE 1=1
        AND S.ID = #{stockId}
    </insert>

    <!-- 글 삭제 (소프트 삭제) -->
    <update id="deletePost"
            parameterType="com.sklabs1037.sklabs1037.stock.vo.StockBoardVO">
        UPDATE T_STOCK_POST
        SET DEL_DAY    = NOW()
        ,DEL_USERID = #{userId}
        WHERE 1=1
        AND ID      = #{postId}
        AND DEL_DAY IS NULL
    </update>

    <!-- 글의 댓글 목록 (오래된 순, 삭제된 댓글 제외) -->
    <select id="selectCommentList"
            resultType="com.sklabs1037.sklabs1037.stock.vo.StockBoardVO">
        SELECT  C.ID        AS COMMENT_ID
        ,C.POST_ID
        ,C.USER_ID
        ,U.NICKNAME
        ,C.CONTENT
        ,(EXTRACT(EPOCH FROM C.INS_DAY) * 1000)::BIGINT  AS INS_AT
        FROM T_STOCK_COMMENT C
        JOIN T_USER U ON U.ID = C.USER_ID
        WHERE 1=1
        AND C.POST_ID = #{postId}
        AND C.DEL_DAY IS NULL
        ORDER BY C.ID
        LIMIT  200
    </select>

    <!-- 댓글 1개 (삭제 권한 확인용) -->
    <select id="selectComment"
            resultType="com.sklabs1037.sklabs1037.stock.vo.StockBoardVO">
        SELECT  C.ID        AS COMMENT_ID
        ,C.POST_ID
        ,C.USER_ID
        FROM T_STOCK_COMMENT C
        WHERE 1=1
        AND C.ID      = #{commentId}
        AND C.DEL_DAY IS NULL
    </select>

    <!-- 최근 n초 안에 쓴 내 댓글 개수 (도배 방지) -->
    <select id="countRecentComment"
            parameterType="com.sklabs1037.sklabs1037.stock.vo.StockBoardVO"
            resultType="int">
        SELECT  COUNT(*)
        FROM T_STOCK_COMMENT
        WHERE 1=1
        AND USER_ID = #{userId}
        AND INS_DAY <![CDATA[>=]]> NOW() - MAKE_INTERVAL(secs => #{seconds})
    </select>

    <!--
        댓글 쓰기
        - 삭제 안 된 글에만 써지도록 SELECT 로 넣음
    -->
    <insert id="insertComment"
            parameterType="com.sklabs1037.sklabs1037.stock.vo.StockBoardVO">
        INSERT INTO T_STOCK_COMMENT (
        POST_ID
        ,USER_ID
        ,CONTENT
        )
        SELECT  P.ID
        ,#{userId}
        ,#{content}
        FROM T_STOCK_POST P
        WHERE 1=1
        AND P.ID      = #{postId}
        AND P.DEL_DAY IS NULL
    </insert>

    <!-- 댓글 삭제 (소프트 삭제) -->
    <update id="deleteComment"
            parameterType="com.sklabs1037.sklabs1037.stock.vo.StockBoardVO">
        UPDATE T_STOCK_COMMENT
        SET DEL_DAY    = NOW()
        ,DEL_USERID = #{userId}
        WHERE 1=1
        AND ID      = #{commentId}
        AND DEL_DAY IS NULL
    </update>


    <!-- ============================================ -->
    <!-- 좋아요                                         -->
    <!-- ============================================ -->

    <!-- 좋아요 (이미 눌렀으면 0건) -->
    <insert id="insertLike"
            parameterType="com.sklabs1037.sklabs1037.stock.vo.StockBoardVO">
        INSERT INTO T_STOCK_POST_LIKE (
        POST_ID
        ,USER_ID
        )
        VALUES (
        #{postId}
        ,#{userId}
        )
        ON CONFLICT (POST_ID, USER_ID) DO NOTHING
    </insert>

    <!-- 좋아요 취소 (안 눌렀으면 0건) -->
    <delete id="deleteLike"
            parameterType="com.sklabs1037.sklabs1037.stock.vo.StockBoardVO">
        DELETE FROM T_STOCK_POST_LIKE
        WHERE 1=1
        AND POST_ID = #{postId}
        AND USER_ID = #{userId}
    </delete>

    <!-- 글 하나의 좋아요 수 -->
    <select id="countLike"
            resultType="int">
        SELECT  COUNT(*)
        FROM T_STOCK_POST_LIKE
        WHERE 1=1
        AND POST_ID = #{postId}
    </select>

    <!-- ============================================ -->
    <!-- 신고                                           -->
    <!-- ============================================ -->

    <!-- 신고 (같은 사람이 같은 글을 또 신고하면 0건) -->
    <insert id="insertReport"
            parameterType="com.sklabs1037.sklabs1037.stock.vo.StockBoardVO">
        INSERT INTO T_STOCK_POST_REPORT (
        POST_ID
        ,USER_ID
        ,REASON
        ,MEMO
        )
        VALUES (
        #{postId}
        ,#{userId}
        ,#{reason}
        ,#{memo}
        )
        ON CONFLICT (POST_ID, USER_ID) DO NOTHING
    </insert>

    <!-- 처리 안 된 신고 수 -->
    <select id="countOpenReport"
            resultType="int">
        SELECT  COUNT(*)
        FROM T_STOCK_POST_REPORT
        WHERE 1=1
        AND POST_ID = #{postId}
        AND STATUS  = 'OPEN'
    </select>

    <!--
        관리자: 처리할 신고가 있는 글 (신고 많은 순)
        - 이미 삭제된 글도 보여줌 (작성자가 지웠어도 신고는 정리해야 하니까)
    -->
    <select id="selectReportedPosts"
            resultType="com.sklabs1037.sklabs1037.stock.vo.StockBoardVO">
        SELECT  P.ID                                                       AS POST_ID
        ,P.STOCK_ID
        ,S.SYMBOL
        ,S.NAME                                                     AS STOCK_NAME
        ,U.NICKNAME
        ,P.OPINION
        ,P.CONTENT
        ,(EXTRACT(EPOCH FROM P.INS_DAY) * 1000)::BIGINT              AS INS_AT
        ,(P.DEL_DAY IS NOT NULL)                                    AS DELETED
        ,R.REPORT_COUNT
        ,R.REASONS
        ,R.MEMOS
        ,R.FIRST_REPORT_AT
        FROM (
        SELECT  X.POST_ID
        ,COUNT(*)::INT                                              AS REPORT_COUNT
        ,(EXTRACT(EPOCH FROM MIN(X.INS_DAY)) * 1000)::BIGINT        AS FIRST_REPORT_AT
        ,(
        SELECT  STRING_AGG(Y.REASON || ':' || Y.CNT, ',' ORDER BY Y.CNT DESC)
        FROM (
        SELECT  Z.REASON
        ,COUNT(*) AS CNT
        FROM T_STOCK_POST_REPORT Z
        WHERE 1=1
        AND Z.POST_ID = X.POST_ID
        AND Z.STATUS  = 'OPEN'
        GROUP BY Z.REASON
        ) Y
        )                                                          AS REASONS
        ,STRING_AGG(NULLIF(TRIM(X.MEMO), ''), ' / ')                AS MEMOS
        FROM T_STOCK_POST_REPORT X
        WHERE 1=1
        AND X.STATUS = 'OPEN'
        GROUP BY X.POST_ID
        ) R
        JOIN T_STOCK_POST P ON P.ID = R.POST_ID
        JOIN T_STOCK      S ON S.ID = P.STOCK_ID
        JOIN T_USER       U ON U.ID = P.USER_ID
        ORDER BY R.REPORT_COUNT DESC, R.FIRST_REPORT_AT
        LIMIT  100
    </select>

    <!-- 관리자: 처리할 신고 수 (관리자 탭 숫자) -->
    <select id="countReportedPosts"
            resultType="int">
        SELECT  COUNT(DISTINCT POST_ID)
        FROM T_STOCK_POST_REPORT
        WHERE 1=1
        AND STATUS = 'OPEN'
    </select>

    <!-- 관리자: 그 글의 처리 안 된 신고를 한꺼번에 처리 -->
    <update id="handleReports"
            parameterType="com.sklabs1037.sklabs1037.stock.vo.StockBoardVO">
        UPDATE T_STOCK_POST_REPORT
        SET     STATUS      = #{status}
        ,HANDLED_BY  = #{userId}
        ,HANDLED_DAY = NOW()
        WHERE 1=1
        AND POST_ID = #{postId}
        AND STATUS  = 'OPEN'
    </update>

    <!-- 관리자: 글 정보 (삭제된 글 포함, 신고 처리용) -->
    <select id="selectPostAny"
            resultType="com.sklabs1037.sklabs1037.stock.vo.StockBoardVO">
        SELECT  P.ID                    AS POST_ID
        ,P.STOCK_ID
        ,P.USER_ID
        ,(P.DEL_DAY IS NOT NULL)  AS DELETED
        FROM T_STOCK_POST P
        WHERE 1=1
        AND P.ID = #{postId}
    </select>

</mapper>
```

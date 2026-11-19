key: src-qa-qarundao
title: QaRunDao.java
topics: spring, qa
links: code-qa
---
파일: backend/src/main/java/com/sklabs1037/sklabs1037/qa/dao/QaRunDao.java

```java
package com.sklabs1037.sklabs1037.qa.dao;

import com.sklabs1037.sklabs1037.qa.vo.QaRunVO;
import org.apache.ibatis.annotations.Mapper;

import java.util.List;

/**
 * 🤖 AI QA 봇 DAO (SQL: resources/mapper/QaRunMapper.xml)
 */
@Mapper
public interface QaRunDao {

    // 새 점검 (runId 채워짐)
    int insertRun(QaRunVO vo);

    // 분석 결과 저장
    int updateRun(QaRunVO vo);

    // 최근 점검 목록 (캡처 제외)
    List<QaRunVO> selectRuns(int limit);

    // 점검 하나 (캡처 포함)
    QaRunVO selectRun(Long runId);

    // runId 바로 전의 분석 끝난 점검 (⏪ 배포 지킴이: 이번에 새로 생긴 문제인지 비교)
    QaRunVO selectPrevRun(Long runId);

    // 최근 keep개만 남기기
    int deleteOld(QaRunVO vo);
}
```

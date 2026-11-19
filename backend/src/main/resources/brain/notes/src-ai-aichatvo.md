key: src-ai-aichatvo
title: AiChatVO.java
topics: spring, ai
links: code-ai
---
파일: backend/src/main/java/com/sklabs1037/sklabs1037/ai/vo/AiChatVO.java

```java
package com.sklabs1037.sklabs1037.ai.vo;

import lombok.Getter;
import lombok.Setter;

import java.util.List;

/**
 * AI 챗봇 화면의 요청/응답 VO
 * - 사용 테이블: T_AI_CHAT_LOG (대화 기록 + 피드백)
 */
@Getter
@Setter
public class AiChatVO {

    private Long chatId;             // 대화 기록 ID (피드백 보낼 때 사용)
    private Long userId;             // 질문한 회원 ID
    private String message;          // 사용자 질문
    private String answer;           // AI 답변
    private List<String> toolsUsed;  // AI가 사용한 도구 목록 (화면에 표시)
    private String toolsText;        // 도구 목록을 한 줄로 (DB 저장용)
    private List<java.util.Map<String, Object>> sources;   // 🧾 답변 근거 자료 (뉴스 기사 링크 · 종목 · 문서), 화면 표시용 (DB 저장 안 함)
    private Object history;          // 🧠 앞에 나눈 대화 [{ role: user|assistant, text }] (화면이 보냄 → AiChatRules.history가 다듬음)
    private Object programs;         // 🖥️ 이 PC에 설치된 프로그램 이름 목록 (PC 도우미가 연결된 화면이 "실행해줘"일 때만 보냄)
    private String pcStatus;         // 🖥️ "off" = PC 도우미를 연결해 뒀지만 지금 꺼져 있음 (화면이 알려 줌)
    private String launch;           // 🖥️ 챗봇이 실행하기로 한 프로그램 이름 (화면이 PC 도우미에게 실행을 시킴)
    private String openUrl;          // 🌐 챗봇이 열기로 한 바깥 사이트 주소 (정해진 사이트만, 화면이 새 창으로 엶)
    private String navigate;         // 🧭 챗봇이 열기로 한 화면 주소 (화면이 이 주소로 이동)
    private boolean readOnly;        // 체험 계정: 무언가를 바꾸는 도구(하트 · 약속)를 쓰지 않음
    private boolean loginRequired;   // 로그인해야 답할 수 있는 질문이었는지 (화면에 [로그인] 버튼)
    private String rating;           // 피드백 (UP / DOWN)
    private Integer promptVersion;   // 답한 시스템 프롬프트 버전 (0 = 기본, 🔁 개선 버전별 👎 비율 비교)
}
```

key: code-admin
title: Spring 코드 · admin 패키지
topics: spring, admin
---
## 요약
관리자 피드백 대시보드 Controller

클래스 9개 · API 4개 · DB 표 2개 · 위치 `backend/src/main/java/com/sklabs1037/sklabs1037/admin`

## API
- GET /api/admin/check → check()
- GET /api/admin/feedback → dashboard()
- GET /api/admin/feedback/chats → chats()
- GET /api/admin/members → members()

## DB 표
- T_AI_CHAT_LOG, T_USER

## 클래스

### AdminFeedbackController · Controller
- 파일: backend/src/main/java/com/sklabs1037/sklabs1037/admin/controller/AdminFeedbackController.java
- 관리자 피드백 대시보드 Controller
- 로그인 + T_USER.ROLE = 'ADMIN' 인 회원만 (매 요청마다 DB에서 확인)

### AdminMembersController · Controller
- 파일: backend/src/main/java/com/sklabs1037/sklabs1037/admin/controller/AdminMembersController.java
- 👥 관리자: 회원 현황
- 로그인 + ROLE = 'ADMIN' 만 (요청마다 DB에서 확인)

### AdminFeedbackDao · DAO (MyBatis)
- 파일: backend/src/main/java/com/sklabs1037/sklabs1037/admin/dao/AdminFeedbackDao.java
- 관리자 피드백 대시보드 Dao
- 메서드 이름 = AdminFeedbackMapper.xml의 id
- 메서드: selectUserRole · selectSummary · selectToolUsage · selectDailyStats · selectChats

### AdminMembersDao · DAO (MyBatis)
- 파일: backend/src/main/java/com/sklabs1037/sklabs1037/admin/dao/AdminMembersDao.java
- 👥 관리자: 회원 현황 (SQL: resources/mapper/AdminMembersMapper.xml) — 읽기만 함
- 날짜 경계(오늘 0시 · 7일 전 · 30일 전)는 서비스가 한국 시간으로 만들어 넘김 (T_USER.INS_DAY는 한국 시간 그대로 저장됨)
- AI 투자자(PROVIDER='AI') · 체험 계정(DEMO)은 회원 수에서 뺌
- 메서드: selectSummary · selectByProvider · selectDaily · selectMembers

### AdminFeedbackServiceImpl · Service
- 파일: backend/src/main/java/com/sklabs1037/sklabs1037/admin/service/AdminFeedbackServiceImpl.java
- 관리자 피드백 대시보드 Service 구현
- 메서드: isAdmin(userId) · getDashboard() · getChats(vo)

### AdminMembersService · Service
- 파일: backend/src/main/java/com/sklabs1037/sklabs1037/admin/service/AdminMembersService.java
- 👥 관리자: 회원 현황 + 🟢 지금 접속 중
- 회원 수 · 오늘/7일/30일 가입 · 탈퇴 · 가입 경로 · 30일 가입 추이 · 회원 목록(가입 순번)
- 접속 중: /api/track(화면 열 때마다)에서 seen → Presence(메모리) — 최근 5분 안에 화면을 연 회원 · 손님
- 손님은 브라우저 무작위 번호를 해시한 값만 메모리에 둠 (DB · 로그에 남기지 않음)
- 메서드: seen(userId, nickname, path, visitorId) · onlineCount() · clean() · dashboard()

### IAdminFeedbackService · interface
- 파일: backend/src/main/java/com/sklabs1037/sklabs1037/admin/service/IAdminFeedbackService.java
- 관리자 피드백 대시보드 Service

### Presence · class
- 파일: backend/src/main/java/com/sklabs1037/sklabs1037/admin/service/Presence.java
- 🟢 지금 접속 중 (메모리만, 순수 로직 → PresenceTest)
- 화면을 열 때마다 오는 /api/track 에서 seen(...) — 회원은 회원 번호로, 손님은 방문자 해시로
- "접속 중" = 최근 window(5분) 안에 화면을 연 사람
- DB에 저장하지 않음 → 배포(재시작)하면 비어서 다시 쌓임. 30분 지난 기록은 지움, 손님은 최대 20,000명까지만 기억

### AdminFeedbackVO · class
- 파일: backend/src/main/java/com/sklabs1037/sklabs1037/admin/vo/AdminFeedbackVO.java
- 관리자 피드백 대시보드 VO
- 사용 테이블: T_AI_CHAT_LOG, T_USER

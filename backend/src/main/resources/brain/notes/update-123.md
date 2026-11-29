key: update-123
title: 업데이트 123 · 🧹 닫은 기능 서버 코드 삭제 (2단계)
topics: spring, 업데이트, 정리
links: update-122, code-ops
---
## 요약
115에서 닫아 둔(410) 기능들의 서버 코드를 지움. 표와 데이터는 그대로, 예전 주소는 ProductScope.RETIRED_API 덕분에 계속 410. 자바 · 매퍼 · 테스트 약 2만 줄 감소. 2026-11-29.

## 지운 것
- 패키지 통째로: market · dm · beauty · brain · translate · idea · persona · duel · brief · invite · demo · fx · ai (AI 챗봇 · 프롬프트 개선)
- 일부: 토론방(StockBoard* · BoardLiveHub · BoardReportAdminController) · AI 종목 요약(StockBrief*) · 포트폴리오 진단(Diagnosis*) · AI 뉴스 요약(NewsSummary* · /api/news/summary) · 증시 일정 알림(CalendarAlert* · MarketCalendarController)
- 매퍼 XML 18개, 그 기능들의 테스트, client/VoyageClient + voyage.* 설정, /api/og/market
- OpsJobs: NEWS_SUMMARY · MORNING_BRIEF · AI_IMPROVE · DUEL_SETTLE · CALENDAR_ALERT · DEMO_RESET 작업과 관리자 목록, OpsWatchdogScheduler.checkNewsSummary
- ServerMonitorService "실시간 접속" = 토론방 · 메시지 SSE 연결 수 → 🟢 지금 접속 중(AdminMembersService.onlineCount, 최근 5분)

## 남긴 것
- calendar/service/MarketCalendar (서비스 상태 · 휴장일 계산에서 씀)
- league · quiz · me/CoachService · plan/VoiceBriefService: 내 활동 · 공유 카드 · 커플 약속 코드와 얽혀 있어서 이번엔 남김 (작업은 RETIRED_JOBS로 꺼짐)
- 표 · db/auto SQL · SchemaExpect (데이터는 지우지 않음)

## 확인 방법 (여기서는 Gradle을 못 받아서)
- 지운 클래스 이름이 남은 코드 · 매퍼 · 테스트에 나오지 않는지(문자열 · 주석 제외) 검사
- 남은 import가 모두 있는 클래스인지, 매퍼 namespace · resultType이 모두 있는 클래스인지 검사
- 자바 247개 구문 검사 통과 → 전체 컴파일 · 테스트는 backend-ci가 첫 확인

## 배운 점
- 기능을 닫을 때 "API를 먼저 막고(410) → 운영에서 확인 → 코드 삭제" 두 단계로 나누면 되돌리기 쉬움
- 지울 범위는 "다른 남는 코드가 참조하는지"로 정함 (참조 그래프에서 얽힌 것은 다음으로)

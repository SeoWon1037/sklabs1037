key: update-115
title: 업데이트 115 · 주식 감 잡기로 정리 + 가입 약관 동의 + 쿼리 최적화
topics: spring, 업데이트, user, ops, mock, predict
links: code-user, code-ops, code-mock, code-predict
---
## 요약
기능이 너무 많던 사이트를 "주식 감 잡기"(오를까 내릴까 · 모의투자 · 그때 샀더라면 · 종목) 하나로 정리하고, 회원가입 때 필수 약관 동의를 받아야만 가입되게 바꿈. 화면은 휴대폰 앱 기준(하단 탭)으로 다시 그림. 2026-11-28.

## 바뀐 스프링 코드
- ProductScope: 닫은 API 주소 목록(RETIRED_API) · 닫은 작업 목록(RETIRED_JOBS) — 되살리려면 목록에서 빼기만
- RetiredGuard: 닫은 API는 410 Gone (인터셉터 중 가장 먼저 → DB · 외부 API를 건드리지 않음)
- JobRunService.execute: 닫은 작업이면 기록 없이 건너뜀 / OpsWatchdogScheduler · OpsAdminController도 닫은 작업은 감시 · 표시 안 함
- user.consent 패키지: ConsentRules(순수) · ConsentService · ConsentDao(ConsentMapper.xml) · ConsentController(/api/user/consent)
- T_USER_CONSENT (자동 SQL 2026-11-28-01-user-consent.sql): 고치지 않고 한 줄씩 쌓는 동의 기록 (USER_ID, ITEM, VERSION, AGREED, CHANNEL)
- 이메일 가입: UserSignUpVO.agree → 컨트롤러가 필수 검사(400) + 서비스가 회원 저장과 같은 트랜잭션에 동의 기록
- 소셜 가입: 처음 온 사람은 바로 가입시키지 않고 세션에 10분 보관(PENDING_OAUTH) → /signup/consent 화면 → POST /api/oauth/complete 에서 동의 검사 후 가입 + 로그인
- 모의투자 순위 쿼리: 계좌마다 하위 쿼리 4번 → 거래 수 · 미체결 금액을 회원별로 한 번 묶어 JOIN, AI 투자자 제외, 순위 화면 계산은 30초 캐시
- 예측 게임: 순위표 · 봇 · 다수결(전체 투표를 모으는 쿼리 4개)을 10분 캐시 + 채점하면 비움

## 배운 점 · 설계
- 화면에서 버튼을 막는 것만으로는 부족 → 서버가 같은 규칙(ConsentRules)으로 다시 검사해야 API를 직접 불러도 못 뚫음
- 동의 기록은 UPDATE 대신 INSERT만: 언제 어떤 판(VERSION)에 동의 · 철회했는지가 그대로 증거가 됨
- 지금 상태 = 항목마다 가장 최근 줄 → PostgreSQL DISTINCT ON + (USER_ID, ITEM, ID DESC) 인덱스
- 약관이 바뀌면 VERSION만 올리면 기존 회원도 다음 접속 때 다시 동의 화면(ConsentGate)
- 기능을 "지우기" 전에 "닫기"(410 + 작업 건너뜀)부터: 데이터는 그대로라 되돌리기 쉽고, 운영에서 문제없는 걸 본 뒤 코드를 지움
- 여러 사람이 같은 결과를 보는 무거운 계산은 짧은 캐시 + 바뀌는 순간(채점 · 초기화)에 비우기

```java
// 소셜 신규 회원: 동의 전에는 가입시키지 않음
if (user.getId() == null) {
    session.setAttribute(PENDING_OAUTH, user);
    session.setAttribute(PENDING_OAUTH_AT, System.currentTimeMillis());
    return result("consent");
}
```

```xml
<select id="selectLatest" parameterType="long" resultType="map">
    SELECT DISTINCT ON (ITEM) ITEM AS "item", VERSION AS "version", AGREED AS "agreed"
      FROM T_USER_CONSENT
     WHERE USER_ID = #{userId}
     ORDER BY ITEM, ID DESC
</select>
```

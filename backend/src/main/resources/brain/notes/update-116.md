key: update-116
title: 업데이트 116 · 115 마무리 (로그인 전 요청 줄이기 · 미리보기 문구 · update.cmd)
topics: spring, 업데이트, user, ops
links: code-user, code-ops
---
## 요약
115를 배포한 뒤 점검하다 찾은 마무리. 로그인 안 한 사람에게도 화면마다 약관 동의 확인 요청이 나가 401이 찍히던 것을 없애고, 링크 미리보기 · 앱 설치 정보에 남아 있던 예전 소개(AI 챗봇 · 중고거래)를 바꿈. 2026-11-28.

## 바뀐 스프링 코드
- ConsentController GET /api/user/consent: 로그인 전이면 401 대신 200 + { loggedIn: false, needAgain: [] } (/api/user/me 와 같은 규칙)
- ProductScope.RETIRED_API 에 /api/og/market 추가 (중고거래 상품 공유 미리보기 닫음, /api/og/whatif 는 남김)

## 바뀐 화면 코드
- lib/me.js: 로그인 상태를 한 곳에 담아 상단바 · 하단 탭 · 약관 동의 창이 같이 씀. 관리자 여부 확인은 화면마다 → 회원마다 한 번
- ConsentGate: 로그인한 회원만, 회원마다 한 번만 확인. 하단 탭 "내 정보"는 로그인 전이면 로그인 화면으로
- index.html · manifest.json · sitemap.xml · og-image.png: "주식 감 잡기" 소개로 교체

## 배운 점 · 설계
- "로그인했는지 모르는 화면이 부르는 조회"는 401이 아니라 200 + loggedIn:false 로 답함 → 브라우저 콘솔 에러 · QA 봇 경고가 생기지 않음
- 같은 정보를 부품마다 따로 물어보지 말고 한 번 받아 나눠 쓰기 (useSyncExternalStore로 만든 작은 저장소)
- 실행 중인 배치 파일(update.cmd)은 cmd가 위치를 기억해 가며 읽음 → 자기 자신을 pull로 바꿀 때는 "이미 지나간 줄"의 글자 수가 달라지면 안 됨. 그래서 pull 줄 뒤쪽만 고침
- update.cmd: pull 실패 시 반쯤 된 병합 취소, push 실패 시(PC 내용이 전부 번들에서 온 것일 때만) GitHub 상태로 되돌려 다음 번들과 충돌하지 않게

```java
if (userId == null) {
    Map<String, Object> guest = new HashMap<>();
    guest.put("loggedIn", false);
    guest.put("needAgain", List.of());
    guest.put("marketing", false);
    return ok(guest);
}
```

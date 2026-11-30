key: update-126
title: 업데이트 126 · QA 봇 POST 점검이 배포를 되돌린 문제 수정
topics: spring, 업데이트
links: update-125
---
- 증상: 125 배포(#134) 직후 QA 봇이 홈(PC·모바일)에서 "요청 실패 (연결 안 됨)"을 잡아 자동으로 124로 되돌림
- 원인: 125에서 넣은 POST 점검이 화면 안에서 fetch('/api/track')를 보내 화면 요청 기록과 섞였고,
  화면을 닫을 때 브라우저가 취소한 방문 기록 요청(ERR_ABORTED)이 "연결 안 됨"(status 0, HIGH)으로 집계됨
- 수정 (qa/run.mjs)
  - POST 점검은 page.request.post로 화면과 따로 보냄 (Origin 헤더를 붙여 CORS 검사는 똑같이 받음, 403이면 실패)
  - /api/track 요청이 ERR_ABORTED/취소로 끝난 건 장애로 세지 않음
  - 실패 요청에 브라우저 오류 문구(error)도 같이 남김 → 다음엔 원인을 바로 볼 수 있음
- 서버 코드 변경 없음 → 125 기능(후원자·푸터·글자 다듬기)이 이번 배포로 함께 올라감

key: update-142
title: 업데이트 142 · 👋 닉네임만으로 시작 (손님 계정) + 기록 지키기
topics: spring, 업데이트, 로그인, 앱인토스
links: update-140
---
- 회원가입 없이 닉네임 + 필수 동의 하나로 시작: POST /api/user/guest → T_USER (PROVIDER=GUEST, EMAIL 없음) + 로그인
- 기록 유지: 자동 로그인 열쇠(T_LOGIN_KEEP)를 손님은 365일, 쓸 때마다 연장 → 앱을 껐다 켜도 같은 손님
- 📲 토스 미니앱: 쿠키가 서버에 안 가서 서버가 준 key 를 기기(localStorage skl_key)에 저장 → 머리글 X-SKL-Key 로 보냄 (요청이 끝나면 세션은 버림)
- 🛟 기록 지키기: 마이페이지에서 카카오 · 네이버 연결 → 같은 회원 번호로 PROVIDER 만 바뀜 (기록 그대로). 이미 가입된 소셜 계정이면 guest_exists 안내
- 막기: IP당 1시간 10번 (RateLimitGuard), 예약 닉네임(관리자 · 운영자 · admin …) · 중복 닉네임 거절
- 정리: 매일 04:40 GUEST_CLEANUP — 90일 넘게 안 들어온 손님은 탈퇴 처리 + 열쇠 삭제 (운영 → 작업에서 직접 실행도 가능)
- 토스 로그인은 앱인토스 콘솔 신청 + mTLS 인증서가 있어야 연결 가능 (다음 단계)

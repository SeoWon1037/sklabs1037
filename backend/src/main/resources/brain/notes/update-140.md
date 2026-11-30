key: update-140
title: 업데이트 140 · 🧠 세컨드 브레인 다시 열기 (관리자 혼자만)
topics: spring, 업데이트, 브레인
links: update-134, code-brain
---
- 123에서 지웠던 코드를 git(09a77f6^ · 8396729^)에서 되살림: brain 패키지 6개 · BrainMapper.xml · 테스트 3개 · 화면 4개
- DB 표(T_BRAIN_*)와 메모는 지운 적 없어서 그대로 보임
- 접근: ProductScope.ADMIN_API = /api/brain → RetiredGuard 가 관리자 아니면 403 (RETIRED_API 에서는 뺌)
- 화면: /brain (webOnly), 오른쪽 위 내 이름 메뉴에 "세컨드 브레인" (관리자만 보임)
- 고친 점: 닫힌 음성/챗봇 연결(onAiActed) 제거, 챗봇 안내 문구 제거, 403 이면 "관리자만" 안내, 선택된 필터 글자색
- 📥 SKLabs 스프링 코드 기록: 서버가 켜질 때 자동으로 brain/notes 를 관리자 브레인에 넣음 (예전과 같음)
- ✨ AI로 정리는 Claude API 키가 살아 있어야 동작 (키가 막혀 있으면 오류 안내만)

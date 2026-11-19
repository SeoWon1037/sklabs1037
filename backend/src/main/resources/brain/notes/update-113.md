key: update-113
title: 업데이트 113 · 스프링 원본 코드를 통째로 세컨드 브레인에
topics: spring, 업데이트, brain
links: code-brain, code-overview
---
## 요약
패키지 요약 노트에 더해, 자바 클래스마다 · MyBatis XML마다 원본 코드 전체를 노트로 넣음. 2026-11-19.

## 바뀐 것
- tools/brain/gen-code-notes.mjs: src-<패키지>-<클래스>.md (자바 285개), src-mapper-<이름>.md (XML 51개) → 노트 348개
- 2만 자를 넘는 파일(AiChatServiceImpl · MarketService 등)은 줄 단위로 나눠 (1/3) (2/3) (3/3)
- 원본 노트는 주제 #spring + 패키지, 패키지 요약 노트(code-○○)와 선으로 이어짐
- 노트 본문 한도(2만 자)에 맞추려고 한 조각을 17,000자로 자름

## 배운 점 · 설계
- 원본은 GitHub에 있지만, 브레인 안에 있으면 검색 · AI 정리의 재료가 됨
- 파일이 바뀌면 다음 배포 때 그 노트만 새 내용으로 (내가 메모를 덧붙여 고친 노트는 그대로)
- application.properties · .env 같은 설정 파일은 넣지 않음 (비밀값이 들어갈 수 있는 곳)

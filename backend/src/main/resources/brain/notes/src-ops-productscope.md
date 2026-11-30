key: src-ops-productscope
title: ProductScope.java
topics: spring, ops
links: code-ops
---
파일: backend/src/main/java/com/sklabs1037/sklabs1037/ops/config/ProductScope.java

```java
package com.sklabs1037.sklabs1037.ops.config;

import java.util.List;
import java.util.Set;

/**
 * 📦 서비스 범위: "주식 감 잡기" (2026-11-28 정리)
 *
 * 남긴 것  : 오를까 내릴까(예측) · 모의투자(+주간 시즌) · 그때 샀더라면 · 종목 검색/상세 · 관심 종목 · 가격 알림
 *            회원(가입 · 로그인 · 마이페이지) · 문의 · 서비스 상태 · 관리자 운영 화면
 * 닫은 것  : 중고거래 · 1:1 메시지 · 커플 · 뷰티 랩 · 세컨드 브레인 · AI 챗봇 · 번역 · 일정 · 아이디어 · 투자 성향 · 뉴스 퀴즈
 *            친구 대결 · AI 리그 · AI 주간 코치 · AI 종목 요약 · AI 포트폴리오 진단 · 아침 브리핑 · 토론방 · 체험 계정 · 초대
 *
 * - 닫은 기능의 API는 RetiredGuard가 410(Gone)으로 막고, 정기 작업은 JobRunService가 건너뜀
 * - 표와 데이터는 지우지 않음
 * - 2단계(123): 중고거래 · 메시지 · 뷰티 랩 · 브레인 · AI 챗봇 · 번역 · 아이디어 · 투자 성향 · 친구 대결 · 아침 브리핑 · 초대 · 체험 계정
 *   · 환율 · 토론방 · AI 종목 요약 · 포트폴리오 진단 · AI 뉴스 요약 · 증시 일정 알림의 서버 코드를 지움
 *   (예전 주소는 이 목록 덕분에 계속 410으로 답함 / 되살리려면 git에서 123 이전 코드를 가져와야 함)
 * - 140: 세컨드 브레인(/api/brain)을 다시 염 — 관리자 혼자만 (ADMIN_API, 다른 회원은 403)
 * - 남겨 둔 닫은 코드: AI 리그 · 뉴스 퀴즈 · AI 주간 코치 · 음성 브리핑 (내 활동 · 커플 약속 코드와 얽혀 있어서, 작업은 RETIRED_JOBS로 꺼져 있음)
 */
public final class ProductScope {

    private ProductScope() {
    }

    // 닫은 API (앞부분이 같으면 막음)
    public static final List<String> RETIRED_API = List.of(
            "/api/market", "/api/dm", "/api/beauty",
            "/api/ai/", "/api/voice", "/api/ideas", "/api/persona", "/api/quiz",
            "/api/duel", "/api/league", "/api/me/coach", "/api/briefing", "/api/invite",
            "/api/user/demo", "/api/stock/board", "/api/stock/brief", "/api/mock/diagnosis", "/api/fx",
            "/api/og/market");   // 중고거래 상품 공유 미리보기 (그때 샀더라면 미리보기 /api/og/whatif 는 남김)

    // 닫은 정기 작업 (스케줄 · 감시가 부르면 건너뜀, 관리자 수동 실행도 막음)
    public static final Set<String> RETIRED_JOBS = Set.of(
            "NEWS_SUMMARY", "MORNING_BRIEF", "AI_LEAGUE", "AI_IMPROVE", "NEWS_QUIZ", "WEEKLY_COACH",
            "DUEL_SETTLE", "CALENDAR_ALERT", "DEMO_RESET", "VOICE_MORNING", "VOICE_CLOSE");

    // 둘만 쓰는 기능 (커플 · 함께하는 약속): 관리자 + 아래 회원만. 다른 회원은 403
    public static final List<String> PRIVATE_API = List.of("/api/couple", "/api/plans");
    public static final Set<Long> PRIVATE_USER_IDS = Set.of(7L);   // 7 = 삐뽀삐

    // 관리자 혼자만 쓰는 기능 (세컨드 브레인): 관리자가 아니면 403
    public static final List<String> ADMIN_API = List.of("/api/brain");

    public static boolean adminApi(String uri) {

        if (uri == null) return false;
        for (String p : ADMIN_API) {
            if (uri.equals(p) || uri.startsWith(p + "/")) return true;
        }
        return false;

    }

    public static boolean privateApi(String uri) {

        if (uri == null) return false;
        for (String p : PRIVATE_API) {
            if (uri.equals(p) || uri.startsWith(p + "/")) return true;
        }
        return false;

    }

    public static boolean canUsePrivate(Long userId, String role) {

        if (userId == null) return false;
        return "ADMIN".equals(role) || PRIVATE_USER_IDS.contains(userId);

    }

    public static boolean retiredApi(String uri) {

        if (uri == null) return false;
        for (String p : RETIRED_API) {
            if (p.endsWith("/") ? uri.startsWith(p) : (uri.equals(p) || uri.startsWith(p + "/"))) return true;
        }
        return false;

    }

    public static boolean retiredJob(String job) {

        return job != null && RETIRED_JOBS.contains(job);

    }
}
```

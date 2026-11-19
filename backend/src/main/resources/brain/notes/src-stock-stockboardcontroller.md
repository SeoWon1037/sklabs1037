key: src-stock-stockboardcontroller
title: StockBoardController.java
topics: spring, stock
links: code-stock
---
파일: backend/src/main/java/com/sklabs1037/sklabs1037/stock/controller/StockBoardController.java

```java
package com.sklabs1037.sklabs1037.stock.controller;

import com.sklabs1037.sklabs1037.stock.service.BoardLiveHub;
import com.sklabs1037.sklabs1037.stock.service.IStockBoardService;
import com.sklabs1037.sklabs1037.stock.vo.StockBoardVO;
import com.sklabs1037.sklabs1037.user.controller.UserLoginController;
import com.sklabs1037.sklabs1037.user.vo.UserLoginVO;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpSession;
import lombok.extern.slf4j.Slf4j;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.servlet.mvc.method.annotation.SseEmitter;

import java.util.ArrayList;
import java.util.HashMap;
import java.util.List;
import java.util.Map;

/**
 * 종목 토론방 Controller
 *
 * API 목록
 *   GET    /api/stock/board/recent?size=20             전 종목 최근 글 (메인 화면)  → { success, posts }
 *   GET    /api/stock/board?stockId=1&page=1&sort=    글 목록 (20개씩, sort: latest 최신 / popular 좋아요순) + 의견 비율 → { success, posts, total, page, size, upCount, downCount, loggedIn }
 *   POST   /api/stock/board  { stockId, opinion, content }  글 쓰기              → { success }
 *   DELETE /api/stock/board/{postId}                   글 삭제                     → { success }
 *   GET    /api/stock/board/{postId}/comments          댓글 목록                   → { success, comments }
 *   POST   /api/stock/board/{postId}/comments { content }   댓글 쓰기              → { success }
 *   DELETE /api/stock/board/comments/{commentId}       댓글 삭제                   → { success }
 *   POST   /api/stock/board/{postId}/like              좋아요 누르기/취소          → { success, liked, likeCount }
 *   POST   /api/stock/board/{postId}/report { reason, memo }  신고               → { success, blinded }
 *   GET    /api/stock/board/stream?stockId=1          실시간 알림 (SSE, stockId 없으면 전 종목 새 글) → text/event-stream
 *
 * - 목록은 누구나, 쓰기·삭제는 로그인한 사람만
 * - 삭제는 본인 글/댓글 또는 관리자만
 * - 작성자 회원 번호는 화면에 보내지 않고, 대신 삭제 가능 여부(canDelete)·내 글 여부(mine)만 보냄
 * - 신고가 3개(BLIND_AT) 쌓인 글은 내용을 가려서 보냄 (관리자에게는 그대로)
 */
@Slf4j
@RestController
@RequestMapping("/api/stock/board")
public class StockBoardController {

    // 글 목록 한 번에 보여줄 개수
    private static final int PAGE_SIZE = 20;

    // 관리자 권한 값 (T_USER.ROLE)
    private static final String ADMIN_ROLE = "ADMIN";

    @Autowired
    private IStockBoardService stockBoardService;

    @Autowired
    private BoardLiveHub boardLiveHub;

    // 실시간 알림 연결 (누구나, 보기만)
    // - 응답을 끊지 않고 이벤트가 생길 때마다 한 줄씩 보냄 (BoardLiveHub 설명 참고)
    // - 동시 연결이 너무 많으면 503 → 화면은 예전처럼 주기적으로 새로고침
    @GetMapping(value = "/stream", produces = MediaType.TEXT_EVENT_STREAM_VALUE)
    public ResponseEntity<SseEmitter> stream(@RequestParam(required = false) Long stockId) {

        SseEmitter emitter = boardLiveHub.subscribe(stockId);
        if (emitter == null) return ResponseEntity.status(HttpStatus.SERVICE_UNAVAILABLE).build();

        // nginx가 모아서 보내지 않게 (실시간이 늦어지지 않게)
        return ResponseEntity.ok()
                .header("X-Accel-Buffering", "no")
                .header("Cache-Control", "no-cache")
                .body(emitter);

    }

    // 글 목록 + 의견 비율
    @GetMapping
    public ResponseEntity<Map<String, Object>> list(@RequestParam(required = false) Long stockId,
                                                    @RequestParam(defaultValue = "1") int page,
                                                    @RequestParam(defaultValue = "latest") String sort,
                                                    HttpServletRequest request) {

        if (stockId == null) return fail(HttpStatus.BAD_REQUEST, "종목을 확인해주세요.");

        UserLoginVO loginUser = getLoginUser(request);
        int safePage = Math.max(1, Math.min(page, 100));   // 1~100페이지로 제한

        try {

            List<Map<String, Object>> posts = new ArrayList<>();

            Long viewerId = (loginUser == null) ? null : loginUser.getId();
            boolean admin = isAdmin(loginUser);

            for (StockBoardVO p : stockBoardService.getPosts(stockId, safePage, PAGE_SIZE, viewerId, sort)) {

                boolean deleted = Boolean.TRUE.equals(p.getDeleted());
                boolean mine = viewerId != null && viewerId.equals(p.getUserId());
                boolean blinded = !deleted && p.getReportCount() != null && p.getReportCount() >= IStockBoardService.BLIND_AT;

                Map<String, Object> row = new HashMap<>();
                row.put("postId", p.getPostId());
                row.put("nickname", p.getNickname());
                // 가려진 글: 관리자·작성자 본인만 내용을 봄
                row.put("opinion", blinded && !admin && !mine ? null : p.getOpinion());
                row.put("content", blinded && !admin && !mine ? null : p.getContent());
                row.put("insAt", p.getInsAt());
                row.put("deleted", deleted);
                row.put("blinded", blinded);
                row.put("commentCount", p.getCommentCount());
                row.put("likeCount", p.getLikeCount() == null ? 0 : p.getLikeCount());
                row.put("liked", Boolean.TRUE.equals(p.getLiked()));
                row.put("reported", Boolean.TRUE.equals(p.getReported()));
                row.put("mine", mine);
                row.put("canDelete", !deleted && canDelete(loginUser, p.getUserId()));
                posts.add(row);

            }

            StockBoardVO opinion = stockBoardService.getOpinionCount(stockId);

            Map<String, Object> body = new HashMap<>();
            body.put("success", true);
            body.put("posts", posts);
            body.put("total", stockBoardService.countPosts(stockId));
            body.put("page", safePage);
            body.put("size", PAGE_SIZE);
            body.put("upCount", opinion == null ? 0 : opinion.getUpCount());
            body.put("downCount", opinion == null ? 0 : opinion.getDownCount());
            body.put("loggedIn", loginUser != null);

            return ResponseEntity.ok(body);

        } catch (Exception e) {

            log.error("토론 글 목록 조회 오류", e);
            return fail(HttpStatus.INTERNAL_SERVER_ERROR, "토론 글을 불러오지 못했습니다.");

        }

    }

    // 전 종목 최근 글 (메인 화면 💬 토론 탭, 누구나)
    @GetMapping("/recent")
    public ResponseEntity<Map<String, Object>> recent(@RequestParam(defaultValue = "20") int size) {

        int safeSize = Math.max(1, Math.min(size, 50));   // 1~50개로 제한

        try {

            List<Map<String, Object>> posts = new ArrayList<>();

            for (StockBoardVO p : stockBoardService.getRecentPosts(safeSize)) {
                Map<String, Object> row = new HashMap<>();
                row.put("postId", p.getPostId());
                row.put("symbol", p.getSymbol());
                row.put("stockName", p.getStockName());
                row.put("nickname", p.getNickname());
                row.put("opinion", p.getOpinion());
                row.put("content", p.getContent());
                row.put("insAt", p.getInsAt());
                row.put("commentCount", p.getCommentCount());
                row.put("likeCount", p.getLikeCount() == null ? 0 : p.getLikeCount());
                posts.add(row);
            }

            Map<String, Object> body = new HashMap<>();
            body.put("success", true);
            body.put("posts", posts);

            return ResponseEntity.ok(body);

        } catch (Exception e) {

            log.error("최근 토론 글 조회 오류", e);
            return fail(HttpStatus.INTERNAL_SERVER_ERROR, "최근 토론 글을 불러오지 못했습니다.");

        }

    }

    // 글 쓰기
    @PostMapping
    public ResponseEntity<Map<String, Object>> writePost(@RequestBody StockBoardVO vo, HttpServletRequest request) {

        UserLoginVO loginUser = getLoginUser(request);
        if (loginUser == null) return fail(HttpStatus.UNAUTHORIZED, "로그인 후 글을 쓸 수 있습니다.");

        try {

            stockBoardService.writePost(loginUser.getId(), vo.getStockId(), vo.getOpinion(), vo.getContent());

            return ok();

        } catch (IllegalArgumentException e) {

            return fail(HttpStatus.BAD_REQUEST, e.getMessage());

        } catch (Exception e) {

            log.error("토론 글 쓰기 오류", e);
            return fail(HttpStatus.INTERNAL_SERVER_ERROR, "글을 저장하지 못했습니다.");

        }

    }

    // 글 삭제
    @DeleteMapping("/{postId}")
    public ResponseEntity<Map<String, Object>> deletePost(@PathVariable Long postId, HttpServletRequest request) {

        UserLoginVO loginUser = getLoginUser(request);
        if (loginUser == null) return fail(HttpStatus.UNAUTHORIZED, "로그인 후 이용할 수 있습니다.");

        try {

            stockBoardService.deletePost(loginUser.getId(), isAdmin(loginUser), postId);

            return ok();

        } catch (IllegalArgumentException e) {

            return fail(HttpStatus.BAD_REQUEST, e.getMessage());

        } catch (SecurityException e) {

            return fail(HttpStatus.FORBIDDEN, e.getMessage());

        } catch (Exception e) {

            log.error("토론 글 삭제 오류", e);
            return fail(HttpStatus.INTERNAL_SERVER_ERROR, "글을 삭제하지 못했습니다.");

        }

    }

    // 좋아요 누르기/취소
    @PostMapping("/{postId}/like")
    public ResponseEntity<Map<String, Object>> like(@PathVariable Long postId, HttpServletRequest request) {

        UserLoginVO loginUser = getLoginUser(request);
        if (loginUser == null) return fail(HttpStatus.UNAUTHORIZED, "로그인 후 좋아요를 누를 수 있어요.");

        try {

            StockBoardVO result = stockBoardService.toggleLike(loginUser.getId(), postId);

            Map<String, Object> body = new HashMap<>();
            body.put("success", true);
            body.put("liked", result.getLiked());
            body.put("likeCount", result.getLikeCount());

            return ResponseEntity.ok(body);

        } catch (IllegalArgumentException e) {

            return fail(HttpStatus.BAD_REQUEST, e.getMessage());

        } catch (Exception e) {

            log.error("토론 좋아요 오류", e);
            return fail(HttpStatus.INTERNAL_SERVER_ERROR, "좋아요를 저장하지 못했습니다.");

        }

    }

    // 신고
    @PostMapping("/{postId}/report")
    public ResponseEntity<Map<String, Object>> report(@PathVariable Long postId,
                                                      @RequestBody StockBoardVO vo,
                                                      HttpServletRequest request) {

        UserLoginVO loginUser = getLoginUser(request);
        if (loginUser == null) return fail(HttpStatus.UNAUTHORIZED, "로그인 후 신고할 수 있어요.");

        try {

            StockBoardVO result = stockBoardService.report(loginUser.getId(), postId, vo.getReason(), vo.getMemo());

            Map<String, Object> body = new HashMap<>();
            body.put("success", true);
            body.put("blinded", result.getBlinded());

            return ResponseEntity.ok(body);

        } catch (IllegalArgumentException e) {

            return fail(HttpStatus.BAD_REQUEST, e.getMessage());

        } catch (Exception e) {

            log.error("토론 신고 오류", e);
            return fail(HttpStatus.INTERNAL_SERVER_ERROR, "신고를 저장하지 못했습니다.");

        }

    }

    // 댓글 목록
    @GetMapping("/{postId}/comments")
    public ResponseEntity<Map<String, Object>> comments(@PathVariable Long postId, HttpServletRequest request) {

        UserLoginVO loginUser = getLoginUser(request);

        try {

            List<Map<String, Object>> comments = new ArrayList<>();

            for (StockBoardVO c : stockBoardService.getComments(postId)) {
                Map<String, Object> row = new HashMap<>();
                row.put("commentId", c.getCommentId());
                row.put("nickname", c.getNickname());
                row.put("content", c.getContent());
                row.put("insAt", c.getInsAt());
                row.put("canDelete", canDelete(loginUser, c.getUserId()));
                comments.add(row);
            }

            Map<String, Object> body = new HashMap<>();
            body.put("success", true);
            body.put("comments", comments);

            return ResponseEntity.ok(body);

        } catch (Exception e) {

            log.error("토론 댓글 조회 오류", e);
            return fail(HttpStatus.INTERNAL_SERVER_ERROR, "댓글을 불러오지 못했습니다.");

        }

    }

    // 댓글 쓰기
    @PostMapping("/{postId}/comments")
    public ResponseEntity<Map<String, Object>> writeComment(@PathVariable Long postId,
                                                            @RequestBody StockBoardVO vo,
                                                            HttpServletRequest request) {

        UserLoginVO loginUser = getLoginUser(request);
        if (loginUser == null) return fail(HttpStatus.UNAUTHORIZED, "로그인 후 댓글을 쓸 수 있습니다.");

        try {

            stockBoardService.writeComment(loginUser.getId(), postId, vo.getContent());

            return ok();

        } catch (IllegalArgumentException e) {

            return fail(HttpStatus.BAD_REQUEST, e.getMessage());

        } catch (Exception e) {

            log.error("토론 댓글 쓰기 오류", e);
            return fail(HttpStatus.INTERNAL_SERVER_ERROR, "댓글을 저장하지 못했습니다.");

        }

    }

    // 댓글 삭제
    @DeleteMapping("/comments/{commentId}")
    public ResponseEntity<Map<String, Object>> deleteComment(@PathVariable Long commentId, HttpServletRequest request) {

        UserLoginVO loginUser = getLoginUser(request);
        if (loginUser == null) return fail(HttpStatus.UNAUTHORIZED, "로그인 후 이용할 수 있습니다.");

        try {

            stockBoardService.deleteComment(loginUser.getId(), isAdmin(loginUser), commentId);

            return ok();

        } catch (IllegalArgumentException e) {

            return fail(HttpStatus.BAD_REQUEST, e.getMessage());

        } catch (SecurityException e) {

            return fail(HttpStatus.FORBIDDEN, e.getMessage());

        } catch (Exception e) {

            log.error("토론 댓글 삭제 오류", e);
            return fail(HttpStatus.INTERNAL_SERVER_ERROR, "댓글을 삭제하지 못했습니다.");

        }

    }

    // ============================================
    // 공통
    // ============================================

    // 세션에 저장된 로그인 정보 (로그아웃 상태면 null)
    private UserLoginVO getLoginUser(HttpServletRequest request) {

        HttpSession session = request.getSession(false);

        return (session == null) ? null : (UserLoginVO) session.getAttribute(UserLoginController.LOGIN_USER);

    }

    private boolean isAdmin(UserLoginVO loginUser) {

        return loginUser != null && ADMIN_ROLE.equals(loginUser.getRole());

    }

    // 삭제 버튼을 보여줄지: 본인 글이거나 관리자
    private boolean canDelete(UserLoginVO loginUser, Long writerId) {

        return loginUser != null && (isAdmin(loginUser) || loginUser.getId().equals(writerId));

    }

    private ResponseEntity<Map<String, Object>> ok() {

        Map<String, Object> body = new HashMap<>();
        body.put("success", true);

        return ResponseEntity.ok(body);

    }

    private ResponseEntity<Map<String, Object>> fail(HttpStatus status, String message) {

        Map<String, Object> body = new HashMap<>();
        body.put("success", false);
        body.put("message", message);

        return ResponseEntity.status(status).body(body);

    }
}
```

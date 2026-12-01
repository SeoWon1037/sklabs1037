key: src-user-guestservice
title: GuestService.java
topics: spring, user
links: code-user
---
파일: backend/src/main/java/com/sklabs1037/sklabs1037/user/guest/GuestService.java

```java
package com.sklabs1037.sklabs1037.user.guest;

import com.sklabs1037.sklabs1037.user.consent.ConsentRules;
import com.sklabs1037.sklabs1037.user.consent.ConsentService;
import com.sklabs1037.sklabs1037.user.dao.UserMyPageDao;
import com.sklabs1037.sklabs1037.user.keep.KeepLoginService;
import com.sklabs1037.sklabs1037.user.vo.UserLoginVO;
import lombok.extern.slf4j.Slf4j;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.LocalDateTime;
import java.util.HashMap;
import java.util.List;
import java.util.Map;

/**
 * 👋 손님 계정 (142) — 회원가입 없이 닉네임만 정하고 바로 시작
 *
 *   start  : 닉네임 + 필수 동의 → T_USER(PROVIDER 'GUEST', 이메일 · 비밀번호 없음) + 동의 기록 (한 트랜잭션)
 *            → 컨트롤러가 로그인 상태로 만들고 기기 열쇠(로그인 유지 표, 1년) 발급
 *   link   : 🛟 기록 지키기 — 손님이 카카오 · 네이버로 로그인하면 손님 계정이 그 소셜 회원이 됨 (같은 회원 번호라 기록이 그대로)
 *   cleanup: 90일 동안 안 들어온 손님 · 열쇠가 하나도 없는 웹 손님은 탈퇴와 같은 방식으로 정리 (매일 새벽 GUEST_CLEANUP)
 *   removeOnLogout: 웹 손님이 로그아웃하면 바로 정리 (145)
 *
 * - 손님 만들기는 IP당 1시간 10번 (RateLimitGuard)
 * - 손님은 순위표에 닉네임 그대로 나옴 (일반 회원과 같음)
 */
@Slf4j
@Service
public class GuestService {

    @Autowired
    private GuestDao guestDao;

    @Autowired
    private ConsentService consentService;

    @Autowired
    private UserMyPageDao userMyPageDao;

    @Autowired
    private KeepLoginService keepLoginService;

    @Transactional(rollbackFor = Exception.class)
    public UserLoginVO start(String nicknameRaw, Object agreeRaw) {

        String nickname = GuestRules.nickname(nicknameRaw);
        Map<String, Boolean> agree = ConsentRules.requireAll(agreeRaw);
        if (guestDao.countNickname(GuestRules.key(nickname)) > 0) throw new IllegalArgumentException("이미 누가 쓰고 있는 닉네임이에요. 다른 이름으로 정해 주세요.");

        Map<String, Object> row = new HashMap<>();
        row.put("nickname", nickname);
        guestDao.insertGuest(row);
        Long id = ((Number) row.get("id")).longValue();

        consentService.record(id, agree, GuestRules.PROVIDER);

        UserLoginVO user = new UserLoginVO();
        user.setId(id);
        user.setNickname(nickname);
        user.setRole("USER");
        user.setProvider(GuestRules.PROVIDER);
        return user;

    }

    /**
     * 📲 토스 미니앱: 식별키(anonKey)로 비회원 찾기 · 없으면 만들기 (144)
     * - 같은 토스 사용자는 앱을 지우거나 기기를 바꿔도 같은 키 → 같은 계정
     * - 로그인 화면 · 약관 동의 없이 (토스가 주는 값 외에 개인정보를 받지 않음)
     */
    public UserLoginVO tossStart(String hash) {

        if (!GuestRules.tossKeyOk(hash)) throw new IllegalArgumentException("토스 사용자 확인에 실패했어요.");
        String providerId = GuestRules.tossProviderId(hash);

        UserLoginVO found = guestDao.selectTossGuest(providerId);
        if (found != null) return found;

        for (int i = 0; i < 12; i++) {
            String nickname = GuestRules.autoNickname(RANDOM.nextInt(10000));
            if (guestDao.countNickname(GuestRules.key(nickname)) > 0) continue;
            Map<String, Object> row = new HashMap<>();
            row.put("nickname", nickname);
            row.put("providerId", providerId);
            try {
                guestDao.insertTossGuest(row);
            } catch (org.springframework.dao.DuplicateKeyException e) {
                UserLoginVO again = guestDao.selectTossGuest(providerId);   // 같은 키로 동시에 두 번 온 경우
                if (again != null) return again;
                throw e;
            }
            UserLoginVO user = new UserLoginVO();
            user.setId(((Number) row.get("id")).longValue());
            user.setNickname(nickname);
            user.setRole("USER");
            user.setProvider(GuestRules.PROVIDER);
            return user;
        }
        throw new IllegalStateException("닉네임 자리가 없어요");

    }

    private static final java.security.SecureRandom RANDOM = new java.security.SecureRandom();

    public boolean isGuest(Long userId) {

        return userId != null && GuestRules.PROVIDER.equals(guestDao.selectProvider(userId));

    }

    /** 🛟 손님 → 소셜 회원. 바뀌었으면 true (이미 손님이 아니면 false) */
    @Transactional(rollbackFor = Exception.class)
    public boolean link(Long guestId, String email, String provider, String providerId) {

        return guestDao.linkSocial(guestId, email, provider, providerId) == 1;

    }

    /** 오래 안 들어온 손님 정리 → 정리한 수 */
    public int cleanup() {

        LocalDateTime before = LocalDateTime.now().minusDays(GuestRules.IDLE_DAYS);
        LocalDateTime orphanBefore = LocalDateTime.now().minusHours(1);
        int done = 0;

        for (int round = 0; round < 20; round++) {   // 한 번에 최대 200 × 20명
            List<Long> ids = guestDao.selectIdleGuests(before, orphanBefore, 200);
            if (ids.isEmpty()) break;
            for (Long id : ids) {
                try {
                    remove(id);
                    done++;
                } catch (Exception e) {
                    log.warn("손님 정리 실패 {}: {}", id, e.getMessage());
                }
            }
            if (ids.size() < 200) break;
        }
        return done;

    }

    /**
     * 🚪 웹 비회원이 로그아웃하면 계정을 바로 지움 (145)
     * - 비회원은 열쇠가 없으면 다시 들어올 방법이 없음 → 남겨 두면 닉네임만 묶임 ("이미 쓰는 닉네임")
     * - 화면이 먼저 "기록이 지워져요" 확인을 받고 부름. 토스 비회원(식별키로 다시 연결됨)은 지우지 않음
     * @return 지웠으면 true
     */
    public boolean removeOnLogout(Long userId) {

        if (userId == null || guestDao.countWebGuest(userId) == 0) return false;
        remove(userId);
        log.info("비회원 로그아웃 → 계정 정리 {}", userId);
        return true;

    }

    // 탈퇴와 같은 방식: 관심 종목 지움 · 회원 정보 비움(닉네임 '탈퇴회원') · 열쇠 모두 지움
    private void remove(Long id) {

        userMyPageDao.deleteWatchlist(id);
        userMyPageDao.withdrawUser(id);
        keepLoginService.revokeAll(id);

    }
}
```

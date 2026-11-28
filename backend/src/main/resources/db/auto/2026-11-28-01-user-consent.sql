-- ============================================
-- ✅ 가입 동의 기록 (개인정보 보호법: 동의 받은 사실 · 시각 · 내용을 남김)
-- ★ 이 폴더(db/auto)의 SQL은 서버가 켜질 때 스스로 한 번만 실행해요
-- - 항목: AGE14(만 14세 이상) · TERMS(이용약관) · PRIVACY(개인정보 수집·이용) · MARKETING(선택: 혜택 알림)
-- - VERSION: 약관 판 (ConsentRules.VERSION) — 판이 바뀌면 기존 회원도 다시 동의
-- - CHANNEL: 어디서 동의했는지 (EMAIL 가입 / NAVER · KAKAO 가입 / AGAIN 다시 동의 / MYPAGE 수신 설정)
-- - 고치거나 지우지 않고 한 줄씩 쌓음 (철회도 AGREED=false 한 줄)
-- - FK 없음 (CI의 빈 DB에서도 통과하게, 다른 표와 같은 규칙)
-- ============================================
CREATE TABLE IF NOT EXISTS T_USER_CONSENT (
     ID             BIGSERIAL       PRIMARY KEY
    ,USER_ID        BIGINT          NOT NULL
    ,ITEM           VARCHAR(20)     NOT NULL
    ,VERSION        VARCHAR(20)     NOT NULL
    ,AGREED         BOOLEAN         NOT NULL
    ,CHANNEL        VARCHAR(10)     NOT NULL
    ,AGREED_AT      TIMESTAMPTZ     NOT NULL DEFAULT NOW()
);

-- 회원 한 명의 "항목별 최근 줄"을 인덱스만으로 찾음 (selectLatest)
CREATE INDEX IF NOT EXISTS IX_USER_CONSENT_LATEST ON T_USER_CONSENT (USER_ID, ITEM, ID DESC);

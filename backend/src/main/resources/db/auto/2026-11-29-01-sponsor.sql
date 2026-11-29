-- ============================================
-- 💛 후원해 주신 분들 (125)
-- ★ 이 폴더(db/auto)의 SQL은 서버가 켜질 때 스스로 한 번만 실행해요
-- - 관리자가 직접 넣음 (결제 · 송금 기능은 없음 — 후원은 문의로 연락받기)
-- - 금액은 저장하지 않음 (공개 화면에 이름 · 한마디 · 날짜만)
-- - 지우지 않고 SHOW_YN='N'으로 숨김
-- - FK 없음 (CI의 빈 DB에서도 통과하게)
-- ============================================
CREATE TABLE IF NOT EXISTS T_SPONSOR (
     ID             BIGSERIAL       PRIMARY KEY
    ,NAME           VARCHAR(40)     NOT NULL
    ,MESSAGE        VARCHAR(120)
    ,LINK           VARCHAR(200)
    ,SPONSORED_ON   DATE            NOT NULL
    ,SHOW_YN        CHAR(1)         NOT NULL DEFAULT 'Y'
    ,INS_DAY        TIMESTAMP       NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS IX_SPONSOR_SHOW ON T_SPONSOR (SHOW_YN, SPONSORED_ON DESC, ID DESC);

-- ============================================
-- 📒 커플 가계부 (132)
-- ★ 이 폴더(db/auto)의 SQL은 서버가 켜질 때 스스로 한 번만 실행해요
-- - 커플(T_COUPLE.ID) 하나에 가계부 하나 → 두 사람이 같이 쓰고 같이 봄
-- - 쓰는 사람: 관리자 + 지정 회원만 (/api/couple 은 ProductScope.PRIVATE_API 로 막혀 있음)
-- - 구분 · 카테고리는 원래 엑셀 시트처럼 한글 그대로 (수입 · 지출 · 저축)
-- - 지우기는 DEL_DAY (거래 · 자산), 카테고리는 실제로 지움 (지난 거래의 카테고리 글자는 그대로 남음)
-- - 처음 열 때 시트에 있던 내용(카테고리 · 예산 · 자산 · 거래 2건)을 한 번만 옮겨 둠 → T_LEDGER_BOOK
-- - FK 없음 (CI의 빈 DB에서도 통과하게)
-- ============================================

-- 가계부 (커플당 하나, 처음 옮겨 넣은 때)
CREATE TABLE IF NOT EXISTS T_LEDGER_BOOK (
     COUPLE_ID      BIGINT          PRIMARY KEY
    ,SEEDED_AT      TIMESTAMP       NOT NULL DEFAULT NOW()
);

-- 거래내역 (날짜 · 구분 · 카테고리 · 내용 · 금액 · 결제수단 · 메모)
CREATE TABLE IF NOT EXISTS T_LEDGER_TX (
     ID             BIGSERIAL       PRIMARY KEY
    ,COUPLE_ID      BIGINT          NOT NULL
    ,TX_DATE        DATE            NOT NULL
    ,KIND           VARCHAR(4)      NOT NULL CHECK (KIND IN ('수입', '지출', '저축'))
    ,CATEGORY       VARCHAR(30)     NOT NULL
    ,CONTENT        VARCHAR(100)
    ,AMOUNT         BIGINT          NOT NULL CHECK (AMOUNT > 0)
    ,METHOD         VARCHAR(20)
    ,MEMO           VARCHAR(200)
    ,ASSET_ID       BIGINT                      -- 저축이면 어느 자산에 넣었는지 (자산 현재 금액에 더해짐)
    ,WRITER_ID      BIGINT                      -- 적은 사람 (시트에서 옮긴 건 NULL)
    ,INS_DAY        TIMESTAMP       NOT NULL DEFAULT NOW()
    ,UPT_DAY        TIMESTAMP
    ,DEL_DAY        TIMESTAMP
);

-- 한 달 거래 · 연간 집계 모두 (커플, 날짜) 범위로 찾음
CREATE INDEX IF NOT EXISTS IX_LEDGER_TX_DATE ON T_LEDGER_TX (COUPLE_ID, TX_DATE) WHERE DEL_DAY IS NULL;
-- 자산별 저축 누적
CREATE INDEX IF NOT EXISTS IX_LEDGER_TX_ASSET ON T_LEDGER_TX (ASSET_ID) WHERE DEL_DAY IS NULL AND ASSET_ID IS NOT NULL;

-- 카테고리 + 월 예산 (지출 · 수입)
CREATE TABLE IF NOT EXISTS T_LEDGER_CATEGORY (
     ID             BIGSERIAL       PRIMARY KEY
    ,COUPLE_ID      BIGINT          NOT NULL
    ,KIND           VARCHAR(4)      NOT NULL CHECK (KIND IN ('수입', '지출'))
    ,NAME           VARCHAR(30)     NOT NULL
    ,BUDGET         BIGINT                      -- 월 예산 (지출만, 비우면 예산 없음)
    ,SORT_NO        INT             NOT NULL DEFAULT 0
    ,UNIQUE (COUPLE_ID, KIND, NAME)
);

-- 자산 (예금/적금 · 투자 · 대출/부채 …)
CREATE TABLE IF NOT EXISTS T_LEDGER_ASSET (
     ID             BIGSERIAL       PRIMARY KEY
    ,COUPLE_ID      BIGINT          NOT NULL
    ,TYPE           VARCHAR(10)     NOT NULL
    ,NAME           VARCHAR(40)     NOT NULL
    ,INSTITUTION    VARCHAR(40)
    ,START_AMOUNT   BIGINT          NOT NULL DEFAULT 0
    ,MEMO           VARCHAR(200)
    ,SORT_NO        INT             NOT NULL DEFAULT 0
    ,INS_DAY        TIMESTAMP       NOT NULL DEFAULT NOW()
    ,DEL_DAY        TIMESTAMP
);

CREATE INDEX IF NOT EXISTS IX_LEDGER_ASSET_COUPLE ON T_LEDGER_ASSET (COUPLE_ID) WHERE DEL_DAY IS NULL;

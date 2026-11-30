-- ============================================
-- 👋 손님 계정 (142) — 닉네임만 정하고 바로 시작
-- ★ 이 폴더(db/auto)의 SQL은 서버가 켜질 때 스스로 한 번만 실행해요
-- - 손님 = T_USER.PROVIDER 'GUEST', 이메일 · 비밀번호 없음 → 이메일 칸이 비어도 되게
--   (이미 비어도 되는 칸이면 아무 일도 안 일어남)
-- - 기기 열쇠는 원래 있던 T_LOGIN_KEEP(로그인 유지 표)를 그대로 씀 (손님은 1년, 쓸 때마다 다시 1년)
-- - 90일 동안 안 들어온 손님은 매일 새벽 정리 (GUEST_CLEANUP)
-- ============================================
ALTER TABLE T_USER ALTER COLUMN EMAIL DROP NOT NULL;

-- 정리할 손님 찾기 (손님만 · 살아 있는 계정만)
CREATE INDEX IF NOT EXISTS IX_USER_GUEST ON T_USER (ID) WHERE PROVIDER = 'GUEST' AND DEL_DAY IS NULL;

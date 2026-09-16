-- 이메일이 없는 테스트 계정은 이메일 필수 제약 전에 제거
DELETE FROM "users" WHERE "email" IS NULL;

-- AlterTable
DROP INDEX IF EXISTS "users_ci_di_key";
ALTER TABLE "users" DROP COLUMN IF EXISTS "ci_di";
ALTER TABLE "users" DROP COLUMN IF EXISTS "roles";
ALTER TABLE "users" ALTER COLUMN "email" SET NOT NULL;

-- DropEnum
DROP TYPE IF EXISTS "Role";

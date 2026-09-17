-- AlterTable
ALTER TABLE "users" ADD COLUMN "nickname" TEXT;

UPDATE "users" SET "nickname" = "name" WHERE "nickname" IS NULL;

UPDATE "users" AS u
SET "nickname" = u."nickname" || '-' || substr(u."id", 1, 6)
WHERE u."id" IN (
  SELECT "id"
  FROM (
    SELECT "id",
           ROW_NUMBER() OVER (PARTITION BY "nickname" ORDER BY "created_at") AS rn
    FROM "users"
  ) ranked
  WHERE ranked.rn > 1
);

ALTER TABLE "users" ALTER COLUMN "nickname" SET NOT NULL;

CREATE UNIQUE INDEX "users_nickname_key" ON "users"("nickname");

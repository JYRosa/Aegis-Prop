-- CreateTable
CREATE TABLE "special_terms" (
    "id" TEXT NOT NULL,
    "content" TEXT NOT NULL,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "user_id" TEXT NOT NULL,

    CONSTRAINT "special_terms_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "special_terms_user_id_created_at_idx" ON "special_terms"("user_id", "created_at");

-- AddForeignKey
ALTER TABLE "special_terms" ADD CONSTRAINT "special_terms_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- Preserve existing special_terms rows while adding nullable analysis history fields.
ALTER TABLE "special_terms"
ADD COLUMN "analysis" TEXT,
ADD COLUMN "rag_context" TEXT,
ADD COLUMN "risk_level" TEXT;
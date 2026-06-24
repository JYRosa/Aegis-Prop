import { Router } from "express";
import { prisma } from "../config/prisma.js";
import { asyncHandler } from "../utils/asyncHandler.js";

const router = Router();

/**
 * GET /api/health
 * 로드밸런서·Docker healthcheck용 엔드포인트
 */
router.get(
  "/",
  asyncHandler(async (req, res) => {
    await prisma.$queryRaw`SELECT 1`;

    res.json({
      status: "ok",
      database: "connected",
      timestamp: new Date().toISOString(),
    });
  }),
);

export default router;

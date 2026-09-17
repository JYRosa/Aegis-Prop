import { Router } from "express";
import * as contractController from "../controllers/contractController.js";
import { authMiddleware } from "../middlewares/authMiddleware.js";

const router = Router();

router.use(authMiddleware);

// POST /api/v1/contracts/analyze — 이미지 업로드 → AI 분석 → 특약 DB 저장
router.post("/analyze", contractController.analyzeContract);

// GET /api/v1/contracts/special-terms — 내 특약 목록
router.get("/special-terms", contractController.listMySpecialTerms);

export default router;

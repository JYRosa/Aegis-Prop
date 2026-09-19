import { Router } from "express";
import * as analyticsController from "../controllers/analyticsController.js";

const router = Router();

// POST /api/v1/analytics/events — 인증 없이 최소 익명 사용 이벤트 기록
router.post("/events", analyticsController.createEvent);

export default router;

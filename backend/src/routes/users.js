import { Router } from "express";
import * as userController from "../controllers/userController.js";
import { authMiddleware } from "../middlewares/authMiddleware.js";

const router = Router();

// 모든 users 라우트는 JWT 인증 필수
router.use(authMiddleware);

// GET /api/v1/users/me — 내 프로필 조회
router.get("/me", userController.getMe);

// PATCH /api/v1/users/me/roles — 통합 계정에 역할 추가
router.patch("/me/roles", userController.addRoles);

export default router;

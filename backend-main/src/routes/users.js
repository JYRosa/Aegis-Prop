import { Router } from "express";
import * as userController from "../controllers/userController.js";
import { authMiddleware } from "../middlewares/authMiddleware.js";

const router = Router();

router.use(authMiddleware);

// GET /api/v1/users/me/posts — 내가 작성한 게시글
router.get("/me/posts", userController.listMyPosts);

// GET /api/v1/users/me/analyses — 완료된 내 계약서 분석 목록
router.get("/me/analyses", userController.listMyAnalyses);

// GET /api/v1/users/me/analyses/:id — 완료된 내 계약서 분석 상세
router.get("/me/analyses/:id", userController.getMyAnalysis);

// GET /api/v1/users/me — 내 프로필 조회
router.get("/me", userController.getMe);

// PATCH /api/v1/users/me — 내 닉네임 변경
router.patch("/me", userController.updateMe);

// DELETE /api/v1/users/me — 회원 탈퇴
router.delete("/me", userController.deleteMe);

export default router;
import { Router } from "express";
import * as userController from "../controllers/userController.js";
import { authMiddleware } from "../middlewares/authMiddleware.js";

const router = Router();

router.use(authMiddleware);

// GET /api/v1/users/me — 내 프로필 조회
router.get("/me", userController.getMe);

export default router;

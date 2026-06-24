import { Router } from "express";
import * as authController from "../controllers/authController.js";

const router = Router();

// POST /api/v1/auth/signup — 역할 배열 + 기본 정보로 회원가입
router.post("/signup", authController.signup);

// POST /api/v1/auth/login — JWT 토큰 발급
router.post("/login", authController.login);

export default router;

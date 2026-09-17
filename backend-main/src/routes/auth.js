import { Router } from "express";
import * as authController from "../controllers/authController.js";

const router = Router();

// POST /api/v1/auth/signup — 이름·닉네임·이메일·비밀번호로 회원가입
router.post("/signup", authController.signup);

// POST /api/v1/auth/login — JWT 토큰 발급
router.post("/login", authController.login);

export default router;

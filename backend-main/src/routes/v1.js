import { Router } from "express";
import authRouter from "./auth.js";
import postsRouter from "./posts.js";
import commentsRouter from "./comments.js";
import usersRouter from "./users.js";
import contractsRouter from "./contracts.js";
import analyticsRouter from "./analytics.js";

const router = Router();

/**
 * API v1 라우터 집합
 * 모든 비즈니스 엔드포인트는 /api/v1 접두사 하위에 마운트됩니다.
 */
router.use("/auth", authRouter);
router.use("/users", usersRouter);
router.use("/posts", postsRouter);
router.use("/comments", commentsRouter);
router.use("/contracts", contractsRouter);
router.use("/analytics", analyticsRouter);

export default router;

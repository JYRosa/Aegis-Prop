import express from "express";
import cors from "cors";
import morgan from "morgan";

import { env } from "./config/env.js";
import { prisma } from "./config/prisma.js";
import v1Router from "./routes/v1.js";
import healthRouter from "./routes/health.js";
import { errorHandler } from "./middlewares/errorHandler.js";
import { uploadsRoot, ensurePostUploadsDir } from "./utils/uploads.js";

const app = express();

app.use(cors());
app.use(express.json());
app.use(morgan("dev"));
app.use("/uploads", express.static(uploadsRoot));

// 인프라 헬스체크 (DB 연결 포함)
app.use("/api/health", healthRouter);

// 비즈니스 API v1
app.use("/api/v1", v1Router);

app.use(errorHandler);

async function startServer() {
  try {
    // 서버 기동 시 DB 연결 확인
    await prisma.$connect();
    await ensurePostUploadsDir();
    console.log("✓ PostgreSQL 연결 성공");

    app.listen(env.port, () => {
      console.log(`API server running on http://localhost:${env.port}`);
      console.log(`API base: http://localhost:${env.port}/api/v1`);
    });
  } catch (error) {
    console.error("서버 시작 실패:", error.message);
    process.exit(1);
  }
}

startServer();

// Graceful shutdown
process.on("SIGINT", async () => {
  await prisma.$disconnect();
  process.exit(0);
});

process.on("SIGTERM", async () => {
  await prisma.$disconnect();
  process.exit(0);
});

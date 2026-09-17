import "./env.js";
import { PrismaClient } from "@prisma/client";

/**
 * Prisma Client 싱글톤
 * 개발 환경 hot-reload 시 연결 중복 생성을 방지합니다.
 */
const globalForPrisma = globalThis;

export const prisma =
  globalForPrisma.prisma ??
  new PrismaClient({
    log:
      process.env.NODE_ENV === "development"
        ? ["query", "error", "warn"]
        : ["error"],
  });

if (process.env.NODE_ENV !== "production") {
  globalForPrisma.prisma = prisma;
}

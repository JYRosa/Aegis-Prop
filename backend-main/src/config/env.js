import path from "node:path";
import { fileURLToPath } from "node:url";
import dotenv from "dotenv";

const repoRoot = path.resolve(
  path.dirname(fileURLToPath(import.meta.url)),
  "../../..",
);

dotenv.config({ path: path.join(repoRoot, ".env") });

/**
 * 환경 변수 중앙 관리
 * 필수 값 누락 시 서버 기동 단계에서 즉시 실패하도록 검증합니다.
 */
function requireEnv(key) {
  const value = process.env[key];
  if (!value) {
    throw new Error(`환경 변수 ${key} 가 설정되지 않았습니다. 루트 .env 파일을 확인하세요.`);
  }
  return value;
}

export const env = {
  port: Number(process.env.PORT) || 4000,
  nodeEnv: process.env.NODE_ENV || "development",
  databaseUrl: requireEnv("DATABASE_URL"),
  jwtSecret: requireEnv("JWT_SECRET"),
  jwtExpiresIn: process.env.JWT_EXPIRES_IN || "7d",
  aiApiUrl: process.env.AI_API_URL || "http://localhost:8000",
};

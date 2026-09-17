import { Prisma } from "@prisma/client";
import { AppError } from "../utils/asyncHandler.js";

/**
 * 전역 에러 핸들러
 * AppError, Prisma 고유 에러, 기타 예외를 HTTP 응답으로 변환합니다.
 */
export function errorHandler(err, req, res, next) {
  console.error("[API Error]", err);

  // AppError — 비즈니스 로직에서 의도적으로 throw
  if (err instanceof AppError) {
    return res.status(err.status).json({
      success: false,
      message: err.message,
    });
  }

  // Prisma unique constraint 위반 (이메일 중복 등)
  if (err instanceof Prisma.PrismaClientKnownRequestError) {
    if (err.code === "P2002") {
      const target = err.meta?.target;
      const isNickname =
        (Array.isArray(target) && target.includes("nickname")) ||
        (typeof target === "string" && target.includes("nickname"));

      return res.status(409).json({
        success: false,
        message: isNickname
          ? "이미 사용 중인 닉네임입니다."
          : "이미 사용 중인 이메일입니다.",
      });
    }

    if (err.code === "P2025") {
      return res.status(404).json({
        success: false,
        message: "요청한 리소스를 찾을 수 없습니다.",
      });
    }
  }

  // JWT 관련 (미들웨어 외 경로)
  if (err.name === "JsonWebTokenError" || err.name === "TokenExpiredError") {
    return res.status(401).json({
      success: false,
      message: "유효하지 않거나 만료된 토큰입니다.",
    });
  }

  const status = err.status || 500;
  res.status(status).json({
    success: false,
    message:
      process.env.NODE_ENV === "production"
        ? "서버 내부 오류가 발생했습니다."
        : err.message || "Internal Server Error",
  });
}

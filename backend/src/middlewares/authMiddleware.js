import { verifyToken } from "../utils/jwt.js";
import { AppError } from "../utils/asyncHandler.js";

/**
 * JWT 인증 미들웨어
 * Authorization: Bearer <token> 헤더를 검증하고 req.user에 페이로드를 주입합니다.
 */
export function authMiddleware(req, res, next) {
  try {
    const authHeader = req.headers.authorization;

    if (!authHeader?.startsWith("Bearer ")) {
      throw new AppError("인증 토큰이 필요합니다.", 401);
    }

    const token = authHeader.slice(7);
    const decoded = verifyToken(token);

    // 토큰 페이로드 구조: { userId, email, roles }
    req.user = {
      id: decoded.userId,
      email: decoded.email,
      roles: decoded.roles ?? [],
    };

    next();
  } catch (error) {
    if (error.name === "JsonWebTokenError" || error.name === "TokenExpiredError") {
      return next(new AppError("유효하지 않거나 만료된 토큰입니다.", 401));
    }
    next(error);
  }
}

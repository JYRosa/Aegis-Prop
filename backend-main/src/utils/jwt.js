import jwt from "jsonwebtoken";
import { env } from "../config/env.js";

/**
 * JWT 액세스 토큰 발급
 * payload: { userId, email }
 */
export function signToken(payload) {
  return jwt.sign(payload, env.jwtSecret, {
    expiresIn: env.jwtExpiresIn,
  });
}

/** Authorization 헤더의 Bearer 토큰 검증 */
export function verifyToken(token) {
  return jwt.verify(token, env.jwtSecret);
}

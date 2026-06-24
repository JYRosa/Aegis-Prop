import { prisma } from "../config/prisma.js";
import { AppError } from "../utils/asyncHandler.js";
import { signToken } from "../utils/jwt.js";
import { parseRoles, sanitizeUser } from "../utils/roleMapper.js";

/**
 * 내 프로필 조회
 */
export async function getUserById(userId) {
  const user = await prisma.user.findUnique({ where: { id: userId } });

  if (!user) {
    throw new AppError("사용자를 찾을 수 없습니다.", 404);
  }

  return sanitizeUser(user);
}

/**
 * 통합 계정에 역할 추가
 * - 기존 roles[]와 병합 (중복 제거)
 * - 갱신된 JWT 재발급 (roles 클레임 동기화)
 */
export async function addRolesToUser(userId, rawRoles) {
  const user = await prisma.user.findUnique({ where: { id: userId } });

  if (!user) {
    throw new AppError("사용자를 찾을 수 없습니다.", 404);
  }

  const incomingRoles = parseRoles(rawRoles);
  const mergedRoles = [...new Set([...user.roles, ...incomingRoles])];

  if (mergedRoles.length === user.roles.length) {
    throw new AppError("추가할 새로운 역할이 없습니다.", 400);
  }

  const updated = await prisma.user.update({
    where: { id: userId },
    data: { roles: mergedRoles },
  });

  const token = signToken({
    userId: updated.id,
    email: updated.email,
    roles: updated.roles,
  });

  return {
    token,
    user: sanitizeUser(updated),
  };
}

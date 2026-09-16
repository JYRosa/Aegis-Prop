import { prisma } from "../config/prisma.js";
import { AppError } from "../utils/asyncHandler.js";
import { sanitizeUser } from "../utils/userMapper.js";

/** 내 프로필 조회 */
export async function getUserById(userId) {
  const user = await prisma.user.findUnique({ where: { id: userId } });

  if (!user) {
    throw new AppError("사용자를 찾을 수 없습니다.", 404);
  }

  return sanitizeUser(user);
}
